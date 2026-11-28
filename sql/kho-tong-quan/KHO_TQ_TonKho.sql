-- Kho & Hàng tồn / Tổng quan kho — Xuất nhập tồn theo mã hàng (tab Tổng quan, Tồn kho hàng hóa, Xuất nhập, NVL, Cảnh báo)
-- API: POST /api/v3/r23/ton-kho/tq-ton-kho
-- body: { StockIDs: '1,2' | '' (tất cả), From: 'yyyy-MM-dd', To: 'yyyy-MM-dd' }
--
-- Nguồn: Stock (IsPending = 0), nối ImportExport qua ImportID. Giá trị = số lượng × Products.PriceBase.
-- Phân loại từng dòng Stock:
--   Source = 'OrderEnt'    → BAN       (bán hàng)
--   Source = 'ServiceItem' → TIEUHAO   (tiêu hao dịch vụ)
--   Source = 'AfterReturn' → TRA       (khách trả hàng)
--   Code bắt đầu 'CK'      → CAN       (cân kho; + tăng, − giảm)
--   Code chứa '(Private)'  → NVL       (xuất SP làm NVL / nhập NVL từ SP)
--   N có ReceiverID > 0    → NHAN      (nhận chuyển kho; ReceiverID = ID đơn X)
--   X có Target > 0        → CHUYEN    (chuyển kho đi)
--   N còn lại              → MUA       (nhập thường)
--   X còn lại              → KHAC      (xuất khác, phân loại theo Tags)
-- Chuyển kho NỘI BỘ = cả cơ sở gửi và nhận đều nằm trong StockIDs (xem tất cả thì mọi chuyển kho đều nội bộ).
--
-- KẾT QUẢ
--   SET 1  Theo mã hàng (cộng các cơ sở trong StockIDs): tồn đầu, nhập/xuất theo loại, tồn cuối, ngày xuất gần nhất
--   SET 2  Xuất khác theo phân loại (Tags): Tag, Qty, Value, Docs
--   SET 3  Tồn cuối theo cơ sở × mã hàng (chỉ dòng ≠ 0)
--   SET 4  Hàng đang vận chuyển (đơn X có Target > 0, TargetCreated = 0, cơ sở gửi trong StockIDs)
--   SET 5  Tài sản cố định (IsNVL = 1 và PhacDo = 1) — không tính vào tồn kho: Items, Qty, Value tại cuối kỳ
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-30';
--SET_PARAMS

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @F datetime = CAST(@From AS datetime);
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));

/* ---------- Mã hàng tồn kho ---------- */
IF OBJECT_ID('tempdb..#P') IS NOT NULL DROP TABLE #P;
SELECT p.ID, p.DynamicID AS Code, p.Title, p.StockUnit AS Unit, ISNULL(p.IsNVL, 0) AS IsNVL,
       ISNULL(p.Type, 0) AS GroupID, ISNULL(p.Manu, '') AS Manu, CAST(ISNULL(p.PriceBase, 0) AS float) AS Price,
       CAST(ISNULL(p.StockMinQty, 0) AS float) AS MinQty, CASE WHEN LTRIM(ISNULL(p.OnStocks, '')) <> '' THEN 1 ELSE 0 END AS Active
INTO   #P
FROM   Products p
WHERE  p.IsService = 0 AND ISNULL(p.IsCourse, 0) <> 1 AND ISNULL(p.IsMoney, 0) = 0
  AND  ISNULL(p.DynamicID, '') <> ''
  AND  NOT (ISNULL(p.IsNVL, 0) = 1 AND ISNULL(p.PhacDo, 0) = 1);  -- bỏ tài sản cố định
CREATE CLUSTERED INDEX IX_P ON #P (Code);

/* ---------- 1 lượt đọc Stock đến hết kỳ: tồn đầu, tồn cuối, ngày xuất gần nhất theo cơ sở × mã ---------- */
IF OBJECT_ID('tempdb..#A') IS NOT NULL DROP TABLE #A;
SELECT s.StockID, s.ProdCode,
       SUM(CASE WHEN s.CreateDate < @F THEN s.Qty ELSE 0 END) AS QtyBefore,
       SUM(s.Qty) AS QtyEnd,
       MAX(CASE WHEN s.Qty < 0 THEN s.CreateDate END) AS LastOut
