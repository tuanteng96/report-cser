-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Dòng tiền"
-- API: POST /api/v3/r23/tai-chinh/dong-tien   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- StockIDs rỗng = tất cả cơ sở. Lọc theo Cash.StockID + Cash.CreateDate, bỏ IsAbstract = 1 (mọi SysTag).
--  * THU (ABS): 2041 Thu khác · 2037 Thu nạp ví · 2034 Thu bán hàng · 2042 Thu xuất kho đại lý · 2044 Thu hoàn ứng · 2058 Thu giữ lương
--  * CHI (ABS): 2038 Khách rút ví · 2040 Chi lương · 2049 Chi khác · 2050 Chi nhập hàng · 2059 Chi trả tiền đã giữ lương · 2052 Chi tạm ứng
--  * Số dư đầu kỳ = THU − CHI trước @From (cùng công thức Tiền mặt & ngân hàng ở tab Tài sản & công nợ)
--  * Thực thu / thực chi = THU / CHI trong kỳ · Dòng tiền thuần = thu − chi · Số dư cuối kỳ = đầu kỳ + thuần
--  * Kỳ trước = cùng số ngày, liền trước kỳ đang xem
-- Kết quả: SET 1 tổng · SET 2 cơ cấu theo SysTag · SET 3 theo tháng (6 tháng tới @To) · SET 4 theo cơ sở · SET 5 giao dịch (1000 mới nhất)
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

DECLARE @F datetime = CAST(@From AS datetime);                                      -- đầu kỳ
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));                       -- hết ngày @To (không lấy)
DECLARE @PF datetime = DATEADD(day, -(DATEDIFF(day, @From, @To) + 1), @F);          -- đầu kỳ trước
DECLARE @M6 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- đầu tháng thứ 6 về trước

-- SysTag: Dir = 1 thu, -1 chi
IF OBJECT_ID('tempdb..#T') IS NOT NULL DROP TABLE #T;
CREATE TABLE #T (SysTagID int PRIMARY KEY, Dir int);
INSERT INTO #T VALUES (2041, 1), (2037, 1), (2034, 1), (2042, 1), (2044, 1), (2058, 1),
                      (2038, -1), (2040, -1), (2049, -1), (2050, -1), (2059, -1), (2052, -1);

/* ===== 1 lượt quét Cash: gộp theo cơ sở + SysTag + ngày ===== */
IF OBJECT_ID('tempdb..#A') IS NOT NULL DROP TABLE #A;
SELECT c.StockID, c.SysTagID, CAST(c.CreateDate AS date) AS Dt,
       SUM(ABS(CAST(c.Value AS float))) AS V, COUNT(*) AS N
INTO   #A
FROM   Cash c
WHERE  c.SysTagID IN (SELECT SysTagID FROM #T)
  AND  ISNULL(c.IsAbstract, 0) = 0
  AND  c.CreateDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
GROUP BY c.StockID, c.SysTagID, CAST(c.CreateDate AS date)
OPTION (RECOMPILE);

IF OBJECT_ID('tempdb..#B') IS NOT NULL DROP TABLE #B;
SELECT a.StockID, a.SysTagID, t.Dir, a.Dt, a.V, a.N
INTO   #B
FROM   #A a JOIN #T t ON t.SysTagID = a.SysTagID;

-- SET 1: tổng
SELECT ISNULL(SUM(CASE WHEN Dt < @F THEN Dir * V END), 0) AS Opening,
       ISNULL(SUM(CASE WHEN Dt >= @F AND Dir = 1 THEN V END), 0) AS Inflow,
       ISNULL(SUM(CASE WHEN Dt >= @F AND Dir = -1 THEN V END), 0) AS Outflow,
       ISNULL(SUM(CASE WHEN Dt >= @PF AND Dt < @F AND Dir = 1 THEN V END), 0) AS InflowPrev,
       ISNULL(SUM(CASE WHEN Dt >= @PF AND Dt < @F AND Dir = -1 THEN V END), 0) AS OutflowPrev,
       ISNULL(SUM(CASE WHEN Dt >= @F THEN N END), 0) AS Tx
FROM   #B;

-- SET 2: cơ cấu theo SysTag (đủ 12 loại, không phát sinh = 0)
SELECT t.SysTagID, t.Dir,
       ISNULL(SUM(CASE WHEN b.Dt >= @F THEN b.V END), 0) AS Value,
       ISNULL(SUM(CASE WHEN b.Dt >= @PF AND b.Dt < @F THEN b.V END), 0) AS ValuePrev,
       ISNULL(SUM(CASE WHEN b.Dt >= @F THEN b.N END), 0) AS Tx
FROM   #T t
LEFT JOIN #B b ON b.SysTagID = t.SysTagID AND b.Dt >= @PF
GROUP BY t.SysTagID, t.Dir
ORDER BY t.Dir DESC, Value DESC;

-- SET 3: theo tháng (đủ 6 tháng tới @To)
SELECT FORMAT(DATEADD(month, m.i, @M6), 'yyyy-MM') AS [Month],
       ISNULL(SUM(CASE WHEN b.Dir = 1 THEN b.V END), 0) AS Inflow,
       ISNULL(SUM(CASE WHEN b.Dir = -1 THEN b.V END), 0) AS Outflow
FROM   (VALUES (0), (1), (2), (3), (4), (5)) m(i)
LEFT JOIN #B b ON b.Dt >= DATEADD(month, m.i, @M6) AND b.Dt < DATEADD(month, m.i + 1, @M6)
GROUP BY m.i
ORDER BY m.i;

-- SET 4: theo cơ sở
SELECT StockID,
       SUM(CASE WHEN Dt < @F THEN Dir * V ELSE 0 END) AS Opening,
       SUM(CASE WHEN Dt >= @F AND Dir = 1 THEN V ELSE 0 END) AS Inflow,
       SUM(CASE WHEN Dt >= @F AND Dir = -1 THEN V ELSE 0 END) AS Outflow
FROM   #B
GROUP BY StockID
ORDER BY StockID;

-- SET 5: giao dịch trong kỳ (1000 mới nhất)
SELECT TOP 1000 c.ID, c.CreateDate, c.StockID, c.SysTagID, t.Dir,
       ABS(CAST(c.Value AS float)) AS Value, c.[Desc], c.Source, c.SourceID
FROM   Cash c
JOIN   #T t ON t.SysTagID = c.SysTagID
WHERE  ISNULL(c.IsAbstract, 0) = 0
  AND  c.CreateDate >= @F AND c.CreateDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
ORDER BY c.CreateDate DESC, c.ID DESC
OPTION (RECOMPILE);
