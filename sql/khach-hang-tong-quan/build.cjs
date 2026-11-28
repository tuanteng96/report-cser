// Sinh các file dQuery cho báo cáo "Tổng quan khách hàng".
// Chạy: node sql/khach-hang-tong-quan/build.cjs  -> ghi các file KH_TQ_*.sql cạnh file này.
// Các khối dùng chung (cơ sở, kỳ, hoạt động, đơn đầu tiên) giữ ĐỊNH NGHĨA GIỐNG NHAU
// giữa API số liệu và API danh sách khách (KH_TQ_DanhSach) -> bấm ô nào ra đúng danh sách đó.
const fs = require('fs')
const path = require('path')

// LƯU Ý dQuery: server chèn "SET @Tham_so = ..." NGAY SAU khối DECLARE tham số đầu file.
// Biến phụ tính từ tham số phải khai báo SAU một câu lệnh khác (ở đây: tạo #S).
const PARAMS = extra => `SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-17';
${extra || ''}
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
`

/* #Act: mọi lần khách "bước chân" tại cơ sở đã chọn trong [@W1, @D)
   O = đơn hoàn thành (Amt = ToPay), S = buổi dịch vụ đã làm (trừ thẻ), C = check-in */
const ACT = `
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
`

/* #First: đơn hoàn thành ĐẦU TIÊN của mỗi khách (mọi cơ sở) -> FirstStock = cơ sở của đơn đó */
const FIRST = `
/* ===== Đơn hoàn thành đầu tiên của khách ===== */
IF OBJECT_ID('tempdb..#First') IS NOT NULL DROP TABLE #First;
SELECT MemberID, Dt AS FirstDt, StockID AS FirstStock
INTO   #First
FROM (
    SELECT o.SenderID AS MemberID, o.CreateDate AS Dt, o.StockID,
           ROW_NUMBER() OVER (PARTITION BY o.SenderID ORDER BY o.CreateDate, o.ID) AS rn
    FROM   Orders o
    WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
) x
WHERE rn = 1 AND (@All = 1 OR StockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_First ON #First (MemberID);
`

/* #Pre: số dư hiện tại trong Members.Present (công nợ, ví, thẻ tiền, đã chi tiêu) của khách thuộc cơ sở */
const PRESENT = `
/* ===== Số dư hiện tại của khách (Members.Present) ===== */
IF OBJECT_ID('tempdb..#Pre') IS NOT NULL DROP TABLE #Pre;
SELECT m.ID AS MemberID,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.no') AS float), 0)                AS No,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.nap_vi') AS float), 0)            AS Vi,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.the_tien_kha_dung') AS float), 0) AS TheTien,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.da_chi_tieu') AS float), 0)       AS DaChiTieu
INTO   #Pre
FROM   Members m
WHERE  ISJSON(m.Present) = 1
  AND  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_Pre ON #Pre (MemberID);
`

/* #Rem: buổi dịch vụ CÒN LẠI (chưa làm, còn hạn) tại cơ sở đã chọn — số liệu hiện tại */
const REMAIN = `
/* ===== Buổi dịch vụ còn lại (chưa dùng, còn hạn) ===== */
IF OBJECT_ID('tempdb..#Rem') IS NOT NULL DROP TABLE #Rem;
SELECT s.MemberID, s.OrderItemID, COUNT(*) AS Buoi, SUM(CAST(ISNULL(s.Cost, 0) AS float)) AS GiaTri,
       MIN(s.EndDate) AS HetHan
INTO   #Rem
FROM   OrderService s
WHERE  ISNULL(s.Status, '') = '' AND ISNULL(s.IsPending, 0) = 0 AND s.MemberID > 0
  AND  ISNULL(s.IsWarrant, 0) = 0 AND ISNULL(s.IsAddFee, 0) = 0
  AND  (s.EndDate IS NULL OR s.EndDate >= @Now)
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
GROUP BY s.MemberID, s.OrderItemID;
`

/* #Mix: khách đã từng mua gì (mọi lúc, đơn hoàn thành tại cơ sở đã chọn)
   HasProd = sản phẩm, HasSvc = dịch vụ, HasPkg = thẻ liệu trình (> 1 buổi / 1 suất) hoặc thẻ tiền */
const MIX = `
/* ===== Khách đã từng mua: sản phẩm / dịch vụ / thẻ liệu trình ===== */
IF OBJECT_ID('tempdb..#Sess') IS NOT NULL DROP TABLE #Sess;
SELECT s.OrderItemID, COUNT(*) AS N INTO #Sess
FROM   OrderService s WHERE ISNULL(s.IsAddFee, 0) = 0 AND ISNULL(s.IsWarrant, 0) = 0
GROUP BY s.OrderItemID;
CREATE CLUSTERED INDEX IX_Sess ON #Sess (OrderItemID);

IF OBJECT_ID('tempdb..#Mix') IS NOT NULL DROP TABLE #Mix;
SELECT o.SenderID AS MemberID,
       MAX(CASE WHEN i.ProdOrService = 0 THEN 1 ELSE 0 END) AS HasProd,
       MAX(CASE WHEN i.ProdOrService = 1 THEN 1 ELSE 0 END) AS HasSvc,
       MAX(CASE WHEN i.ProdOrService = 4 THEN 1
                WHEN i.ProdOrService = 1 AND ISNULL(ss.N, 0) > CASE WHEN i.Qty > 0 THEN i.Qty ELSE 1 END THEN 1
                ELSE 0 END) AS HasPkg
INTO   #Mix
FROM   Orders o
JOIN   OrderItems i ON i.OrderID = o.ID
LEFT JOIN #Sess ss ON ss.OrderItemID = i.ID
WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY o.SenderID;
CREATE CLUSTERED INDEX IX_Mix ON #Mix (MemberID);
`

/* #Tier: hạng thành viên hiện tại */
const TIER = `
/* ===== Hạng thành viên hiện tại ===== */
IF OBJECT_ID('tempdb..#Tier') IS NOT NULL DROP TABLE #Tier;
SELECT MemberID, Title INTO #Tier
FROM (
    SELECT g.MemberID, mg.Title, mg.Point,
           ROW_NUMBER() OVER (PARTITION BY g.MemberID ORDER BY g.ID DESC) AS rn
    FROM   MemberInGroup g JOIN MemberGroups mg ON mg.ID = g.MemberGroupID
) x WHERE rn = 1;
CREATE CLUSTERED INDEX IX_Tier ON #Tier (MemberID);
`

/* Định nghĩa các tập khách (dùng chung cho API số liệu và danh sách) */
const SETS = `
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
`

const files = {}

