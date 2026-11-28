-- Nhân viên / Tổng quan nhân viên — Chi tiết nhân viên — Tab "Chấm công & Công việc"
-- API: POST /api/v3/r23/nhan-vien/ct-cham-cong   body: { StockIDs: '1,2' | '', UserID: 123, From: 'YYYY-MM-DD', To: 'YYYY-MM-DD' }
-- StockIDs rỗng = tất cả cơ sở. From = ngày 1 tháng đầu kỳ, To = ngày cuối tháng cuối kỳ (kỳ: tháng / quý / năm / từ tháng – đến tháng).
-- Phần xử lý sẽ viết sau.
SET NOCOUNT ON;
DECLARE @StockIDs varchar(2000) = '';
DECLARE @UserID int = 0;
DECLARE @From date = '2026-11-01';
DECLARE @To date = '2026-11-30';

-- TODO: xử lý. Tạm trả lại tham số đầu vào để kiểm tra API.
SELECT @StockIDs AS StockIDs, @UserID AS UserID, @From AS [From], @To AS [To];
