/* dQuery: KH_TQ_TongQuan — Báo cáo Khách hàng / Tổng quan khách hàng.
   Sinh tự động từ build.cjs, đừng sửa tay. Tham số: @StockIDs ('1,2' hoặc '' = tất cả), @From, @To (yyyy-MM-dd). */
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-17';

/* ===== Cơ sở & kỳ báo cáo ===== */
IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @F datetime = CAST(@From AS datetime);              -- đầu kỳ
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime)); -- hết ngày @To (không lấy)
DECLARE @Len int = DATEDIFF(day, @From, @To) + 1;            -- số ngày của kỳ
DECLARE @PF datetime = DATEADD(day, -@Len, @F);             -- đầu kỳ trước (kỳ trước = [@PF, @F))
DECLARE @Now datetime = GETDATE();

-- Cửa sổ hoạt động: đủ cho kỳ này, kỳ trước, kỳ trước nữa (giữ chân) và 180 ngày (rời bỏ)
DECLARE @W1 datetime = CASE WHEN DATEADD(day, -2 * @Len, @F) < DATEADD(day, -180, @F)
                            THEN DATEADD(day, -2 * @Len, @F) ELSE DATEADD(day, -180, @F) END;
DECLARE @PPF datetime = DATEADD(day, -2 * @Len, @F);
DECLARE @RoutineMin int = 2 * CEILING(@Len / 30.0); -- >= 2 buổi dịch vụ / 30 ngày

/* ===== Hoạt động khách (đơn hoàn thành, buổi dịch vụ đã làm, check-in) ===== */
IF OBJECT_ID('tempdb..#Act') IS NOT NULL DROP TABLE #Act;
SELECT o.SenderID AS MemberID, o.StockID, o.CreateDate AS Dt, CAST('O' AS char(1)) AS K,
       CAST(ISNULL(o.ToPay, 0) AS float) AS Amt, o.ID AS RefID
INTO   #Act
FROM   Orders o
WHERE  o.Status = 'finish' AND o.SenderID > 0
  AND  o.CreateDate >= @W1 AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT s.MemberID, s.StockID, s.BookDate, 'S', 0, s.ID
FROM   OrderService s
WHERE  s.Status = 'done' AND ISNULL(s.IsPending, 0) = 0 AND s.MemberID > 0
  AND  s.BookDate >= @W1 AND s.BookDate < @D
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT c.MemberID, c.StockID, c.CreateDate, 'C', 0, c.ID
FROM   MemberCheckin c
WHERE  c.MemberID > 0
  AND  c.CreateDate >= @W1 AND c.CreateDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S));
CREATE INDEX IX_Act ON #Act (MemberID, Dt) INCLUDE (K, Amt, StockID);

/* ===== Đơn hoàn thành đầu tiên của khách ===== */
IF OBJECT_ID('tempdb..#First') IS NOT NULL DROP TABLE #First;
SELECT MemberID, Dt AS FirstDt, StockID AS FirstStock
INTO   #First
FROM (
    SELECT o.SenderID AS MemberID, o.CreateDate AS Dt, o.StockID,
           ROW_NUMBER() OVER (PARTITION BY o.SenderID ORDER BY o.CreateDate, o.ID) AS rn
    FROM   Orders o
    WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
) x
WHERE rn = 1 AND (@All = 1 OR StockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_First ON #First (MemberID);

/* ===== Số dư hiện tại của khách (Members.Present) ===== */
IF OBJECT_ID('tempdb..#Pre') IS NOT NULL DROP TABLE #Pre;
SELECT m.ID AS MemberID,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.no') AS float), 0)                AS No,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.nap_vi') AS float), 0)            AS Vi,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.the_tien_kha_dung') AS float), 0) AS TheTien,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.da_chi_tieu') AS float), 0)       AS DaChiTieu
INTO   #Pre
FROM   Members m
WHERE  ISJSON(m.Present) = 1
  AND  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_Pre ON #Pre (MemberID);

