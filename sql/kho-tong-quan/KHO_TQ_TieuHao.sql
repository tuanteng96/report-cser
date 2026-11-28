-- Kho & Hàng tồn / Tổng quan kho — Tiêu hao NVL: định mức vs thực tế (tab NVL & Tiêu hao)
-- API: POST /api/v3/r23/ton-kho/tq-tieu-hao
-- body: { StockIDs: '1,2' | '', From: 'yyyy-MM-dd', To: 'yyyy-MM-dd' }
--
-- Buổi = OrderService Status = 'done', IsPending = 0, IsAddFee = 0, BookDate trong kỳ, cơ sở làm (StockID) thuộc StockIDs.
-- Định mức (ServiceItems, bỏ qua DayIndex / ForRootID): ProdServiceID2 > 0 → theo ProdServiceID2;
--   không có → theo ProdID; ProdID không có định mức → theo ProdServiceID.
-- Thực tế = dòng Stock Source = 'ServiceItem', SourceID = ID buổi, IsPending = 0 (số lượng dương = |Qty|).
-- Giá trị = số lượng × Products.PriceBase của NVL. Dịch vụ hiển thị = ProdServiceID2 nếu > 0, ngược lại ProdServiceID.
-- KTV = Salary (IsPending = 0) theo OrderServiceID; buổi nhiều KTV chia đều.
--
-- KẾT QUẢ
--   SET 1  Tổng: Sessions, NoBomSessions, OverSessions, StdVal, ActVal
--   SET 2  Theo NVL: ItemID, Code, Title, Unit, Price, StdQty, ActQty
--   SET 3  Theo dịch vụ: ServiceID, Title, Sessions, NoBomSessions, StdVal, ActVal
--   SET 4  Theo KTV: UserID, FullName, StockID, Sessions (đã chia), StdVal, ActVal
--   SET 5  Chi tiết từng buổi × NVL (500 dòng mới nhất): OSID, BookDate, StockID, Service, Member, Staff, ItemID, Title, Unit, StdQty, ActQty, Price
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

/* ---------- Buổi đã làm trong kỳ ---------- */
IF OBJECT_ID('tempdb..#O') IS NOT NULL DROP TABLE #O;
SELECT o.ID, o.StockID, o.BookDate,
       CASE WHEN ISNULL(o.ProdServiceID2, 0) > 0 THEN o.ProdServiceID2 ELSE o.ProdServiceID END AS ServiceID,
       CASE WHEN ISNULL(o.ProdServiceID2, 0) > 0 THEN o.ProdServiceID2
            WHEN EXISTS (SELECT 1 FROM ServiceItems b WHERE b.ProdID = o.ProdID) THEN o.ProdID
            ELSE o.ProdServiceID END AS BomID,
       CASE WHEN ISJSON(o.MemberInfo) = 1 THEN JSON_VALUE(o.MemberInfo, '$.FullName') END AS MemberName
INTO   #O
FROM   OrderService o
WHERE  o.Status = 'done' AND ISNULL(o.IsPending, 0) = 0 AND ISNULL(o.IsAddFee, 0) = 0
  AND  o.BookDate >= @F AND o.BookDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);
CREATE CLUSTERED INDEX IX_O ON #O (ID);

/* ---------- Định mức từng buổi × NVL ---------- */
IF OBJECT_ID('tempdb..#Std') IS NOT NULL DROP TABLE #Std;
SELECT o.ID AS OSID, b.ItemID, SUM(CAST(ISNULL(b.Qty, 0) AS float)) AS Qty
INTO   #Std
FROM   #O o JOIN ServiceItems b ON b.ProdID = o.BomID
GROUP BY o.ID, b.ItemID;

