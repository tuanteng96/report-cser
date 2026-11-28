-- Kho & Hàng tồn / Tổng quan kho — Chi tiết 1 phiếu nhập / xuất (drawer)
-- API: POST /api/v3/r23/ton-kho/tq-chung-tu-ct   body: { ID: <ImportExport.ID> }
-- KẾT QUẢ
--   SET 1  Phiếu: ID, Type, Code, CreateDate, StockID, Target, TargetCreated, ReceiverID, Tags, Total, Discount, Summary
--          + phiếu liên quan: với N nhận chuyển kho = đơn X gốc (RelatedID/RelatedCode); với X chuyển kho = đơn N đã nhận
--   SET 2  Dòng hàng: ProdID, Code, Title, Unit, IsNVL, Qty, ImportPrice (giá trên phiếu), PriceBase (giá vốn), CostValue
SET NOCOUNT ON;
DECLARE @ID int = 0;
--SET_PARAMS

SELECT ie.ID, ie.Type, ie.Code, ie.CreateDate, ie.Source AS StockID, ISNULL(ie.Target, 0) AS Target,
       ISNULL(ie.TargetCreated, 0) AS TargetCreated, ISNULL(ie.ReceiverID, 0) AS ReceiverID,
       ISNULL(ie.Tags, N'') AS Tags, CAST(ISNULL(ie.Total, 0) AS float) AS Total, CAST(ISNULL(ie.Discount, 0) AS float) AS Discount,
       ISNULL(ie.Summary, N'') AS Summary,
       r.ID AS RelatedID, r.Code AS RelatedCode, r.Source AS RelatedStockID, r.CreateDate AS RelatedDate
FROM   ImportExport ie
OUTER APPLY (
  SELECT TOP 1 z.ID, z.Code, z.Source, z.CreateDate
  FROM   ImportExport z
  WHERE  (ie.Type = 'N' AND ISNULL(ie.ReceiverID, 0) > 0 AND z.ID = ie.ReceiverID)
     OR  (ie.Type = 'X' AND ISNULL(ie.Target, 0) > 0 AND z.Type = 'N' AND z.ReceiverID = ie.ID)
) r
WHERE  ie.ID = @ID;

SELECT p.ID AS ProdID, s.ProdCode AS Code, ISNULL(p.Title, s.ProdCode) AS Title, ISNULL(p.StockUnit, s.Unit) AS Unit,
       ISNULL(p.IsNVL, 0) AS IsNVL, s.Qty, CAST(ISNULL(s.ImportPrice, 0) AS float) AS ImportPrice,
       CAST(ISNULL(p.PriceBase, 0) AS float) AS PriceBase, ABS(s.Qty) * CAST(ISNULL(p.PriceBase, 0) AS float) AS CostValue
FROM   Stock s
LEFT JOIN Products p ON p.DynamicID = s.ProdCode
WHERE  s.ImportID = @ID AND s.StockID = (SELECT Source FROM ImportExport WHERE ID = @ID)
ORDER BY s.ID;
