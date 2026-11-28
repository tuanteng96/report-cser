/* dQuery: KH_TQ_SoSanh — Báo cáo Khách hàng / Tổng quan khách hàng.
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

DECLARE @W1 datetime = @PF;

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

IF OBJECT_ID('tempdb..#SA') IS NOT NULL DROP TABLE #SA;
SELECT StockID, MemberID,
       SUM(CASE WHEN K = 'O' AND Dt >= @F THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' AND Dt >= @F THEN 1 ELSE 0 END)   AS Orders,
       MAX(CASE WHEN Dt >= @F THEN 1 ELSE 0 END)               AS Cur,
       MAX(CASE WHEN Dt < @F THEN 1 ELSE 0 END)                AS Prev
INTO   #SA FROM #Act GROUP BY StockID, MemberID;

IF OBJECT_ID('tempdb..#App') IS NOT NULL DROP TABLE #App;
SELECT DISTINCT h.AccID AS MemberID INTO #App FROM AppHistory h WHERE h.AccType = 'M' AND h.CreateDate < @D;

SELECT x.StockID,
       Active      = SUM(x.Cur),
       NewCount    = (SELECT COUNT(*) FROM #First f WHERE f.FirstStock = x.StockID AND f.FirstDt >= @F AND f.FirstDt < @D),
       Revenue     = SUM(x.Rev),
       Orders      = SUM(x.Orders),
       ActivePrev  = SUM(x.Prev),
       Retained    = SUM(CASE WHEN x.Prev = 1 AND x.Cur = 1 THEN 1 ELSE 0 END),
       TotalUnique = (SELECT COUNT(*) FROM Members m WHERE m.ByStockID = x.StockID AND m.CreateDate < @D),
       AppUsers    = (SELECT COUNT(*) FROM Members m JOIN #App p ON p.MemberID = m.ID WHERE m.ByStockID = x.StockID AND m.CreateDate < @D)
FROM   #SA x
GROUP BY x.StockID
ORDER BY SUM(x.Rev) DESC;
