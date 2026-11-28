-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Lợi nhuận dịch vụ"
-- API: POST /api/v3/r23/tai-chinh/loi-nhuan-dich-vu   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- Buổi dịch vụ = OrderService: Status = 'done', IsAddFee = 0, BookDate trong kỳ, StockID theo cơ sở đã chọn
--   Doanh thu buổi = Cost1 / Cost2 / Cost3 theo CostMerthod = 1 / 2 / 3 · Giá vốn vật tư = CostBase · Lượt = số dòng
-- Phụ phí: cũng là bản ghi OrderService (Status rỗng, CreateDate không cập nhật) -> KHÔNG lọc theo trạng thái/ngày,
--   chỉ lấy qua OrderServiceFee.OrderServiceMainID = ID buổi chính (đã lọc ở trên) -> OrderServiceFeeID = ID bản ghi phụ phí.
--   Phụ phí tính theo ngày + cơ sở của buổi chính; cộng vào doanh thu / giá vốn, không cộng vào lượt thực hiện.
-- Liệu trình / Dịch vụ lẻ: dòng đơn (OrderItemID) có > 1 buổi = liệu trình, 1 buổi = dịch vụ lẻ.
-- Kết quả: SET 1 = tổng kỳ này + kỳ trước · SET 2 = theo dịch vụ (kỳ này) · SET 3 = theo cơ sở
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
DECLARE @F datetime = CAST(@From AS datetime);               -- đầu kỳ
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime)); -- hết ngày @To (không lấy)
DECLARE @Len int = DATEDIFF(day, @From, @To) + 1;             -- số ngày của kỳ
DECLARE @PF datetime = DATEADD(day, -@Len, @F);               -- đầu kỳ trước

-- Buổi dịch vụ chính (kỳ này + kỳ trước)
IF OBJECT_ID('tempdb..#M') IS NOT NULL DROP TABLE #M;
SELECT s.ID, s.StockID, s.ProdServiceID, s.OrderItemID,
       CASE WHEN s.BookDate >= @F THEN 1 ELSE 0 END AS Cur,
       CAST(CASE s.CostMerthod WHEN 1 THEN ISNULL(s.Cost1, 0)
                               WHEN 2 THEN ISNULL(s.Cost2, 0)
                               WHEN 3 THEN ISNULL(s.Cost3, 0) ELSE 0 END AS float) AS Rev,
       CAST(ISNULL(s.CostBase, 0) AS float) AS Cogs
INTO   #M
FROM   OrderService s
WHERE  s.Status = 'done'
  AND  ISNULL(s.IsAddFee, 0) = 0
  AND  s.BookDate >= @PF AND s.BookDate < @D
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_M ON #M (ID);

-- Phụ phí gắn với từng buổi chính (truy vấn hoàn toàn qua ID)
IF OBJECT_ID('tempdb..#Fee') IS NOT NULL DROP TABLE #Fee;
SELECT m.ID AS MainID, m.StockID, m.Cur, x.ProdServiceID, x.ID AS FeeOsID,
       ISNULL(NULLIF(x.Title, ''), N'Phụ phí') AS Title,
       CAST(CASE x.CostMerthod WHEN 1 THEN ISNULL(x.Cost1, 0)
                               WHEN 2 THEN ISNULL(x.Cost2, 0)
                               WHEN 3 THEN ISNULL(x.Cost3, 0) ELSE 0 END AS float) AS Rev,
       CAST(ISNULL(x.CostBase, 0) AS float) AS Cogs
INTO   #Fee
FROM   #M m
JOIN   OrderServiceFee f ON f.OrderServiceMainID = m.ID
JOIN   OrderService x    ON x.ID = f.OrderServiceFeeID;