/* ---------- 1. Tổng quan: 12 chỉ số + kỳ trước ---------- */
files.KH_TQ_TongQuan = `${PARAMS()}
-- Cửa sổ hoạt động: đủ cho kỳ này, kỳ trước, kỳ trước nữa (giữ chân) và 180 ngày (rời bỏ)
DECLARE @W1 datetime = CASE WHEN DATEADD(day, -2 * @Len, @F) < DATEADD(day, -180, @F)
                            THEN DATEADD(day, -2 * @Len, @F) ELSE DATEADD(day, -180, @F) END;
DECLARE @PPF datetime = DATEADD(day, -2 * @Len, @F);
DECLARE @RoutineMin int = 2 * CEILING(@Len / 30.0); -- >= 2 buổi dịch vụ / 30 ngày
${ACT}${FIRST}${PRESENT}${SETS}
IF OBJECT_ID('tempdb..#ActivePP') IS NOT NULL DROP TABLE #ActivePP;
SELECT DISTINCT MemberID INTO #ActivePP FROM #Act WHERE Dt >= @PPF AND Dt < @PF;

-- Lần hoạt động cuối (tại cơ sở) tính đến cuối kỳ / cuối kỳ trước
IF OBJECT_ID('tempdb..#Last') IS NOT NULL DROP TABLE #Last;
SELECT MemberID, MAX(Dt) AS LastDt, MAX(CASE WHEN Dt < @F THEN Dt END) AS LastPrev
INTO   #Last FROM #Act GROUP BY MemberID;

-- App: khách đã đăng nhập app (AppHistory) — khách thuộc cơ sở
IF OBJECT_ID('tempdb..#App') IS NOT NULL DROP TABLE #App;
SELECT h.AccID AS MemberID, MIN(h.CreateDate) AS FirstApp INTO #App
FROM   AppHistory h JOIN Members m ON m.ID = h.AccID
WHERE  h.AccType = 'M' AND h.CreateDate < @D
  AND  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
GROUP BY h.AccID;

-- Đơn / lịch khách tự tạo trên App (UserID = 0)
IF OBJECT_ID('tempdb..#AppConv') IS NOT NULL DROP TABLE #AppConv;
SELECT o.SenderID AS MemberID, o.CreateDate AS Dt INTO #AppConv
FROM   Orders o
WHERE  ISNULL(o.UserID, 0) = 0 AND o.SenderID > 0 AND o.Status <> 'cancel'
  AND  o.CreateDate >= @PF AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT b.MemberID, b.CreateDate FROM MemberBook b
WHERE  ISNULL(b.UserID, 0) = 0 AND b.MemberID > 0
  AND  b.CreateDate >= @PF AND b.CreateDate < @D
  AND  (@All = 1 OR b.StockID IN (SELECT StockID FROM #S));

SELECT
  TotalUnique     = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))),
  TotalUniquePrev = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate < @F AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))),
  NewCount        = (SELECT COUNT(*) FROM #First WHERE FirstDt >= @F AND FirstDt < @D),
  NewPrev         = (SELECT COUNT(*) FROM #First WHERE FirstDt >= @PF AND FirstDt < @F),
  Active          = (SELECT COUNT(*) FROM #Active),
  ActivePrev      = (SELECT COUNT(*) FROM #ActivePrev),
  Retained        = (SELECT COUNT(*) FROM #ActivePrev p WHERE EXISTS (SELECT 1 FROM #Active a WHERE a.MemberID = p.MemberID)),
  RetainedPrev    = (SELECT COUNT(*) FROM #ActivePP p WHERE EXISTS (SELECT 1 FROM #ActivePrev a WHERE a.MemberID = p.MemberID)),
  ActivePP        = (SELECT COUNT(*) FROM #ActivePP),
  Revenue         = (SELECT ISNULL(SUM(Rev), 0) FROM #Active),
  RevenuePrev     = (SELECT ISNULL(SUM(Rev), 0) FROM #ActivePrev),
  Buyers          = (SELECT COUNT(*) FROM #Active WHERE Orders > 0),
  BuyersPrev      = (SELECT COUNT(*) FROM #ActivePrev WHERE Orders > 0),
  OrderCount      = (SELECT ISNULL(SUM(Orders), 0) FROM #Active),
  OrderCountPrev  = (SELECT ISNULL(SUM(Orders), 0) FROM #ActivePrev),
  AppUsers        = (SELECT COUNT(*) FROM #App),
  AppUsersPrev    = (SELECT COUNT(*) FROM #App WHERE FirstApp < @F),
  Churn           = (SELECT COUNT(*) FROM #Last WHERE LastDt >= DATEADD(day, -180, @D) AND LastDt < DATEADD(day, -60, @D)),
  ChurnPrev       = (SELECT COUNT(*) FROM #Last WHERE LastPrev >= DATEADD(day, -180, @F) AND LastPrev < DATEADD(day, -60, @F)),
  Visits          = (SELECT ISNULL(SUM(Visits), 0) FROM #Active),
  VisitsPrev      = (SELECT ISNULL(SUM(Visits), 0) FROM #ActivePrev),
  WalletCustomers = (SELECT COUNT(*) FROM #Pre WHERE Vi + TheTien > 0),
  WalletBalance   = (SELECT ISNULL(SUM(Vi + TheTien), 0) FROM #Pre WHERE Vi + TheTien > 0),
  Routine         = (SELECT COUNT(*) FROM #Active WHERE Svc >= @RoutineMin),
  RoutinePrev     = (SELECT COUNT(*) FROM #ActivePrev WHERE Svc >= @RoutineMin),
  RoutineMin      = @RoutineMin,
  AppConversions  = (SELECT COUNT(*) FROM #AppConv WHERE Dt >= @F),
  AppConvPrev     = (SELECT COUNT(*) FROM #AppConv WHERE Dt < @F),
  Days            = @Len;
`

/* ---------- 2. Xu hướng 12 tháng + nguồn khách ---------- */
files.KH_TQ_XuHuong = `${PARAMS()}
DECLARE @M0 datetime = DATEADD(month, -11, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- đầu tháng cách 11 tháng
DECLARE @W1 datetime = @M0;
${ACT}${FIRST}${SETS}
-- Lưới 12 tháng
;WITH M AS (
    SELECT 0 AS i, @M0 AS MS
    UNION ALL SELECT i + 1, DATEADD(month, 1, MS) FROM M WHERE i < 11
)
SELECT FORMAT(M.MS, 'yyyy-MM') AS Month,
       NewCustomers       = (SELECT COUNT(*) FROM #First f WHERE f.FirstDt >= M.MS AND f.FirstDt < DATEADD(month, 1, M.MS)),
       ActiveCustomers    = (SELECT COUNT(DISTINCT a.MemberID) FROM #Act a WHERE a.Dt >= M.MS AND a.Dt < DATEADD(month, 1, M.MS)),
       Revenue            = (SELECT ISNULL(SUM(a.Amt), 0) FROM #Act a WHERE a.K = 'O' AND a.Dt >= M.MS AND a.Dt < DATEADD(month, 1, M.MS))
FROM M ORDER BY M.MS;

-- Nguồn khách của khách hoạt động trong kỳ
SELECT ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định') AS Name, COUNT(*) AS Value
FROM   #Active a JOIN Members m ON m.ID = a.MemberID
GROUP BY ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định')
ORDER BY Value DESC;
`

