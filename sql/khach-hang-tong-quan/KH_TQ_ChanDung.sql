/* dQuery: KH_TQ_ChanDung — Báo cáo Khách hàng / Tổng quan khách hàng.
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

/* ===== Hạng thành viên hiện tại ===== */
IF OBJECT_ID('tempdb..#Tier') IS NOT NULL DROP TABLE #Tier;
SELECT MemberID, Title INTO #Tier
FROM (
    SELECT g.MemberID, mg.Title, mg.Point,
           ROW_NUMBER() OVER (PARTITION BY g.MemberID ORDER BY g.ID DESC) AS rn
    FROM   MemberInGroup g JOIN MemberGroups mg ON mg.ID = g.MemberGroupID
) x WHERE rn = 1;
CREATE CLUSTERED INDEX IX_Tier ON #Tier (MemberID);

IF OBJECT_ID('tempdb..#Dim') IS NOT NULL DROP TABLE #Dim;
SELECT a.MemberID, a.Rev, a.Orders,
       CASE m.Gender WHEN 0 THEN N'Nữ' WHEN 1 THEN N'Nam' ELSE N'Chưa nhập' END AS Gender,
       CASE WHEN m.BirthDate IS NULL OR YEAR(m.BirthDate) < 1900 THEN N'Chưa nhập'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 18 THEN N'<18'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 25 THEN N'18-24'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 35 THEN N'25-34'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 45 THEN N'35-44'
            ELSE N'45+' END AS Age,
       ISNULL(t.Title, N'Chưa phân hạng') AS Tier,
       ISNULL(NULLIF(LTRIM(RTRIM(m.Jobs)), ''), N'Chưa nhập') AS Job,
       ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định') AS Source
INTO   #Dim
FROM   #Active a JOIN Members m ON m.ID = a.MemberID
LEFT JOIN #Tier t ON t.MemberID = a.MemberID;

SELECT 'GENDER' AS Dim, Gender AS Name, COUNT(*) AS Value FROM #Dim GROUP BY Gender
UNION ALL SELECT 'AGE', Age, COUNT(*) FROM #Dim GROUP BY Age
UNION ALL SELECT 'TIER', Tier, COUNT(*) FROM #Dim GROUP BY Tier
UNION ALL SELECT 'JOB', Job, COUNT(*) FROM #Dim GROUP BY Job
UNION ALL SELECT 'SOURCE', Source, COUNT(*) FROM #Dim GROUP BY Source;

-- Chi tiết theo hạng: số khách, doanh số, số đơn
SELECT Tier AS Name, COUNT(*) AS Customers, SUM(Rev) AS Revenue, SUM(Orders) AS Orders,
       SUM(CASE WHEN Orders > 0 THEN 1 ELSE 0 END) AS Buyers
FROM   #Dim GROUP BY Tier ORDER BY SUM(Rev) DESC;
