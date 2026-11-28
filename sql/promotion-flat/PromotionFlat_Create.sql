/* =====================================================================
   BẢNG PHỤ KHUYẾN MẠI (1 bảng, đọc nhanh) — sinh ra từ PromotionProgram.Json
   - PromotionProgram (Json) vẫn là dữ liệu GỐC; dbo.PromotionFlat chỉ là bản phẳng
   - Chạy được trên SQL Server 2008+ (compatibility level 100: không OPENJSON / STRING_SPLIT)
   - Chạy lại file nhiều lần không lỗi

   Gồm:
     1. Bảng dbo.PromotionFlat
     2. dbo.PromotionFlat_Rebuild  : xóa bảng phụ + sinh lại từ CTKM còn hiệu lực
     3. dbo.PromotionFlat_Get      : đọc bảng phụ; nếu trống -> tự sinh lại 1 lần rồi đọc
     4. Trigger trên PromotionProgram: thêm/sửa/xóa CTKM -> xóa bảng phụ
        (lần đọc kế tiếp sẽ tự sinh lại)
     5. Sinh bảng phụ ngay 1 lần + hiện kết quả
        => Chạy CẢ FILE 1 lần là xong: có bảng, procedure, trigger và dữ liệu

   Quy ước dữ liệu:
     - Mỗi lượt sinh luôn có 1 dòng mốc TargetType = '#' (kể cả khi không có CTKM nào)
       => bảng trống = chưa sinh / vừa bị xóa, KHÔNG phải "không có KM"
       => GenAt của dòng mốc = phiên bản (C# so MAX(GenAt) để biết khi nào nạp lại cache)
     - Mỗi mục KM được bung theo đối tượng chính:
         TargetType 'P' = 1 SP          (mục có chọn SP)
         TargetType 'C' = 1 nhóm SP      (mục chỉ chọn nhóm SP; bung cả nhóm con,
                                          SourceCateID = nhóm được chọn, TargetID = nhóm/nhóm con)
         TargetType 'A' = mọi SP         (mục không chọn SP, không chọn nhóm)
     - StockIDs / GroupIDs / CateIDs dạng ',1,2,' ; '' = không giới hạn
       (CateIDs chỉ có giá trị khi mục chọn CẢ SP lẫn nhóm SP: SP phải thuộc 1 nhóm trong đó;
        là ĐÚNG các nhóm được chọn, không bung nhóm con)
     - Kind 1 = mục có PriceSale > 0, Kind 2 = mục có AddMore > 0 (KHÔNG xét Name, giống
       Promotion22 / prod24@getCache); 1 mục có cả hai -> 2 dòng cùng ItemIndex
     - prod24@getCache khớp nhóm SP CHÍNH XÁC (không nhóm con): dòng 'C' dùng khi
       TargetID = SourceCateID; các dòng nhóm con (TargetID <> SourceCateID) để dành cho
       cách tính "nhóm mẹ áp dụng nhóm con" (lúc tính đơn)
   ===================================================================== */

