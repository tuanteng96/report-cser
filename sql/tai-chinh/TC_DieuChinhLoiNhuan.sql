-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Điều chỉnh lợi nhuận"
-- API: POST /api/v3/r23/tai-chinh/dieu-chinh-loi-nhuan   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- Thẻ tiền = MemberMoney: Source = 'THE_TIEN', Type = 'THE_TIEN', IsPending = 0, StockID theo cơ sở đã chọn
--  * ĐC TĂNG (thẻ hết hạn): thẻ có MoneyEndDate trong kỳ -> DS OrderItemMoneyID
--      -> số dư = SUM(Value) mọi bản ghi MemberMoney cùng OrderItemMoneyID, CreateDate từ đầu đến hết ngày B (@To)
--  * Ưu đãi thẻ tiền (ĐC giảm): thẻ có CreateDate trong kỳ; giá mua = OrderItems.ToPay / Qty (OrderItems.ID = OrderItemMoneyID)
--      -> ưu đãi = SUM(Value − giá mua)
--  * Nợ không thu hồi (ĐC giảm): Cash có AbstractSource = 'KET_THUC_DICH_VU', CreateDate trong kỳ, StockID theo cơ sở
--      -> SUM(Value − OrderToPayAdj) (âm = giảm lợi nhuận); trả về số dương = SUM(OrderToPayAdj − Value)
--  * Khóa nợ, tặng đơn (ĐC giảm): Cash có AbstractSource IN ('KHOA_NO_KET_THUC_NO','TANG_DH_KET_THUC_NO'), CreateDate trong kỳ -> SUM(Value)
--  * Trả hàng sản phẩm (ĐC giảm): Orders.Status = 'cancel' AND IsReturn <> 0, OrderItems.ProdOrService IN (0,3)
--      -> SUM(ToPay) − SUM(Qty × Products.PriceBase)
--  * Tặng tiền vào ví (giảm) / Thu hồi tặng tiền vào ví (tăng): MemberMoney IsPending = 0, CreateDate trong kỳ
--      (điều kiện chi tiết ở khối #Wal)
-- Kết quả: SET 1 tổng kỳ này + kỳ trước · SET 2 theo cơ sở · SET 3 theo tháng (6 tháng tới tháng của @To) · SET 4 danh sách giao dịch kỳ này
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-17';

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @F datetime = CAST(@From AS datetime);                                   -- đầu kỳ
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));                     -- hết ngày @To (không lấy)
DECLARE @Len int = DATEDIFF(day, @From, @To) + 1;                                 -- số ngày của kỳ
DECLARE @PF datetime = DATEADD(day, -@Len, @F);                                   -- đầu kỳ trước
DECLARE @T0 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- đầu tháng xa nhất của xu hướng
DECLARE @Lo datetime = CASE WHEN @PF < @T0 THEN @PF ELSE @T0 END;                 -- mốc sớm nhất cần đọc

/* ===== Thẻ hết hạn (ĐC tăng) ===== */
IF OBJECT_ID('tempdb..#Exp') IS NOT NULL DROP TABLE #Exp;
SELECT c.OrderItemMoneyID,
       MIN(c.StockID) AS StockID, MIN(c.MemberID) AS MemberID,
       MIN(c.MoneyEndDate) AS EndDate, MAX(c.MoneyTitle) AS Title,
       SUM(CAST(c.Value AS float)) AS Nominal
INTO   #Exp
FROM   MemberMoney c
WHERE  c.Source = 'THE_TIEN' AND c.Type = 'THE_TIEN' AND c.IsPending = 0
  AND  c.OrderItemMoneyID > 0
  AND  c.MoneyEndDate >= @Lo AND c.MoneyEndDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
GROUP BY c.OrderItemMoneyID;

-- Mốc tính số dư: kỳ này -> hết ngày B; kỳ trước -> hết kỳ trước; xu hướng -> cuối tháng hết hạn
IF OBJECT_ID('tempdb..#ExpB') IS NOT NULL DROP TABLE #ExpB;
SELECT e.*,
       CASE WHEN e.EndDate >= @F THEN 1 WHEN e.EndDate >= @PF THEN 0 ELSE -1 END AS Cur,
       DATEFROMPARTS(YEAR(e.EndDate), MONTH(e.EndDate), 1) AS Mon,
       ISNULL(bp.Bal, 0) AS Remain,
       ISNULL(bm.Bal, 0) AS RemainMon
INTO   #ExpB
FROM   #Exp e
OUTER APPLY (SELECT SUM(CAST(x.Value AS float)) AS Bal FROM MemberMoney x
             WHERE x.OrderItemMoneyID = e.OrderItemMoneyID
               AND x.CreateDate < CASE WHEN e.EndDate >= @F THEN @D ELSE @F END) bp