/* ---------- 3. Chân dung khách hoạt động ---------- */
files.KH_TQ_ChanDung = `${PARAMS()}
DECLARE @W1 datetime = @PF;
${ACT}${SETS}${TIER}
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
`

/* ---------- 4. Giữ chân: R30/60/90, cohort 6 tháng, thẻ & công nợ ---------- */
files.KH_TQ_GiuChan = `${PARAMS()}
DECLARE @C0 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- tháng cohort đầu
DECLARE @W1 datetime = CASE WHEN DATEADD(day, -90, @F) < @C0 THEN DATEADD(day, -90, @F) ELSE @C0 END;
DECLARE @W60 datetime = DATEADD(day, -60, @D);
${ACT}${FIRST}${PRESENT}${REMAIN}
-- Tỷ lệ quay lại N ngày: nhóm khách có đơn đầu trong [@F - N, @D - N) (đủ N ngày theo dõi)
SELECT N.N AS Days,
       Cohort   = (SELECT COUNT(*) FROM #First f WHERE f.FirstDt >= DATEADD(day, -N.N, @F) AND f.FirstDt < DATEADD(day, -N.N, @D)),
       Returned = (SELECT COUNT(*) FROM #First f
                   WHERE f.FirstDt >= DATEADD(day, -N.N, @F) AND f.FirstDt < DATEADD(day, -N.N, @D)
                     AND EXISTS (SELECT 1 FROM #Act a WHERE a.MemberID = f.MemberID
                                  AND a.Dt >= DATEADD(day, 1, CAST(CAST(f.FirstDt AS date) AS datetime))
                                  AND a.Dt < DATEADD(day, N.N, f.FirstDt)))
FROM (VALUES (30), (60), (90)) N(N);

-- Cohort: khách có đơn đầu trong tháng m0, % có hoạt động ở tháng m0 + k
;WITH C AS (
    SELECT f.MemberID, DATEFROMPARTS(YEAR(f.FirstDt), MONTH(f.FirstDt), 1) AS M0
    FROM   #First f WHERE f.FirstDt >= @C0 AND f.FirstDt < @D
), A AS (
    SELECT DISTINCT a.MemberID, DATEFROMPARTS(YEAR(a.Dt), MONTH(a.Dt), 1) AS MA FROM #Act a WHERE a.Dt >= @C0
)
SELECT FORMAT(C.M0, 'yyyy-MM') AS Month, DATEDIFF(month, C.M0, A.MA) AS K, COUNT(DISTINCT C.MemberID) AS N
FROM   C JOIN A ON A.MemberID = C.MemberID AND A.MA >= C.M0
GROUP BY C.M0, DATEDIFF(month, C.M0, A.MA)
UNION ALL
SELECT FORMAT(M0, 'yyyy-MM'), -1, COUNT(*) FROM C GROUP BY M0   -- K = -1: quy mô cohort
ORDER BY 1, 2;

-- Thẻ & công nợ (số dư hiện tại)
IF OBJECT_ID('tempdb..#Recent') IS NOT NULL DROP TABLE #Recent;
SELECT DISTINCT MemberID INTO #Recent FROM #Act WHERE Dt >= @W60;

IF OBJECT_ID('tempdb..#Forgot') IS NOT NULL DROP TABLE #Forgot;
SELECT MemberID, SUM(V) AS V INTO #Forgot FROM (
    SELECT MemberID, GiaTri AS V FROM #Rem
    UNION ALL SELECT MemberID, TheTien FROM #Pre WHERE TheTien > 0
) x WHERE NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = x.MemberID)
GROUP BY MemberID;

SELECT
  ForgottenCards      = (SELECT COUNT(*) FROM #Forgot),
  ForgottenCardsValue = (SELECT ISNULL(SUM(V), 0) FROM #Forgot),
  ExpiringCards       = (SELECT COUNT(DISTINCT MemberID) FROM #Rem WHERE Buoi <= 2 OR HetHan < DATEADD(day, 30, @Now)),
  LockedDebtUsers     = (SELECT COUNT(*) FROM #Pre p WHERE p.No > 0 AND NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = p.MemberID)),
  LockedDebtValue     = (SELECT ISNULL(SUM(No), 0) FROM #Pre p WHERE p.No > 0 AND NOT EXISTS (SELECT 1 FROM #Recent r WHERE r.MemberID = p.MemberID)),
  DebtUsers           = (SELECT COUNT(*) FROM #Pre WHERE No > 0),
  DebtValue           = (SELECT ISNULL(SUM(No), 0) FROM #Pre WHERE No > 0);
`

