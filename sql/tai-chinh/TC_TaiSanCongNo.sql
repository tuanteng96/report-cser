-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Tài sản & công nợ"
-- API: POST /api/v3/r23/tai-chinh/tai-san-cong-no   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- StockIDs rỗng = tất cả cơ sở. Mọi số là SỐ DƯ tính từ đầu tới hết ngày @To (23:59:59).
--  * Tiền mặt & ngân hàng (Cash): SUM(ABS(Value)) nhóm THU − SUM(ABS(Value)) nhóm CHI
--      THU: 2041 THU, 2034 THU_BAN_HANG (IsAbstract = 0), 2037 THU_NAP_VI, 2044 THU_HOAN_UNG, 2058 THU_GIU_LUONG, 2042 THU_XUAT_KHO
--      CHI: 2038 CHI_TRA_VI, 2040 CHI_LUONG, 2049 CHI, 2050 CHI_NHAP_KHO, 2052 CHI_TAM_UNG, 2059 CHI_GIU_LUONG
--  * Tồn kho (Stock.ProdCode = Products.DynamicID, IsPending = 0): SUM(Qty) × Products.PriceBase
--      Tài sản        : IsNVL = 1 AND PhacDo = 1
--      Tồn kho SP     : IsNVL = 0 AND IsMoney = 0 AND IsService = 0
--      Tồn kho NVL    : IsNVL = 1 AND PhacDo = 0
--  * Thu NV tạm ứng     : ABS 2052 CHI_TAM_UNG − ABS 2044 THU_HOAN_UNG, theo nhân viên (Cash.ReceiverUserID = Users.ID)
--      có Users.StockID = cơ sở đang chọn; KHÔNG lọc Cash.StockID (ứng / hoàn ở cơ sở nào cũng tính)
--  * Thu công nợ đại lý : phiếu ImportExport Type = 'X', CreateDate < hết @To, Source = cơ sở
--      -> Cash có SourceID = ID phiếu (không lọc Cash.StockID): ABS 2035 GIA_TRI_XUAT_KHO − ABS 2042 THU_XUAT_KHO
--  * Tiền giữ lương NV  : ABS 2058 THU_GIU_LUONG − ABS 2059 CHI_GIU_LUONG
--  * Hàng nhập chưa thanh toán NCC: tương tự với phiếu Type = 'N': ABS 2036 − ABS 2050 CHI_NHAP_KHO
--      Loại chuyển kho nội bộ: phiếu X có Target > 0 · phiếu N có Target = 0 AND TargetCreated = 1
--  * Thu công nợ khách hàng: SUM(Orders.ToPay, Status = 'finish') − ABS(Cash 2034, mọi bản ghi) − ABS(MemberMoney Type = 'THANH_TOAN_DH', SourceID = ID đơn)
--      Tính theo từng đơn (Cash/MemberMoney.SourceID = Orders.ID), CreateDate < hết ngày @To, StockID theo cơ sở của ĐƠN
--      (khách trả nợ ở cơ sở khác vẫn trừ đúng vào đơn gốc)
--  * Tồn thẻ tiền: thẻ MemberMoney Source = Type = 'THE_TIEN', IsPending = 0, CreateDate < hết @To,
--      MoneyEndDate NULL hoặc sau @To, StockID theo cơ sở -> SUM(Value) mọi bản ghi cùng OrderItemMoneyID (CreateDate < hết @To)
--  * Tồn ví: khách có Members.ByStockID thuộc cơ sở -> SUM(Value) MemberMoney của các khách đó
--      (OrderItemMoneyID = 0, IsPending = 0, CreateDate < hết @To, không lọc StockID giao dịch); quét chung với thẻ tiền
--  * Tồn liệu trình: OrderService của đơn thuộc cơ sở (Orders.StockID), Status = '', CreateDate < hết @To,
--      EndDate NULL hoặc sau @To; IsPending = 0, hoặc IsPending = 1 nhưng ngày xóa (LastDoneUpdate) sau @To
--      -> SUM(Cost1 | Cost2 | Cost3 theo CostMerthod = 1 | 2 | 3; khác -> Cost1)
--  * Phân tích tồn kho (SET 3): chỉ SP + NVL; Stock.Source: OrderEnt = xuất bán, ServiceItem = xuất dùng (tiêu hao DV),
--      còn lại (phiếu nhập/xuất kho): Qty > 0 = nhập, Qty < 0 = xuất kho; tồn đầu = trước @From, tồn cuối = tới hết @To
-- Kết quả: SET 1 tổng · SET 2 theo cơ sở · SET 3 phân tích tồn kho theo mã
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
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));   -- hết ngày @To (không lấy)
DECLARE @F datetime = CAST(@From AS datetime);                   -- đầu kỳ (cho bảng phân tích tồn kho)

