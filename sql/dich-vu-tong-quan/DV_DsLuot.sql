-- Đặt lịch & Dịch vụ / Tổng quan dịch vụ và đặt lịch — Dữ liệu buổi dịch vụ cho các tab
--   Tổng quan, Phân tích dịch vụ, Lịch thực hiện & Phụ phí, Liên chi nhánh, AI tư vấn.
-- API: POST /api/v3/r23/dich-vu/tq-ds-luot
-- body: { StockIDs: '1,2' | '', From, To, PrevFrom, PrevTo, ServiceID: '' | id, GroupID: '' | id }
--
-- Buổi = OrderService: Status = 'done', IsAddFee = 0, IsPending = 0, BookDate (giờ làm thực tế) trong kỳ.
--   Cơ sở làm = OrderService.StockID; cơ sở bán = Orders.StockID (qua OrderID).
--   Lấy buổi có cơ sở làm HOẶC cơ sở bán thuộc StockIDs. InServe = 1 khi cơ sở làm thuộc StockIDs
--   (mọi số liệu trừ phần liên chi nhánh chỉ tính buổi InServe = 1).
--   Doanh thu buổi = Cost1/2/3 theo CostMerthod + phụ phí đi kèm; Giá vốn = CostBase.
--   Dịch vụ thực làm = ProdServiceID2 nếu <> 0, ngược lại ProdServiceID. Nhóm = Products.Type, tên = Categories.Title.
--   Thời lượng = Products.ServiceMinutes (không có giờ kết thúc thực tế).
--   Loại buổi: BH (IsWarrant) > GIFT (Meta.gift) > TRAN (Meta.tranby) > CARD (TotalItems > 1) > SINGLE.
--   Đánh giá = OrderService.Rate 1–5. Phụ phí qua OrderServiceFee (không có hoàn).
--   Khách mới = buổi đầu tiên của khách (mọi cơ sở) nằm trong kỳ.
--   Khung giờ (Slot): 1 = trước 10h, 2 = 10–12h, 3 = 12–14h, 4 = 14–16h, 5 = 16–18h, 6 = 18–20h, 7 = từ 20h. Dow: 0 = Thứ 2 … 6 = CN.
--
-- KẾT QUẢ (luôn đủ 13 bảng; bảng 12–13 chỉ có dòng khi kỳ ≤ 31 ngày)
--   1  KPI (Cur = 1 kỳ này, 0 kỳ trước)      2  Theo ngày            3  Theo dịch vụ
--   4  Theo cơ sở làm                        5  Theo thứ × khung giờ 6  Theo loại buổi
--   7  Phụ phí theo loại                     8  Liên chi nhánh theo cặp cơ sở
--   9  Liên chi nhánh theo tháng             10 Tổng liên chi nhánh  11 Buổi chưa dùng theo hạn
--   12 Danh sách buổi (chi tiết)             13 Danh sách phụ phí (chi tiết)
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-30';
DECLARE @PrevFrom varchar(10) = '';
DECLARE @PrevTo varchar(10) = '';
DECLARE @ServiceID varchar(50) = '';
DECLARE @GroupID varchar(50) = '';

IF OBJECT_ID('tempdb..#S') IS NOT NULL DROP TABLE #S;
CREATE TABLE #S (StockID int PRIMARY KEY);
INSERT INTO #S (StockID)
SELECT DISTINCT TRY_CAST(value AS int) FROM STRING_SPLIT(REPLACE(ISNULL(@StockIDs, ''), ' ', ''), ',')
WHERE TRY_CAST(value AS int) > 0;
DECLARE @All bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @Svc int = TRY_CAST(NULLIF(@ServiceID, '') AS int);
DECLARE @Grp int = TRY_CAST(NULLIF(@GroupID, '') AS int);
DECLARE @F datetime = CAST(@From AS datetime);
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));
DECLARE @Len int = DATEDIFF(day, @From, @To) + 1;
DECLARE @Detail bit = CASE WHEN @Len <= 31 THEN 1 ELSE 0 END;
DECLARE @PF datetime = ISNULL(TRY_CAST(NULLIF(@PrevFrom, '') AS datetime), DATEADD(day, -@Len, @F));
DECLARE @PD datetime = ISNULL(DATEADD(day, 1, TRY_CAST(NULLIF(@PrevTo, '') AS datetime)), @F);
IF @PD > @F SET @PD = @F;
DECLARE @Today datetime = CAST(CAST(GETDATE() AS date) AS datetime);