/* ---------- 5. Hành vi & chi tiêu ---------- */
files.KH_TQ_HanhVi = `${PARAMS()}
DECLARE @W1 datetime = @PF;
${ACT}${FIRST}${PRESENT}${SETS}${MIX}
-- Số đơn hoàn thành mọi lúc (để tìm khách chưa mua / chỉ đơn 0đ)
IF OBJECT_ID('tempdb..#OrdAll') IS NOT NULL DROP TABLE #OrdAll;
SELECT o.SenderID AS MemberID, COUNT(*) AS N, SUM(CAST(ISNULL(o.ToPay, 0) AS float)) AS Total
INTO   #OrdAll FROM Orders o WHERE o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
GROUP BY o.SenderID;
CREATE CLUSTERED INDEX IX_OrdAll ON #OrdAll (MemberID);

-- Mua gì TRONG KỲ (khách có đơn)
IF OBJECT_ID('tempdb..#MixP') IS NOT NULL DROP TABLE #MixP;
SELECT o.SenderID AS MemberID,
       MAX(CASE WHEN i.ProdOrService = 0 THEN 1 ELSE 0 END) AS P,
       MAX(CASE WHEN i.ProdOrService IN (1, 4) THEN 1 ELSE 0 END) AS S
INTO   #MixP
FROM   Orders o JOIN OrderItems i ON i.OrderID = o.ID
WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate >= @F AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY o.SenderID;

SELECT
  LeadZeroPurchase     = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate >= @F AND m.CreateDate < @D
                            AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
                            AND NOT EXISTS (SELECT 1 FROM #OrdAll o WHERE o.MemberID = m.ID)),
  LeadFreeTrial        = (SELECT COUNT(*) FROM #Active a JOIN #OrdAll o ON o.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND o.N = 1 AND o.Total = 0),
  SingleSessionOnly    = (SELECT COUNT(*) FROM #Active a JOIN #Mix x ON x.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND x.HasSvc = 1 AND x.HasPkg = 0),
  ServiceOnlyNoProduct = (SELECT COUNT(*) FROM #Active a JOIN #Mix x ON x.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND x.HasSvc = 1 AND x.HasProd = 0),
  Buyers               = (SELECT COUNT(*) FROM #Active WHERE Orders > 0),
  OrderCount           = (SELECT ISNULL(SUM(Orders), 0) FROM #Active),
  Revenue              = (SELECT ISNULL(SUM(Rev), 0) FROM #Active),
  LifetimeSpend        = (SELECT ISNULL(AVG(p.DaChiTieu), 0) FROM #Active a JOIN #Pre p ON p.MemberID = a.MemberID WHERE a.Orders > 0),
  LifetimeSpendPrev    = (SELECT ISNULL(AVG(p.DaChiTieu), 0) FROM #ActivePrev a JOIN #Pre p ON p.MemberID = a.MemberID WHERE a.Orders > 0),
  CrossSell            = (SELECT COUNT(*) FROM #MixP WHERE P = 1 AND S = 1),
  BuyersPrev           = (SELECT COUNT(*) FROM #ActivePrev WHERE Orders > 0),
  OrderCountPrev       = (SELECT ISNULL(SUM(Orders), 0) FROM #ActivePrev);

-- Khách quay lại (không phải khách mới trong kỳ): 1 = chỉ trừ thẻ, 2 = chỉ mua mới, 3 = cả hai
SELECT CASE WHEN a.Orders = 0 THEN 1 WHEN a.Svc = 0 THEN 2 ELSE 3 END AS Grp, COUNT(*) AS Value
FROM   #Active a
WHERE  (a.Orders > 0 OR a.Svc > 0)
  AND  NOT EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @F)
GROUP BY CASE WHEN a.Orders = 0 THEN 1 WHEN a.Svc = 0 THEN 2 ELSE 3 END;

-- Mua trong kỳ: SVC = chỉ dịch vụ / thẻ, PROD = chỉ sản phẩm, BOTH = cả hai
SELECT CASE WHEN P = 1 AND S = 1 THEN 'BOTH' WHEN P = 1 THEN 'PROD' ELSE 'SVC' END AS Grp, COUNT(*) AS Value
FROM   #MixP WHERE P = 1 OR S = 1
GROUP BY CASE WHEN P = 1 AND S = 1 THEN 'BOTH' WHEN P = 1 THEN 'PROD' ELSE 'SVC' END;

-- Phân bổ chi tiêu trong kỳ (khách có đơn)
SELECT CASE WHEN Rev < 1000000 THEN 1 WHEN Rev < 3000000 THEN 2 WHEN Rev < 5000000 THEN 3
            WHEN Rev < 10000000 THEN 4 ELSE 5 END AS Bucket, COUNT(*) AS Value
FROM   #Active WHERE Orders > 0
GROUP BY CASE WHEN Rev < 1000000 THEN 1 WHEN Rev < 3000000 THEN 2 WHEN Rev < 5000000 THEN 3
              WHEN Rev < 10000000 THEN 4 ELSE 5 END;
`

/* ---------- 6. So sánh cơ sở ---------- */
files.KH_TQ_SoSanh = `${PARAMS()}
DECLARE @W1 datetime = @PF;
${ACT}${FIRST}
IF OBJECT_ID('tempdb..#SA') IS NOT NULL DROP TABLE #SA;
SELECT StockID, MemberID,
       SUM(CASE WHEN K = 'O' AND Dt >= @F THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' AND Dt >= @F THEN 1 ELSE 0 END)   AS Orders,
       MAX(CASE WHEN Dt >= @F THEN 1 ELSE 0 END)               AS Cur,
       MAX(CASE WHEN Dt < @F THEN 1 ELSE 0 END)                AS Prev
INTO   #SA FROM #Act GROUP BY StockID, MemberID;

IF OBJECT_ID('tempdb..#App') IS NOT NULL DROP TABLE #App;
SELECT DISTINCT h.AccID AS MemberID INTO #App FROM AppHistory h WHERE h.AccType = 'M' AND h.CreateDate < @D;

SELECT x.StockID,
       Active      = SUM(x.Cur),
       NewCount    = (SELECT COUNT(*) FROM #First f WHERE f.FirstStock = x.StockID AND f.FirstDt >= @F AND f.FirstDt < @D),
       Revenue     = SUM(x.Rev),
       Orders      = SUM(x.Orders),
       ActivePrev  = SUM(x.Prev),
       Retained    = SUM(CASE WHEN x.Prev = 1 AND x.Cur = 1 THEN 1 ELSE 0 END),
       TotalUnique = (SELECT COUNT(*) FROM Members m WHERE m.ByStockID = x.StockID AND m.CreateDate < @D),
       AppUsers    = (SELECT COUNT(*) FROM Members m JOIN #App p ON p.MemberID = m.ID WHERE m.ByStockID = x.StockID AND m.CreateDate < @D)
FROM   #SA x
GROUP BY x.StockID
ORDER BY SUM(x.Rev) DESC;
`

/* ---------- 7. RFM (365 ngày đến hết kỳ) ---------- */
const RFM = `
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
`
files.KH_TQ_RFM = `${PARAMS()}
DECLARE @W1 datetime = DATEADD(day, -365, @D);
${ACT}${RFM}
SELECT Seg, COUNT(*) AS Count, SUM(Mon) AS Revenue, AVG(Mon) AS AvgSpend,
       AVG(CAST(Freq AS float)) AS AvgFreq, AVG(CAST(Rec AS float)) AS AvgRecency
FROM   #Seg GROUP BY Seg;
`

