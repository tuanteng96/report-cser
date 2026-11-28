/* =====================================================================
   BẢNG PHỤ TỒN KHO HIỆN TẠI: dbo.StockTotal — TẠO BẢNG + SINH DỮ LIỆU
   - 1 dòng = tồn hiện tại của 1 mã SP tại 1 cơ sở
       Qty = SUM(Stock.Qty) của mọi dòng IsPending = 0 cùng (StockID, ProdCode)
       (đúng công thức GetStocks đang dùng)
   - Bảng Stock vẫn là dữ liệu GỐC; StockTotal chỉ là số cộng sẵn để đọc nhanh
   - Chạy được trên SQL Server 2008+ (compatibility level 100)
   - Chạy lại nhiều lần KHÔNG lỗi:
       + chưa có bảng       -> tạo bảng + sinh dữ liệu
       + đã có bảng đúng    -> giữ bảng, sinh lại dữ liệu cho khớp Stock hiện tại
       + đã có bảng KHÁC cấu trúc -> báo lỗi rõ ràng, DỪNG, không đụng vào bảng cũ
   - File này chưa cài trigger: từ lúc chạy xong, bán hàng / nhập xuất mới sẽ
     CHƯA được cộng vào StockTotal cho tới khi cài trigger (bước sau)
   ===================================================================== */

SET NOCOUNT ON;
GO

/* ---------------------------------------------------------------------
   0. KIỂM TRA
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.Stock', N'U') IS NULL
BEGIN
    RAISERROR(N'Không có bảng dbo.Stock trong DB này. Script dừng, chưa tạo gì.', 16, 1);
    SET NOEXEC ON;
END
ELSE IF OBJECT_ID(N'dbo.StockTotal', N'U') IS NOT NULL
   AND (COL_LENGTH(N'dbo.StockTotal', N'StockID') IS NULL
        OR COL_LENGTH(N'dbo.StockTotal', N'ProdCode') IS NULL
        OR COL_LENGTH(N'dbo.StockTotal', N'Qty') IS NULL
        OR COL_LENGTH(N'dbo.StockTotal', N'UpdateDate') IS NULL)
BEGIN
    RAISERROR(N'DB đã có bảng dbo.StockTotal nhưng KHÁC cấu trúc (thiếu StockID/ProdCode/Qty/UpdateDate). Script dừng, chưa tạo gì. Kiểm tra bảng cũ: EXEC sp_columns ''StockTotal''', 16, 1);
    SET NOEXEC ON;
END
GO

/* ---------------------------------------------------------------------
   1. TẠO BẢNG (chỉ khi chưa có)
      ProdCode lấy đúng độ dài + collation của Stock.ProdCode
      (tránh lỗi "collation conflict" khi so sánh 2 bảng)
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.StockTotal', N'U') IS NULL
BEGIN
    DECLARE @len int, @coll sysname, @sql nvarchar(max);

    SELECT @len = CASE WHEN c.max_length = -1 THEN 450 ELSE c.max_length / 2 END,
           @coll = c.collation_name
    FROM sys.columns c
    WHERE c.object_id = OBJECT_ID(N'dbo.Stock') AND c.name = N'ProdCode';

    IF @len IS NULL OR @len <= 0 SET @len = 50;
    IF @len > 450 SET @len = 450; -- giới hạn độ dài khóa chính

    SET @sql = N'
CREATE TABLE dbo.StockTotal (
    StockID    int      NOT NULL,                          -- cơ sở (= Stock.StockID)
    ProdCode   nvarchar(' + CAST(@len AS nvarchar(10)) + N')'
             + CASE WHEN @coll IS NOT NULL THEN N' COLLATE ' + @coll ELSE N'' END + N'
                        NOT NULL,                          -- mã SP (= Stock.ProdCode = Products.DynamicID)
    Qty        float    NOT NULL CONSTRAINT DF_StockTotal_Qty DEFAULT (0),
                                                           -- tồn = SUM(Stock.Qty) với IsPending = 0
    UpdateDate datetime NOT NULL CONSTRAINT DF_StockTotal_UpdateDate DEFAULT (GETDATE()),
                                                           -- lần cuối số tồn thay đổi
    CONSTRAINT PK_StockTotal PRIMARY KEY CLUSTERED (StockID, ProdCode)
);';

    EXEC (@sql);
    PRINT N'Đã tạo bảng dbo.StockTotal';
END
ELSE
    PRINT N'Bảng dbo.StockTotal đã có -> giữ nguyên bảng, sinh lại dữ liệu';
GO

/* ---------------------------------------------------------------------
   2. SINH DỮ LIỆU TỪ STOCK (xóa hết rồi cộng lại 1 lượt)
      - Khóa bảng Stock trong lúc cộng (face 3,4tr dòng: ~0,15 giây) để số
        cộng ra khớp đúng thời điểm, không bị lệch nếu đang có người bán
      - Bỏ dòng StockID / ProdCode NULL (GetStocks cũng không đọc được dòng này)
   --------------------------------------------------------------------- */
-- (viết trong EXEC để khi bước 0 đã dừng script thì không hiện thêm lỗi phụ)
EXEC (N'
SET XACT_ABORT ON;
BEGIN TRAN;

    DELETE FROM dbo.StockTotal WITH (TABLOCKX);

    INSERT INTO dbo.StockTotal (StockID, ProdCode, Qty, UpdateDate)
    SELECT s.StockID, s.ProdCode, ISNULL(SUM(s.Qty), 0), GETDATE()
    FROM dbo.Stock s WITH (TABLOCK, HOLDLOCK)
    WHERE s.IsPending = 0
      AND s.StockID IS NOT NULL
      AND s.ProdCode IS NOT NULL
    GROUP BY s.StockID, s.ProdCode;

COMMIT TRAN;
');
GO

/* ---------------------------------------------------------------------
   3. KẾT QUẢ + ĐỐI CHIẾU NHANH với Stock (Số dòng lệch phải = 0)
   --------------------------------------------------------------------- */
EXEC (N'
SELECT
    (SELECT COUNT(*) FROM dbo.StockTotal)                     AS [Số dòng StockTotal (mã x cơ sở)],
    (SELECT COUNT(DISTINCT StockID) FROM dbo.StockTotal)      AS [Số cơ sở],
    (SELECT MAX(UpdateDate) FROM dbo.StockTotal)              AS [Lúc sinh],
    (SELECT COUNT(*)
     FROM (SELECT StockID, ProdCode, SUM(Qty) AS Q
           FROM dbo.Stock
           WHERE IsPending = 0 AND StockID IS NOT NULL AND ProdCode IS NOT NULL
           GROUP BY StockID, ProdCode) s
     FULL JOIN dbo.StockTotal t ON t.StockID = s.StockID AND t.ProdCode = s.ProdCode
     WHERE ABS(ISNULL(s.Q, 0) - ISNULL(t.Qty, 0)) > 0.0001)   AS [Số dòng lệch];
');
GO

SET NOEXEC OFF;
GO

/* ---------------------------------------------------------------------
   GỠ BỎ (bỏ comment để chạy)
   ---------------------------------------------------------------------
IF OBJECT_ID(N'dbo.StockTotal', N'U') IS NOT NULL DROP TABLE dbo.StockTotal;
*/
