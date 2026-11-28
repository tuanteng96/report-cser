-- Kho & Hàng tồn / Tổng quan kho — Dự báo NVL cho dịch vụ đã bán chưa làm (tab Dự báo nhu cầu NVL, khối nghĩa vụ ở Tổng quan)
-- API: POST /api/v3/r23/ton-kho/tq-du-bao   body: { StockIDs: '1,2' | '' }   (tính tại thời điểm hiện tại)
--
-- Buổi tồn = OrderService IsPending = 0, IsAddFee = 0, EndDate > hiện tại, Status rỗng (chưa sinh NVL),
--   cơ sở = OrderService.StockID thuộc StockIDs.
-- Định mức (ServiceItems, bỏ qua DayIndex / ForRootID): ProdServiceID2 > 0 → theo ProdServiceID2;
--   không có → theo ProdID; ProdID không có định mức → theo ProdServiceID.
-- Tồn hiện tại = Σ Stock.Qty (IsPending = 0) theo cơ sở × NVL. Giá trị = số lượng × Products.PriceBase.
--
-- KẾT QUẢ
--   SET 1  Tổng: Sessions, Customers, NoBomSessions
--   SET 2  Theo dịch vụ (theo định mức áp dụng): BomID, Title, Sessions, Customers, CostPerSession, HasBom
--   SET 3  Nhu cầu theo cơ sở × NVL: StockID, ItemID, Demand
--   SET 4  Tồn hiện tại theo cơ sở × NVL (chỉ NVL có nhu cầu): StockID, ItemID, Qty
--   SET 5  NVL: ItemID, Code, Title, Unit, Price, MinQty, Services (số dịch vụ dùng)
--   SET 6  Định mức của các dịch vụ có buổi tồn: BomID, ItemID, Qty, Unit
--   SET 7  Quy đổi SP → NVL (Products.Meta.otherUnit của NVL): ItemID, ProdID, Qty (1 SP = Qty đơn vị NVL), ProdUnit, ProdTitle
--   SET 8  Tồn hiện tại theo cơ sở × SP quy đổi được: StockID, ProdID, Qty
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
--SET_PARAMS

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @Now datetime = GETDATE();

/* ---------- Buổi tồn ---------- */
IF OBJECT_ID('tempdb..#O') IS NOT NULL DROP TABLE #O;
SELECT o.ID, o.StockID, o.MemberID,
       CASE WHEN ISNULL(o.ProdServiceID2, 0) > 0 THEN o.ProdServiceID2
            WHEN EXISTS (SELECT 1 FROM ServiceItems b WHERE b.ProdID = o.ProdID) THEN o.ProdID
            ELSE o.ProdServiceID END AS BomID
INTO   #O
FROM   OrderService o
WHERE  ISNULL(o.IsPending, 0) = 0 AND ISNULL(o.IsAddFee, 0) = 0
  AND  o.EndDate > @Now AND ISNULL(o.Status, '') = ''
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);