/* ---------- 8. App & Loyalty ---------- */
files.KH_TQ_App = `${PARAMS()}
IF OBJECT_ID('tempdb..#M') IS NOT NULL DROP TABLE #M;
SELECT m.ID AS MemberID INTO #M FROM Members m
WHERE m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_M ON #M (MemberID);

IF OBJECT_ID('tempdb..#App') IS NOT NULL DROP TABLE #App;
SELECT h.AccID AS MemberID, MIN(h.CreateDate) AS FirstApp, MAX(ISNULL(h.UpdateDate, h.CreateDate)) AS LastApp
INTO   #App FROM AppHistory h JOIN #M m ON m.MemberID = h.AccID
WHERE  h.AccType = 'M' AND h.CreateDate < @D GROUP BY h.AccID;

IF OBJECT_ID('tempdb..#Book') IS NOT NULL DROP TABLE #Book;
SELECT b.MemberID, b.CreateDate INTO #Book FROM MemberBook b
WHERE  ISNULL(b.UserID, 0) = 0 AND b.MemberID > 0 AND b.CreateDate >= @PF AND b.CreateDate < @D
  AND  (@All = 1 OR b.StockID IN (SELECT StockID FROM #S));

IF OBJECT_ID('tempdb..#GH') IS NOT NULL DROP TABLE #GH;
SELECT h.MemberID, h.CreateDate, h.SetGroupTitle, h.SetGroupPoint,
       (SELECT TOP 1 r.RemoveGroupPoint FROM MemberGroupHistory r
         WHERE r.MemberID = h.MemberID AND r.RemoveGroupID > 0 AND r.ID < h.ID ORDER BY r.ID DESC) AS OldPoint
INTO   #GH
FROM   MemberGroupHistory h JOIN #M m ON m.MemberID = h.MemberID
WHERE  h.SetGroupID > 0 AND h.CreateDate >= @PF AND h.CreateDate < @D;

SELECT
  TotalUnique    = (SELECT COUNT(*) FROM #M),
  AppUsers       = (SELECT COUNT(*) FROM #App),
  AppUsersPrev   = (SELECT COUNT(*) FROM #App WHERE FirstApp < @F),
  TotalPrev      = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate < @F AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))),
  LoggedIn       = (SELECT COUNT(DISTINCT t.AccID) FROM NotiToken t JOIN #M m ON m.MemberID = t.AccID WHERE t.AccType = 'M' AND ISNULL(t.IsLogout, 0) = 0),
  Mau            = (SELECT COUNT(*) FROM #App WHERE LastApp >= DATEADD(day, -30, @D)),
  MauPrev        = (SELECT COUNT(*) FROM #App WHERE LastApp >= DATEADD(day, -30, @F) AND FirstApp < @F),
  AppBookings    = (SELECT COUNT(*) FROM #Book WHERE CreateDate >= @F),
  AppBookingsPrev= (SELECT COUNT(*) FROM #Book WHERE CreateDate < @F),
  AppBookers     = (SELECT COUNT(DISTINCT MemberID) FROM #Book WHERE CreateDate >= @F),
  -- Đổi quà / đổi sao: Voucher của khách có tiêu đề chứa "Đổi quà" hoặc "Đổi sao", tạo trong kỳ
  RewardCustomers= (SELECT COUNT(DISTINCT v.MemberID) FROM Voucher v JOIN #M m ON m.MemberID = v.MemberID
                    WHERE (v.Title LIKE N'%Đổi quà%' OR v.Title LIKE N'%Đổi sao%') AND v.CreateDate >= @F AND v.CreateDate < @D),
  RewardCount    = (SELECT COUNT(*) FROM Voucher v JOIN #M m ON m.MemberID = v.MemberID
                    WHERE (v.Title LIKE N'%Đổi quà%' OR v.Title LIKE N'%Đổi sao%') AND v.CreateDate >= @F AND v.CreateDate < @D),
  RewardPrev     = (SELECT COUNT(DISTINCT v.MemberID) FROM Voucher v JOIN #M m ON m.MemberID = v.MemberID
                    WHERE (v.Title LIKE N'%Đổi quà%' OR v.Title LIKE N'%Đổi sao%') AND v.CreateDate >= @PF AND v.CreateDate < @F),
  -- Minigame: Contact có EndDate (hạn giải thưởng), MemberID = khách, Status 0 chưa dùng / 3 đã dùng, DepartmentID = chương trình
  GameCustomers  = (SELECT COUNT(DISTINCT c.MemberID) FROM Contact c
                    WHERE c.EndDate IS NOT NULL AND c.MemberID > 0 AND c.CreateDate >= @F AND c.CreateDate < @D
                      AND (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))),
  GamePrizes     = (SELECT COUNT(*) FROM Contact c
                    WHERE c.EndDate IS NOT NULL AND c.MemberID > 0 AND c.CreateDate >= @F AND c.CreateDate < @D
                      AND (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))),
  GameUsed       = (SELECT COUNT(*) FROM Contact c
                    WHERE c.EndDate IS NOT NULL AND c.MemberID > 0 AND c.Status = 3 AND c.CreateDate >= @F AND c.CreateDate < @D
                      AND (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))),
  GamePrev       = (SELECT COUNT(DISTINCT c.MemberID) FROM Contact c
                    WHERE c.EndDate IS NOT NULL AND c.MemberID > 0 AND c.CreateDate >= @PF AND c.CreateDate < @F
                      AND (@All = 1 OR c.StockID IN (SELECT StockID FROM #S)));

-- Lên / xuống hạng trong kỳ (Cur) và kỳ trước (Prev)
SELECT CASE WHEN ISNULL(OldPoint, 0) > ISNULL(SetGroupPoint, 0) THEN 'DOWN' ELSE 'UP' END AS Dir,
       CASE WHEN ISNULL(OldPoint, 0) > ISNULL(SetGroupPoint, 0) THEN N'Hạ hạng' ELSE SetGroupTitle END AS Title,
       MAX(SetGroupPoint) AS Point,
       COUNT(DISTINCT CASE WHEN CreateDate >= @F THEN MemberID END) AS Cur,
       COUNT(DISTINCT CASE WHEN CreateDate < @F THEN MemberID END)  AS Prev
FROM   #GH
GROUP BY CASE WHEN ISNULL(OldPoint, 0) > ISNULL(SetGroupPoint, 0) THEN 'DOWN' ELSE 'UP' END,
         CASE WHEN ISNULL(OldPoint, 0) > ISNULL(SetGroupPoint, 0) THEN N'Hạ hạng' ELSE SetGroupTitle END
ORDER BY 1 DESC, 3;
`

