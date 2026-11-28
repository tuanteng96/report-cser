-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Lợi nhuận sản phẩm"
-- API: POST /api/v3/r23/tai-chinh/loi-nhuan-san-pham   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- Sản phẩm bán = Sản phẩm (ProdOrService = 0) + Nguyên vật liệu (ProdOrService = 3), dòng đơn OrderStatus = 'finish'
--   (trên DB: 1 = dịch vụ/thẻ liệu trình, 4 = thẻ tiền -> không tính)
-- Doanh thu = SUM(OrderItems.ToPay) · Số lượng = SUM(Qty) · Giá vốn = SUM(Qty × Products.PriceBase)
-- Kết quả: SET 1 = tổng kỳ này + kỳ trước (cùng số ngày, liền trước) · SET 2 = từng sản phẩm kỳ này
--          SET 3 = theo từng cơ sở (OrderItems.StockID)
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

IF OBJECT_ID('tempdb..#I') IS NOT NULL DROP TABLE #I;
SELECT i.ProdID,
       i.StockID,
       i.ProdCode,
       i.ProdTitle,
       i.ProdOrService,
       CASE WHEN i.CreateDate >= @F THEN 1 ELSE 0 END AS Cur,
       CAST(ISNULL(i.Qty, 0) AS float) AS Qty,
       CAST(ISNULL(i.ToPay, 0) AS float) AS Rev,
       CAST(ISNULL(i.Qty, 0) AS float) * ISNULL(p.PriceBase, 0) AS Cogs
INTO   #I
FROM   OrderItems i
LEFT JOIN Products p ON p.ID = i.ProdID
WHERE  i.OrderStatus = 'finish'
  AND  i.ProdOrService IN (0, 3)
  AND  i.CreateDate >= @PF AND i.CreateDate < @D
  AND  (@All = 1 OR i.StockID IN (SELECT StockID FROM #S));

-- SET 1: tổng
SELECT SUM(CASE WHEN Cur = 1 THEN Rev ELSE 0 END)  AS Revenue,
       SUM(CASE WHEN Cur = 1 THEN Qty ELSE 0 END)  AS Qty,
       SUM(CASE WHEN Cur = 1 THEN Cogs ELSE 0 END) AS Cogs,
       COUNT(DISTINCT CASE WHEN Cur = 1 THEN ProdID END) AS Products,
       (SELECT COUNT(DISTINCT x.ProdID) FROM #I x LEFT JOIN Products p ON p.ID = x.ProdID
         WHERE x.Cur = 1 AND ISNULL(p.PriceBase, 0) <= 0) AS NoCost,
       SUM(CASE WHEN Cur = 0 THEN Rev ELSE 0 END)  AS RevenuePrev,
       SUM(CASE WHEN Cur = 0 THEN Qty ELSE 0 END)  AS QtyPrev,
       SUM(CASE WHEN Cur = 0 THEN Cogs ELSE 0 END) AS CogsPrev
FROM   #I;

-- SET 2: từng sản phẩm (kỳ này)
SELECT i.ProdID,
       ISNULL(MAX(i.ProdCode), '')  AS ProdCode,
       ISNULL(MAX(i.ProdTitle), '') AS ProdTitle,
       MAX(i.ProdOrService)    AS ProdOrService,
       ISNULL(p.PriceBase, 0)  AS PriceBase,
       SUM(i.Qty)  AS Qty,
       SUM(i.Rev)  AS Revenue,
       SUM(i.Cogs) AS Cogs,
       SUM(i.Rev) - SUM(i.Cogs) AS Profit
FROM   #I i
LEFT JOIN Products p ON p.ID = i.ProdID
WHERE  i.Cur = 1
GROUP BY i.ProdID, p.PriceBase
ORDER BY Profit DESC;

-- SET 3: theo từng cơ sở (kỳ này + kỳ trước) — dùng cho khối "So sánh giữa các cơ sở"
SELECT i.StockID,
       SUM(CASE WHEN i.Cur = 1 THEN i.Rev ELSE 0 END)  AS Revenue,
       SUM(CASE WHEN i.Cur = 1 THEN i.Qty ELSE 0 END)  AS Qty,
       SUM(CASE WHEN i.Cur = 1 THEN i.Cogs ELSE 0 END) AS Cogs,
       COUNT(DISTINCT CASE WHEN i.Cur = 1 THEN i.ProdID END) AS Products,
       SUM(CASE WHEN i.Cur = 0 THEN i.Rev ELSE 0 END)  AS RevenuePrev,
       SUM(CASE WHEN i.Cur = 0 THEN i.Cogs ELSE 0 END) AS CogsPrev
FROM   #I i
GROUP BY i.StockID
ORDER BY Revenue DESC;