INTO   #A
FROM   Stock s
WHERE  s.CreateDate < @D AND (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.StockID, s.ProdCode
OPTION (RECOMPILE);

IF OBJECT_ID('tempdb..#B') IS NOT NULL DROP TABLE #B;
SELECT ProdCode, SUM(QtyBefore) AS Qty, MAX(LastOut) AS LastOut
INTO   #B
FROM   #A GROUP BY ProdCode;
/* ---------- Phát sinh trong kỳ, đã phân loại ---------- */
IF OBJECT_ID('tempdb..#R') IS NOT NULL DROP TABLE #R;
SELECT s.StockID, s.ProdCode, s.Qty, s.ImportID,
       CASE WHEN s.Source = 'OrderEnt' THEN 'BAN'
            WHEN s.Source = 'ServiceItem' THEN 'TIEUHAO'
            WHEN s.Source = 'AfterReturn' THEN 'TRA'
            WHEN ie.ID IS NULL THEN 'KHAC'
            WHEN ie.Code LIKE 'CK%' THEN 'CAN'
            WHEN ie.Code LIKE '%(Private)%' THEN 'NVL'
            WHEN ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0 THEN 'NHAN'
            WHEN ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0 THEN 'CHUYEN'
            WHEN ie.Type = 'N' THEN 'MUA'
            ELSE 'KHAC' END AS Kind,
       -- Chuyển kho nội bộ: đầu kia cũng thuộc StockIDs
       CASE WHEN ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0
                 AND (@All = 1 OR ie.Target IN (SELECT StockID FROM #S)) THEN 1
            WHEN ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0
                 AND (@All = 1 OR x.Source IN (SELECT StockID FROM #S)) THEN 1
            ELSE 0 END AS Internal,
       ISNULL(NULLIF(LTRIM(RTRIM(ie.Tags)), N''), N'Chưa phân loại') AS Tag
INTO   #R
FROM   Stock s
LEFT JOIN ImportExport ie ON ie.ID = s.ImportID AND ISNULL(s.ImportID, 0) > 0
LEFT JOIN ImportExport x  ON x.ID = ie.ReceiverID AND ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0
WHERE  s.CreateDate >= @F AND s.CreateDate < @D AND (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);

/* ---------- SET 1: theo mã hàng ---------- */
SELECT p.ID AS ProdID, p.Code, p.Title, p.Unit, p.IsNVL, p.GroupID, p.Manu, p.Price, p.MinQty, p.Active,
       ISNULL(b.Qty, 0) AS Opening,
       ISNULL(r.InMua, 0) AS InMua, ISNULL(r.InNhan, 0) AS InNhan, ISNULL(r.InNhanNoiBo, 0) AS InNhanNoiBo,
       ISNULL(r.InNVL, 0) AS InNVL, ISNULL(r.InCan, 0) AS InCan, ISNULL(r.InTra, 0) AS InTra, ISNULL(r.InKhac, 0) AS InKhac,
       ISNULL(r.OutBan, 0) AS OutBan, ISNULL(r.OutTieuHao, 0) AS OutTieuHao, ISNULL(r.OutChuyen, 0) AS OutChuyen,
       ISNULL(r.OutChuyenNoiBo, 0) AS OutChuyenNoiBo, ISNULL(r.OutNVL, 0) AS OutNVL, ISNULL(r.OutCan, 0) AS OutCan,
       ISNULL(r.OutKhac, 0) AS OutKhac,
       ISNULL(b.Qty, 0) + ISNULL(r.Net, 0) AS Ending,
       b.LastOut
FROM   #P p
LEFT JOIN #B b ON b.ProdCode = p.Code
LEFT JOIN (
  SELECT ProdCode,
         SUM(CASE WHEN Qty > 0 AND Kind = 'MUA' THEN Qty ELSE 0 END) AS InMua,
         SUM(CASE WHEN Qty > 0 AND Kind = 'NHAN' THEN Qty ELSE 0 END) AS InNhan,
         SUM(CASE WHEN Qty > 0 AND Kind = 'NHAN' AND Internal = 1 THEN Qty ELSE 0 END) AS InNhanNoiBo,
         SUM(CASE WHEN Qty > 0 AND Kind = 'NVL' THEN Qty ELSE 0 END) AS InNVL,
         SUM(CASE WHEN Qty > 0 AND Kind = 'CAN' THEN Qty ELSE 0 END) AS InCan,
         SUM(CASE WHEN Qty > 0 AND Kind = 'TRA' THEN Qty ELSE 0 END) AS InTra,
         SUM(CASE WHEN Qty > 0 AND Kind NOT IN ('MUA', 'NHAN', 'NVL', 'CAN', 'TRA') THEN Qty ELSE 0 END) AS InKhac,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'BAN' THEN Qty ELSE 0 END) AS OutBan,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'TIEUHAO' THEN Qty ELSE 0 END) AS OutTieuHao,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'CHUYEN' THEN Qty ELSE 0 END) AS OutChuyen,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'CHUYEN' AND Internal = 1 THEN Qty ELSE 0 END) AS OutChuyenNoiBo,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'NVL' THEN Qty ELSE 0 END) AS OutNVL,
         -SUM(CASE WHEN Qty < 0 AND Kind = 'CAN' THEN Qty ELSE 0 END) AS OutCan,
         -SUM(CASE WHEN Qty < 0 AND Kind NOT IN ('BAN', 'TIEUHAO', 'CHUYEN', 'NVL', 'CAN') THEN Qty ELSE 0 END) AS OutKhac,
         SUM(Qty) AS Net
  FROM #R GROUP BY ProdCode) r ON r.ProdCode = p.Code
WHERE  b.ProdCode IS NOT NULL OR r.ProdCode IS NOT NULL
ORDER BY p.ID;

/* ---------- SET 2: xuất khác theo phân loại ---------- */
SELECT r.Tag, -SUM(r.Qty) AS Qty, -SUM(r.Qty * p.Price) AS Value, COUNT(DISTINCT r.ImportID) AS Docs
FROM   #R r JOIN #P p ON p.Code = r.ProdCode
WHERE  r.Qty < 0 AND r.Kind = 'KHAC'
GROUP BY r.Tag
ORDER BY Value DESC;

/* ---------- SET 3: tồn cuối theo cơ sở × mã hàng ---------- */
SELECT a.StockID, p.ID AS ProdID, ROUND(a.QtyEnd, 4) AS Qty
FROM   #A a JOIN #P p ON p.Code = a.ProdCode
WHERE  ABS(a.QtyEnd) > 0.0001;
/* ---------- SET 4: hàng đang vận chuyển ---------- */
SELECT ie.ID, ie.Code, ie.Source AS FromStockID, ie.Target AS ToStockID, ie.CreateDate,
       -SUM(s.Qty) AS Qty, -SUM(s.Qty * ISNULL(p.Price, 0)) AS Value
FROM   ImportExport ie
JOIN   Stock s ON s.ImportID = ie.ID
LEFT JOIN #P p ON p.Code = s.ProdCode
WHERE  ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0 AND ISNULL(ie.TargetCreated, 0) = 0
  AND  ie.CreateDate < @D
  AND  (@All = 1 OR ie.Source IN (SELECT StockID FROM #S))
GROUP BY ie.ID, ie.Code, ie.Source, ie.Target, ie.CreateDate
ORDER BY ie.CreateDate DESC;

/* ---------- SET 5: tài sản cố định (không tính vào tồn kho) ---------- */
SELECT COUNT(*) AS Items, ISNULL(SUM(a.Qty), 0) AS Qty, ISNULL(SUM(a.Qty * CAST(ISNULL(p.PriceBase, 0) AS float)), 0) AS Value
FROM  (SELECT ProdCode, SUM(QtyEnd) AS Qty FROM #A GROUP BY ProdCode HAVING SUM(QtyEnd) > 0) a
JOIN   Products p ON p.DynamicID = a.ProdCode
WHERE  ISNULL(p.IsNVL, 0) = 1 AND ISNULL(p.PhacDo, 0) = 1;