-- Số buổi của mỗi dòng đơn (để phân liệu trình / dịch vụ lẻ)
IF OBJECT_ID('tempdb..#Sess') IS NOT NULL DROP TABLE #Sess;
SELECT s.OrderItemID, COUNT(*) AS N
INTO   #Sess
FROM   OrderService s
WHERE  ISNULL(s.IsAddFee, 0) = 0
  AND  s.OrderItemID IN (SELECT DISTINCT OrderItemID FROM #M)
GROUP BY s.OrderItemID;

IF OBJECT_ID('tempdb..#K') IS NOT NULL DROP TABLE #K;
SELECT m.*, CASE WHEN ISNULL(ss.N, 1) > 1 THEN 'course' ELSE 'single' END AS Kind
INTO   #K
FROM   #M m LEFT JOIN #Sess ss ON ss.OrderItemID = m.OrderItemID;

-- SET 1: tổng
SELECT SUM(CASE WHEN Cur = 1 THEN Rev ELSE 0 END)
         + ISNULL((SELECT SUM(Rev) FROM #Fee WHERE Cur = 1), 0)                     AS Revenue,
       ISNULL((SELECT SUM(Rev) FROM #Fee WHERE Cur = 1), 0)                         AS FeeRevenue,
       SUM(CASE WHEN Cur = 1 THEN 1 ELSE 0 END)                                     AS Sessions,
       ISNULL((SELECT COUNT(*) FROM #Fee WHERE Cur = 1), 0)                         AS FeeCount,
       SUM(CASE WHEN Cur = 1 THEN Cogs ELSE 0 END)
         + ISNULL((SELECT SUM(Cogs) FROM #Fee WHERE Cur = 1), 0)                    AS Cogs,
       ISNULL((SELECT SUM(Cogs) FROM #Fee WHERE Cur = 1), 0)                        AS FeeCogs,
       COUNT(DISTINCT CASE WHEN Cur = 1 THEN ProdServiceID END)                     AS Services,
       SUM(CASE WHEN Cur = 1 AND Kind = 'course' THEN Rev ELSE 0 END)               AS CourseRevenue,
       SUM(CASE WHEN Cur = 1 AND Kind = 'single' THEN Rev ELSE 0 END)               AS SingleRevenue,
       SUM(CASE WHEN Cur = 0 THEN Rev ELSE 0 END)
         + ISNULL((SELECT SUM(Rev) FROM #Fee WHERE Cur = 0), 0)                     AS RevenuePrev,
       SUM(CASE WHEN Cur = 0 THEN 1 ELSE 0 END)                                     AS SessionsPrev,
       SUM(CASE WHEN Cur = 0 THEN Cogs ELSE 0 END)
         + ISNULL((SELECT SUM(Cogs) FROM #Fee WHERE Cur = 0), 0)                    AS CogsPrev
FROM   #K;

-- SET 2: theo dịch vụ gốc (ProdServiceID) + loại; phụ phí là dòng riêng (Kind = 'fee')
SELECT x.ProdServiceID, ISNULL(p.Title, x.Title) AS Title, x.Kind,
       SUM(x.N) AS Sessions, SUM(x.Rev) AS Revenue, SUM(x.Cogs) AS Cogs
FROM (
  SELECT ProdServiceID, Kind, CAST(NULL AS nvarchar(500)) AS Title, 1 AS N, Rev, Cogs FROM #K WHERE Cur = 1
  UNION ALL
  SELECT ProdServiceID, 'fee', Title, 1, Rev, Cogs FROM #Fee WHERE Cur = 1
) x
LEFT JOIN Products p ON p.ID = x.ProdServiceID
GROUP BY x.ProdServiceID, ISNULL(p.Title, x.Title), x.Kind
ORDER BY SUM(x.Rev) - SUM(x.Cogs) DESC;

-- SET 3: theo cơ sở (cơ sở của buổi chính) — khối "So sánh giữa các cơ sở"
SELECT x.StockID,
       SUM(CASE WHEN x.Cur = 1 THEN x.Rev ELSE 0 END)  AS Revenue,
       SUM(CASE WHEN x.Cur = 1 THEN x.N ELSE 0 END)    AS Sessions,
       SUM(CASE WHEN x.Cur = 1 THEN x.Cogs ELSE 0 END) AS Cogs,
       SUM(CASE WHEN x.Cur = 1 THEN x.FeeRev ELSE 0 END) AS FeeRevenue,
       COUNT(DISTINCT CASE WHEN x.Cur = 1 AND x.N = 1 THEN x.ProdServiceID END) AS Services,
       SUM(CASE WHEN x.Cur = 0 THEN x.Rev ELSE 0 END)  AS RevenuePrev,
       SUM(CASE WHEN x.Cur = 0 THEN x.Cogs ELSE 0 END) AS CogsPrev
FROM (
  SELECT StockID, Cur, ProdServiceID, 1 AS N, Rev, Cogs, CAST(0 AS float) AS FeeRev FROM #K
  UNION ALL
  SELECT StockID, Cur, ProdServiceID, 0, Rev, Cogs, Rev FROM #Fee
) x
GROUP BY x.StockID
ORDER BY Revenue DESC;