/* ---------- Thực tế từng buổi × NVL ---------- */
IF OBJECT_ID('tempdb..#Act') IS NOT NULL DROP TABLE #Act;
SELECT s.SourceID AS OSID, p.ID AS ItemID, -SUM(s.Qty) AS Qty
INTO   #Act
FROM   Stock s
JOIN   Products p ON p.DynamicID = s.ProdCode
WHERE  s.Source = 'ServiceItem' AND (s.IsPending = 0 OR s.IsPending IS NULL)
  AND  s.CreateDate >= DATEADD(day, -1, @F) AND s.CreateDate < DATEADD(day, 2, @D)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
  AND  s.SourceID IN (SELECT ID FROM #O)
GROUP BY s.SourceID, p.ID
OPTION (RECOMPILE);

/* ---------- Gộp định mức + thực tế, kèm giá ---------- */
IF OBJECT_ID('tempdb..#X') IS NOT NULL DROP TABLE #X;
SELECT k.OSID, k.ItemID, ISNULL(sd.Qty, 0) AS StdQty, ISNULL(a.Qty, 0) AS ActQty,
       CAST(ISNULL(p.PriceBase, 0) AS float) AS Price
INTO   #X
FROM  (SELECT OSID, ItemID FROM #Std UNION SELECT OSID, ItemID FROM #Act) k
LEFT JOIN #Std sd ON sd.OSID = k.OSID AND sd.ItemID = k.ItemID
LEFT JOIN #Act a  ON a.OSID = k.OSID AND a.ItemID = k.ItemID
LEFT JOIN Products p ON p.ID = k.ItemID;

IF OBJECT_ID('tempdb..#OS') IS NOT NULL DROP TABLE #OS;
SELECT o.ID, o.StockID, o.ServiceID,
       CASE WHEN EXISTS (SELECT 1 FROM #Std sd WHERE sd.OSID = o.ID) THEN 0 ELSE 1 END AS NoBom,
       ISNULL(x.StdVal, 0) AS StdVal, ISNULL(x.ActVal, 0) AS ActVal
INTO   #OS
FROM   #O o
LEFT JOIN (SELECT OSID, SUM(StdQty * Price) AS StdVal, SUM(ActQty * Price) AS ActVal FROM #X GROUP BY OSID) x ON x.OSID = o.ID;

/* ---------- SET 1: tổng ---------- */
SELECT COUNT(*) AS Sessions, SUM(NoBom) AS NoBomSessions,
       SUM(CASE WHEN NoBom = 0 AND ActVal > StdVal THEN 1 ELSE 0 END) AS OverSessions,
       SUM(StdVal) AS StdVal, SUM(ActVal) AS ActVal
FROM   #OS;

/* ---------- SET 2: theo NVL ---------- */
SELECT x.ItemID, p.DynamicID AS Code, ISNULL(p.Title, N'') AS Title, ISNULL(p.StockUnit, N'') AS Unit,
       MAX(x.Price) AS Price, SUM(x.StdQty) AS StdQty, SUM(x.ActQty) AS ActQty
FROM   #X x LEFT JOIN Products p ON p.ID = x.ItemID
GROUP BY x.ItemID, p.DynamicID, p.Title, p.StockUnit
ORDER BY SUM(x.ActQty * x.Price) DESC;

/* ---------- SET 3: theo dịch vụ ---------- */
SELECT o.ServiceID, ISNULL(p.Title, N'') AS Title, COUNT(*) AS Sessions, SUM(o.NoBom) AS NoBomSessions,
       SUM(o.StdVal) AS StdVal, SUM(o.ActVal) AS ActVal
FROM   #OS o LEFT JOIN Products p ON p.ID = o.ServiceID
GROUP BY o.ServiceID, p.Title
ORDER BY SUM(o.ActVal) DESC;

/* ---------- SET 4: theo KTV (chia đều buổi nhiều KTV) ---------- */
IF OBJECT_ID('tempdb..#K') IS NOT NULL DROP TABLE #K;
SELECT DISTINCT sa.OrderServiceID AS OSID, sa.UserID
INTO   #K
FROM   Salary sa
WHERE  ISNULL(sa.IsPending, 0) = 0 AND sa.OrderServiceID IN (SELECT ID FROM #O) AND ISNULL(sa.UserID, 0) > 0;

SELECT k.UserID, ISNULL(u.FullName, N'') AS FullName, MAX(o.StockID) AS StockID,
       SUM(1.0 / c.N) AS Sessions, SUM(o.StdVal / c.N) AS StdVal, SUM(o.ActVal / c.N) AS ActVal
FROM   #K k
JOIN   #OS o ON o.ID = k.OSID
JOIN  (SELECT OSID, COUNT(*) AS N FROM #K GROUP BY OSID) c ON c.OSID = k.OSID
LEFT JOIN Users u ON u.ID = k.UserID
WHERE  o.NoBom = 0
GROUP BY k.UserID, u.FullName
ORDER BY SUM(o.ActVal / c.N) DESC;

/* ---------- SET 5: chi tiết từng buổi × NVL ---------- */
SELECT TOP 500 o.ID AS OSID, o.BookDate, o.StockID, ISNULL(sv.Title, N'') AS Service, ISNULL(o.MemberName, N'') AS Member,
       ISNULL(STUFF((SELECT N', ' + ISNULL(u.FullName, N'') FROM #K k JOIN Users u ON u.ID = k.UserID
                     WHERE k.OSID = o.ID FOR XML PATH('')), 1, 2, N''), N'') AS Staff,
       x.ItemID, ISNULL(p.Title, N'') AS Title, ISNULL(p.StockUnit, N'') AS Unit, x.StdQty, x.ActQty, x.Price
FROM   #X x
JOIN   #O o ON o.ID = x.OSID
LEFT JOIN Products p  ON p.ID = x.ItemID
LEFT JOIN Products sv ON sv.ID = o.ServiceID
ORDER BY o.BookDate DESC, o.ID DESC;