/* ===== Tập khách trong kỳ & kỳ trước ===== */
-- Khách hoạt động: có đơn hoàn thành / làm dịch vụ / check-in tại cơ sở
IF OBJECT_ID('tempdb..#Active') IS NOT NULL DROP TABLE #Active;
SELECT MemberID,
       SUM(CASE WHEN K = 'O' THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' THEN 1 ELSE 0 END)   AS Orders,
       SUM(CASE WHEN K = 'S' THEN 1 ELSE 0 END)   AS Svc,
       COUNT(DISTINCT CAST(Dt AS date))           AS Visits
INTO   #Active FROM #Act WHERE Dt >= @F AND Dt < @D GROUP BY MemberID;
CREATE CLUSTERED INDEX IX_Active ON #Active (MemberID);

IF OBJECT_ID('tempdb..#ActivePrev') IS NOT NULL DROP TABLE #ActivePrev;
SELECT MemberID,
       SUM(CASE WHEN K = 'O' THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' THEN 1 ELSE 0 END)   AS Orders,
       SUM(CASE WHEN K = 'S' THEN 1 ELSE 0 END)   AS Svc,
       COUNT(DISTINCT CAST(Dt AS date))           AS Visits
INTO   #ActivePrev FROM #Act WHERE Dt >= @PF AND Dt < @F GROUP BY MemberID;
CREATE CLUSTERED INDEX IX_ActivePrev ON #ActivePrev (MemberID);

IF OBJECT_ID('tempdb..#ActivePP') IS NOT NULL DROP TABLE #ActivePP;
SELECT DISTINCT MemberID INTO #ActivePP FROM #Act WHERE Dt >= @PPF AND Dt < @PF;

-- Lần hoạt động cuối (tại cơ sở) tính đến cuối kỳ / cuối kỳ trước
IF OBJECT_ID('tempdb..#Last') IS NOT NULL DROP TABLE #Last;
SELECT MemberID, MAX(Dt) AS LastDt, MAX(CASE WHEN Dt < @F THEN Dt END) AS LastPrev
INTO   #Last FROM #Act GROUP BY MemberID;

-- App: khách đã đăng nhập app (AppHistory) — khách thuộc cơ sở
IF OBJECT_ID('tempdb..#App') IS NOT NULL DROP TABLE #App;
SELECT h.AccID AS MemberID, MIN(h.CreateDate) AS FirstApp INTO #App
FROM   AppHistory h JOIN Members m ON m.ID = h.AccID
WHERE  h.AccType = 'M' AND h.CreateDate < @D
  AND  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
GROUP BY h.AccID;

-- Đơn / lịch khách tự tạo trên App (UserID = 0)
IF OBJECT_ID('tempdb..#AppConv') IS NOT NULL DROP TABLE #AppConv;
SELECT o.SenderID AS MemberID, o.CreateDate AS Dt INTO #AppConv
FROM   Orders o
WHERE  ISNULL(o.UserID, 0) = 0 AND o.SenderID > 0 AND o.Status <> 'cancel'
  AND  o.CreateDate >= @PF AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT b.MemberID, b.CreateDate FROM MemberBook b
WHERE  ISNULL(b.UserID, 0) = 0 AND b.MemberID > 0
  AND  b.CreateDate >= @PF AND b.CreateDate < @D
  AND  (@All = 1 OR b.StockID IN (SELECT StockID FROM #S));

SELECT
  TotalUnique     = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))),
  TotalUniquePrev = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate < @F AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))),
  NewCount        = (SELECT COUNT(*) FROM #First WHERE FirstDt >= @F AND FirstDt < @D),
  NewPrev         = (SELECT COUNT(*) FROM #First WHERE FirstDt >= @PF AND FirstDt < @F),
  Active          = (SELECT COUNT(*) FROM #Active),
  ActivePrev      = (SELECT COUNT(*) FROM #ActivePrev),
  Retained        = (SELECT COUNT(*) FROM #ActivePrev p WHERE EXISTS (SELECT 1 FROM #Active a WHERE a.MemberID = p.MemberID)),
  RetainedPrev    = (SELECT COUNT(*) FROM #ActivePP p WHERE EXISTS (SELECT 1 FROM #ActivePrev a WHERE a.MemberID = p.MemberID)),
  ActivePP        = (SELECT COUNT(*) FROM #ActivePP),
  Revenue         = (SELECT ISNULL(SUM(Rev), 0) FROM #Active),
  RevenuePrev     = (SELECT ISNULL(SUM(Rev), 0) FROM #ActivePrev),
  Buyers          = (SELECT COUNT(*) FROM #Active WHERE Orders > 0),
  BuyersPrev      = (SELECT COUNT(*) FROM #ActivePrev WHERE Orders > 0),
  OrderCount      = (SELECT ISNULL(SUM(Orders), 0) FROM #Active),
  OrderCountPrev  = (SELECT ISNULL(SUM(Orders), 0) FROM #ActivePrev),
  AppUsers        = (SELECT COUNT(*) FROM #App),
  AppUsersPrev    = (SELECT COUNT(*) FROM #App WHERE FirstApp < @F),
  Churn           = (SELECT COUNT(*) FROM #Last WHERE LastDt >= DATEADD(day, -180, @D) AND LastDt < DATEADD(day, -60, @D)),
  ChurnPrev       = (SELECT COUNT(*) FROM #Last WHERE LastPrev >= DATEADD(day, -180, @F) AND LastPrev < DATEADD(day, -60, @F)),
  Visits          = (SELECT ISNULL(SUM(Visits), 0) FROM #Active),
  VisitsPrev      = (SELECT ISNULL(SUM(Visits), 0) FROM #ActivePrev),
  WalletCustomers = (SELECT COUNT(*) FROM #Pre WHERE Vi + TheTien > 0),
  WalletBalance   = (SELECT ISNULL(SUM(Vi + TheTien), 0) FROM #Pre WHERE Vi + TheTien > 0),
  Routine         = (SELECT COUNT(*) FROM #Active WHERE Svc >= @RoutineMin),
  RoutinePrev     = (SELECT COUNT(*) FROM #ActivePrev WHERE Svc >= @RoutineMin),
  RoutineMin      = @RoutineMin,
  AppConversions  = (SELECT COUNT(*) FROM #AppConv WHERE Dt >= @F),
  AppConvPrev     = (SELECT COUNT(*) FROM #AppConv WHERE Dt < @F),
  Days            = @Len;
