-- Đặt lịch & Dịch vụ / Tổng quan dịch vụ và đặt lịch — Danh mục cho bộ lọc trong trang
-- API: POST /api/v3/r23/dich-vu/tq-danh-muc   body: { StockIDs: '1,2' | '' }
-- Dịch vụ gốc = Products.IsService = 1 (không phải phụ phí, không phải NVL). Nhóm = Products.Type = Categories.ID,
--   tên nhóm lấy Categories.Title (tên hiện tại).
-- Kết quả:
--   SET 1  Nhóm dịch vụ: GroupID, GroupName
--   SET 2  Dịch vụ: ServiceID, ServiceName, GroupID, StandardMins
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';

IF OBJECT_ID('tempdb..#P') IS NOT NULL DROP TABLE #P;
SELECT p.ID, p.Title, ISNULL(p.Type, 0) AS GroupID, ISNULL(p.ServiceMinutes, 0) AS StandardMins
INTO   #P
FROM   Products p
WHERE  p.IsService = 1
  AND  ISNULL(p.IsAddFee, 0) = 0
  AND  ISNULL(p.IsNVL, 0) = 0;

-- SET 1: nhóm
SELECT DISTINCT p.GroupID, ISNULL(c.Title, N'Chưa phân nhóm') AS GroupName
FROM   #P p LEFT JOIN Categories c ON c.ID = p.GroupID
ORDER BY GroupName;

-- SET 2: dịch vụ
SELECT p.ID AS ServiceID, p.Title AS ServiceName, p.GroupID, p.StandardMins
FROM   #P p
ORDER BY p.Title;
