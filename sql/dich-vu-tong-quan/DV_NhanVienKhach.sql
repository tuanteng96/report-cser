-- Đặt lịch & Dịch vụ / Tổng quan dịch vụ và đặt lịch — Tab "Phân tích đặt lịch"
-- API: POST /api/v3/r23/dich-vu/tq-nhan-vien-khach
-- body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD', PrevFrom, PrevTo, ServiceID: '' | id, GroupID: '' | id }
--
-- NGUỒN
--   MemberBook (lịch): lấy theo BookDate (giờ hẹn) trong kỳ, StockID theo cơ sở.
--     Trạng thái (xét theo thứ tự):
--       CancelDateNULL NOT NULL              -> APP_CANCEL  (khách tự hủy trên app; Status vẫn XAC_NHAN / CHUA_XAC_NHAN)
--       TU_CHOI                          -> CANCEL      (khách báo hủy với lễ tân)
--       KHACH_KHONG_DEN                  -> NOSHOW
--       KHACH_DEN                        -> CAME
--       CHUA_XAC_NHAN, giờ hẹn đã qua    -> FORGOT      (quên xác nhận lịch online)
--       CHUA_XAC_NHAN, chưa tới giờ      -> PENDING
--       XAC_NHAN + Desc 'Tự động đặt lịch' -> AUTO     (lịch dự kiến buổi sau — KHÔNG tính vào lịch đặt)
--       XAC_NHAN, giờ hẹn đã qua         -> OPEN        (lễ tân chưa cập nhật kết quả)
--       XAC_NHAN, chưa tới giờ           -> CONFIRMED
--     Online = UserID = 0. Vãng lai (đặt không đăng nhập) = FullName hoặc Phone khác rỗng
--       (khách đến thì lịch được gán sang khách thật và xóa tên/SĐT -> lịch vãng lai còn lại chỉ là lịch chưa đến).
--     Số khách: Loại 2 (InfoMoreJson.Clients có RootIdS) = số Index khác nhau; Loại 1 = số trong Desc trước 'Tags:'.
--       Một spa có thể dùng cả 2 loại -> xét từng lịch.
--     Tags: đoạn giữa 'Tags:' và 'Ghi chú:' trong Desc, tách theo dấu phẩy.
--   OrderService (buổi đã làm): Status = 'done', IsAddFee = 0, IsPending = 0, BookDate trong kỳ.
--     Doanh thu buổi = Cost1/2/3 theo CostMerthod + phụ phí qua OrderServiceFee.
--     Dịch vụ thực làm = ProdServiceID2 nếu <> 0, ngược lại ProdServiceID.
--   Ghép lịch <-> buổi: chỉ lịch CAME. Cùng MemberID, cùng ngày. Lịch đầu ngày nhận buổi từ 0h;
--     lịch sau nhận buổi từ (giờ hẹn − 30 phút) tới mốc của lịch kế tiếp. Buổi không ghép được = "đến không đặt lịch".
--
-- KẾT QUẢ
--   SET 1  KPI (2 dòng: Cur = 1 kỳ này, 0 kỳ trước cùng số ngày)
--   SET 2  Xu hướng theo ngày (kỳ này)
--   SET 3  Theo tag (kỳ này)
--   SET 4  Theo thời gian đặt trước (kỳ này)
--   SET 5  Theo dịch vụ (kỳ này)
--
--   SET 6  Danh sách tag cấu hình (Configs [Name]='ArticleRel', khóa JSON "Tags" = 'tag,tag')
--
-- Nhóm dịch vụ = Products.Type (= Categories.ID), tên nhóm lấy Categories.Title (tên hiện tại, không lấy tên lưu lúc mua).
-- Cột MemberBook đã xác nhận: FullName, Phone, RootIds, [Desc], CancelDateNULL (ngày hủy từ app), InfoMoreJSON.
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-30';
DECLARE @ServiceID varchar(50) = '';
DECLARE @GroupID varchar(50) = '';   -- Products.Type
DECLARE @PrevFrom varchar(10) = '';
DECLARE @PrevTo varchar(10) = '';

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
-- Kỳ so sánh: client gửi PrevFrom / PrevTo (tháng/quý/năm lùi đúng 1 đơn vị lịch); trống = lùi bằng số ngày của kỳ
DECLARE @PF datetime = ISNULL(TRY_CAST(NULLIF(@PrevFrom, '') AS datetime), DATEADD(day, -@Len, @F));
DECLARE @PD datetime = ISNULL(DATEADD(day, 1, TRY_CAST(NULLIF(@PrevTo, '') AS datetime)), @F);
IF @PD > @F SET @PD = @F;
DECLARE @Now datetime = GETDATE();

