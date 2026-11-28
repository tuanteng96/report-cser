-- Tài chính & Lợi nhuận / Tổng quan tài chính — Tab "AI Advisor"
-- API: POST /api/v3/r23/tai-chinh/ai-advisor   body: { StockIDs: '1,2' | '', From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- StockIDs rỗng = tất cả cơ sở. Phần xử lý sẽ viết sau.
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-17';

-- TODO: xử lý. Tạm trả lại tham số đầu vào để kiểm tra API.
SELECT @StockIDs AS StockIDs, @From AS [From], @To AS [To];