/* ---------- 9. Danh sách khách cho mọi ô ---------- */
files.KH_TQ_DanhSach = `${PARAMS(`DECLARE @Key varchar(50) = 'ACTIVE';
DECLARE @Sub nvarchar(200) = '';
DECLARE @Q nvarchar(100) = '';
DECLARE @PageIndex int = 1;
DECLARE @PageSize int = 20;`)}
/* @Key: mã ô được bấm; @Sub: giá trị con (vd. nguồn, nhóm tuổi, tháng|k, cơ sở|loại).
   Kết quả: [0] = tổng số dòng, [1] = trang khách. V = giá trị chính của khách theo ô (doanh số, số lần...) */
DECLARE @PPF datetime = DATEADD(day, -2 * @Len, @F);
DECLARE @C0 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1));
DECLARE @M0 datetime = DATEADD(month, -11, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1));
DECLARE @R365 datetime = DATEADD(day, -365, @D);
DECLARE @W1 datetime = (SELECT MIN(v) FROM (VALUES (DATEADD(day, -2 * @Len, @F)), (DATEADD(day, -180, @F)), (@M0), (@C0), (DATEADD(day, -90, @F)), (@R365)) t(v));
DECLARE @RoutineMin int = 2 * CEILING(@Len / 30.0);
DECLARE @W60 datetime = DATEADD(day, -60, @D);
DECLARE @Sub1 nvarchar(200) = CASE WHEN CHARINDEX('|', @Sub) > 0 THEN LEFT(@Sub, CHARINDEX('|', @Sub) - 1) ELSE @Sub END;
DECLARE @Sub2 nvarchar(200) = CASE WHEN CHARINDEX('|', @Sub) > 0 THEN SUBSTRING(@Sub, CHARINDEX('|', @Sub) + 1, 200) ELSE '' END;

IF OBJECT_ID('tempdb..#L') IS NOT NULL DROP TABLE #L;
CREATE TABLE #L (MemberID int PRIMARY KEY, V float, V2 float);
${ACT}${FIRST}${PRESENT}${SETS}
IF @Key = 'TOTAL'
  INSERT INTO #L SELECT m.ID, NULL, NULL FROM Members m WHERE m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
ELSE IF @Key = 'NEW'
  INSERT INTO #L SELECT f.MemberID, a.Rev, a.Orders FROM #First f LEFT JOIN #Active a ON a.MemberID = f.MemberID WHERE f.FirstDt >= @F AND f.FirstDt < @D;
ELSE IF @Key = 'ACTIVE'
  INSERT INTO #L SELECT MemberID, Rev, Visits FROM #Active;
ELSE IF @Key = 'RETURNING'
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Visits FROM #Active a
  WHERE NOT EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @F AND f.FirstDt < @D);
ELSE IF @Key = 'RETAINED'
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Visits FROM #Active a JOIN #ActivePrev p ON p.MemberID = a.MemberID;
ELSE IF @Key = 'LOST'
  INSERT INTO #L SELECT p.MemberID, p.Rev, p.Visits FROM #ActivePrev p WHERE NOT EXISTS (SELECT 1 FROM #Active a WHERE a.MemberID = p.MemberID);
ELSE IF @Key = 'BUYERS'
  INSERT INTO #L SELECT MemberID, Rev, Orders FROM #Active WHERE Orders > 0;
ELSE IF @Key = 'VISITS'
  INSERT INTO #L SELECT MemberID, Visits, Svc FROM #Active;
ELSE IF @Key = 'ROUTINE'
  INSERT INTO #L SELECT MemberID, Svc, Visits FROM #Active WHERE Svc >= @RoutineMin;
ELSE IF @Key = 'WALLET'
  INSERT INTO #L SELECT MemberID, Vi + TheTien, Vi FROM #Pre WHERE Vi + TheTien > 0;
ELSE IF @Key = 'CHURN'
  INSERT INTO #L SELECT MemberID, DATEDIFF(day, MAX(Dt), @D), NULL FROM #Act GROUP BY MemberID
  HAVING MAX(Dt) >= DATEADD(day, -180, @D) AND MAX(Dt) < DATEADD(day, -60, @D);
ELSE IF @Key IN ('APP_USERS', 'MAU')
  INSERT INTO #L SELECT h.AccID, DATEDIFF(day, MAX(ISNULL(h.UpdateDate, h.CreateDate)), @D), NULL
  FROM AppHistory h JOIN Members m ON m.ID = h.AccID
  WHERE h.AccType = 'M' AND h.CreateDate < @D AND m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
  GROUP BY h.AccID
  HAVING @Key = 'APP_USERS' OR MAX(ISNULL(h.UpdateDate, h.CreateDate)) >= DATEADD(day, -30, @D);
ELSE IF @Key = 'APP_LOGGED'
  INSERT INTO #L SELECT DISTINCT t.AccID, NULL, NULL FROM NotiToken t JOIN Members m ON m.ID = t.AccID
  WHERE t.AccType = 'M' AND ISNULL(t.IsLogout, 0) = 0 AND m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
ELSE IF @Key IN ('APP_CONV', 'APP_BOOK')
  INSERT INTO #L SELECT MemberID, COUNT(*), NULL FROM (
      SELECT o.SenderID AS MemberID FROM Orders o
      WHERE @Key = 'APP_CONV' AND ISNULL(o.UserID, 0) = 0 AND o.SenderID > 0 AND o.Status <> 'cancel'
        AND o.CreateDate >= @F AND o.CreateDate < @D AND (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
      UNION ALL
      SELECT b.MemberID FROM MemberBook b
      WHERE ISNULL(b.UserID, 0) = 0 AND b.MemberID > 0 AND b.CreateDate >= @F AND b.CreateDate < @D
        AND (@All = 1 OR b.StockID IN (SELECT StockID FROM #S))
  ) x GROUP BY MemberID;
ELSE IF @Key = 'SOURCE'
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Visits FROM #Active a JOIN Members m ON m.ID = a.MemberID
  WHERE ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định') = @Sub;
ELSE IF @Key = 'MONTH'   -- @Sub = 'yyyy-MM|NEW' / 'yyyy-MM|ACTIVE' / 'yyyy-MM|RETURNING'
BEGIN
  DECLARE @MS datetime = CAST(@Sub1 + '-01' AS datetime);
  INSERT INTO #L SELECT a.MemberID, SUM(CASE WHEN a.K = 'O' THEN a.Amt ELSE 0 END), COUNT(DISTINCT CAST(a.Dt AS date))
  FROM #Act a WHERE a.Dt >= @MS AND a.Dt < DATEADD(month, 1, @MS)
    AND (@Sub2 = 'ACTIVE'
         OR (@Sub2 = 'NEW' AND EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @MS AND f.FirstDt < DATEADD(month, 1, @MS)))
         OR (@Sub2 = 'RETURNING' AND NOT EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @MS AND f.FirstDt < DATEADD(month, 1, @MS))))
  GROUP BY a.MemberID;
  IF @Sub2 = 'NEW'  -- khách mới không có hoạt động ghi nhận tại cơ sở (vẫn tính)
    INSERT INTO #L SELECT f.MemberID, 0, 0 FROM #First f WHERE f.FirstDt >= @MS AND f.FirstDt < DATEADD(month, 1, @MS)
      AND NOT EXISTS (SELECT 1 FROM #L l WHERE l.MemberID = f.MemberID);
END
ELSE IF @Key = 'DIM'     -- @Sub = 'GENDER|Nữ', 'AGE|25-34', 'TIER|...', 'JOB|...', 'SOURCE|...'
BEGIN
${TIER.replace(/^/gm, '  ')}
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Orders FROM #Active a JOIN Members m ON m.ID = a.MemberID
  LEFT JOIN #Tier t ON t.MemberID = a.MemberID
  WHERE (@Sub1 = 'GENDER' AND (CASE m.Gender WHEN 0 THEN N'Nữ' WHEN 1 THEN N'Nam' ELSE N'Chưa nhập' END) = @Sub2)
     OR (@Sub1 = 'AGE' AND (CASE WHEN m.BirthDate IS NULL OR YEAR(m.BirthDate) < 1900 THEN N'Chưa nhập'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 18 THEN N'<18'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 25 THEN N'18-24'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 35 THEN N'25-34'
            WHEN DATEDIFF(year, m.BirthDate, @To) < 45 THEN N'35-44'
            ELSE N'45+' END) = @Sub2)
     OR (@Sub1 = 'TIER' AND ISNULL(t.Title, N'Chưa phân hạng') = @Sub2)
     OR (@Sub1 = 'JOB' AND ISNULL(NULLIF(LTRIM(RTRIM(m.Jobs)), ''), N'Chưa nhập') = @Sub2)
     OR (@Sub1 = 'SOURCE' AND ISNULL(NULLIF(LTRIM(RTRIM(m.Source)), ''), N'Không xác định') = @Sub2);
END
ELSE IF @Key IN ('R30', 'R60', 'R90')   -- nhóm khách đơn đầu; V = 1 nếu đã quay lại
BEGIN
  DECLARE @N int = CAST(SUBSTRING(@Key, 2, 3) AS int);
  INSERT INTO #L SELECT f.MemberID,
         CASE WHEN EXISTS (SELECT 1 FROM #Act a WHERE a.MemberID = f.MemberID
                            AND a.Dt >= DATEADD(day, 1, CAST(CAST(f.FirstDt AS date) AS datetime))
                            AND a.Dt < DATEADD(day, @N, f.FirstDt)) THEN 1 ELSE 0 END, NULL
  FROM #First f WHERE f.FirstDt >= DATEADD(day, -@N, @F) AND f.FirstDt < DATEADD(day, -@N, @D);
  IF @Sub = '1' DELETE FROM #L WHERE V = 0;
END
ELSE IF @Key = 'COHORT'  -- @Sub = 'yyyy-MM|k'
BEGIN
  DECLARE @CM datetime = CAST(@Sub1 + '-01' AS datetime);
  DECLARE @CK int = TRY_CAST(@Sub2 AS int);
  INSERT INTO #L SELECT f.MemberID, NULL, NULL FROM #First f
  WHERE f.FirstDt >= @CM AND f.FirstDt < DATEADD(month, 1, @CM)
    AND (@CK IS NULL OR @CK < 0 OR EXISTS (SELECT 1 FROM #Act a WHERE a.MemberID = f.MemberID
          AND a.Dt >= DATEADD(month, @CK, @CM) AND a.Dt < DATEADD(month, @CK + 1, @CM)));
END
ELSE IF @Key IN ('FORGOT', 'EXPIRING')
BEGIN
${REMAIN.replace(/^/gm, '  ')}
  IF @Key = 'FORGOT'
    INSERT INTO #L SELECT MemberID, SUM(V), SUM(B) FROM (
        SELECT MemberID, GiaTri AS V, Buoi AS B FROM #Rem
        UNION ALL SELECT MemberID, TheTien, 0 FROM #Pre WHERE TheTien > 0
    ) x WHERE NOT EXISTS (SELECT 1 FROM #Act r WHERE r.MemberID = x.MemberID AND r.Dt >= @W60)
    GROUP BY MemberID;
  ELSE
    INSERT INTO #L SELECT MemberID, MIN(Buoi), DATEDIFF(day, @Now, MIN(HetHan)) FROM #Rem
    WHERE Buoi <= 2 OR HetHan < DATEADD(day, 30, @Now) GROUP BY MemberID;
END
ELSE IF @Key = 'BADDEBT'
  INSERT INTO #L SELECT p.MemberID, p.No, NULL FROM #Pre p WHERE p.No > 0
  AND NOT EXISTS (SELECT 1 FROM #Act r WHERE r.MemberID = p.MemberID AND r.Dt >= @W60);
ELSE IF @Key = 'DEBT'
  INSERT INTO #L SELECT p.MemberID, p.No, NULL FROM #Pre p WHERE p.No > 0;
ELSE IF @Key = 'LEAD_ZERO'
  INSERT INTO #L SELECT m.ID, NULL, NULL FROM Members m WHERE m.CreateDate >= @F AND m.CreateDate < @D
  AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
  AND NOT EXISTS (SELECT 1 FROM Orders o WHERE o.SenderID = m.ID AND o.Status = 'finish' AND o.CreateDate < @D);
ELSE IF @Key = 'LEAD_FREE'
  INSERT INTO #L SELECT a.MemberID, 0, 1 FROM #Active a
  WHERE a.Orders > 0 AND (SELECT COUNT(*) FROM Orders o WHERE o.SenderID = a.MemberID AND o.Status = 'finish' AND o.CreateDate < @D) = 1
    AND (SELECT SUM(CAST(ISNULL(o.ToPay, 0) AS float)) FROM Orders o WHERE o.SenderID = a.MemberID AND o.Status = 'finish' AND o.CreateDate < @D) = 0;
ELSE IF @Key IN ('SINGLE', 'SVC_ONLY')
BEGIN
${MIX.replace(/^/gm, '  ')}
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Orders FROM #Active a JOIN #Mix x ON x.MemberID = a.MemberID
  WHERE a.Orders > 0 AND x.HasSvc = 1 AND ((@Key = 'SINGLE' AND x.HasPkg = 0) OR (@Key = 'SVC_ONLY' AND x.HasProd = 0));
END
ELSE IF @Key IN ('MIX', 'CROSS')   -- @Sub = SVC / PROD / BOTH
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Orders FROM (
      SELECT o.SenderID AS MemberID,
             MAX(CASE WHEN i.ProdOrService = 0 THEN 1 ELSE 0 END) AS P,
             MAX(CASE WHEN i.ProdOrService IN (1, 4) THEN 1 ELSE 0 END) AS S
      FROM Orders o JOIN OrderItems i ON i.OrderID = o.ID
      WHERE o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate >= @F AND o.CreateDate < @D
        AND (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
      GROUP BY o.SenderID
  ) x JOIN #Active a ON a.MemberID = x.MemberID
  WHERE (x.P = 1 OR x.S = 1)
    AND (CASE WHEN x.P = 1 AND x.S = 1 THEN 'BOTH' WHEN x.P = 1 THEN 'PROD' ELSE 'SVC' END) = CASE WHEN @Key = 'CROSS' THEN 'BOTH' ELSE @Sub END;
ELSE IF @Key = 'RET_SPLIT'  -- @Sub = 1 chỉ trừ thẻ / 2 chỉ mua mới / 3 cả hai
  INSERT INTO #L SELECT a.MemberID, a.Rev, a.Svc FROM #Active a
  WHERE (a.Orders > 0 OR a.Svc > 0)
    AND NOT EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @F)
    AND CAST(CASE WHEN a.Orders = 0 THEN 1 WHEN a.Svc = 0 THEN 2 ELSE 3 END AS nvarchar(5)) = @Sub;
ELSE IF @Key = 'SPEND'      -- @Sub = 1..5
  INSERT INTO #L SELECT MemberID, Rev, Orders FROM #Active WHERE Orders > 0
  AND CAST(CASE WHEN Rev < 1000000 THEN 1 WHEN Rev < 3000000 THEN 2 WHEN Rev < 5000000 THEN 3
                WHEN Rev < 10000000 THEN 4 ELSE 5 END AS nvarchar(5)) = @Sub;
ELSE IF @Key = 'STOCK'      -- @Sub = 'StockID|ACTIVE' / NEW / RETURNING / RETAINED
BEGIN
  DECLARE @SID int = TRY_CAST(@Sub1 AS int);
  INSERT INTO #L SELECT a.MemberID, SUM(CASE WHEN a.K = 'O' AND a.Dt >= @F THEN a.Amt ELSE 0 END), SUM(CASE WHEN a.K = 'O' AND a.Dt >= @F THEN 1 ELSE 0 END)
  FROM #Act a WHERE a.StockID = @SID AND a.Dt >= @PF
  GROUP BY a.MemberID
  HAVING (@Sub2 IN ('ACTIVE', 'RETURNING') AND MAX(CASE WHEN a.Dt >= @F THEN 1 ELSE 0 END) = 1)
      OR (@Sub2 = 'RETAINED' AND MAX(CASE WHEN a.Dt >= @F THEN 1 ELSE 0 END) = 1 AND MAX(CASE WHEN a.Dt < @F THEN 1 ELSE 0 END) = 1);
  IF @Sub2 = 'RETURNING'
    DELETE l FROM #L l JOIN #First f ON f.MemberID = l.MemberID WHERE f.FirstStock = @SID AND f.FirstDt >= @F AND f.FirstDt < @D;
  IF @Sub2 = 'NEW'
    INSERT INTO #L SELECT f.MemberID, NULL, NULL FROM #First f WHERE f.FirstStock = @SID AND f.FirstDt >= @F AND f.FirstDt < @D;
END
ELSE IF @Key = 'RFM'        -- @Sub = mã phân khúc
BEGIN
  DELETE FROM #Act WHERE Dt < @R365;
${RFM.replace(/^/gm, '  ')}
  INSERT INTO #L SELECT MemberID, Mon, Freq FROM #Seg WHERE Seg = @Sub;
END
ELSE IF @Key = 'REWARD'   -- đổi điểm / đổi sao trong kỳ; V = số lần đổi
  INSERT INTO #L SELECT v.MemberID, COUNT(*), NULL FROM Voucher v JOIN Members m ON m.ID = v.MemberID
  WHERE v.MemberID > 0 AND (v.Title LIKE N'%Đổi quà%' OR v.Title LIKE N'%Đổi sao%')
    AND v.CreateDate >= @F AND v.CreateDate < @D
    AND m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
  GROUP BY v.MemberID;
ELSE IF @Key = 'MINIGAME' -- giải thưởng minigame trong kỳ; V = số giải, V2 = số giải đã dùng (Status = 3)
  INSERT INTO #L SELECT c.MemberID, COUNT(*), SUM(CASE WHEN c.Status = 3 THEN 1 ELSE 0 END) FROM Contact c
  WHERE c.EndDate IS NOT NULL AND c.MemberID > 0 AND c.CreateDate >= @F AND c.CreateDate < @D
    AND (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
  GROUP BY c.MemberID;
ELSE IF @Key IN ('TIER_UP', 'TIER_DOWN')   -- @Sub = tên hạng (TIER_UP)
  INSERT INTO #L SELECT MemberID, MAX(SetGroupPoint), COUNT(*) FROM (
      SELECT h.MemberID, h.SetGroupTitle, h.SetGroupPoint,
             (SELECT TOP 1 r.RemoveGroupPoint FROM MemberGroupHistory r
               WHERE r.MemberID = h.MemberID AND r.RemoveGroupID > 0 AND r.ID < h.ID ORDER BY r.ID DESC) AS OldPoint
      FROM MemberGroupHistory h JOIN Members m ON m.ID = h.MemberID
      WHERE h.SetGroupID > 0 AND h.CreateDate >= @F AND h.CreateDate < @D
        AND m.CreateDate < @D AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
  ) x
  WHERE (@Key = 'TIER_DOWN' AND ISNULL(OldPoint, 0) > ISNULL(SetGroupPoint, 0))
     OR (@Key = 'TIER_UP' AND ISNULL(OldPoint, 0) <= ISNULL(SetGroupPoint, 0) AND (@Sub = '' OR SetGroupTitle = @Sub))
  GROUP BY MemberID;

-- Tìm theo tên / SĐT / mã khách
IF ISNULL(@Q, '') <> ''
  DELETE l FROM #L l JOIN Members m ON m.ID = l.MemberID
  WHERE NOT (m.FullName LIKE N'%' + @Q + N'%' OR m.MobilePhone LIKE '%' + @Q + '%' OR m.HandCardID LIKE '%' + @Q + '%');

SELECT COUNT(*) AS TotalRows,
       CEILING(COUNT(*) * 1.0 / CASE WHEN @PageSize > 0 THEN @PageSize ELSE 20 END) AS TotalPages,
       SUM(V) AS SumV
FROM #L;

SELECT l.MemberID, l.V, l.V2,
       m.FullName, m.MobilePhone, m.HandCardID, m.ByStockID, m.CreateDate, m.Gender, m.BirthDate, m.Source,
       ISNULL(TRY_CAST(JSON_VALUE(CASE WHEN ISJSON(m.Present) = 1 THEN m.Present END, '$.da_chi_tieu') AS float), 0) AS DaChiTieu,
       ISNULL(TRY_CAST(JSON_VALUE(CASE WHEN ISJSON(m.Present) = 1 THEN m.Present END, '$.no') AS float), 0) AS No,
       ISNULL(TRY_CAST(JSON_VALUE(CASE WHEN ISJSON(m.Present) = 1 THEN m.Present END, '$.nap_vi') AS float), 0) AS Vi,
       ISNULL(TRY_CAST(JSON_VALUE(CASE WHEN ISJSON(m.Present) = 1 THEN m.Present END, '$.the_tien_kha_dung') AS float), 0) AS TheTien,
       (SELECT MAX(a.Dt) FROM #Act a WHERE a.MemberID = l.MemberID) AS LastVisit
FROM   #L l JOIN Members m ON m.ID = l.MemberID
ORDER BY l.V DESC, l.MemberID DESC
OFFSET (CASE WHEN @PageIndex > 1 THEN @PageIndex - 1 ELSE 0 END) * CASE WHEN @PageSize > 0 THEN @PageSize ELSE 20 END ROWS
FETCH NEXT CASE WHEN @PageSize > 0 THEN @PageSize ELSE 20 END ROWS ONLY;
`

for (const [name, sql] of Object.entries(files)) {
  const header = `/* dQuery: ${name} — Báo cáo Khách hàng / Tổng quan khách hàng.
   Sinh tự động từ build.cjs, đừng sửa tay. Tham số: @StockIDs ('1,2' hoặc '' = tất cả), @From, @To (yyyy-MM-dd). */\n`
  fs.writeFileSync(path.join(__dirname, `${name}.sql`), header + sql.replace(/\n{3,}/g, '\n\n'), 'utf8')
}
console.log('ok', Object.keys(files).join(', '))
