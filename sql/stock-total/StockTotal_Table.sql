/* =====================================================================
   BẢNG PHỤ TỒN KHO HIỆN TẠI: dbo.StockTotal
   - 1 dòng = tồn hiện tại của 1 mã SP tại 1 cơ sở
       Qty = SUM(Stock.Qty) của mọi dòng IsPending = 0 cùng (StockID, ProdCode)
   - Bảng Stock vẫn là dữ liệu GỐC; StockTotal chỉ là số cộng sẵn để đọc nhanh
   - Chạy được trên SQL Server 2008+ (compatibility level 100); chạy lại nhiều lần không lỗi
   - ProdCode tạo cùng kiểu + cùng collation với Stock.ProdCode
     (tránh lỗi "collation conflict" khi trigger so sánh 2 bảng)
   - File này CHỈ tạo bảng (chưa có dữ liệu, chưa có trigger)
   ===================================================================== */

IF OBJECT_ID(N'dbo.StockTotal', N'U') IS NULL
BEGIN
    DECLARE @len int, @coll sysname, @sql nvarchar(max);

    SELECT @len = c.max_length / 2, @coll = c.collation_name
    FROM sys.columns c
    WHERE c.object_id = OBJECT_ID(N'dbo.Stock') AND c.name = N'ProdCode';

    IF @len IS NULL OR @len <= 0 SET @len = 50;

    SET @sql = N'
CREATE TABLE dbo.StockTotal (
    StockID    int           NOT NULL,                     -- cơ sở (= Stock.StockID)
    ProdCode   nvarchar(' + CAST(@len AS nvarchar(10)) + N')'
             + CASE WHEN @coll IS NOT NULL THEN N' COLLATE ' + @coll ELSE N'' END + N'
                             NOT NULL,                     -- mã SP (= Stock.ProdCode = Products.DynamicID)
    Qty        float         NOT NULL CONSTRAINT DF_StockTotal_Qty DEFAULT (0),
                                                           -- tồn = SUM(Stock.Qty) với IsPending = 0
    UpdateDate datetime      NOT NULL CONSTRAINT DF_StockTotal_UpdateDate DEFAULT (GETDATE()),
                                                           -- lần cuối số tồn thay đổi
    CONSTRAINT PK_StockTotal PRIMARY KEY CLUSTERED (StockID, ProdCode)
);';

    EXEC (@sql);
END
GO

-- Xem lại cấu trúc vừa tạo
SELECT c.name AS [Cột], t.name AS [Kiểu], c.max_length AS [Độ dài byte], c.collation_name AS [Collation], c.is_nullable AS [Cho NULL]
FROM sys.columns c
JOIN sys.types t ON t.user_type_id = c.user_type_id
WHERE c.object_id = OBJECT_ID(N'dbo.StockTotal')
ORDER BY c.column_id;
GO
