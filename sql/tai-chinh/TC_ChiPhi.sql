-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "Phân tích chi phí"
-- API: POST /api/v3/r23/tai-chinh/chi-phi   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- StockIDs rỗng = tất cả cơ sở. Lọc theo Cash.StockID + Cash.CreateDate.
--  * Chi phí nhân sự : ABS(Cash SysTagID = 2040)
--  * Chi phí khác    : ABS(Cash SysTagID = 2049), cơ cấu theo nhóm = Cash.CustomType
--      Danh sách nhóm lấy từ Configs.Name = 'CashCustomType:CHI_THUONG' (Value = 'text1,text2,text3')
--      Nhóm có cấu hình nhưng không phát sinh vẫn trả về (giá trị 0); CustomType trống = 'Chưa phân loại'
--  * Tổng chi phí vận hành = nhân sự + khác
--  * Doanh thu (cho tỷ lệ chi phí / doanh thu) = tiền thực thu bán hàng: ABS(Cash 2034, IsAbstract = 0)
--  * Kỳ trước = cùng số ngày, liền trước kỳ đang xem
-- Kết quả: SET 1 tổng (kỳ này + kỳ trước) · SET 2 chi phí khác theo nhóm · SET 3 theo tháng (6 tháng tới @To) · SET 4 theo cơ sở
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

DECLARE @F datetime = CAST(@From AS datetime);                                  -- đầu kỳ
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));                   -- hết ngày @To (không lấy)
DECLARE @PF datetime = DATEADD(day, -(DATEDIFF(day, @From, @To) + 1), @F);      -- đầu kỳ trước
DECLARE @M6 datetime = DATEADD(month, -5, DATEFROMPARTS(YEAR(@To), MONTH(@To), 1)); -- đầu tháng thứ 6 về trước
DECLARE @Min datetime = CASE WHEN @PF < @M6 THEN @PF ELSE @M6 END;

/* ===== Cash cần dùng (1 lượt quét) ===== */
IF OBJECT_ID('tempdb..#C') IS NOT NULL DROP TABLE #C;
SELECT c.StockID, c.SysTagID, c.CreateDate, ABS(CAST(c.Value AS float)) AS V,
       LTRIM(RTRIM(ISNULL(c.CustomType, ''))) AS CustomType
INTO   #C
FROM   Cash c
WHERE  c.SysTagID IN (2034, 2040, 2049)
  AND  c.CreateDate >= @Min AND c.CreateDate < @D
  AND  (c.SysTagID <> 2034 OR c.IsAbstract = 0)
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S))
OPTION (RECOMPILE);

-- SET 1: tổng kỳ này + kỳ trước
SELECT ISNULL(SUM(CASE WHEN SysTagID = 2040 AND CreateDate >= @F THEN V END), 0) AS Hr,
       ISNULL(SUM(CASE WHEN SysTagID = 2049 AND CreateDate >= @F THEN V END), 0) AS Other,
       ISNULL(SUM(CASE WHEN SysTagID = 2034 AND CreateDate >= @F THEN V END), 0) AS Revenue,
       ISNULL(SUM(CASE WHEN SysTagID = 2040 AND CreateDate >= @PF AND CreateDate < @F THEN V END), 0) AS HrPrev,
       ISNULL(SUM(CASE WHEN SysTagID = 2049 AND CreateDate >= @PF AND CreateDate < @F THEN V END), 0) AS OtherPrev,
       ISNULL(SUM(CASE WHEN SysTagID = 2034 AND CreateDate >= @PF AND CreateDate < @F THEN V END), 0) AS RevenuePrev,
       COUNT(CASE WHEN SysTagID IN (2040, 2049) AND CreateDate >= @F THEN 1 END) AS Tx
FROM   #C;

-- SET 2: chi phí khác theo nhóm (CustomType) + các nhóm có trong cấu hình
IF OBJECT_ID('tempdb..#G') IS NOT NULL DROP TABLE #G;
SELECT LTRIM(RTRIM(s.value)) AS CustomType, MIN(s.ord) AS Ord
INTO   #G
FROM  (SELECT x.value, ROW_NUMBER() OVER (ORDER BY (SELECT 1)) AS ord
       FROM   Configs cf
       CROSS APPLY STRING_SPLIT(ISNULL(cf.Value, ''), ',') x
       WHERE  cf.Name = 'CashCustomType:CHI_THUONG') s
WHERE  LTRIM(RTRIM(s.value)) <> ''
GROUP BY LTRIM(RTRIM(s.value));

SELECT ISNULL(g.CustomType, a.CustomType) AS CustomType,
       CASE WHEN g.CustomType IS NULL THEN 0 ELSE 1 END AS InConfig,
       ISNULL(a.V, 0) AS Value, ISNULL(a.VPrev, 0) AS ValuePrev, ISNULL(a.Tx, 0) AS Tx
FROM  (SELECT CustomType,
              SUM(CASE WHEN CreateDate >= @F THEN V ELSE 0 END) AS V,
              SUM(CASE WHEN CreateDate >= @PF AND CreateDate < @F THEN V ELSE 0 END) AS VPrev,
              COUNT(CASE WHEN CreateDate >= @F THEN 1 END) AS Tx
       FROM   #C
       WHERE  SysTagID = 2049
       GROUP BY CustomType) a
FULL JOIN #G g ON g.CustomType = a.CustomType
WHERE  g.CustomType IS NOT NULL OR a.V > 0 OR a.VPrev > 0
ORDER BY ISNULL(a.V, 0) DESC, ISNULL(g.Ord, 9999);

-- SET 3: theo tháng (đủ 6 tháng tới @To, tháng không phát sinh = 0)
SELECT FORMAT(DATEADD(month, m.i, @M6), 'yyyy-MM') AS [Month],
       ISNULL(SUM(CASE WHEN c.SysTagID = 2040 THEN c.V END), 0) AS Hr,
       ISNULL(SUM(CASE WHEN c.SysTagID = 2049 THEN c.V END), 0) AS Other,
       ISNULL(SUM(CASE WHEN c.SysTagID = 2034 THEN c.V END), 0) AS Revenue
FROM   (VALUES (0), (1), (2), (3), (4), (5)) m(i)
LEFT JOIN #C c ON c.CreateDate >= DATEADD(month, m.i, @M6) AND c.CreateDate < DATEADD(month, m.i + 1, @M6)
GROUP BY m.i
ORDER BY m.i;

-- SET 4: theo cơ sở (kỳ này)
SELECT StockID,
       SUM(CASE WHEN SysTagID = 2040 THEN V ELSE 0 END) AS Hr,
       SUM(CASE WHEN SysTagID = 2049 THEN V ELSE 0 END) AS Other,
       SUM(CASE WHEN SysTagID = 2034 THEN V ELSE 0 END) AS Revenue
FROM   #C
WHERE  CreateDate >= @F
GROUP BY StockID
ORDER BY StockID;