/* ---------- 1. Lịch hẹn (kỳ này + kỳ trước) ---------- */
IF OBJECT_ID('tempdb..#B') IS NOT NULL DROP TABLE #B;
SELECT b.ID, b.MemberID, b.StockID, b.BookDate, b.CreateDate,
       CASE WHEN b.BookDate >= @F THEN 1 ELSE 0 END AS Cur,
       CASE WHEN b.CancelDateNULL IS NOT NULL                    THEN 'APP_CANCEL'
            WHEN b.Status = 'TU_CHOI'                        THEN 'CANCEL'
            WHEN b.Status = 'KHACH_KHONG_DEN'                THEN 'NOSHOW'
            WHEN b.Status = 'KHACH_DEN'                      THEN 'CAME'
            WHEN b.Status = 'CHUA_XAC_NHAN' AND b.BookDate < @Now THEN 'FORGOT'
            WHEN b.Status = 'CHUA_XAC_NHAN'                  THEN 'PENDING'
            WHEN b.Status = 'XAC_NHAN' AND b.[Desc] LIKE N'%Tự động đặt lịch%' THEN 'AUTO'
            WHEN b.Status = 'XAC_NHAN' AND b.BookDate < @Now THEN 'OPEN'
            WHEN b.Status = 'XAC_NHAN'                       THEN 'CONFIRMED'
            ELSE 'OTHER' END AS St,
       CASE WHEN ISNULL(b.UserID, 0) = 0 THEN 1 ELSE 0 END AS Online,
       CASE WHEN ISNULL(b.FullName, '') <> '' OR ISNULL(b.Phone, '') <> '' THEN 1 ELSE 0 END AS Guest,
       CASE WHEN ISNULL(b.AtHome, 0) = 1 THEN 1 ELSE 0 END AS AtHome,
       CASE WHEN b.CancelDateNULL IS NOT NULL AND DATEDIFF(minute, b.CancelDateNULL, b.BookDate) < 120 THEN 1 ELSE 0 END AS LateCancel,
       DATEDIFF(day, b.CreateDate, b.BookDate) AS LeadDays,
       ISNULL(b.RootIDs, '') AS RootIDs,
       ISNULL(b.[Desc], N'') AS Dsc,
       CASE WHEN ISJSON(b.InfoMoreJson) = 1 THEN b.InfoMoreJson END AS Info,
       CAST(1 AS int) AS Guests,
       CAST(0 AS int) AS IsAdv,
       CAST(0 AS int) AS Tagged