OUTER APPLY (SELECT SUM(CAST(x.Value AS float)) AS Bal FROM MemberMoney x
             WHERE x.OrderItemMoneyID = e.OrderItemMoneyID
               AND x.CreateDate < CASE WHEN DATEADD(month, 1, DATEFROMPARTS(YEAR(e.EndDate), MONTH(e.EndDate), 1)) < @D
                                       THEN DATEADD(month, 1, DATEFROMPARTS(YEAR(e.EndDate), MONTH(e.EndDate), 1)) ELSE @D END) bm;

/* ===== Ưu đãi thẻ tiền (ĐC giảm) ===== */
IF OBJECT_ID('tempdb..#Promo') IS NOT NULL DROP TABLE #Promo;
SELECT c.ID, c.OrderItemMoneyID, c.StockID, c.MemberID, c.CreateDate, c.MoneyTitle AS Title,
       CASE WHEN c.CreateDate >= @F THEN 1 WHEN c.CreateDate >= @PF THEN 0 ELSE -1 END AS Cur,
       DATEFROMPARTS(YEAR(c.CreateDate), MONTH(c.CreateDate), 1) AS Mon,
       CAST(c.Value AS float) AS Nominal,
       CAST(oi.ToPay AS float) / NULLIF(oi.Qty, 0) AS Paid
INTO   #Promo
FROM   MemberMoney c
LEFT JOIN OrderItems oi ON oi.ID = c.OrderItemMoneyID
WHERE  c.Source = 'THE_TIEN' AND c.Type = 'THE_TIEN' AND c.IsPending = 0
  AND  c.CreateDate >= @Lo AND c.CreateDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S));

/* ===== Nợ không thu hồi (ĐC giảm) ===== */
IF OBJECT_ID('tempdb..#Debt') IS NOT NULL DROP TABLE #Debt;
SELECT h.ID, h.StockID, h.RefMemberID AS MemberID, h.CreateDate, h.[Desc] AS Title, h.SourceID,
       CASE WHEN h.CreateDate >= @F THEN 1 WHEN h.CreateDate >= @PF THEN 0 ELSE -1 END AS Cur,
       DATEFROMPARTS(YEAR(h.CreateDate), MONTH(h.CreateDate), 1) AS Mon,
       CAST(ISNULL(h.Value, 0) AS float) AS CashValue,
       CAST(ISNULL(h.OrderToPayAdj, 0) AS float) AS ToPayAdj,
       CAST(ISNULL(h.OrderToPayAdj, 0) - ISNULL(h.Value, 0) AS float) AS Amount