/* ---------------------------------------------------------------------
   0. KIỂM TRA: đã có bảng dbo.PromotionFlat KHÁC cấu trúc -> dừng, không đụng vào
      (xem cột bảng đang có: EXEC sp_columns 'PromotionFlat')
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.PromotionFlat', N'U') IS NOT NULL
   AND (COL_LENGTH(N'dbo.PromotionFlat', N'TargetType') IS NULL
        OR COL_LENGTH(N'dbo.PromotionFlat', N'GenAt') IS NULL
        OR COL_LENGTH(N'dbo.PromotionFlat', N'SourceCateID') IS NULL)
BEGIN
    RAISERROR(N'DB đã có bảng dbo.PromotionFlat nhưng KHÁC cấu trúc (thiếu TargetType/GenAt/SourceCateID). Script dừng, chưa tạo gì. Kiểm tra bảng cũ: EXEC sp_columns ''PromotionFlat''', 16, 1);
    SET NOEXEC ON; -- bỏ qua toàn bộ phần còn lại của file
END
GO

/* ---------------------------------------------------------------------
   1. BẢNG
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.PromotionFlat', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PromotionFlat (
        ID           int IDENTITY(1,1) NOT NULL,
        ProgramID    int           NOT NULL,  -- PromotionProgram.ID (0 ở dòng mốc)
        ItemIndex    int           NOT NULL,  -- vị trí mục trong Json (0,1,2...)
        Title        nvarchar(255) NULL,      -- tên chương trình
        Kind         tinyint       NOT NULL,  -- 1 = KM_GIA, 2 = KM_TANG_BUOI (0 ở dòng mốc)
        ValueType    tinyint       NOT NULL,  -- 1 = giảm %, 2 = đồng giá (giá bán mới), 3 = tặng buổi
        Value        decimal(18,2) NOT NULL,  -- % / giá mới / số buổi
        FromDate     datetime      NULL,
        ToDate       datetime      NULL,
        TargetType   char(1)       NOT NULL,  -- 'P' SP, 'C' nhóm SP, 'A' mọi SP, '#' dòng mốc
        TargetID     int           NOT NULL,  -- ID SP / nhóm SP (0 khi 'A', '#')
        SourceCateID int           NOT NULL,  -- 'C': nhóm được chọn trong CTKM; còn lại 0
        CateIDs      varchar(max)  NOT NULL,  -- ',12,15,' ; '' = không giới hạn
        StockIDs     varchar(max)  NOT NULL,  -- ',1,2,'   ; '' = mọi cơ sở
        GroupIDs     varchar(max)  NOT NULL,  -- ',58,167,'; '' = mọi nhóm khách
        GenAt        datetime      NOT NULL,  -- thời điểm sinh lượt này
        CONSTRAINT PK_PromotionFlat PRIMARY KEY CLUSTERED (ID),
        CONSTRAINT CK_PromotionFlat_TargetType CHECK (TargetType IN ('P','C','A','#')),
        CONSTRAINT CK_PromotionFlat_Kind CHECK (Kind IN (0,1,2)),
        CONSTRAINT CK_PromotionFlat_ValueType CHECK (ValueType IN (0,1,2,3))
    );

    CREATE NONCLUSTERED INDEX IX_PromotionFlat_Target
        ON dbo.PromotionFlat (TargetType, TargetID, FromDate, ToDate)
        INCLUDE (ProgramID, Kind, ValueType, Value);
END
GO

/* ---------------------------------------------------------------------
   2. SINH LẠI
      EXEC dbo.PromotionFlat_Rebuild;                 -- luôn xóa + sinh lại
      EXEC dbo.PromotionFlat_Rebuild @OnlyIfEmpty = 1; -- chỉ sinh khi bảng đang trống
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.PromotionFlat_Rebuild', N'P') IS NOT NULL
    DROP PROCEDURE dbo.PromotionFlat_Rebuild;
GO
CREATE PROCEDURE dbo.PromotionFlat_Rebuild
    @OnlyIfEmpty bit = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Now datetime;
    SET @Now = GETDATE();

    BEGIN TRAN;

    -- 1 lượt sinh tại 1 thời điểm (nhiều request cùng thấy bảng trống -> chỉ 1 request sinh)
    DECLARE @lock int;
    EXEC @lock = sp_getapplock @Resource = N'dbo.PromotionFlat', @LockMode = N'Exclusive',
                               @LockOwner = N'Transaction', @LockTimeout = 30000;
    IF @lock < 0
    BEGIN
        ROLLBACK TRAN;
        RAISERROR(N'PromotionFlat_Rebuild: không lấy được khóa sinh bảng phụ', 16, 1);
        RETURN;
    END

    IF @OnlyIfEmpty = 1 AND EXISTS (SELECT 1 FROM dbo.PromotionFlat)
    BEGIN
        COMMIT TRAN; -- request khác vừa sinh xong
        RETURN;
    END

    /* ---- 2.1 CTKM còn hiệu lực (đang chạy hoặc sắp chạy) ---- */
    CREATE TABLE #Prog (ID int PRIMARY KEY, Title nvarchar(255), FromDate datetime, ToDate datetime, Json nvarchar(max));
    INSERT INTO #Prog (ID, Title, FromDate, ToDate, Json)
    SELECT p.ID, LEFT(p.Title, 255), p.FromDate, p.ToDate, p.Json
    FROM dbo.PromotionProgram p
    WHERE p.IsPublic = 1
      AND (p.ToDate IS NULL OR p.ToDate >= @Now)
      AND p.Json IS NOT NULL AND LEN(p.Json) > 2;

    /* ---- 2.2 Tách mảng Json thành từng mục {...} cấp 1 (bỏ qua ngoặc nằm trong chuỗi) ---- */
    CREATE TABLE #Item (ProgramID int, ItemIndex int, Obj nvarchar(max));

    DECLARE @pid int, @j nvarchar(max), @n int, @i int, @ch nchar(1),
            @depth int, @inStr bit, @esc bit, @start int, @idx int;

    DECLARE cur CURSOR LOCAL FAST_FORWARD FOR SELECT ID, Json FROM #Prog;
    OPEN cur;
    FETCH NEXT FROM cur INTO @pid, @j;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SELECT @n = LEN(@j), @i = 1, @depth = 0, @inStr = 0, @esc = 0, @start = 0, @idx = 0;
        WHILE @i <= @n
        BEGIN
            SET @ch = SUBSTRING(@j, @i, 1);
            IF @inStr = 1
            BEGIN
                IF @esc = 1 SET @esc = 0;
                ELSE IF @ch = N'\' SET @esc = 1;
                ELSE IF @ch = N'"' SET @inStr = 0;
            END
            ELSE IF @ch = N'"' SET @inStr = 1;
            ELSE IF @ch = N'[' OR @ch = N'{'
            BEGIN
                SET @depth = @depth + 1;
                IF @ch = N'{' AND @depth = 2 SET @start = @i; -- mục cấp 1 của mảng ngoài
            END
            ELSE IF @ch = N']' OR @ch = N'}'
            BEGIN
                IF @ch = N'}' AND @depth = 2 AND @start > 0
                BEGIN
                    INSERT INTO #Item (ProgramID, ItemIndex, Obj)
                    VALUES (@pid, @idx, SUBSTRING(@j, @start, @i - @start + 1));
                    SELECT @idx = @idx + 1, @start = 0;
                END
                SET @depth = @depth - 1;
            END
            SET @i = @i + 1;
        END
        FETCH NEXT FROM cur INTO @pid, @j;
    END
    CLOSE cur;
    DEALLOCATE cur;

    /* ---- 2.3 Đọc các khóa cần dùng trong từng mục ("Key":"x" | "Key":123 | "Key":null) ---- */
    CREATE TABLE #Kv (ProgramID int, ItemIndex int, K varchar(20), V nvarchar(max));
    INSERT INTO #Kv (ProgramID, ItemIndex, K, V)
    SELECT it.ProgramID, it.ItemIndex, k.K,
           CASE
             WHEN x.p = 0 THEN N''
             WHEN SUBSTRING(it.Obj, x.a, 1) = N'"'
               THEN SUBSTRING(it.Obj, x.a + 1, CHARINDEX(N'"', it.Obj, x.a + 1) - x.a - 1)
             ELSE SUBSTRING(it.Obj, x.a, PATINDEX(N'%[,}]%', SUBSTRING(it.Obj, x.a, 100) + N',') - 1)
           END
    FROM #Item it
    CROSS JOIN (SELECT 'Name' AS K UNION ALL SELECT 'OnProdIDs' UNION ALL SELECT 'OnCateIDs'
                UNION ALL SELECT 'OnStockIDs' UNION ALL SELECT 'OnMGIDs'
                UNION ALL SELECT 'PriceSale' UNION ALL SELECT 'AddMore') k
    CROSS APPLY (SELECT CHARINDEX(N'"' + k.K + N'":', it.Obj) AS p) p0
    CROSS APPLY (SELECT p0.p AS p, p0.p + LEN(k.K) + 3 AS a) x;

    UPDATE #Kv SET V = LTRIM(RTRIM(REPLACE(REPLACE(REPLACE(V, N' ', N''), CHAR(9), N''), N';', N',')));
    UPDATE #Kv SET V = N'' WHERE V = N'null';

    CREATE TABLE #It (
        ProgramID int, ItemIndex int, Name varchar(50),
        Prods nvarchar(max), Cates nvarchar(max), Stocks nvarchar(max), Groups nvarchar(max),
        PriceVal nvarchar(100), AddVal nvarchar(100)
    );
    -- Giống Promotion22 (prod24@getCache): KHÔNG xét Name; mục nào có PriceSale > 0 là KM giá,
    -- có AddMore > 0 là KM tặng buổi (1 mục có thể có cả hai)
    INSERT INTO #It (ProgramID, ItemIndex, Name, Prods, Cates, Stocks, Groups, PriceVal, AddVal)
    SELECT ProgramID, ItemIndex,
           MAX(CASE WHEN K = 'Name'       THEN CAST(V AS varchar(50)) END),
           MAX(CASE WHEN K = 'OnProdIDs'  THEN V END),
           MAX(CASE WHEN K = 'OnCateIDs'  THEN V END),
           MAX(CASE WHEN K = 'OnStockIDs' THEN V END),
           MAX(CASE WHEN K = 'OnMGIDs'    THEN V END),
           MAX(CASE WHEN K = 'PriceSale'  THEN LEFT(V, 100) END),
           MAX(CASE WHEN K = 'AddMore'    THEN LEFT(V, 100) END)
    FROM #Kv
    GROUP BY ProgramID, ItemIndex;

    /* ---- 2.4 Tách danh sách ID "1,2,3" ---- */
    CREATE TABLE #Id (ProgramID int, ItemIndex int, Dim char(1), ID int);

    ;WITH src AS (
        SELECT ProgramID, ItemIndex, 'P' AS Dim, CAST(Prods  + N',' AS nvarchar(max)) AS L FROM #It WHERE Prods  <> N''
        UNION ALL
        SELECT ProgramID, ItemIndex, 'C',        CAST(Cates  + N',' AS nvarchar(max))      FROM #It WHERE Cates  <> N''
        UNION ALL
        SELECT ProgramID, ItemIndex, 'S',        CAST(Stocks + N',' AS nvarchar(max))      FROM #It WHERE Stocks <> N''
        UNION ALL
        SELECT ProgramID, ItemIndex, 'G',        CAST(Groups + N',' AS nvarchar(max))      FROM #It WHERE Groups <> N''
    ),
    sp AS (
        SELECT ProgramID, ItemIndex, Dim,
               CAST(LEFT(L, CHARINDEX(N',', L) - 1) AS nvarchar(50)) AS Tok,
               CAST(SUBSTRING(L, CHARINDEX(N',', L) + 1, 2147483647) AS nvarchar(max)) AS Rest
        FROM src
        UNION ALL
        SELECT ProgramID, ItemIndex, Dim,
               CAST(LEFT(Rest, CHARINDEX(N',', Rest) - 1) AS nvarchar(50)),
               CAST(SUBSTRING(Rest, CHARINDEX(N',', Rest) + 1, 2147483647) AS nvarchar(max))
        FROM sp
        WHERE Rest <> N''
    )
    INSERT INTO #Id (ProgramID, ItemIndex, Dim, ID)
    SELECT DISTINCT ProgramID, ItemIndex, Dim, CAST(Tok AS int)
    FROM sp
    WHERE Tok <> N'' AND Tok NOT LIKE N'%[^0-9]%' AND Tok LIKE N'%[1-9]%' AND LEN(Tok) <= 9
    OPTION (MAXRECURSION 0);

    -- Danh sách có chữ nhưng không có ID hợp lệ nào (vd "0", "abc"): WebControl.SplitID trả mảng rỗng
    -- -> Promotion22 coi mục đó KHÔNG khớp SP nào -> bỏ mục
    DELETE i FROM #It i
    WHERE (i.Prods  <> N'' AND NOT EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'P'))
       OR (i.Cates  <> N'' AND NOT EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'C'))
       OR (i.Stocks <> N'' AND NOT EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'S'))
       OR (i.Groups <> N'' AND NOT EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'G'));
    DELETE d FROM #Id d WHERE NOT EXISTS (SELECT 1 FROM #It i WHERE i.ProgramID = d.ProgramID AND i.ItemIndex = d.ItemIndex);

    /* ---- 2.5 Nhóm SP: bung nhóm được chọn + mọi nhóm con (giống CategoryBLL.GetTreeChannels) ---- */
    CREATE TABLE #CateTree (ProgramID int, ItemIndex int, SourceCateID int, CateID int);

    ;WITH t AS (
        SELECT d.ProgramID, d.ItemIndex, d.ID AS SourceCateID, d.ID AS CateID, 0 AS Lv
        FROM #Id d
        WHERE d.Dim = 'C'
        UNION ALL
        SELECT t.ProgramID, t.ItemIndex, t.SourceCateID, c.ID, t.Lv + 1
        FROM t
        JOIN dbo.Categories c ON c.ParentID = t.CateID AND c.ID <> t.CateID
        WHERE t.Lv < 30
    )
    INSERT INTO #CateTree (ProgramID, ItemIndex, SourceCateID, CateID)
    SELECT DISTINCT ProgramID, ItemIndex, SourceCateID, CateID FROM t
    OPTION (MAXRECURSION 100);

    /* ---- 2.6 Ghi bảng phụ ---- */
    DELETE FROM dbo.PromotionFlat;

    ;WITH it AS (
        SELECT i.ProgramID, i.ItemIndex, p.Title, p.FromDate, p.ToDate,
               kv.Kind,
               CASE WHEN kv.V <> N'' AND kv.V NOT LIKE N'%[^0-9.]%' AND kv.V NOT LIKE N'%.%.%' AND kv.V <> N'.' AND LEN(kv.V) <= 15
                    THEN CAST(kv.V AS decimal(18,2)) ELSE 0 END AS Value,
               CASE WHEN EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'P')
                    THEN 1 ELSE 0 END AS HasProd,
               CASE WHEN EXISTS (SELECT 1 FROM #Id d WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'C')
                    THEN 1 ELSE 0 END AS HasCate,
               -- dòng 'P': đúng các nhóm được chọn (KHÔNG bung nhóm con — giống prod24@getCache)
               ISNULL((SELECT N',' + CAST(d.ID AS nvarchar(20)) FROM #Id d
                       WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'C'
                       ORDER BY d.ID FOR XML PATH(''), TYPE).value('.', 'varchar(max)') + ',', '') AS CateList,
               ISNULL((SELECT N',' + CAST(d.ID AS nvarchar(20)) FROM #Id d
                       WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'S'
                       ORDER BY d.ID FOR XML PATH(''), TYPE).value('.', 'varchar(max)') + ',', '') AS StockList,
               ISNULL((SELECT N',' + CAST(d.ID AS nvarchar(20)) FROM #Id d
                       WHERE d.ProgramID = i.ProgramID AND d.ItemIndex = i.ItemIndex AND d.Dim = 'G'
                       ORDER BY d.ID FOR XML PATH(''), TYPE).value('.', 'varchar(max)') + ',', '') AS GroupList
        FROM #It i
        JOIN #Prog p ON p.ID = i.ProgramID
        CROSS APPLY (SELECT 1 AS Kind, ISNULL(i.PriceVal, N'') AS V
                     UNION ALL
                     SELECT 2, ISNULL(i.AddVal, N'')) kv
    ),
    v AS (
        SELECT it.*,
               CASE WHEN Kind = 2 THEN 3 WHEN Value <= 100 THEN 1 ELSE 2 END AS ValueType
        FROM it
        WHERE it.Value > 0 -- Promotion22: PriceSale > 0 / AddMore > 0 mới có tác dụng
    )
    INSERT INTO dbo.PromotionFlat
        (ProgramID, ItemIndex, Title, Kind, ValueType, Value, FromDate, ToDate,
         TargetType, TargetID, SourceCateID, CateIDs, StockIDs, GroupIDs, GenAt)
    -- 'P': mục có chọn SP (nếu chọn cả nhóm SP -> CateIDs để kiểm tra thêm)
    SELECT v.ProgramID, v.ItemIndex, v.Title, v.Kind, v.ValueType, v.Value, v.FromDate, v.ToDate,
           'P', d.ID, 0, v.CateList, v.StockList, v.GroupList, @Now
    FROM v
    JOIN #Id d ON d.ProgramID = v.ProgramID AND d.ItemIndex = v.ItemIndex AND d.Dim = 'P'
    WHERE v.HasProd = 1
    UNION ALL
    -- 'C': mục chỉ chọn nhóm SP -> 1 dòng / nhóm hoặc nhóm con
    SELECT v.ProgramID, v.ItemIndex, v.Title, v.Kind, v.ValueType, v.Value, v.FromDate, v.ToDate,
           'C', t.CateID, t.SourceCateID, '', v.StockList, v.GroupList, @Now
    FROM v
    JOIN #CateTree t ON t.ProgramID = v.ProgramID AND t.ItemIndex = v.ItemIndex
    WHERE v.HasProd = 0 AND v.HasCate = 1
    UNION ALL
    -- 'A': không giới hạn SP
    SELECT v.ProgramID, v.ItemIndex, v.Title, v.Kind, v.ValueType, v.Value, v.FromDate, v.ToDate,
           'A', 0, 0, '', v.StockList, v.GroupList, @Now
    FROM v
    WHERE v.HasProd = 0 AND v.HasCate = 0;

    -- Dòng mốc: đánh dấu đã sinh (kể cả khi không có CTKM nào) + phiên bản
    INSERT INTO dbo.PromotionFlat
        (ProgramID, ItemIndex, Title, Kind, ValueType, Value, FromDate, ToDate,
         TargetType, TargetID, SourceCateID, CateIDs, StockIDs, GroupIDs, GenAt)
    SELECT 0, 0, N'(mốc) ' + CAST(COUNT(*) AS nvarchar(10)) + N' CTKM', 0, 0, 0, NULL, NULL,
           '#', 0, 0, '', '', '', @Now
    FROM #Prog;

    COMMIT TRAN;