INTO   #B
FROM   MemberBook b
WHERE  ((b.BookDate >= @F AND b.BookDate < @D) OR (b.BookDate >= @PF AND b.BookDate < @PD))
  AND  (@All = 1 OR b.StockID IN (SELECT StockID FROM #S));
DELETE FROM #B WHERE St IN ('AUTO', 'OTHER');   -- lịch dự kiến không phải lịch khách đặt
CREATE CLUSTERED INDEX IX_B ON #B (ID);

-- Dịch vụ trong lịch (RootIDs = 'id,id')
IF OBJECT_ID('tempdb..#BS') IS NOT NULL DROP TABLE #BS;
SELECT DISTINCT b.ID AS BookID, TRY_CAST(x.value AS int) AS ServiceID
INTO   #BS
FROM   #B b CROSS APPLY STRING_SPLIT(b.RootIDs, ',') x
WHERE  TRY_CAST(x.value AS int) > 0;

-- Lọc dịch vụ / nhóm: giữ lịch có ít nhất 1 dịch vụ khớp; bỏ dòng dịch vụ không khớp khỏi #BS
IF @Svc IS NOT NULL OR @Grp IS NOT NULL
BEGIN
  DELETE s FROM #BS s LEFT JOIN Products p ON p.ID = s.ServiceID
  WHERE (@Svc IS NOT NULL AND s.ServiceID <> @Svc) OR (@Grp IS NOT NULL AND ISNULL(p.Type, 0) <> @Grp);
  DELETE FROM #B WHERE ID NOT IN (SELECT BookID FROM #BS);
END

-- Desc gồm các dòng (ngăn bởi xuống dòng): "Số lượng khách: N" / "Tags: a,b" / "Ghi chú: ..."
-- Số khách: Loại 2 (Clients có RootIdS) = số Index khác nhau
UPDATE b SET Guests = c.N, IsAdv = 1
FROM   #B b
JOIN  (SELECT b2.ID, COUNT(DISTINCT j.Idx) AS N
       FROM   #B b2
       CROSS APPLY OPENJSON(b2.Info, '$.Clients')
              WITH (Idx int '$.Index', RootIdS nvarchar(max) '$.RootIdS' AS JSON) j
       WHERE  b2.Info IS NOT NULL AND j.RootIdS IS NOT NULL
       GROUP BY b2.ID) c ON c.ID = b.ID;

-- Loại 1: các chữ số đứng ngay sau dấu ':' đầu tiên của dòng "Số lượng khách..."
UPDATE b SET Guests = ISNULL(NULLIF(TRY_CAST(LEFT(v.S, PATINDEX('%[^0-9]%', v.S + 'x') - 1) AS int), 0), 1)
FROM   #B b
CROSS APPLY (SELECT LTRIM(SUBSTRING(b.Dsc, CHARINDEX(':', b.Dsc) + 1, 20)) AS S) v
WHERE  b.IsAdv = 0 AND b.Dsc LIKE N'Số lượng khách%' AND CHARINDEX(':', b.Dsc) > 0;

-- Tags: đoạn sau 'Tags:' tới 'Ghi chú:' (bỏ xuống dòng), tách theo dấu phẩy
IF OBJECT_ID('tempdb..#BT') IS NOT NULL DROP TABLE #BT;
SELECT DISTINCT b.ID AS BookID, LTRIM(RTRIM(x.value)) AS Tag
INTO   #BT
FROM   #B b
CROSS APPLY (SELECT CHARINDEX('Tags:', b.Dsc) AS P) p
CROSS APPLY (SELECT CASE WHEN p.P = 0 THEN N''
                         ELSE REPLACE(REPLACE(SUBSTRING(b.Dsc, p.P + 5,
                              CHARINDEX(N'Ghi chú:', b.Dsc + N'Ghi chú:', p.P) - p.P - 5), CHAR(13), ','), CHAR(10), ',') END AS T) t
CROSS APPLY STRING_SPLIT(t.T, ',') x
WHERE  LTRIM(RTRIM(x.value)) <> '';
UPDATE #B SET Tagged = 1 WHERE ID IN (SELECT BookID FROM #BT);

/* ---------- 2. Buổi dịch vụ đã làm ---------- */
IF OBJECT_ID('tempdb..#O') IS NOT NULL DROP TABLE #O;
SELECT s.ID, s.MemberID, s.StockID, s.BookDate,
       CASE WHEN s.BookDate >= @F THEN 1 ELSE 0 END AS Cur,
       CASE WHEN ISNULL(s.ProdServiceID2, 0) <> 0 THEN s.ProdServiceID2 ELSE s.ProdServiceID END AS ServiceID,
       CAST(CASE s.CostMerthod WHEN 1 THEN ISNULL(s.Cost1, 0)
                               WHEN 2 THEN ISNULL(s.Cost2, 0)
                               WHEN 3 THEN ISNULL(s.Cost3, 0) ELSE 0 END AS float) AS Rev
INTO   #O
FROM   OrderService s
WHERE  s.Status = 'done'
  AND  ISNULL(s.IsAddFee, 0) = 0
  AND  ISNULL(s.IsPending, 0) = 0
  AND  ((s.BookDate >= @F AND s.BookDate < @D) OR (s.BookDate >= @PF AND s.BookDate < @PD))
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S));
IF @Svc IS NOT NULL DELETE FROM #O WHERE ServiceID <> @Svc;
IF @Grp IS NOT NULL
  DELETE o FROM #O o LEFT JOIN Products p ON p.ID = o.ServiceID WHERE ISNULL(p.Type, 0) <> @Grp;
