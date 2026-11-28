/* dQuery: KH_TQ_App — Báo cáo Khách hàng / Tổng quan khách hàng.
   Sinh tự động từ build.cjs, đừng sửa tay. Tham số: @StockIDs ('1,2' hoặc '' = tất cả), @From, @To (yyyy-MM-dd). */
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-17';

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
