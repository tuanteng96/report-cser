/* dQuery: KH_TQ_RFM — Báo cáo Khách hàng / Tổng quan khách hàng.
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

DECLARE @W1 datetime = DATEADD(day, -365, @D);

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

IF OBJECT_ID('tempdb..#R') IS NOT NULL DROP TABLE #R;
SELECT MemberID, DATEDIFF(day, MAX(Dt), @D) AS Rec, COUNT(*) AS Freq, SUM(Amt) AS Mon
INTO   #R FROM #Act WHERE K = 'O' GROUP BY MemberID;

IF OBJECT_ID('tempdb..#RS') IS NOT NULL DROP TABLE #RS;
SELECT MemberID, Rec, Freq, Mon,
       6 - NTILE(5) OVER (ORDER BY Rec, MemberID) AS R,  -- gần đây hơn = điểm cao
       NTILE(5) OVER (ORDER BY Freq, Mon, MemberID) AS F,
       NTILE(5) OVER (ORDER BY Mon, MemberID) AS M
INTO   #RS FROM #R;

IF OBJECT_ID('tempdb..#Seg') IS NOT NULL DROP TABLE #Seg;
SELECT MemberID, Rec, Freq, Mon, R, F, M,
       CASE WHEN R >= 4 AND F >= 4 THEN 'CHAMPIONS'
            WHEN R >= 3 AND F >= 3 THEN 'LOYAL'
            WHEN R >= 4 AND Freq = 1 THEN 'NEW'
            WHEN R >= 3 THEN 'POTENTIAL'
            WHEN R <= 2 AND F >= 3 THEN 'AT_RISK'
            ELSE 'HIBERNATING' END AS Seg
INTO   #Seg FROM #RS;

SELECT Seg, COUNT(*) AS Count, SUM(Mon) AS Revenue, AVG(Mon) AS AvgSpend,
       AVG(CAST(Freq AS float)) AS AvgFreq, AVG(CAST(Rec AS float)) AS AvgRecency
FROM   #Seg GROUP BY Seg;
