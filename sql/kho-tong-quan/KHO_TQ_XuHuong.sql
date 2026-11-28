-- Kho & Hàng tồn / Tổng quan kho — Xu hướng 12 tháng (biểu đồ xuất – nhập – tồn, tiêu hao NVL, chi phí NVL / buổi)
-- API: POST /api/v3/r23/ton-kho/tq-xu-huong
-- body: { StockIDs: '1,2' | '', To: 'yyyy-MM-dd' }   (12 tháng kết thúc ở tháng của To)
--
-- Giá trị = số lượng × Products.PriceBase (giá hiện tại). Phân loại dòng Stock giống KHO_TQ_TonKho.
-- Nhập / xuất gồm mọi phát sinh (kể cả chuyển kho giữa các cơ sở), giống báo cáo Tồn kho: Tồn cuối = Tồn đầu + Nhập − Xuất.
--
-- KẾT QUẢ
--   SET 1  Theo tháng: Y, M, InVal, OutVal, BanVal, TieuHaoVal, TieuHaoNVLVal, EndVal
--          (TieuHaoNVLVal: tiêu hao dịch vụ chỉ mã NVL)
--   SET 2  Số buổi dịch vụ đã làm theo tháng (Status = 'done', IsPending = 0, cơ sở làm thuộc StockIDs): Y, M, Sessions
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @To date = '2026-11-30';
--SET_PARAMS

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @E datetime = DATEADD(month, 1, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1));  -- đầu tháng sau
DECLARE @W datetime = DATEADD(month, -12, @E);                                     -- đầu tháng thứ 12 về trước

IF OBJECT_ID('tempdb..#P') IS NOT NULL DROP TABLE #P;
SELECT p.DynamicID AS Code, CAST(ISNULL(p.PriceBase, 0) AS float) AS Price, ISNULL(p.IsNVL, 0) AS IsNVL
INTO   #P
FROM   Products p
WHERE  p.IsService = 0 AND ISNULL(p.IsCourse, 0) <> 1 AND ISNULL(p.IsMoney, 0) = 0 AND ISNULL(p.DynamicID, '') <> ''
  AND  NOT (ISNULL(p.IsNVL, 0) = 1 AND ISNULL(p.PhacDo, 0) = 1);  -- bỏ tài sản cố định
CREATE CLUSTERED INDEX IX_P ON #P (Code);

/* Giá trị tồn trước cửa sổ 12 tháng */
DECLARE @Open float = 0;
SELECT @Open = ISNULL(SUM(x.Qty * p.Price), 0)
FROM  (SELECT s.ProdCode, SUM(s.Qty) AS Qty
       FROM   Stock s
       WHERE  s.CreateDate < @W AND (s.IsPending = 0 OR s.IsPending IS NULL)
         AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
       GROUP BY s.ProdCode) x
JOIN   #P p ON p.Code = x.ProdCode
OPTION (RECOMPILE);

/* Phát sinh trong 12 tháng, đã phân loại */
IF OBJECT_ID('tempdb..#R') IS NOT NULL DROP TABLE #R;
SELECT YEAR(s.CreateDate) AS Y, MONTH(s.CreateDate) AS M, s.Qty * p.Price AS Val, p.IsNVL,
       CASE WHEN s.Source = 'OrderEnt' THEN 'BAN'
            WHEN s.Source = 'ServiceItem' THEN 'TIEUHAO'
            WHEN ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0
                 AND (@All = 1 OR ie.Target IN (SELECT StockID FROM #S)) THEN 'NOIBO'
            WHEN ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0
                 AND (@All = 1 OR x.Source IN (SELECT StockID FROM #S)) THEN 'NOIBO'
            ELSE 'KHAC' END AS Kind
INTO   #R
FROM   Stock s
JOIN   #P p ON p.Code = s.ProdCode
LEFT JOIN ImportExport ie ON ie.ID = s.ImportID AND ISNULL(s.ImportID, 0) > 0
LEFT JOIN ImportExport x  ON x.ID = ie.ReceiverID AND ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0
WHERE  s.CreateDate >= @W AND s.CreateDate < @E AND (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);

/* ---------- SET 1: theo tháng ---------- */
;WITH Mo AS (
  SELECT 0 AS i, @W AS D
  UNION ALL SELECT i + 1, DATEADD(month, 1, D) FROM Mo WHERE i < 11
), Agg AS (
  SELECT Y, M,
         SUM(CASE WHEN Val > 0 THEN Val ELSE 0 END) AS InVal,
         -SUM(CASE WHEN Val < 0 THEN Val ELSE 0 END) AS OutVal,
         -SUM(CASE WHEN Val < 0 AND Kind = 'BAN' THEN Val ELSE 0 END) AS BanVal,
         -SUM(CASE WHEN Val < 0 AND Kind = 'TIEUHAO' THEN Val ELSE 0 END) AS TieuHaoVal,
         -SUM(CASE WHEN Val < 0 AND Kind = 'TIEUHAO' AND IsNVL = 1 THEN Val ELSE 0 END) AS TieuHaoNVLVal,
         SUM(Val) AS NetVal
  FROM #R GROUP BY Y, M
)
SELECT YEAR(Mo.D) AS Y, MONTH(Mo.D) AS M,
       ISNULL(a.InVal, 0) AS InVal, ISNULL(a.OutVal, 0) AS OutVal, ISNULL(a.BanVal, 0) AS BanVal,
       ISNULL(a.TieuHaoVal, 0) AS TieuHaoVal, ISNULL(a.TieuHaoNVLVal, 0) AS TieuHaoNVLVal,
       ISNULL(@Open, 0) + SUM(ISNULL(a.NetVal, 0)) OVER (ORDER BY Mo.D ROWS UNBOUNDED PRECEDING) AS EndVal
FROM   Mo
LEFT JOIN Agg a ON a.Y = YEAR(Mo.D) AND a.M = MONTH(Mo.D)
ORDER BY Mo.D;

/* ---------- SET 2: số buổi dịch vụ đã làm theo tháng ---------- */
SELECT YEAR(o.BookDate) AS Y, MONTH(o.BookDate) AS M, COUNT(*) AS Sessions
FROM   OrderService o
WHERE  o.Status = 'done' AND ISNULL(o.IsPending, 0) = 0 AND ISNULL(o.IsAddFee, 0) = 0
  AND  o.BookDate >= @W AND o.BookDate < @E
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY YEAR(o.BookDate), MONTH(o.BookDate)
ORDER BY Y, M
OPTION (RECOMPILE);
