/* dQuery: KH_TQ_GiuChan — Báo cáo Khách hàng / Tổng quan khách hàng.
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

DECLARE @C0 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- tháng cohort đầu
DECLARE @W1 datetime = CASE WHEN DATEADD(day, -90, @F) < @C0 THEN DATEADD(day, -90, @F) ELSE @C0 END;
DECLARE @W60 datetime = DATEADD(day, -60, @D);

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

/* ===== Buổi dịch vụ còn lại (chưa dùng, còn hạn) ===== */
IF OBJECT_ID('tempdb..#Rem') IS NOT NULL DROP TABLE #Rem;
SELECT s.MemberID, s.OrderItemID, COUNT(*) AS Buoi, SUM(CAST(ISNULL(s.Cost, 0) AS float)) AS GiaTri,
       MIN(s.EndDate) AS HetHan
INTO   #Rem
FROM   OrderService s
WHERE  ISNULL(s.Status, '') = '' AND ISNULL(s.IsPending, 0) = 0 AND s.MemberID > 0
  AND  ISNULL(s.IsWarrant, 0) = 0 AND ISNULL(s.IsAddFee, 0) = 0
  AND  (s.EndDate IS NULL OR s.EndDate >= @Now)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.MemberID, s.OrderItemID;

-- Tỷ lệ quay lại N ngày: nhóm khách có đơn đầu trong [@F - N, @D - N) (đủ N ngày theo dõi)
SELECT N.N AS Days,
       Cohort   = (SELECT COUNT(*) FROM #First f WHERE f.FirstDt >= DATEADD(day, -N.N, @F) AND f.FirstDt < DATEADD(day, -N.N, @D)),
       Returned = (SELECT COUNT(*) FROM #First f
                   WHERE f.FirstDt >= DATEADD(day, -N.N, @F) AND f.FirstDt < DATEADD(day, -N.N, @D)
                     AND EXISTS (SELECT 1 FROM #Act a WHERE a.MemberID = f.MemberID
                                  AND a.Dt >= DATEADD(day, 1, CAST(CAST(f.FirstDt AS date) AS datetime))
                                  AND a.Dt < DATEADD(day, N.N, f.FirstDt)))
FROM (VALUES (30), (60), (90)) N(N);

-- Cohort: khách có đơn đầu trong tháng m0, % có hoạt động ở tháng m0 + k
;WITH C AS (
    SELECT f.MemberID, DATEFROMPARTS(YEAR(f.FirstDt), MONTH(f.FirstDt), 1) AS M0
    FROM   #First f WHERE f.FirstDt >= @C0 AND f.FirstDt < @D
), A AS (
    SELECT DISTINCT a.MemberID, DATEFROMPARTS(YEAR(a.Dt), MONTH(a.Dt), 1) AS MA FROM #Act a WHERE a.Dt >= @C0
)
SELECT FORMAT(C.M0, 'yyyy-MM') AS Month, DATEDIFF(month, C.M0, A.MA) AS K, COUNT(DISTINCT C.MemberID) AS N
FROM   C JOIN A ON A.MemberID = C.MemberID AND A.MA >= C.M0
GROUP BY C.M0, DATEDIFF(month, C.M0, A.MA)
UNION ALL
SELECT FORMAT(M0, 'yyyy-MM'), -1, COUNT(*) FROM C GROUP BY M0   -- K = -1: quy mô cohort
ORDER BY 1, 2;

-- Thẻ & công nợ (số dư hiện tại)
IF OBJECT_ID('tempdb..#Recent') IS NOT NULL DROP TABLE #Recent;
SELECT DISTINCT MemberID INTO #Recent FROM #Act WHERE Dt >= @W60;

IF OBJECT_ID('tempdb..#Forgot') IS NOT NULL DROP TABLE #Forgot;
SELECT MemberID, SUM(V) AS V INTO #Forgot FROM (
    SELECT MemberID, GiaTri AS V FROM #Rem
    UNION ALL SELECT MemberID, TheTien FROM #Pre WHERE TheTien > 0
) x WHERE NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = x.MemberID)
GROUP BY MemberID;

SELECT
  ForgottenCards      = (SELECT COUNT(*) FROM #Forgot),
  ForgottenCardsValue = (SELECT ISNULL(SUM(V), 0) FROM #Forgot),
  ExpiringCards       = (SELECT COUNT(DISTINCT MemberID) FROM #Rem WHERE Buoi <= 2 OR HetHan < DATEADD(day, 30, @Now)),
  LockedDebtUsers     = (SELECT COUNT(*) FROM #Pre p WHERE p.No > 0 AND NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = p.MemberID)),
  LockedDebtValue     = (SELECT ISNULL(SUM(No), 0) FROM #Pre p WHERE p.No > 0 AND NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = p.MemberID)),
  DebtUsers           = (SELECT COUNT(*) FROM #Pre WHERE No > 0),
  DebtValue           = (SELECT ISNULL(SUM(No), 0) FROM #Pre WHERE No > 0);