IF OBJECT_ID('tempdb..#Bom') IS NOT NULL DROP TABLE #Bom;
SELECT b.ProdID AS BomID, b.ItemID, SUM(CAST(ISNULL(b.Qty, 0) AS float)) AS Qty, MAX(b.Unit) AS Unit
INTO   #Bom
FROM   ServiceItems b
WHERE  b.ProdID IN (SELECT DISTINCT BomID FROM #O)
GROUP BY b.ProdID, b.ItemID;

/* ---------- SET 1: tổng ---------- */
SELECT COUNT(*) AS Sessions, COUNT(DISTINCT o.MemberID) AS Customers,
       SUM(CASE WHEN h.BomID IS NULL THEN 1 ELSE 0 END) AS NoBomSessions
FROM   #O o
LEFT JOIN (SELECT DISTINCT BomID FROM #Bom) h ON h.BomID = o.BomID;

/* ---------- SET 2: theo dịch vụ ---------- */
SELECT o.BomID, ISNULL(p.Title, N'') AS Title, COUNT(*) AS Sessions, COUNT(DISTINCT o.MemberID) AS Customers,
       ISNULL(MAX(c.Cost), 0) AS CostPerSession, CASE WHEN MAX(c.Cost) IS NULL THEN 0 ELSE 1 END AS HasBom
FROM   #O o
LEFT JOIN Products p ON p.ID = o.BomID
LEFT JOIN (SELECT b.BomID, SUM(b.Qty * CAST(ISNULL(pi.PriceBase, 0) AS float)) AS Cost
           FROM #Bom b LEFT JOIN Products pi ON pi.ID = b.ItemID GROUP BY b.BomID) c ON c.BomID = o.BomID
GROUP BY o.BomID, p.Title
ORDER BY COUNT(*) DESC;

/* ---------- SET 3: nhu cầu theo cơ sở × NVL ---------- */
IF OBJECT_ID('tempdb..#Dm') IS NOT NULL DROP TABLE #Dm;
SELECT o.StockID, b.ItemID, SUM(b.Qty) AS Demand
INTO   #Dm
FROM   #O o JOIN #Bom b ON b.BomID = o.BomID
GROUP BY o.StockID, b.ItemID;
SELECT StockID, ItemID, Demand FROM #Dm ORDER BY StockID, ItemID;

/* ---------- SET 4: tồn hiện tại theo cơ sở × NVL ---------- */
IF OBJECT_ID('tempdb..#It') IS NOT NULL DROP TABLE #It;
SELECT DISTINCT p.ID AS ItemID, p.DynamicID AS Code
INTO   #It
FROM   Products p WHERE p.ID IN (SELECT ItemID FROM #Dm) AND ISNULL(p.DynamicID, '') <> '';

SELECT s.StockID, i.ItemID, ROUND(SUM(s.Qty), 4) AS Qty
FROM   Stock s
JOIN   #It i ON i.Code = s.ProdCode
WHERE  (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.StockID, i.ItemID
HAVING ABS(SUM(s.Qty)) > 0.0001
OPTION (RECOMPILE);

/* ---------- SET 5: NVL ---------- */
SELECT p.ID AS ItemID, p.DynamicID AS Code, p.Title, ISNULL(p.StockUnit, N'') AS Unit,
       CAST(ISNULL(p.PriceBase, 0) AS float) AS Price, CAST(ISNULL(p.StockMinQty, 0) AS float) AS MinQty,
       (SELECT COUNT(DISTINCT b.BomID) FROM #Bom b WHERE b.ItemID = p.ID) AS Services
FROM   Products p
WHERE  p.ID IN (SELECT ItemID FROM #Dm)
ORDER BY p.Title;

/* ---------- SET 6: định mức ---------- */
SELECT BomID, ItemID, Qty, Unit FROM #Bom ORDER BY BomID, ItemID;

/* ---------- SET 7: quy đổi SP → NVL ---------- */
IF OBJECT_ID('tempdb..#Cv') IS NOT NULL DROP TABLE #Cv;
SELECT p.ID AS ItemID, j.ProdID, CAST(ISNULL(j.Qty, 0) AS float) AS Qty, j.ProdUnit,
       ISNULL(sp.Title, j.ProdTitle) AS ProdTitle, sp.DynamicID AS ProdCode
INTO   #Cv
FROM   Products p
CROSS APPLY OPENJSON(p.Meta, '$.otherUnit') WITH (ProdID int, Qty float, ProdUnit nvarchar(100), ProdTitle nvarchar(500)) j
LEFT JOIN Products sp ON sp.ID = j.ProdID
WHERE  p.ID IN (SELECT ItemID FROM #Dm) AND ISJSON(p.Meta) = 1 AND ISNULL(j.ProdID, 0) > 0 AND ISNULL(j.Qty, 0) > 0;
SELECT ItemID, ProdID, Qty, ProdUnit, ProdTitle FROM #Cv ORDER BY ItemID, ProdID;

/* ---------- SET 8: tồn hiện tại của SP quy đổi được ---------- */
SELECT s.StockID, c.ProdID, ROUND(SUM(s.Qty), 4) AS Qty
FROM   Stock s
JOIN  (SELECT DISTINCT ProdID, ProdCode FROM #Cv WHERE ProdCode IS NOT NULL) c ON c.ProdCode = s.ProdCode
WHERE  (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.StockID, c.ProdID
HAVING SUM(s.Qty) > 0.0001
OPTION (RECOMPILE);