-- Kho & Hàng tồn / Tổng quan kho — Danh sách phiếu nhập / xuất (tab Xuất nhập & Biến động)
-- API: POST /api/v3/r23/ton-kho/tq-chung-tu
-- body: { StockIDs: '1,2' | '', From: 'yyyy-MM-dd', To: 'yyyy-MM-dd', Kind: '' | 'MUA' | 'NHAN' | 'CHUYEN' | 'NVL' | 'CAN' | 'KHAC' }
--
-- Phiếu = ImportExport Type 'N' / 'X', CreateDate trong kỳ, cơ sở (Source) thuộc StockIDs.
-- Loại phiếu (Kind):
--   CAN    Code bắt đầu 'CK' (cân kho)          NVL    Code chứa '(Private)' (chuyển SP ↔ NVL)
--   NHAN   N có ReceiverID > 0 (nhận chuyển kho) CHUYEN X có Target > 0 (chuyển kho đi)
--   MUA    N còn lại (nhập thường)              KHAC   X còn lại (xuất khác, theo Tags)
-- Giá trị phiếu = Total (đã trừ chiết khấu từng SP), Discount: ≤ 100 là %, > 100 là VNĐ.
-- Giá trị theo giá vốn = Σ |Qty| × Products.PriceBase.
--
-- KẾT QUẢ (tối đa 1000 phiếu mới nhất)
--   SET 1  Phiếu: ID, Type, Kind, Code, CreateDate, StockID, Target, TargetCreated, ReceiverID, Tags,
--                 Total, Discount, Lines, Qty, CostValue
--   SET 2  Tổng theo loại: Type, Kind, Docs, Total, CostValue
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-30';
DECLARE @Kind varchar(20) = '';
--SET_PARAMS

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @F datetime = CAST(@From AS datetime);
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));

IF OBJECT_ID('tempdb..#H') IS NOT NULL DROP TABLE #H;
SELECT ie.ID, ie.Type,
       CASE WHEN ie.Code LIKE 'CK%' THEN 'CAN'
            WHEN ie.Code LIKE '%(Private)%' THEN 'NVL'
            WHEN ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0 THEN 'NHAN'
            WHEN ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0 THEN 'CHUYEN'
            WHEN ie.Type = 'N' THEN 'MUA'
            ELSE 'KHAC' END AS Kind,
       ie.Code, ie.CreateDate, ie.Source AS StockID, ISNULL(ie.Target, 0) AS Target,
       ISNULL(ie.TargetCreated, 0) AS TargetCreated, ISNULL(ie.ReceiverID, 0) AS ReceiverID,
       ISNULL(ie.Tags, N'') AS Tags, CAST(ISNULL(ie.Total, 0) AS float) AS Total, CAST(ISNULL(ie.Discount, 0) AS float) AS Discount
INTO   #H
FROM   ImportExport ie
WHERE  ie.Type IN ('N', 'X') AND ie.CreateDate >= @F AND ie.CreateDate < @D
  AND  (@All = 1 OR ie.Source IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);
IF ISNULL(@Kind, '') <> '' DELETE FROM #H WHERE Kind <> @Kind;
CREATE CLUSTERED INDEX IX_H ON #H (ID);

-- Dòng hàng của các phiếu (lọc theo cơ sở + ngày để dùng index Stock(StockID, CreateDate))
IF OBJECT_ID('tempdb..#L') IS NOT NULL DROP TABLE #L;
SELECT s.ImportID, COUNT(*) AS Lines, SUM(ABS(s.Qty)) AS Qty, SUM(ABS(s.Qty) * CAST(ISNULL(p.PriceBase, 0) AS float)) AS CostValue
INTO   #L
FROM   Stock s
LEFT JOIN Products p ON p.DynamicID = s.ProdCode
WHERE  s.CreateDate >= DATEADD(day, -1, @F) AND s.CreateDate < DATEADD(day, 1, @D)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
  AND  s.ImportID IN (SELECT ID FROM #H)
GROUP BY s.ImportID
OPTION (RECOMPILE);

/* ---------- SET 1: phiếu ---------- */
SELECT TOP 1000 h.ID, h.Type, h.Kind, h.Code, h.CreateDate, h.StockID, h.Target, h.TargetCreated, h.ReceiverID,
       h.Tags, h.Total, h.Discount, ISNULL(l.Lines, 0) AS Lines, ISNULL(l.Qty, 0) AS Qty, ISNULL(l.CostValue, 0) AS CostValue
FROM   #H h LEFT JOIN #L l ON l.ImportID = h.ID
ORDER BY h.CreateDate DESC, h.ID DESC;

/* ---------- SET 2: tổng theo loại ---------- */
SELECT h.Type, h.Kind, COUNT(*) AS Docs, SUM(h.Total) AS Total, SUM(ISNULL(l.CostValue, 0)) AS CostValue
FROM   #H h LEFT JOIN #L l ON l.ImportID = h.ID
GROUP BY h.Type, h.Kind
ORDER BY h.Type, h.Kind;
