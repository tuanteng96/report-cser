SET NOCOUNT ON;
DECLARE @StockID varchar(4000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-27';
DECLARE @Mode varchar(10) = 'ALL';
DECLARE @OrderStockIDs varchar(4000) = '';
DECLARE @Types varchar(100) = '';
DECLARE @BrandID int = 0;
DECLARE @ProdID int = 0;
DECLARE @MemberID int = 0;
DECLARE @MFrom varchar(10) = '';
DECLARE @MTo varchar(10) = '';
DECLARE @MStockIDs varchar(4000) = '';
DECLARE @GroupID int = 0;
DECLARE @Source nvarchar(1000) = '';
DECLARE @PriceFrom bigint = 0;
DECLARE @PriceTo bigint = 0;
DECLARE @View varchar(10) = 'LIST';
DECLARE @PageIndex int = 1;
DECLARE @PageSize int = 15;
/* dQuery: KH_TQ_ChiTieu — Khách hàng / Chi tiêu (API /khach-hang/chi-tieu-2, quyền chung "Chi tiêu")

   Viết để chạy được cả DB mức tương thích thấp (SQL 2008 / compatibility level 100):
   KHÔNG dùng STRING_AGG, STRING_SPLIT, OPENJSON, ISJSON, TRY_CAST, OFFSET/FETCH.

   CHI TIÊU = tiền thu thực TM / CK / QT: Cash Source 'OrderEnt', Value > 0, IsAbstract = 0
     (không tính 4 loại khấu trừ: kết thúc thẻ, trả hàng, tặng, khóa nợ; không tính ví, thẻ tiền, tiền hoàn trả)
     của đơn Orders.Status = 'finish', ngày thu Cash.CreateDate trong [@From, @To].
   Mỗi dòng Cash trỏ đúng thành phần đơn đã trả: Cash.SubSourceID = OrderItems.ID
     -> lọc Loại (OrderItems.ProdOrService), Nhãn hàng (ProdManu), SP/DV (ProdID) theo đúng tiền trả cho thành phần đó.
   @Mode: ALL  = mọi thanh toán trong A–B
          NEW  = Bán mới : thanh toán trong A–B của đơn tạo trong A–B (Orders.CreateDate >= @From)
          DEBT = Thu nợ  : thanh toán trong A–B của đơn tạo trước A   (Orders.CreateDate <  @From)
          -> ALL = NEW + DEBT.

   Tham số (body):
     @StockID        Thanh toán tại cơ sở (Cash.StockID), '1,2' ; '' = mọi cơ sở
     @OrderStockIDs  Đơn hàng tại cơ sở (Orders.StockID), '1,2' ; '' = mọi cơ sở
     @Types          'SP,DV,NVL,PP,THE_TIEN' (ProdOrService 0,1,2,3,4) ; '' = tất cả
     @BrandID / @ProdID   nhãn hàng / sản phẩm-dịch vụ ; 0 = tất cả
     @MemberID, @MFrom/@MTo (ngày tạo khách 'yyyy-MM-dd', '' = không lọc),
     @MStockIDs (Members.ByStockID), @GroupID (Members.GroupJSON [{"ID":..}]), @Source ('a,b' theo Members.Source)
     @PriceFrom / @PriceTo  ngưỡng tổng chi tiêu ; 0 = không giới hạn
     @View: LIST   -> [0] tổng hợp, [1] trang khách (sắp xếp Tổng chi tiêu giảm dần; GroupJSON trả nguyên, FE tách tên nhóm)
            DETAIL -> [0] từng lần thu của khách @MemberID
*/
CREATE TABLE #L (k varchar(3), v nvarchar(1000));

/* ===== Tách các danh sách 'a,b,c' (đệ quy, thay STRING_SPLIT) ===== */
;WITH src (k, lst) AS (
  SELECT CAST('S' AS varchar(3)), CAST(ISNULL(@StockID, '') AS nvarchar(4000))
  UNION ALL SELECT 'OS', CAST(ISNULL(@OrderStockIDs, '') AS nvarchar(4000))
  UNION ALL SELECT 'MS', CAST(ISNULL(@MStockIDs, '') AS nvarchar(4000))
  UNION ALL SELECT 'T', CAST(ISNULL(@Types, '') AS nvarchar(4000))
  UNION ALL SELECT 'SRC', CAST(ISNULL(@Source, N'') AS nvarchar(4000))
), sp (k, s, rest) AS (
  SELECT k, CAST(N'' AS nvarchar(4000)), CAST(lst + N',' AS nvarchar(4000)) FROM src
  UNION ALL
  SELECT k,
         CAST(LTRIM(RTRIM(LEFT(rest, CHARINDEX(N',', rest) - 1))) AS nvarchar(4000)),
         CAST(SUBSTRING(rest, CHARINDEX(N',', rest) + 1, 4000) AS nvarchar(4000))
  FROM sp WHERE rest <> N''
)
INSERT INTO #L (k, v)
SELECT DISTINCT k, CAST(s AS nvarchar(1000)) FROM sp WHERE s <> N''
OPTION (MAXRECURSION 0);

CREATE TABLE #S (StockID int PRIMARY KEY);
CREATE TABLE #OS (StockID int PRIMARY KEY);
CREATE TABLE #MS (StockID int PRIMARY KEY);
CREATE TABLE #T (POS int PRIMARY KEY);
CREATE TABLE #SRC (v nvarchar(1000));

INSERT INTO #S (StockID)
SELECT DISTINCT x FROM (SELECT CASE WHEN v NOT LIKE '%[^0-9]%' AND LEN(v) BETWEEN 1 AND 9 THEN CAST(v AS int) END AS x
                        FROM #L WHERE k = 'S') t WHERE x > 0;
INSERT INTO #OS (StockID)
SELECT DISTINCT x FROM (SELECT CASE WHEN v NOT LIKE '%[^0-9]%' AND LEN(v) BETWEEN 1 AND 9 THEN CAST(v AS int) END AS x
                        FROM #L WHERE k = 'OS') t WHERE x > 0;
INSERT INTO #MS (StockID)
SELECT DISTINCT x FROM (SELECT CASE WHEN v NOT LIKE '%[^0-9]%' AND LEN(v) BETWEEN 1 AND 9 THEN CAST(v AS int) END AS x
                        FROM #L WHERE k = 'MS') t WHERE x > 0;
INSERT INTO #T (POS)
SELECT DISTINCT x FROM (SELECT CASE UPPER(v) WHEN 'SP' THEN 0 WHEN 'DV' THEN 1 WHEN 'NVL' THEN 2 WHEN 'PP' THEN 3 WHEN 'THE_TIEN' THEN 4 END AS x
                        FROM #L WHERE k = 'T') t WHERE x IS NOT NULL;
INSERT INTO #SRC (v) SELECT v FROM #L WHERE k = 'SRC';

DECLARE @AllS bit = CASE WHEN EXISTS (SELECT 1 FROM #S) THEN 0 ELSE 1 END;
DECLARE @AllOS bit = CASE WHEN EXISTS (SELECT 1 FROM #OS) THEN 0 ELSE 1 END;
DECLARE @AllMS bit = CASE WHEN EXISTS (SELECT 1 FROM #MS) THEN 0 ELSE 1 END;
DECLARE @AllT bit = CASE WHEN EXISTS (SELECT 1 FROM #T) THEN 0 ELSE 1 END;
DECLARE @HasSrc bit = CASE WHEN EXISTS (SELECT 1 FROM #SRC) THEN 1 ELSE 0 END;
DECLARE @F datetime = CAST(@From AS datetime);                     -- đầu ngày A
DECLARE @D datetime = DATEADD(day, 1, CAST(@To AS datetime));      -- hết ngày B (không lấy)
DECLARE @MF datetime = CASE WHEN @MFrom LIKE '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'
                            THEN CONVERT(datetime, REPLACE(@MFrom, '-', ''), 112) END;
DECLARE @MD datetime = CASE WHEN @MTo LIKE '[12][0-9][0-9][0-9]-[01][0-9]-[0-3][0-9]'
                            THEN DATEADD(day, 1, CONVERT(datetime, REPLACE(@MTo, '-', ''), 112)) END;
DECLARE @M varchar(10) = UPPER(ISNULL(NULLIF(@Mode, ''), 'ALL'));
DECLARE @G nvarchar(20) = CAST(@GroupID AS nvarchar(20));

/* ===== Khách thỏa điều kiện khách hàng (chỉ dựng khi có lọc khách) ===== */
DECLARE @UseMem bit = CASE WHEN @MemberID > 0 OR @MF IS NOT NULL OR @MD IS NOT NULL OR @AllMS = 0
                                OR @GroupID > 0 OR @HasSrc = 1 THEN 1 ELSE 0 END;
CREATE TABLE #Mem (MemberID int PRIMARY KEY);
IF @UseMem = 1
  INSERT INTO #Mem (MemberID)
  SELECT m.ID
  FROM   Members m
  WHERE  (@MemberID <= 0 OR m.ID = @MemberID)
    AND  (@MF IS NULL OR m.CreateDate >= @MF)
    AND  (@MD IS NULL OR m.CreateDate < @MD)
    AND  (@AllMS = 1 OR m.ByStockID IN (SELECT StockID FROM #MS))
    -- GroupJSON dạng [{"ID":167,"Title":"..."}]: so khớp "ID":167 theo sau là , hoặc }
    AND  (@GroupID <= 0 OR REPLACE(ISNULL(m.GroupJSON, N''), N' ', N'') LIKE N'%"ID":' + @G + N'[,}]%')
    AND  (@HasSrc = 0 OR EXISTS (
           SELECT 1 FROM #SRC s
           WHERE CHARINDEX(N',' + s.v + N',', N',' + ISNULL(m.Source, N'') + N',') > 0))
  OPTION (RECOMPILE, MAXDOP 1);

/* ===== Từng lần thu tiền (theo thành phần đơn) thỏa mọi điều kiện ===== */
SELECT c.ID AS CashID, o.SenderID AS MemberID, c.CreateDate AS PayDate, CAST(c.[Value] AS bigint) AS Amt,
       ISNULL(c.MethodID, 0) AS MethodID, c.StockID AS PayStockID,
       o.ID AS OrderID, o.CreateDate AS OrderDate, o.StockID AS OrderStockID,
       CAST(CASE WHEN o.CreateDate >= @F THEN 1 ELSE 0 END AS bit) AS IsNew,
       oi.ProdTitle, oi.ProdOrService
INTO   #P
FROM   Cash c
JOIN   Orders o ON o.ID = c.SourceID
LEFT JOIN OrderItems oi ON oi.ID = c.SubSourceID
WHERE  c.Source = 'OrderEnt' AND c.[Value] > 0 AND ISNULL(c.IsAbstract, 0) = 0
  AND  c.CreateDate >= @F AND c.CreateDate < @D
  AND  o.[Status] = 'finish' AND o.SenderID > 0
  AND  (@AllS = 1 OR c.StockID IN (SELECT StockID FROM #S))
  AND  (@AllOS = 1 OR o.StockID IN (SELECT StockID FROM #OS))
  AND  (@M = 'ALL' OR (@M = 'NEW' AND o.CreateDate >= @F) OR (@M = 'DEBT' AND o.CreateDate < @F))
  AND  (@AllT = 1 OR oi.ProdOrService IN (SELECT POS FROM #T))
  AND  (@BrandID <= 0 OR oi.ProdManu = @BrandID)
  AND  (@ProdID <= 0 OR oi.ProdID = @ProdID)
  AND  (@UseMem = 0 OR o.SenderID IN (SELECT MemberID FROM #Mem))
OPTION (RECOMPILE);

IF @View = 'DETAIL'
BEGIN
  /* Từng lần thu của 1 khách (gộp các thành phần cùng 1 lần thu: cùng đơn, cùng thời điểm, cùng phương thức, cùng cơ sở) */
  SELECT d.OrderID, d.OrderDate, d.PayDate, d.Amt, d.MethodID,
         CASE d.MethodID WHEN 2 THEN N'Chuyển khoản' WHEN 3 THEN N'Quẹt thẻ' ELSE N'Tiền mặt' END AS MethodName,
         d.PayStockID, ps.Title AS PayStockName, d.OrderStockID, os.Title AS OrderStockName,
         d.IsNew, CASE WHEN d.IsNew = 1 THEN N'Bán mới' ELSE N'Thu nợ' END AS TypeName,
         Prods = STUFF((SELECT N', ' + ISNULL(p2.ProdTitle, N'')
                        FROM #P p2
                        WHERE p2.MemberID = d.MemberID AND p2.OrderID = d.OrderID AND p2.PayDate = d.PayDate
                          AND p2.MethodID = d.MethodID AND p2.PayStockID = d.PayStockID
                        ORDER BY p2.CashID
                        FOR XML PATH(''), TYPE).value('.', 'nvarchar(max)'), 1, 2, N'')
  FROM (
    SELECT p.MemberID, p.OrderID, p.OrderDate, p.PayDate, SUM(p.Amt) AS Amt, p.MethodID,
           p.PayStockID, p.OrderStockID, p.IsNew
    FROM   #P p
    WHERE  p.MemberID = @MemberID
    GROUP BY p.MemberID, p.OrderID, p.OrderDate, p.PayDate, p.MethodID, p.PayStockID, p.OrderStockID, p.IsNew
  ) d
  LEFT JOIN Categories ps ON ps.ID = d.PayStockID
  LEFT JOIN Categories os ON os.ID = d.OrderStockID
  ORDER BY d.PayDate DESC, d.OrderID DESC;
  RETURN;
END

/* ===== Tổng theo khách + ngưỡng chi tiêu ===== */
SELECT p.MemberID,
       SUM(CASE WHEN p.IsNew = 1 THEN p.Amt ELSE 0 END) AS BanMoi,
       SUM(CASE WHEN p.IsNew = 0 THEN p.Amt ELSE 0 END) AS ThuNo,
       SUM(p.Amt) AS Tong,
       COUNT(DISTINCT p.OrderID) AS SoDon,
       MAX(p.PayDate) AS LastPay
INTO   #M
FROM   #P p
GROUP BY p.MemberID
HAVING SUM(p.Amt) > 0
   AND (@PriceFrom <= 0 OR SUM(p.Amt) >= @PriceFrom)
   AND (@PriceTo <= 0 OR SUM(p.Amt) <= @PriceTo);

DECLARE @Ps int = CASE WHEN @PageSize > 0 THEN @PageSize ELSE 15 END;
DECLARE @Skip int = (CASE WHEN @PageIndex > 1 THEN @PageIndex - 1 ELSE 0 END) * @Ps;

SELECT COUNT(*) AS TotalRows,
       CEILING(COUNT(*) * 1.0 / @Ps) AS TotalPages,
       ISNULL(SUM(BanMoi), 0) AS BanMoi,
       ISNULL(SUM(ThuNo), 0) AS ThuNo,
       ISNULL(SUM(Tong), 0) AS Tong,
       ISNULL(SUM(SoDon), 0) AS SoDon
FROM   #M;

/* Phân trang bằng ROW_NUMBER (thay OFFSET/FETCH) */
SELECT t.STT, t.MemberID, m.FullName, m.MobilePhone, m.CreateDate AS MemberCreateDate,
       m.ByStockID, st.Title AS MemberStockName, m.Source, m.GroupJSON,
       t.BanMoi, t.ThuNo, t.Tong, t.SoDon, t.LastPay
FROM  (SELECT x.*, ROW_NUMBER() OVER (ORDER BY x.Tong DESC, x.MemberID DESC) AS STT FROM #M x) t
JOIN   Members m ON m.ID = t.MemberID
LEFT JOIN Categories st ON st.ID = m.ByStockID
WHERE  t.STT > @Skip AND t.STT <= @Skip + @Ps
ORDER BY t.STT;