CREATE CLUSTERED INDEX IX_O ON #O (MemberID, BookDate);

-- Cộng phụ phí vào doanh thu buổi chính
UPDATE o SET Rev = o.Rev + f.Rev
FROM   #O o
JOIN  (SELECT f.OrderServiceMainID AS MainID,
              SUM(CAST(CASE x.CostMerthod WHEN 1 THEN ISNULL(x.Cost1, 0)
                                          WHEN 2 THEN ISNULL(x.Cost2, 0)
                                          WHEN 3 THEN ISNULL(x.Cost3, 0) ELSE 0 END AS float)) AS Rev
       FROM   OrderServiceFee f JOIN OrderService x ON x.ID = f.OrderServiceFeeID
       WHERE  f.OrderServiceMainID IN (SELECT ID FROM #O)
       GROUP BY f.OrderServiceMainID) f ON f.MainID = o.ID;

/* ---------- 3. Ghép lịch CAME <-> buổi ---------- */
IF OBJECT_ID('tempdb..#W') IS NOT NULL DROP TABLE #W;
SELECT w.ID, w.MemberID, w.S,
       ISNULL(LEAD(w.S) OVER (PARTITION BY w.MemberID, w.D ORDER BY w.BookDate, w.ID),
              DATEADD(day, 1, CAST(w.D AS datetime))) AS E
INTO   #W
FROM  (SELECT b.ID, b.MemberID, b.BookDate, CAST(b.BookDate AS date) AS D,
              CASE WHEN ROW_NUMBER() OVER (PARTITION BY b.MemberID, CAST(b.BookDate AS date)
                                           ORDER BY b.BookDate, b.ID) = 1
                   THEN CAST(CAST(b.BookDate AS date) AS datetime)
                   ELSE DATEADD(minute, -30, b.BookDate) END AS S
       FROM #B b WHERE b.St = 'CAME' AND b.MemberID > 0) w;

IF OBJECT_ID('tempdb..#L') IS NOT NULL DROP TABLE #L;
SELECT o.ID AS OsID, w.ID AS BookID
INTO   #L
FROM   #O o JOIN #W w ON w.MemberID = o.MemberID AND o.BookDate >= w.S AND o.BookDate < w.E;

-- Doanh thu theo lịch
IF OBJECT_ID('tempdb..#BR') IS NOT NULL DROP TABLE #BR;
SELECT l.BookID, COUNT(*) AS Sessions, SUM(o.Rev) AS Rev
INTO   #BR
FROM   #L l JOIN #O o ON o.ID = l.OsID
GROUP BY l.BookID;

/* ---------- SET 1: KPI ---------- */
SELECT c.Cur,
       ISNULL(b.Booked, 0) AS Booked, ISNULL(b.Online, 0) AS Online, ISNULL(b.GuestBooked, 0) AS GuestBooked,
       ISNULL(b.Came, 0) AS Came, ISNULL(b.NoShow, 0) AS NoShow, ISNULL(b.Cancel, 0) AS Cancel,
       ISNULL(b.AppCancel, 0) AS AppCancel, ISNULL(b.LateCancel, 0) AS LateCancel,
       ISNULL(b.Forgot, 0) AS Forgot, ISNULL(b.Pending, 0) AS Pending, ISNULL(b.OpenPast, 0) AS OpenPast,
       ISNULL(b.Confirmed, 0) AS Confirmed, ISNULL(b.Tagged, 0) AS Tagged, ISNULL(b.AtHome, 0) AS AtHome,
       ISNULL(b.Guests, 0) AS Guests, ISNULL(b.LeadDaysSum, 0) AS LeadDaysSum, ISNULL(b.SameDay, 0) AS SameDay,
       ISNULL(o.Sessions, 0) AS Sessions, ISNULL(o.Linked, 0) AS LinkedSessions,
       ISNULL(o.Sessions, 0) - ISNULL(o.Linked, 0) AS NoBookSessions,
       ISNULL(o.Revenue, 0) AS Revenue, ISNULL(o.LinkedRevenue, 0) AS LinkedRevenue
FROM  (VALUES (1), (0)) c(Cur)
LEFT JOIN (
  SELECT b.Cur, COUNT(*) AS Booked, SUM(b.Online) AS Online, SUM(b.Guest) AS GuestBooked,
         SUM(CASE WHEN b.St = 'CAME' THEN 1 ELSE 0 END)       AS Came,
         SUM(CASE WHEN b.St = 'NOSHOW' THEN 1 ELSE 0 END)     AS NoShow,
         SUM(CASE WHEN b.St = 'CANCEL' THEN 1 ELSE 0 END)     AS Cancel,
         SUM(CASE WHEN b.St = 'APP_CANCEL' THEN 1 ELSE 0 END) AS AppCancel,
         SUM(b.LateCancel)                                    AS LateCancel,
         SUM(CASE WHEN b.St = 'FORGOT' THEN 1 ELSE 0 END)     AS Forgot,
         SUM(CASE WHEN b.St = 'PENDING' THEN 1 ELSE 0 END)    AS Pending,
         SUM(CASE WHEN b.St = 'OPEN' THEN 1 ELSE 0 END)       AS OpenPast,
         SUM(CASE WHEN b.St = 'CONFIRMED' THEN 1 ELSE 0 END)  AS Confirmed,
         SUM(b.Tagged) AS Tagged,
         SUM(b.AtHome) AS AtHome, SUM(b.Guests) AS Guests,
         SUM(CASE WHEN b.LeadDays > 0 THEN b.LeadDays ELSE 0 END) AS LeadDaysSum,
         SUM(CASE WHEN b.LeadDays <= 0 THEN 1 ELSE 0 END)     AS SameDay
  FROM #B b GROUP BY b.Cur) b ON b.Cur = c.Cur
LEFT JOIN (
  SELECT o.Cur, COUNT(*) AS Sessions, SUM(CASE WHEN l.OsID IS NOT NULL THEN 1 ELSE 0 END) AS Linked,
         SUM(o.Rev) AS Revenue, SUM(CASE WHEN l.OsID IS NOT NULL THEN o.Rev ELSE 0 END) AS LinkedRevenue
  FROM #O o LEFT JOIN #L l ON l.OsID = o.ID GROUP BY o.Cur) o ON o.Cur = c.Cur
ORDER BY c.Cur DESC;

/* ---------- SET 2: Xu hướng theo ngày ---------- */
SELECT CAST(b.BookDate AS date) AS [Date], COUNT(*) AS Booked,
       SUM(CASE WHEN b.St = 'CAME' THEN 1 ELSE 0 END)                       AS Came,
       SUM(CASE WHEN b.St IN ('CANCEL', 'APP_CANCEL') THEN 1 ELSE 0 END)    AS Cancel,
       SUM(CASE WHEN b.St = 'NOSHOW' THEN 1 ELSE 0 END)                     AS NoShow,
       SUM(CASE WHEN b.St IN ('FORGOT', 'OPEN') THEN 1 ELSE 0 END)          AS Unresolved
FROM   #B b WHERE b.Cur = 1
GROUP BY CAST(b.BookDate AS date)
ORDER BY [Date];

/* ---------- SET 3: Theo tag (Tag rỗng = không gắn tag) ---------- */
SELECT ISNULL(t.Tag, N'') AS Tag, COUNT(*) AS Booked,
       SUM(CASE WHEN b.St = 'CAME' THEN 1 ELSE 0 END)                    AS Came,
       SUM(CASE WHEN b.St IN ('CANCEL', 'APP_CANCEL') THEN 1 ELSE 0 END) AS Cancel,
       SUM(CASE WHEN b.St = 'NOSHOW' THEN 1 ELSE 0 END)                  AS NoShow,
       SUM(CASE WHEN b.LeadDays > 0 THEN b.LeadDays ELSE 0 END)          AS LeadDaysSum,
       SUM(ISNULL(r.Rev, 0))                                             AS Revenue
FROM   #B b
LEFT JOIN #BT t ON t.BookID = b.ID
LEFT JOIN #BR r ON r.BookID = b.ID
WHERE  b.Cur = 1
GROUP BY ISNULL(t.Tag, N'')
ORDER BY CASE WHEN ISNULL(t.Tag, N'') = N'' THEN 1 ELSE 0 END, COUNT(*) DESC;

/* ---------- SET 4: Đặt trước bao lâu ---------- */
SELECT x.Bucket, x.Ord, COUNT(*) AS Booked,
       SUM(CASE WHEN x.St = 'NOSHOW' THEN 1 ELSE 0 END)                  AS NoShow,
       SUM(CASE WHEN x.St IN ('CANCEL', 'APP_CANCEL') THEN 1 ELSE 0 END) AS Cancel
FROM  (SELECT b.St,
              CASE WHEN b.LeadDays <= 0 THEN N'Trong ngày' WHEN b.LeadDays = 1 THEN N'1 ngày'
                   WHEN b.LeadDays <= 3 THEN N'2–3 ngày' WHEN b.LeadDays <= 7 THEN N'4–7 ngày'
                   ELSE N'Trên 7 ngày' END AS Bucket,
              CASE WHEN b.LeadDays <= 0 THEN 1 WHEN b.LeadDays = 1 THEN 2 WHEN b.LeadDays <= 3 THEN 3
                   WHEN b.LeadDays <= 7 THEN 4 ELSE 5 END AS Ord
       FROM #B b WHERE b.Cur = 1) x
GROUP BY x.Bucket, x.Ord
ORDER BY x.Ord;

/* ---------- SET 5: Theo dịch vụ ---------- */
-- Lịch nhiều dịch vụ được tính cho từng dịch vụ trong lịch.
SELECT ISNULL(k.ServiceID, d.ServiceID) AS ServiceID, p.Title AS ServiceName,
       p.Type AS GroupID, ct.Title AS GroupName,
       ISNULL(k.Booked, 0) AS Booked, ISNULL(k.Came, 0) AS Came, ISNULL(k.Cancel, 0) AS Cancel,
       ISNULL(k.NoShow, 0) AS NoShow, ISNULL(k.LeadDaysSum, 0) AS LeadDaysSum,
       ISNULL(d.Sessions, 0) AS Sessions, ISNULL(d.NoBook, 0) AS NoBookSessions
FROM  (SELECT s.ServiceID, COUNT(*) AS Booked,
              SUM(CASE WHEN b.St = 'CAME' THEN 1 ELSE 0 END)                    AS Came,
              SUM(CASE WHEN b.St IN ('CANCEL', 'APP_CANCEL') THEN 1 ELSE 0 END) AS Cancel,
              SUM(CASE WHEN b.St = 'NOSHOW' THEN 1 ELSE 0 END)                  AS NoShow,
              SUM(CASE WHEN b.LeadDays > 0 THEN b.LeadDays ELSE 0 END)          AS LeadDaysSum
       FROM #BS s JOIN #B b ON b.ID = s.BookID
       WHERE b.Cur = 1
       GROUP BY s.ServiceID) k
FULL JOIN (
       SELECT o.ServiceID, COUNT(*) AS Sessions, SUM(CASE WHEN l.OsID IS NULL THEN 1 ELSE 0 END) AS NoBook
       FROM #O o LEFT JOIN #L l ON l.OsID = o.ID
       WHERE o.Cur = 1 GROUP BY o.ServiceID) d ON d.ServiceID = k.ServiceID
LEFT JOIN Products p    ON p.ID = ISNULL(k.ServiceID, d.ServiceID)
LEFT JOIN Categories ct ON ct.ID = p.Type
ORDER BY ISNULL(k.Booked, 0) DESC, ISNULL(d.Sessions, 0) DESC;

/* ---------- SET 6: Danh sách tag cấu hình ---------- */
SELECT DISTINCT LTRIM(RTRIM(x.value)) AS Tag
FROM   Configs c
CROSS APPLY STRING_SPLIT(CASE WHEN ISJSON(c.Value) = 1 THEN ISNULL(JSON_VALUE(c.Value, '$.Tags'), '') ELSE '' END, ',') x
WHERE  c.[Name] = 'ArticleRel' AND LTRIM(RTRIM(x.value)) <> '';
