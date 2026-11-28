/* dQuery: KH_TQ_HanhVi — Báo cáo Khách hàng / Tổng quan khách hàng.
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

DECLARE @W1 datetime = @PF;

/* ===== Hoạt động khách (đơn hoàn thành, buổi dịch vụ đã làm, check-in) ===== */
IF OBJECT_ID('tempdb..#Act') IS NOT NULL DROP TABLE #Act;
SELECT o.SenderID AS MemberID, o.StockID, o.CreateDate AS Dt, CAST('O' AS char(1)) AS K,
       CAST(ISNULL(o.ToPay, 0) AS float) AS Amt, o.ID AS RefID
INTO   #Act
FROM   Orders o
WHERE  o.Status = 'finish' AND o.SenderID > 0
  AND  o.CreateDate >= @W1 AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT s.MemberID, s.StockID, s.BookDate, 'S', 0, s.ID
FROM   OrderService s
WHERE  s.Status = 'done' AND ISNULL(s.IsPending, 0) = 0 AND s.MemberID > 0
  AND  s.BookDate >= @W1 AND s.BookDate < @D
  AND  (@All = 1 OR s.StockID IN (SELECT StockID FROM #S))
UNION ALL
SELECT c.MemberID, c.StockID, c.CreateDate, 'C', 0, c.ID
FROM   MemberCheckin c
WHERE  c.MemberID > 0
  AND  c.CreateDate >= @W1 AND c.CreateDate < @D
  AND  (@All = 1 OR c.StockID IN (SELECT StockID FROM #S));
CREATE INDEX IX_Act ON #Act (MemberID, Dt) INCLUDE (K, Amt, StockID);

/* ===== Đơn hoàn thành đầu tiên của khách ===== */
IF OBJECT_ID('tempdb..#First') IS NOT NULL DROP TABLE #First;
SELECT MemberID, Dt AS FirstDt, StockID AS FirstStock
INTO   #First
FROM (
    SELECT o.SenderID AS MemberID, o.CreateDate AS Dt, o.StockID,
           ROW_NUMBER() OVER (PARTITION BY o.SenderID ORDER BY o.CreateDate, o.ID) AS rn
    FROM   Orders o
    WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
) x
WHERE rn = 1 AND (@All = 1 OR StockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_First ON #First (MemberID);

/* ===== Số dư hiện tại của khách (Members.Present) ===== */
IF OBJECT_ID('tempdb..#Pre') IS NOT NULL DROP TABLE #Pre;
SELECT m.ID AS MemberID,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.no') AS float), 0)                AS No,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.nap_vi') AS float), 0)            AS Vi,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.the_tien_kha_dung') AS float), 0) AS TheTien,
       ISNULL(TRY_CAST(JSON_VALUE(m.Present, '$.da_chi_tieu') AS float), 0)       AS DaChiTieu
INTO   #Pre
FROM   Members m
WHERE  ISJSON(m.Present) = 1
  AND  (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S));
CREATE CLUSTERED INDEX IX_Pre ON #Pre (MemberID);

/* ===== Tập khách trong kỳ & kỳ trước ===== */
-- Khách hoạt động: có đơn hoàn thành / làm dịch vụ / check-in tại cơ sở
IF OBJECT_ID('tempdb..#Active') IS NOT NULL DROP TABLE #Active;
SELECT MemberID,
       SUM(CASE WHEN K = 'O' THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' THEN 1 ELSE 0 END)   AS Orders,
       SUM(CASE WHEN K = 'S' THEN 1 ELSE 0 END)   AS Svc,
       COUNT(DISTINCT CAST(Dt AS date))           AS Visits
INTO   #Active FROM #Act WHERE Dt >= @F AND Dt < @D GROUP BY MemberID;
CREATE CLUSTERED INDEX IX_Active ON #Active (MemberID);

IF OBJECT_ID('tempdb..#ActivePrev') IS NOT NULL DROP TABLE #ActivePrev;
SELECT MemberID,
       SUM(CASE WHEN K = 'O' THEN Amt ELSE 0 END) AS Rev,
       SUM(CASE WHEN K = 'O' THEN 1 ELSE 0 END)   AS Orders,
       SUM(CASE WHEN K = 'S' THEN 1 ELSE 0 END)   AS Svc,
       COUNT(DISTINCT CAST(Dt AS date))           AS Visits
INTO   #ActivePrev FROM #Act WHERE Dt >= @PF AND Dt < @F GROUP BY MemberID;
CREATE CLUSTERED INDEX IX_ActivePrev ON #ActivePrev (MemberID);

/* ===== Khách đã từng mua: sản phẩm / dịch vụ / thẻ liệu trình ===== */
IF OBJECT_ID('tempdb..#Sess') IS NOT NULL DROP TABLE #Sess;
SELECT s.OrderItemID, COUNT(*) AS N INTO #Sess
FROM   OrderService s WHERE ISNULL(s.IsAddFee, 0) = 0 AND ISNULL(s.IsWarrant, 0) = 0
GROUP BY s.OrderItemID;
CREATE CLUSTERED INDEX IX_Sess ON #Sess (OrderItemID);

IF OBJECT_ID('tempdb..#Mix') IS NOT NULL DROP TABLE #Mix;
SELECT o.SenderID AS MemberID,
       MAX(CASE WHEN i.ProdOrService = 0 THEN 1 ELSE 0 END) AS HasProd,
       MAX(CASE WHEN i.ProdOrService = 1 THEN 1 ELSE 0 END) AS HasSvc,
       MAX(CASE WHEN i.ProdOrService = 4 THEN 1
                WHEN i.ProdOrService = 1 AND ISNULL(ss.N, 0) > CASE WHEN i.Qty > 0 THEN i.Qty ELSE 1 END THEN 1
                ELSE 0 END) AS HasPkg
INTO   #Mix
FROM   Orders o
JOIN   OrderItems i ON i.OrderID = o.ID
LEFT JOIN #Sess ss ON ss.OrderItemID = i.ID
WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY o.SenderID;
CREATE CLUSTERED INDEX IX_Mix ON #Mix (MemberID);

-- Số đơn hoàn thành mọi lúc (để tìm khách chưa mua / chỉ đơn 0đ)
IF OBJECT_ID('tempdb..#OrdAll') IS NOT NULL DROP TABLE #OrdAll;
SELECT o.SenderID AS MemberID, COUNT(*) AS N, SUM(CAST(ISNULL(o.ToPay, 0) AS float)) AS Total
INTO   #OrdAll FROM Orders o WHERE o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate < @D
GROUP BY o.SenderID;
CREATE CLUSTERED INDEX IX_OrdAll ON #OrdAll (MemberID);

-- Mua gì TRONG KỲ (khách có đơn)
IF OBJECT_ID('tempdb..#MixP') IS NOT NULL DROP TABLE #MixP;
SELECT o.SenderID AS MemberID,
       MAX(CASE WHEN i.ProdOrService = 0 THEN 1 ELSE 0 END) AS P,
       MAX(CASE WHEN i.ProdOrService IN (1, 4) THEN 1 ELSE 0 END) AS S
INTO   #MixP
FROM   Orders o JOIN OrderItems i ON i.OrderID = o.ID
WHERE  o.Status = 'finish' AND o.SenderID > 0 AND o.CreateDate >= @F AND o.CreateDate < @D
  AND  (@All = 1 OR o.StockID IN (SELECT StockID FROM #S))
GROUP BY o.SenderID;

SELECT
  LeadZeroPurchase     = (SELECT COUNT(*) FROM Members m WHERE m.CreateDate >= @F AND m.CreateDate < @D
                            AND (@All = 1 OR m.ByStockID IN (SELECT StockID FROM #S))
                            AND NOT EXISTS (SELECT 1 FROM #OrdAll o WHERE o.MemberID = m.ID)),
  LeadFreeTrial        = (SELECT COUNT(*) FROM #Active a JOIN #OrdAll o ON o.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND o.N = 1 AND o.Total = 0),
  SingleSessionOnly    = (SELECT COUNT(*) FROM #Active a JOIN #Mix x ON x.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND x.HasSvc = 1 AND x.HasPkg = 0),
  ServiceOnlyNoProduct = (SELECT COUNT(*) FROM #Active a JOIN #Mix x ON x.MemberID = a.MemberID
                            WHERE a.Orders > 0 AND x.HasSvc = 1 AND x.HasProd = 0),
  Buyers               = (SELECT COUNT(*) FROM #Active WHERE Orders > 0),
  OrderCount           = (SELECT ISNULL(SUM(Orders), 0) FROM #Active),
  Revenue              = (SELECT ISNULL(SUM(Rev), 0) FROM #Active),
  LifetimeSpend        = (SELECT ISNULL(AVG(p.DaChiTieu), 0) FROM #Active a JOIN #Pre p ON p.MemberID = a.MemberID WHERE a.Orders > 0),
  LifetimeSpendPrev    = (SELECT ISNULL(AVG(p.DaChiTieu), 0) FROM #ActivePrev a JOIN #Pre p ON p.MemberID = a.MemberID WHERE a.Orders > 0),
  CrossSell            = (SELECT COUNT(*) FROM #MixP WHERE P = 1 AND S = 1),
  BuyersPrev           = (SELECT COUNT(*) FROM #ActivePrev WHERE Orders > 0),
  OrderCountPrev       = (SELECT ISNULL(SUM(Orders), 0) FROM #ActivePrev);

-- Khách quay lại (không phải khách mới trong kỳ): 1 = chỉ trừ thẻ, 2 = chỉ mua mới, 3 = cả hai
SELECT CASE WHEN a.Orders = 0 THEN 1 WHEN a.Svc = 0 THEN 2 ELSE 3 END AS Grp, COUNT(*) AS Value
FROM   #Active a
WHERE  (a.Orders > 0 OR a.Svc > 0)
  AND  NOT EXISTS (SELECT 1 FROM #First f WHERE f.MemberID = a.MemberID AND f.FirstDt >= @F)
GROUP BY CASE WHEN a.Orders = 0 THEN 1 WHEN a.Svc = 0 THEN 2 ELSE 3 END;

-- Mua trong kỳ: SVC = chỉ dịch vụ / thẻ, PROD = chỉ sản phẩm, BOTH = cả hai
SELECT CASE WHEN P = 1 AND S = 1 THEN 'BOTH' WHEN P = 1 THEN 'PROD' ELSE 'SVC' END AS Grp, COUNT(*) AS Value
FROM   #MixP WHERE P = 1 OR S = 1
GROUP BY CASE WHEN P = 1 AND S = 1 THEN 'BOTH' WHEN P = 1 THEN 'PROD' ELSE 'SVC' END;

-- Phân bổ chi tiêu trong kỳ (khách có đơn)
SELECT CASE WHEN Rev < 1000000 THEN 1 WHEN Rev < 3000000 THEN 2 WHEN Rev < 5000000 THEN 3
            WHEN Rev < 10000000 THEN 4 ELSE 5 END AS Bucket, COUNT(*) AS Value
FROM   #Active WHERE Orders > 0
GROUP BY CASE WHEN Rev < 1000000 THEN 1 WHEN Rev < 3000000 THEN 2 WHEN Rev < 5000000 THEN 3
              WHEN Rev < 10000000 THEN 4 ELSE 5 END;
