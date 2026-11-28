/* dQuery: KH_TQ_XuHuong — Báo cáo Khách hàng / Tổng quan khách hàng.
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

DECLARE @M0 datetime = DATEADD(month, -11, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- đầu tháng cách 11 tháng
DECLARE @W1 datetime = @M0;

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

-- Lưới 12 tháng
;WITH M AS (
    SELECT 0 AS i, @M0 AS MS
    UNION ALL SELECT i + 1, DATEADD(month, 1, MS) FROM M WHERE i < 11
)
SELECT FORMAT(M.MS, 'yyyy-MM') AS Month,
       NewCustomers       = (SELECT COUNT(*) FROM #First f WHERE f.FirstDt >= M.MS AND f.FirstDt < DATEADD(month, 1, M.MS)),
       ActiveCustomers    = (SELECT COUNT(DISTINCT a.MemberID) FROM #Act a WHERE a.Dt >= M.MS AND a.Dt < DATEADD(month, 1, M.MS)),
       Revenue            = (SELECT ISNULL(SUM(a.Amt), 0) FROM #Act a WHERE a.K = 'O' AND a.Dt >= M.MS AND a.Dt < DATEADD(month, 1, M.MS))
FROM M ORDER BY M.MS;

-- Nguồn khách của khách hoạt động trong kỳ
SELECT ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định') AS Name, COUNT(*) AS Value
FROM   #Active a JOIN Members m ON m.ID = a.MemberID
GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định')
ORDER BY Value DESC;