/* ===== Cash: cộng ABS(Value) theo SysTag, từ đầu tới hết @To ===== */
IF OBJECT_ID('tempdb..#C') IS NOT NULL DROP TABLE #C;
SELECT c.StockID, c.SysTagID, SUM(ABS(CAST(c.Value AS float))) AS V
INTO   #C
FROM   Cash c
WHERE  c.CreateDate < @D
  AND  c.SysTagID IN (2034, 2035, 2036, 2037, 2038, 2040, 2041, 2042, 2044, 2049, 2050, 2052, 2058, 2059)
  AND  (c.SysTagID <> 2034 OR c.IsAbstract = 0)
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
GROUP BY c.StockID, c.SysTagID;

IF OBJECT_ID('tempdb..#CS') IS NOT NULL DROP TABLE #CS;
SELECT StockID,
       SUM(CASE WHEN SysTagID IN (2041, 2034, 2037, 2044, 2058, 2042) THEN V ELSE 0 END)
     - SUM(CASE WHEN SysTagID IN (2038, 2040, 2049, 2050, 2052, 2059) THEN V ELSE 0 END) AS CashEnd,
       SUM(CASE WHEN SysTagID = 2058 THEN V ELSE 0 END) - SUM(CASE WHEN SysTagID = 2059 THEN V ELSE 0 END) AS SalaryHeld
INTO   #CS
FROM   #C
GROUP BY StockID;

/* ===== Công nợ đại lý (phiếu xuất X) / Nợ NCC (phiếu nhập N): theo PHIẾU của cơ sở (ImportExport.Source = StockID),
         rồi lấy mọi bản ghi Cash có SourceID = ID phiếu, CreateDate < hết @To, không lọc Cash.StockID ===== */