INTO   #Debt
FROM   Cash h
WHERE  h.AbstractSource = 'KET_THUC_DICH_VU'
  AND  h.CreateDate >= @Lo AND h.CreateDate < @D
  AND  (@All = 1 OR h.StockID IN (SELECT StockID FROM #S));

/* ===== Khóa nợ, tặng đơn (ĐC giảm) ===== */
IF OBJECT_ID('tempdb..#Lock') IS NOT NULL DROP TABLE #Lock;
SELECT h.ID, h.StockID, h.RefMemberID AS MemberID, h.CreateDate, h.[Desc] AS Title, h.SourceID,
       CASE WHEN h.CreateDate >= @F THEN 1 WHEN h.CreateDate >= @PF THEN 0 ELSE -1 END AS Cur,
       DATEFROMPARTS(YEAR(h.CreateDate), MONTH(h.CreateDate), 1) AS Mon,
       CAST(ISNULL(h.Value, 0) AS float) AS Amount
INTO   #Lock
FROM   Cash h
WHERE  h.AbstractSource IN ('KHOA_NO_KET_THUC_NO', 'TANG_DH_KET_THUC_NO')
  AND  h.CreateDate >= @Lo AND h.CreateDate < @D
  AND  (@All = 1 OR h.StockID IN (SELECT StockID FROM #S));

/* ===== Trả hàng sản phẩm (ĐC giảm) =====
   Đơn trả: Orders.Status = 'cancel' AND IsReturn <> 0 (IsReturn = ID đơn gốc); dòng SP + NVL (ProdOrService 0, 3)
   Lợi nhuận bị trả = SUM(ToPay) − SUM(Qty × Products.PriceBase), tính giống lợi nhuận sản phẩm */
IF OBJECT_ID('tempdb..#Ret') IS NOT NULL DROP TABLE #Ret;
SELECT o.ID, o.IsReturn AS OrigID, o.StockID, o.SenderID AS MemberID, o.CreateDate,
       CASE WHEN o.CreateDate >= @F THEN 1 WHEN o.CreateDate >= @PF THEN 0 ELSE -1 END AS Cur,
       DATEFROMPARTS(YEAR(o.CreateDate), MONTH(o.CreateDate), 1) AS Mon,
       SUM(CAST(i.Qty AS float)) AS Qty,
       SUM(CAST(i.ToPay AS float)) AS Revenue,
       SUM(CAST(i.Qty AS float) * ISNULL(p.PriceBase, 0)) AS Cogs,
       SUM(CAST(i.ToPay AS float)) - SUM(CAST(i.Qty AS float) * ISNULL(p.PriceBase, 0)) AS Amount,
       MAX(i.ProdTitle) AS Title, COUNT(*) AS Items
INTO   #Ret
FROM   Orders o
JOIN   OrderItems i ON i.OrderID = o.ID
LEFT JOIN Products p ON p.ID = i.ProdID
WHERE  o.Status = 'cancel' AND o.IsReturn <> 0
  AND  i.ProdOrService IN (0, 3)
  AND  o.CreateDate >= @Lo AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY o.ID, o.IsReturn, o.StockID, o.SenderID, o.CreateDate;

/* ===== Ví: tặng tiền vào ví (ĐC giảm) / thu hồi tặng tiền vào ví (ĐC tăng) =====
   MemberMoney: IsPending = 0, CreateDate trong kỳ, StockID theo cơ sở
   Thu hồi (tăng): (Type = 'MUA_HANG' AND Value < 0) OR (Type = 'GIOI_THIEU' AND Value < 0)
                   OR (Type = 'CHIA_SE_MAGIAMGIA' AND Value < 0)                           -> SUM(−Value)
   Tặng (giảm):    SumType IN ('DANG_NHAP_LAN_DAU','DANG_KY_THANH_VIEN','CHUC_MUNG_SN_THANG','CHUC_MUNG_SN')
                   OR (Type = 'MUA_HANG' AND Value > 0) OR (Type = 'GIOI_THIEU' AND Value > 0)
                   OR (Type = 'CHIA_SE_MAGIAMGIA' AND Value > 0)                     -> SUM(Value) */
IF OBJECT_ID('tempdb..#Wal') IS NOT NULL DROP TABLE #Wal;
SELECT w.*, CASE WHEN w.Kind = 'wallet_recover' THEN -w.Value ELSE w.Value END AS Amount
INTO   #Wal
FROM (
  SELECT c.ID, c.StockID, c.MemberID, c.CreateDate,
         ISNULL(NULLIF(c.[Desc], ''), ISNULL(NULLIF(c.SumType, ''), c.Type)) AS Title,
         ISNULL(NULLIF(c.SumType, ''), c.Type) AS WType,
         CASE WHEN c.CreateDate >= @F THEN 1 WHEN c.CreateDate >= @PF THEN 0 ELSE -1 END AS Cur,
         DATEFROMPARTS(YEAR(c.CreateDate), MONTH(c.CreateDate), 1) AS Mon,
         CAST(c.Value AS float) AS Value,
         CASE WHEN c.Type IN ('MUA_HANG', 'GIOI_THIEU', 'CHIA_SE_MAGIAMGIA') AND c.Value < 0 THEN 'wallet_recover'
              WHEN c.SumType IN ('DANG_NHAP_LAN_DAU', 'DANG_KY_THANH_VIEN', 'CHUC_MUNG_SN_THANG', 'CHUC_MUNG_SN')
                OR (c.Type IN ('MUA_HANG', 'GIOI_THIEU') AND c.Value > 0)
                OR (c.Type = 'CHIA_SE_MAGIAMGIA' AND c.Value > 0) THEN 'wallet_gift' END AS Kind
  FROM   MemberMoney c
  WHERE  c.IsPending = 0
    AND  c.CreateDate >= @Lo AND c.CreateDate < @D
    AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
    AND  (c.SumType IN ('DANG_NHAP_LAN_DAU', 'DANG_KY_THANH_VIEN', 'CHUC_MUNG_SN_THANG', 'CHUC_MUNG_SN')
          OR c.Type IN ('MUA_HANG', 'GIOI_THIEU', 'CHIA_SE_MAGIAMGIA'))
) w
WHERE w.Kind IS NOT NULL;

-- SET 1: tổng
SELECT ISNULL((SELECT SUM(Remain) FROM #ExpB WHERE Cur = 1), 0)                          AS Expired,
       ISNULL((SELECT COUNT(*) FROM #ExpB WHERE Cur = 1), 0)                             AS ExpiredCards,
       ISNULL((SELECT COUNT(*) FROM #ExpB WHERE Cur = 1 AND Remain <> 0), 0)             AS ExpiredCardsLeft,
       ISNULL((SELECT SUM(Nominal - ISNULL(Paid, Nominal)) FROM #Promo WHERE Cur = 1), 0) AS Promo,
       ISNULL((SELECT COUNT(*) FROM #Promo WHERE Cur = 1), 0)                            AS PromoCards,
       ISNULL((SELECT COUNT(*) FROM #Promo WHERE Cur = 1 AND Nominal <> ISNULL(Paid, Nominal)), 0) AS PromoCardsWith,
       ISNULL((SELECT SUM(Amount) FROM #Debt WHERE Cur = 1), 0)                          AS BadDebt,
       ISNULL((SELECT COUNT(*) FROM #Debt WHERE Cur = 1), 0)                             AS BadDebtCount,
       ISNULL((SELECT SUM(Remain) FROM #ExpB WHERE Cur = 0), 0)                          AS ExpiredPrev,
       ISNULL((SELECT SUM(Nominal - ISNULL(Paid, Nominal)) FROM #Promo WHERE Cur = 0), 0) AS PromoPrev,
       ISNULL((SELECT SUM(Amount) FROM #Debt WHERE Cur = 0), 0)                          AS BadDebtPrev,
       ISNULL((SELECT SUM(Amount) FROM #Lock WHERE Cur = 1), 0)                          AS DebtLock,
       ISNULL((SELECT COUNT(*) FROM #Lock WHERE Cur = 1), 0)                             AS DebtLockCount,
       ISNULL((SELECT SUM(Amount) FROM #Lock WHERE Cur = 0), 0)                          AS DebtLockPrev,
       ISNULL((SELECT SUM(Amount) FROM #Ret WHERE Cur = 1), 0)                           AS Returned,
       ISNULL((SELECT SUM(Revenue) FROM #Ret WHERE Cur = 1), 0)                          AS ReturnedRevenue,
       ISNULL((SELECT COUNT(*) FROM #Ret WHERE Cur = 1), 0)                              AS ReturnedOrders,
       ISNULL((SELECT SUM(Amount) FROM #Ret WHERE Cur = 0), 0)                           AS ReturnedPrev,
       ISNULL((SELECT SUM(Amount) FROM #Wal WHERE Cur = 1 AND Kind = 'wallet_gift'), 0)    AS WalletGift,
       ISNULL((SELECT COUNT(*) FROM #Wal WHERE Cur = 1 AND Kind = 'wallet_gift'), 0)       AS WalletGiftCount,
       ISNULL((SELECT SUM(Amount) FROM #Wal WHERE Cur = 0 AND Kind = 'wallet_gift'), 0)    AS WalletGiftPrev,
       ISNULL((SELECT SUM(Amount) FROM #Wal WHERE Cur = 1 AND Kind = 'wallet_recover'), 0) AS WalletRecover,
       ISNULL((SELECT COUNT(*) FROM #Wal WHERE Cur = 1 AND Kind = 'wallet_recover'), 0)    AS WalletRecoverCount,
       ISNULL((SELECT SUM(Amount) FROM #Wal WHERE Cur = 0 AND Kind = 'wallet_recover'), 0) AS WalletRecoverPrev;

-- SET 2: theo cơ sở (kỳ này)
SELECT x.StockID, SUM(x.Expired) AS Expired, SUM(x.Promo) AS Promo, SUM(x.BadDebt) AS BadDebt,
       SUM(x.DebtLock) AS DebtLock, SUM(x.Returned) AS Returned,
       SUM(x.WalletGift) AS WalletGift, SUM(x.WalletRecover) AS WalletRecover
FROM (
  SELECT StockID, Remain AS Expired, 0 AS Promo, 0 AS BadDebt, 0 AS DebtLock, 0 AS Returned,
         0 AS WalletGift, 0 AS WalletRecover FROM #ExpB WHERE Cur = 1
  UNION ALL
  SELECT StockID, 0, Nominal - ISNULL(Paid, Nominal), 0, 0, 0, 0, 0 FROM #Promo WHERE Cur = 1
  UNION ALL
  SELECT StockID, 0, 0, Amount, 0, 0, 0, 0 FROM #Debt WHERE Cur = 1
  UNION ALL
  SELECT StockID, 0, 0, 0, Amount, 0, 0, 0 FROM #Lock WHERE Cur = 1
  UNION ALL
  SELECT StockID, 0, 0, 0, 0, Amount, 0, 0 FROM #Ret WHERE Cur = 1
  UNION ALL
  SELECT StockID, 0, 0, 0, 0, 0,
         CASE WHEN Kind = 'wallet_gift' THEN Amount ELSE 0 END,
         CASE WHEN Kind = 'wallet_recover' THEN Amount ELSE 0 END FROM #Wal WHERE Cur = 1
) x
GROUP BY x.StockID
ORDER BY SUM(x.Expired) + SUM(x.WalletRecover) - SUM(x.Promo) - SUM(x.BadDebt) - SUM(x.DebtLock)
         - SUM(x.Returned) - SUM(x.WalletGift);

-- SET 3: theo tháng (6 tháng tới tháng của @To; tháng cuối tính tới hết ngày @To)
;WITH M AS (
  SELECT 0 AS i, CAST(@T0 AS date) AS Mon
  UNION ALL SELECT i + 1, DATEADD(month, 1, Mon) FROM M WHERE i < 5
)
SELECT CONVERT(char(7), M.Mon, 120) AS Month,
       ISNULL((SELECT SUM(RemainMon) FROM #ExpB e WHERE e.Mon = M.Mon), 0)                      AS Expired,
       ISNULL((SELECT SUM(Nominal - ISNULL(Paid, Nominal)) FROM #Promo p WHERE p.Mon = M.Mon), 0) AS Promo,
       ISNULL((SELECT SUM(Amount) FROM #Debt d WHERE d.Mon = M.Mon), 0)                         AS BadDebt,
       ISNULL((SELECT SUM(Amount) FROM #Lock l WHERE l.Mon = M.Mon), 0)                         AS DebtLock,
       ISNULL((SELECT SUM(Amount) FROM #Ret r WHERE r.Mon = M.Mon), 0)                          AS Returned,
       ISNULL((SELECT SUM(Amount) FROM #Wal w WHERE w.Mon = M.Mon AND w.Kind = 'wallet_gift'), 0)    AS WalletGift,
       ISNULL((SELECT SUM(Amount) FROM #Wal w WHERE w.Mon = M.Mon AND w.Kind = 'wallet_recover'), 0) AS WalletRecover
FROM M
ORDER BY M.Mon;

-- SET 4: danh sách giao dịch điều chỉnh kỳ này (bỏ dòng = 0); Amount có dấu: + tăng, − giảm
SELECT t.*, ISNULL(mb.FullName, '') AS FullName, ISNULL(mb.MobilePhone, '') AS Phone
FROM (
  SELECT 'card_expired' AS Kind, e.OrderItemMoneyID AS RefID, e.EndDate AS Dt, e.StockID, e.MemberID,
         e.Title, e.Remain AS Amount, e.Nominal, CAST(NULL AS float) AS Paid,
         e.Nominal - e.Remain AS Used, e.Remain, e.EndDate
  FROM #ExpB e WHERE e.Cur = 1 AND e.Remain <> 0
  UNION ALL
  SELECT 'promo', p.OrderItemMoneyID, p.CreateDate, p.StockID, p.MemberID,
         p.Title, -(p.Nominal - ISNULL(p.Paid, p.Nominal)), p.Nominal, p.Paid,
         NULL, NULL, NULL
  FROM #Promo p WHERE p.Cur = 1 AND p.Nominal <> ISNULL(p.Paid, p.Nominal)
  UNION ALL
  SELECT 'debt', d.SourceID, d.CreateDate, d.StockID, d.MemberID,
         d.Title, -d.Amount, d.ToPayAdj, d.CashValue,
         NULL, NULL, NULL
  FROM #Debt d WHERE d.Cur = 1 AND d.Amount <> 0
  UNION ALL
  SELECT 'lock', l.SourceID, l.CreateDate, l.StockID, l.MemberID,
         l.Title, -l.Amount, l.Amount, NULL,
         NULL, NULL, NULL
  FROM #Lock l WHERE l.Cur = 1 AND l.Amount <> 0
  UNION ALL
  SELECT 'return', r.OrigID, r.CreateDate, r.StockID, r.MemberID,
         r.Title, -r.Amount, r.Revenue, r.Cogs,
         r.Qty, NULL, NULL
  FROM #Ret r WHERE r.Cur = 1 AND r.Amount <> 0
  UNION ALL
  SELECT w.Kind, w.ID, w.CreateDate, w.StockID, w.MemberID,
         w.Title, CASE WHEN w.Kind = 'wallet_recover' THEN w.Amount ELSE -w.Amount END, w.Value, NULL,
         NULL, NULL, NULL
  FROM #Wal w WHERE w.Cur = 1 AND w.Amount <> 0
) t
LEFT JOIN Members mb ON mb.ID = t.MemberID
ORDER BY t.Dt DESC;
