-- Kho & Hàng tồn / Tổng quan kho — Danh mục cho bộ lọc
-- API: POST /api/v3/r23/ton-kho/tq-danh-muc   body: {}
-- KẾT QUẢ
--   SET 1  Nhóm sản phẩm: GroupID, GroupName, ParentID (Categories ApplicationKey = 'type', bỏ gốc 662)
--   SET 2  Thương hiệu / NCC: ManuID, ManuName     (Categories ApplicationKey = 'manu', bỏ gốc 4)
--   SET 3  Phân loại phiếu nhập xuất: Tag          (Configs Name = 'tagie', cách nhau dấu phẩy)
SET NOCOUNT ON;
DECLARE @Dummy int = 0;
--SET_PARAMS

SELECT c.ID AS GroupID, c.Title AS GroupName, ISNULL(c.ParentID, 0) AS ParentID
FROM   Categories c
WHERE  c.ApplicationKey = 'type' AND c.ID <> 662
ORDER BY c.Title;

SELECT c.ID AS ManuID, c.Title AS ManuName
FROM   Categories c
WHERE  c.ApplicationKey = 'manu' AND c.ID <> 4 AND ISNULL(c.Title, N'') <> N''
ORDER BY c.Title;

SELECT DISTINCT LTRIM(RTRIM(t.value)) AS Tag
FROM   Configs cf
CROSS APPLY STRING_SPLIT(ISNULL(cf.Value, N''), ',') t
WHERE  cf.Name = 'tagie' AND LTRIM(RTRIM(t.value)) <> N''
ORDER BY Tag;