END
GO

/* ---------------------------------------------------------------------
   3. ĐỌC — nếu bảng phụ trống thì tự sinh lại 1 lần rồi trả dữ liệu
      EXEC dbo.PromotionFlat_Get;
      Kết quả: các dòng KM còn hiệu lực (chưa hết hạn), kèm GenAt = phiên bản
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.PromotionFlat_Get', N'P') IS NOT NULL
    DROP PROCEDURE dbo.PromotionFlat_Get;
GO
CREATE PROCEDURE dbo.PromotionFlat_Get
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM dbo.PromotionFlat)
        EXEC dbo.PromotionFlat_Rebuild @OnlyIfEmpty = 1;

    SELECT f.ID, f.ProgramID, f.ItemIndex, f.Title, f.Kind, f.ValueType, f.Value,
           f.FromDate, f.ToDate, f.TargetType, f.TargetID, f.SourceCateID,
           f.CateIDs, f.StockIDs, f.GroupIDs, f.GenAt
    FROM dbo.PromotionFlat f
    WHERE f.TargetType <> '#'
      AND (f.ToDate IS NULL OR f.ToDate >= GETDATE())
    ORDER BY f.ProgramID, f.ItemIndex, f.TargetType, f.TargetID;
END
GO

/* ---------------------------------------------------------------------
   4. TRIGGER: thêm / sửa / xóa CTKM -> xóa bảng phụ
      (chỉ xóa, không sinh trong trigger -> lưu CTKM không bao giờ lỗi vì bảng phụ;
       lần đọc kế tiếp qua PromotionFlat_Get sẽ tự sinh lại 1 lần)
   --------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TR_PromotionProgram_FlatReset', N'TR') IS NOT NULL
    DROP TRIGGER dbo.TR_PromotionProgram_FlatReset;
GO
CREATE TRIGGER dbo.TR_PromotionProgram_FlatReset
ON dbo.PromotionProgram
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    IF OBJECT_ID(N'dbo.PromotionFlat', N'U') IS NOT NULL
        DELETE FROM dbo.PromotionFlat;
END
GO

/* ---------------------------------------------------------------------
   5. SINH BẢNG PHỤ NGAY (1 lần) + xem kết quả
   --------------------------------------------------------------------- */
EXEC dbo.PromotionFlat_Rebuild;
GO

SELECT Title AS [Kết quả sinh], GenAt AS [Lúc sinh],
       (SELECT COUNT(*) FROM dbo.PromotionFlat WHERE TargetType <> '#') AS [Số dòng KM]
FROM dbo.PromotionFlat
WHERE TargetType = '#';
GO

SET NOEXEC OFF;
GO

/* ---------------------------------------------------------------------
   GỠ BỎ (quay lại hoàn toàn bản cũ) — bỏ comment để chạy
   ---------------------------------------------------------------------
IF OBJECT_ID(N'dbo.TR_PromotionProgram_FlatReset', N'TR') IS NOT NULL DROP TRIGGER dbo.TR_PromotionProgram_FlatReset;
IF OBJECT_ID(N'dbo.PromotionFlat_Get', N'P')     IS NOT NULL DROP PROCEDURE dbo.PromotionFlat_Get;
IF OBJECT_ID(N'dbo.PromotionFlat_Rebuild', N'P') IS NOT NULL DROP PROCEDURE dbo.PromotionFlat_Rebuild;
IF OBJECT_ID(N'dbo.PromotionFlat', N'U')         IS NOT NULL DROP TABLE dbo.PromotionFlat;
*/