/* ---------- Buổi đã làm (kỳ này + kỳ trước) ---------- */
IF OBJECT_ID('tempdb..#O') IS NOT NULL DROP TABLE #O;
SELECT s.ID, s.MemberID, s.BookDate, s.StockID, ISNULL(o.StockID, s.StockID) AS SellStockID,
       CASE WHEN s.BookDate >= @F THEN 1 ELSE 0 END AS Cur,
       CASE WHEN ISNULL(s.ProdServiceID2, 0) <> 0 THEN s.ProdServiceID2 ELSE s.ProdServiceID END AS ServiceID,
       CAST(CASE s.CostMerthod WHEN 1 THEN ISNULL(s.Cost1, 0)
                               WHEN 2 THEN ISNULL(s.Cost2, 0)
                               WHEN 3 THEN ISNULL(s.Cost3, 0) ELSE 0 END AS float) AS BaseRev,
       CAST(0 AS float) AS FeeSum,
       CAST(ISNULL(s.CostBase, 0) AS float) AS Cogs,
       CASE WHEN s.Rate BETWEEN 1 AND 5 THEN s.Rate END AS Rate,
       CASE WHEN ISNULL(s.IsWarrant, 0) = 1 THEN 'BH'
            WHEN ISJSON(s.Meta) = 1 AND JSON_VALUE(s.Meta, '$.gift') = '1' THEN 'GIFT'
            WHEN ISJSON(s.Meta) = 1 AND ISNULL(JSON_VALUE(s.Meta, '$.tranby'), '') NOT IN ('', '0') THEN 'TRAN'
            WHEN ISNULL(s.TotalItems, 1) > 1 THEN 'CARD'
            ELSE 'SINGLE' END AS Kind,
       CASE WHEN ISJSON(s.MemberInfo) = 1 THEN JSON_VALUE(s.MemberInfo, '$.FullName') END AS MemberName,
       CASE WHEN @All = 1 OR s.StockID IN (SELECT StockID FROM #S) THEN 1 ELSE 0 END AS InServe,
       CASE WHEN ISNULL(o.StockID, s.StockID) <> s.StockID THEN 1 ELSE 0 END AS IsCross,
       CAST(0 AS int) AS IsNew,
       CAST(0 AS int) AS Mins
INTO   #O
FROM   OrderService s
LEFT JOIN Orders o ON o.ID = s.OrderID
WHERE  s.Status = 'done'
  AND  ISNULL(s.IsAddFee, 0) = 0
  AND  ISNULL(s.IsPending, 0) = 0
  AND  ((s.BookDate >= @F AND s.BookDate < @D) OR (s.BookDate >= @PF AND s.BookDate < @PD))
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S) OR o.StockID IN (SELECT StockID FROM #S));
IF @Svc IS NOT NULL DELETE FROM #O WHERE ServiceID <> @Svc;
IF @Grp IS NOT NULL
  DELETE o FROM #O o LEFT JOIN Products p ON p.ID = o.ServiceID WHERE ISNULL(p.Type, 0) <> @Grp;
CREATE CLUSTERED INDEX IX_O ON #O (ID);

-- Thời lượng chuẩn
UPDATE o SET Mins = ISNULL(p.ServiceMinutes, 0) FROM #O o JOIN Products p ON p.ID = o.ServiceID;

-- Phụ phí của từng buổi chính
IF OBJECT_ID('tempdb..#Fee') IS NOT NULL DROP TABLE #Fee;
SELECT f.OrderServiceMainID AS MainID, x.ID AS FeeID,
       ISNULL(NULLIF(p.Title, N''), N'Phụ phí') AS Title,
       CAST(CASE x.CostMerthod WHEN 1 THEN ISNULL(x.Cost1, 0)
                               WHEN 2 THEN ISNULL(x.Cost2, 0)
                               WHEN 3 THEN ISNULL(x.Cost3, 0) ELSE 0 END AS float) AS Rev
INTO   #Fee
FROM   OrderServiceFee f
JOIN   OrderService x ON x.ID = f.OrderServiceFeeID
LEFT JOIN Products p  ON p.ID = x.ProdServiceID
WHERE  f.OrderServiceMainID IN (SELECT ID FROM #O);
UPDATE o SET FeeSum = f.S
FROM   #O o JOIN (SELECT MainID, SUM(Rev) AS S FROM #Fee GROUP BY MainID) f ON f.MainID = o.ID;

-- Khách mới: buổi đầu tiên (mọi cơ sở) nằm trong kỳ của buổi đó
UPDATE o SET IsNew = CASE WHEN f.FirstDate >= CASE WHEN o.Cur = 1 THEN @F ELSE @PF END THEN 1 ELSE 0 END
FROM   #O o
JOIN  (SELECT s.MemberID, MIN(s.BookDate) AS FirstDate
       FROM   OrderService s
       WHERE  s.MemberID IN (SELECT DISTINCT MemberID FROM #O)
         AND  s.Status = 'done' AND ISNULL(s.IsAddFee, 0) = 0 AND ISNULL(s.IsPending, 0) = 0
       GROUP BY s.MemberID) f ON f.MemberID = o.MemberID;

/* ---------- SET 1: KPI ---------- */
SELECT c.Cur,
       ISNULL(k.Sessions, 0) AS Sessions, ISNULL(k.Customers, 0) AS Customers,
       ISNULL(k.NewCustomers, 0) AS NewCustomers, ISNULL(r.RepeatCustomers, 0) AS RepeatCustomers,
       ISNULL(k.Mins, 0) AS Mins, ISNULL(k.Rev, 0) AS Rev, ISNULL(k.Cogs, 0) AS Cogs,
       ISNULL(k.FeeSessions, 0) AS FeeSessions, ISNULL(k.FeeSum, 0) AS FeeSum,
       ISNULL(k.RateCnt, 0) AS RateCnt, ISNULL(k.RateSum, 0) AS RateSum, ISNULL(k.R5, 0) AS R5, ISNULL(k.R12, 0) AS R12,
       ISNULL(k.CrossN, 0) AS CrossN, ISNULL(k.CrossRev, 0) AS CrossRev, ISNULL(k.CrossCogs, 0) AS CrossCogs,
       ISNULL(k.CardN, 0) AS CardN
FROM  (VALUES (1), (0)) c(Cur)
LEFT JOIN (
  SELECT Cur, COUNT(*) AS Sessions, COUNT(DISTINCT MemberID) AS Customers,
         COUNT(DISTINCT CASE WHEN IsNew = 1 THEN MemberID END) AS NewCustomers,
         SUM(Mins) AS Mins, SUM(BaseRev + FeeSum) AS Rev, SUM(Cogs) AS Cogs,
         SUM(CASE WHEN FeeSum > 0 THEN 1 ELSE 0 END) AS FeeSessions, SUM(FeeSum) AS FeeSum,
         COUNT(Rate) AS RateCnt, SUM(ISNULL(Rate, 0)) AS RateSum,
         SUM(CASE WHEN Rate = 5 THEN 1 ELSE 0 END) AS R5, SUM(CASE WHEN Rate <= 2 THEN 1 ELSE 0 END) AS R12,
         SUM(IsCross) AS CrossN, SUM(CASE WHEN IsCross = 1 THEN BaseRev ELSE 0 END) AS CrossRev,
         SUM(CASE WHEN IsCross = 1 THEN Cogs ELSE 0 END) AS CrossCogs,
         SUM(CASE WHEN Kind = 'CARD' THEN 1 ELSE 0 END) AS CardN
  FROM #O WHERE InServe = 1 GROUP BY Cur) k ON k.Cur = c.Cur
LEFT JOIN (
  SELECT Cur, COUNT(*) AS RepeatCustomers
  FROM (SELECT Cur, MemberID FROM #O WHERE InServe = 1 GROUP BY Cur, MemberID HAVING COUNT(*) >= 2) x
  GROUP BY Cur) r ON r.Cur = c.Cur
ORDER BY c.Cur DESC;

/* ---------- SET 2: Theo ngày ---------- */
SELECT CAST(BookDate AS date) AS [Date], COUNT(*) AS N, SUM(BaseRev + FeeSum) AS Rev
FROM   #O WHERE Cur = 1 AND InServe = 1
GROUP BY CAST(BookDate AS date)
ORDER BY [Date];

/* ---------- SET 3: Theo dịch vụ ---------- */
SELECT o.ServiceID, ISNULL(p.Title, N'') AS ServiceName, ISNULL(p.Type, 0) AS GroupID,
       ISNULL(ct.Title, N'') AS GroupName, ISNULL(p.ServiceMinutes, 0) AS StdMins,
       o.N, o.Customers, o.Rev, o.Cogs, o.RateSum, o.RateCnt
FROM  (SELECT ServiceID, COUNT(*) AS N, COUNT(DISTINCT MemberID) AS Customers,
              SUM(BaseRev + FeeSum) AS Rev, SUM(Cogs) AS Cogs,
              SUM(ISNULL(Rate, 0)) AS RateSum, COUNT(Rate) AS RateCnt
       FROM #O WHERE Cur = 1 AND InServe = 1 GROUP BY ServiceID) o
LEFT JOIN Products p    ON p.ID = o.ServiceID
LEFT JOIN Categories ct ON ct.ID = p.Type
ORDER BY o.Rev DESC;

/* ---------- SET 4: Theo cơ sở làm ---------- */
SELECT StockID, COUNT(*) AS N, COUNT(DISTINCT MemberID) AS Customers, SUM(BaseRev + FeeSum) AS Rev,
       SUM(FeeSum) AS FeeSum, SUM(ISNULL(Rate, 0)) AS RateSum, COUNT(Rate) AS RateCnt, SUM(IsCross) AS CrossN
FROM   #O WHERE Cur = 1 AND InServe = 1
GROUP BY StockID;

/* ---------- SET 5: Theo thứ × khung giờ ---------- */
SELECT x.Dow, x.Slot, COUNT(*) AS N, SUM(x.Mins) AS Mins
FROM  (SELECT (DATEPART(weekday, BookDate) + @@DATEFIRST - 2) % 7 AS Dow,
              CASE WHEN DATEPART(hour, BookDate) < 10 THEN 1 WHEN DATEPART(hour, BookDate) < 12 THEN 2
                   WHEN DATEPART(hour, BookDate) < 14 THEN 3 WHEN DATEPART(hour, BookDate) < 16 THEN 4
                   WHEN DATEPART(hour, BookDate) < 18 THEN 5 WHEN DATEPART(hour, BookDate) < 20 THEN 6
                   ELSE 7 END AS Slot, Mins
       FROM #O WHERE Cur = 1 AND InServe = 1) x
GROUP BY x.Dow, x.Slot;

/* ---------- SET 6: Theo loại buổi ---------- */
SELECT Kind, COUNT(*) AS N, SUM(BaseRev + FeeSum) AS Rev
FROM   #O WHERE Cur = 1 AND InServe = 1
GROUP BY Kind;

/* ---------- SET 7: Phụ phí theo loại ---------- */
SELECT f.Title, COUNT(*) AS N, SUM(f.Rev) AS Rev
FROM   #Fee f JOIN #O o ON o.ID = f.MainID
WHERE  o.Cur = 1 AND o.InServe = 1
GROUP BY f.Title
ORDER BY SUM(f.Rev) DESC;

/* ---------- SET 8: Liên chi nhánh theo cặp (cơ sở bán, cơ sở làm) ---------- */
SELECT SellStockID, StockID, COUNT(*) AS N, SUM(BaseRev) AS Rev, SUM(Cogs) AS Cogs
FROM   #O WHERE Cur = 1 AND IsCross = 1
GROUP BY SellStockID, StockID;

/* ---------- SET 9: Liên chi nhánh theo tháng ---------- */
SELECT YEAR(BookDate) AS Y, MONTH(BookDate) AS M, COUNT(*) AS N, SUM(BaseRev) AS Rev
FROM   #O WHERE Cur = 1 AND IsCross = 1
GROUP BY YEAR(BookDate), MONTH(BookDate)
ORDER BY Y, M;

/* ---------- SET 10: Tổng liên chi nhánh ---------- */
SELECT COUNT(*) AS Total, SUM(IsCross) AS CrossN,
       COUNT(DISTINCT CASE WHEN IsCross = 1 THEN MemberID END) AS CrossCustomers
FROM   #O WHERE Cur = 1;

/* ---------- SET 11: Buổi chưa dùng theo hạn (EndDate) ---------- */
-- Giá trị theo giá niêm yết buổi (Value). Cơ sở theo OrderService.StockID.
SELECT SUM(CASE WHEN s.EndDate >= @F AND s.EndDate < @D AND s.EndDate < @Today THEN 1 ELSE 0 END)                        AS ExpiredCount,
       SUM(CASE WHEN s.EndDate >= @F AND s.EndDate < @D AND s.EndDate < @Today THEN CAST(ISNULL(s.Value, 0) AS float) ELSE 0 END) AS ExpiredValue,
       SUM(CASE WHEN s.EndDate >= @Today AND s.EndDate < DATEADD(day, 30, @Today) THEN 1 ELSE 0 END)                      AS ExpiringCount,
       SUM(CASE WHEN s.EndDate >= @Today AND s.EndDate < DATEADD(day, 30, @Today) THEN CAST(ISNULL(s.Value, 0) AS float) ELSE 0 END) AS ExpiringValue
FROM   OrderService s
WHERE  ISNULL(s.Status, '') = ''
  AND  ISNULL(s.IsAddFee, 0) = 0
  AND  ISNULL(s.IsPending, 0) = 0
  AND  s.EndDate IS NOT NULL
  AND  ((s.EndDate >= @F AND s.EndDate < @D) OR (s.EndDate >= @Today AND s.EndDate < DATEADD(day, 30, @Today)))
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
  AND  (@Svc IS NULL OR (CASE WHEN ISNULL(s.ProdServiceID2, 0) <> 0 THEN s.ProdServiceID2 ELSE s.ProdServiceID END) = @Svc);

/* ---------- SET 12: Danh sách buổi (chỉ khi kỳ ≤ 31 ngày) ---------- */
SELECT o.ID, o.MemberID, ISNULL(o.MemberName, N'') AS MemberName, o.ServiceID, ISNULL(p.Title, N'') AS ServiceName,
       o.BookDate, o.StockID, o.SellStockID, o.InServe, o.IsCross, o.Mins, o.BaseRev, o.FeeSum, o.Cogs, o.Rate, o.Kind
FROM   #O o
LEFT JOIN Products p ON p.ID = o.ServiceID
WHERE  @Detail = 1 AND o.Cur = 1
ORDER BY o.BookDate DESC;

/* ---------- SET 13: Danh sách phụ phí (chỉ khi kỳ ≤ 31 ngày) ---------- */
SELECT f.MainID, f.FeeID, f.Title, f.Rev
FROM   #Fee f JOIN #O o ON o.ID = f.MainID
WHERE  @Detail = 1 AND o.Cur = 1 AND o.InServe = 1;