IF OBJECT_ID('tempdb..#IE') IS NOT NULL DROP TABLE #IE;
SELECT ie.ID, ie.Source AS StockID, ie.Type
INTO   #IE
FROM   ImportExport ie
WHERE  ie.Type IN ('X', 'N') AND ie.CreateDate < @D
  AND  (@All = 1 OR ie.Source IN (SELECT StockID FROM #S))
  -- Bỏ chuyển kho nội bộ: xuất chuyển (X, Target > 0) · nhập nhận chuyển (N, Target = 0, TargetCreated = 1)
  AND  NOT (ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0)
  AND  NOT (ie.Type = 'N' AND ISNULL(ie.Target, 0) = 0 AND ISNULL(ie.TargetCreated, 0) = 1);
CREATE INDEX IX_IE ON #IE (ID);

IF OBJECT_ID('tempdb..#ID') IS NOT NULL DROP TABLE #ID;
SELECT i.StockID,
       SUM(CASE WHEN i.Type = 'X' AND c.SysTagID = 2035 THEN ABS(CAST(c.Value AS float)) ELSE 0 END)
     - SUM(CASE WHEN i.Type = 'X' AND c.SysTagID = 2042 THEN ABS(CAST(c.Value AS float)) ELSE 0 END) AS AgencyDebt,
       SUM(CASE WHEN i.Type = 'N' AND c.SysTagID = 2036 THEN ABS(CAST(c.Value AS float)) ELSE 0 END)
     - SUM(CASE WHEN i.Type = 'N' AND c.SysTagID = 2050 THEN ABS(CAST(c.Value AS float)) ELSE 0 END) AS SupplierDebt
INTO   #ID
FROM   #IE i
JOIN   Cash c ON c.SourceID = i.ID
WHERE  c.SysTagID IN (2035, 2042, 2036, 2050) AND c.CreateDate < @D
GROUP BY i.StockID;

/* ===== Thu NV tạm ứng: theo NHÂN VIÊN thuộc cơ sở (Users.StockID), không quan tâm cơ sở nào ứng / hoàn ===== */
IF OBJECT_ID('tempdb..#SA') IS NOT NULL DROP TABLE #SA;
SELECT u.StockID,
       SUM(CASE WHEN c.SysTagID = 2052 THEN ABS(CAST(c.Value AS float)) ELSE 0 END)
     - SUM(CASE WHEN c.SysTagID = 2044 THEN ABS(CAST(c.Value AS float)) ELSE 0 END) AS StaffAdvance
INTO   #SA
FROM   Cash c
JOIN   Users u ON u.ID = c.ReceiverUserID
WHERE  c.SysTagID IN (2052, 2044) AND c.CreateDate < @D
  AND  (@All = 1 OR u.StockID IN (SELECT StockID FROM #S))
GROUP BY u.StockID;

/* ===== Công nợ khách hàng: tiền đơn − đã thu (Cash 2034) − đã trừ ví (THANH_TOAN_DH) ===== */
IF OBJECT_ID('tempdb..#DR') IS NOT NULL DROP TABLE #DR;
-- Tính theo từng đơn, quy về cơ sở của ĐƠN (khách có thể trả nợ ở cơ sở khác -> Cash/MemberMoney.StockID khác đơn)
IF OBJECT_ID('tempdb..#OD') IS NOT NULL DROP TABLE #OD;
SELECT o.ID, o.StockID, CAST(o.ToPay AS float) AS ToPay
INTO   #OD
FROM   Orders o
WHERE  o.Status = 'finish' AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S));

-- Gộp tiền đã trả theo đơn 1 lần (hash join, không seek từng đơn)
SELECT d.StockID, SUM(d.ToPay) - SUM(ISNULL(p.V, 0)) AS CustomerDebt
INTO   #DR
FROM   #OD d
LEFT JOIN (
    SELECT SourceID, SUM(V) AS V
    FROM (
        SELECT x.SourceID, ABS(CAST(x.Value AS float)) AS V FROM Cash x
        WHERE  x.SysTagID = 2034 AND x.CreateDate < @D AND x.SourceID > 0
        UNION ALL
        SELECT x.SourceID, ABS(CAST(x.Value AS float)) FROM MemberMoney x
        WHERE  x.Type = 'THANH_TOAN_DH' AND x.CreateDate < @D AND x.SourceID > 0
    ) u
    GROUP BY SourceID
) p ON p.SourceID = d.ID
GROUP BY d.StockID;

/* ===== Tồn thẻ tiền: thẻ mua trước B còn hiệu lực -> SUM(Value) mọi bản ghi cùng OrderItemMoneyID (tới hết B) ===== */
IF OBJECT_ID('tempdb..#TT') IS NOT NULL DROP TABLE #TT;
SELECT c.OrderItemMoneyID, MIN(c.StockID) AS StockID
INTO   #TT
FROM   MemberMoney c
WHERE  c.Source = 'THE_TIEN' AND c.Type = 'THE_TIEN' AND c.IsPending = 0
  AND  c.OrderItemMoneyID > 0
  AND  c.CreateDate < @D
  AND  (c.MoneyEndDate IS NULL OR c.MoneyEndDate >= @D)
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
GROUP BY c.OrderItemMoneyID;

CREATE CLUSTERED INDEX IX_TT ON #TT (OrderItemMoneyID);

/* ===== Tồn ví: khách thuộc cơ sở (Members.ByStockID) -> SUM(Value) bản ghi ví (OrderItemMoneyID = 0),
   IsPending = 0, tới hết B, không lọc cơ sở giao dịch ===== */
IF OBJECT_ID('tempdb..#MB') IS NOT NULL DROP TABLE #MB;
SELECT m.ID, ISNULL(m.ByStockID, 0) AS StockID
INTO   #MB
FROM   Members m
WHERE  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_MB ON #MB (ID);

-- Gộp thẻ tiền + ví: 1 lượt quét MemberMoney
IF OBJECT_ID('tempdb..#CB') IS NOT NULL DROP TABLE #CB;
SELECT StockID, SUM(Card) AS CardBalance, SUM(Wallet) AS WalletBalance
INTO   #CB
FROM (
    SELECT t.StockID, CAST(x.Value AS float) AS Card, 0.0 AS Wallet
    FROM   MemberMoney x
    JOIN   #TT t ON t.OrderItemMoneyID = x.OrderItemMoneyID
    WHERE  x.CreateDate < @D
    UNION ALL
    SELECT mb.StockID, 0.0, CAST(x.Value AS float)
    FROM   MemberMoney x
    JOIN   #MB mb ON mb.ID = x.MemberID
    WHERE  x.CreateDate < @D AND x.IsPending = 0 AND ISNULL(x.OrderItemMoneyID, 0) = 0
) u
GROUP BY StockID
OPTION (RECOMPILE);

/* ===== Tồn liệu trình: buổi DV chưa dùng của đơn thuộc cơ sở, tạo trước B, còn hạn sau B ===== */
IF OBJECT_ID('tempdb..#PK') IS NOT NULL DROP TABLE #PK;
SELECT ord.StockID,
       SUM(CASE os.CostMerthod WHEN 2 THEN ISNULL(os.Cost2, 0) WHEN 3 THEN ISNULL(os.Cost3, 0)
                               ELSE ISNULL(os.Cost1, 0) END) AS PackageBalance
INTO   #PK
FROM   OrderService os
JOIN   Orders ord ON ord.ID = os.OrderID
WHERE  ISNULL(os.Status, '') = ''
  AND  os.CreateDate < @D
  AND  (os.EndDate IS NULL OR os.EndDate >= @D)
  AND  (@All = 1 OR ord.StockID IN (SELECT StockID FROM #S))
  AND  (os.IsPending = 0                                                       -- chưa xóa
        OR (os.IsPending = 1 AND os.LastDoneUpdate >= @D))  -- LastDoneUpdate = thời gian xóa; xóa sau B: vẫn tính
GROUP BY ord.StockID;

/* ===== Tồn kho theo nhóm sản phẩm: SUM(Qty) tới hết @To × PriceBase ===== */
IF OBJECT_ID('tempdb..#P') IS NOT NULL DROP TABLE #P;
SELECT p.DynamicID, CAST(ISNULL(p.PriceBase, 0) AS float) AS PriceBase,
       CASE WHEN p.IsNVL = 1 AND p.PhacDo = 1 THEN 'asset'
            WHEN p.IsNVL = 1 AND ISNULL(p.PhacDo, 0) = 0 THEN 'nvl'
            WHEN ISNULL(p.IsNVL, 0) = 0 AND ISNULL(p.IsMoney, 0) = 0 AND ISNULL(p.IsService, 0) = 0 THEN 'prod' END AS Grp
INTO   #P
FROM   Products p
WHERE  ISNULL(p.DynamicID, '') <> '';
DELETE FROM #P WHERE Grp IS NULL;

-- Biến động theo cơ sở + mã: tồn đầu (trước @F), nhập / xuất bán / xuất dùng / xuất kho trong kỳ, tồn cuối (tới hết @To)
-- Gộp Stock theo cơ sở + mã trước (1 lượt quét), rồi mới nối Products
IF OBJECT_ID('tempdb..#SG') IS NOT NULL DROP TABLE #SG;
SELECT s.StockID, s.ProdCode,
       SUM(CASE WHEN s.CreateDate < @F THEN s.Qty ELSE 0 END) AS QOpen,
       SUM(CASE WHEN s.CreateDate >= @F AND s.Source IS NULL OR s.CreateDate >= @F AND s.Source NOT IN ('OrderEnt', 'ServiceItem')
                THEN CASE WHEN s.Qty > 0 THEN s.Qty ELSE 0 END ELSE 0 END) AS QIn,
       SUM(CASE WHEN s.CreateDate >= @F AND s.Source = 'OrderEnt' THEN -s.Qty ELSE 0 END) AS QSell,
       SUM(CASE WHEN s.CreateDate >= @F AND s.Source = 'ServiceItem' THEN -s.Qty ELSE 0 END) AS QUse,
       SUM(CASE WHEN s.CreateDate >= @F AND s.Source IS NULL OR s.CreateDate >= @F AND s.Source NOT IN ('OrderEnt', 'ServiceItem')
                THEN CASE WHEN s.Qty < 0 THEN -s.Qty ELSE 0 END ELSE 0 END) AS QOut,
       SUM(s.Qty) AS QEnd
INTO   #SG
FROM   Stock s
WHERE  s.IsPending = 0 AND s.CreateDate < @D
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.StockID, s.ProdCode
OPTION (RECOMPILE);

IF OBJECT_ID('tempdb..#KM') IS NOT NULL DROP TABLE #KM;
SELECT g.StockID, p.DynamicID, p.Grp, p.PriceBase,
       g.QOpen, g.QIn, g.QSell, g.QUse, g.QOut, g.QEnd
INTO   #KM
FROM   #SG g
JOIN   #P p ON p.DynamicID = g.ProdCode;

IF OBJECT_ID('tempdb..#K') IS NOT NULL DROP TABLE #K;
SELECT StockID, Grp, QEnd * PriceBase AS V INTO #K FROM #KM;

IF OBJECT_ID('tempdb..#KS') IS NOT NULL DROP TABLE #KS;
SELECT StockID,
       SUM(CASE WHEN Grp = 'asset' THEN V ELSE 0 END) AS FixedAssets,
       SUM(CASE WHEN Grp = 'prod' THEN V ELSE 0 END) AS ProductStock,
       SUM(CASE WHEN Grp = 'nvl' THEN V ELSE 0 END) AS MaterialStock
INTO   #KS
FROM   #K
GROUP BY StockID;

/* ===== Gộp theo cơ sở ===== */
IF OBJECT_ID('tempdb..#R') IS NOT NULL DROP TABLE #R;
SELECT x.StockID,
       ISNULL(c.CashEnd, 0) AS CashEnd, ISNULL(k.FixedAssets, 0) AS FixedAssets,
       ISNULL(k.ProductStock, 0) AS ProductStock, ISNULL(k.MaterialStock, 0) AS MaterialStock,
       ISNULL(a.StaffAdvance, 0) AS StaffAdvance, ISNULL(e.AgencyDebt, 0) AS AgencyDebt,
       ISNULL(c.SalaryHeld, 0) AS SalaryHeld, ISNULL(e.SupplierDebt, 0) AS SupplierDebt,
       ISNULL(d.CustomerDebt, 0) AS CustomerDebt, ISNULL(b.CardBalance, 0) AS CardBalance,
       ISNULL(pk.PackageBalance, 0) AS PackageBalance, ISNULL(b.WalletBalance, 0) AS WalletBalance
INTO   #R
FROM   (SELECT StockID FROM #CS UNION SELECT StockID FROM #KS UNION SELECT StockID FROM #DR
        UNION SELECT StockID FROM #CB UNION SELECT StockID FROM #SA UNION SELECT StockID FROM #ID
        UNION SELECT StockID FROM #PK) x
LEFT JOIN #PK pk ON pk.StockID = x.StockID
LEFT JOIN #CS c ON c.StockID = x.StockID
LEFT JOIN #ID e ON e.StockID = x.StockID
LEFT JOIN #SA a ON a.StockID = x.StockID
LEFT JOIN #KS k ON k.StockID = x.StockID
LEFT JOIN #DR d ON d.StockID = x.StockID
LEFT JOIN #CB b ON b.StockID = x.StockID;

-- SET 1: tổng
SELECT ISNULL(SUM(CashEnd), 0) AS CashEnd, ISNULL(SUM(FixedAssets), 0) AS FixedAssets,
       ISNULL(SUM(ProductStock), 0) AS ProductStock, ISNULL(SUM(MaterialStock), 0) AS MaterialStock,
       ISNULL(SUM(StaffAdvance), 0) AS StaffAdvance, ISNULL(SUM(AgencyDebt), 0) AS AgencyDebt,
       ISNULL(SUM(SalaryHeld), 0) AS SalaryHeld, ISNULL(SUM(SupplierDebt), 0) AS SupplierDebt,
       ISNULL(SUM(CustomerDebt), 0) AS CustomerDebt, ISNULL(SUM(CardBalance), 0) AS CardBalance,
       ISNULL(SUM(PackageBalance), 0) AS PackageBalance, ISNULL(SUM(WalletBalance), 0) AS WalletBalance
FROM   #R;

-- SET 2: theo cơ sở
SELECT r.* FROM #R r ORDER BY r.StockID;

-- SET 3: Phân tích tồn kho (chỉ Sản phẩm + NVL), gộp các cơ sở đã chọn, bỏ mã không phát sinh
SELECT k.DynamicID AS Code, MAX(pr.Title) AS Title, k.Grp,
       SUM(k.QOpen) AS QOpen, SUM(k.QIn) AS QIn, SUM(k.QSell) AS QSell, SUM(k.QUse) AS QUse,
       SUM(k.QOut) AS QOut, SUM(k.QEnd) AS QEnd, MAX(k.PriceBase) AS PriceBase,
       SUM(k.QEnd) * MAX(k.PriceBase) AS Value
FROM   #KM k
LEFT JOIN Products pr ON pr.DynamicID = k.DynamicID
WHERE  k.Grp IN ('prod', 'nvl')
GROUP BY k.DynamicID, k.Grp
HAVING ROUND(SUM(k.QEnd), 4) <> 0 OR SUM(k.QIn) <> 0 OR SUM(k.QSell) <> 0 OR SUM(k.QUse) <> 0 OR SUM(k.QOut) <> 0
ORDER BY Value DESC;
