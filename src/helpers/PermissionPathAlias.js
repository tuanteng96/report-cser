// Trang mới dùng chung quyền (danh sách cơ sở được xem) với một trang có sẵn.
// Khi server cấp quyền riêng cho trang mới thì xoá dòng tương ứng.
const PERMISSION_PATH_ALIAS = {
  '/bao-cao-ngay/theo-khach-hang': '/bao-cao-ngay/khach-hang',
  '/bao-cao-ngay/tong-quan-co-so': '/bao-cao-ngay/tong-quan',
  '/ban-hang/ban-moi-thanh-toan-no': '/ban-hang/doanh-so',
  // Tổng quan khách hàng: cơ sở được xem lấy theo "Danh sách khách hàng"
  '/khach-hang/tong-quan-khach-hang': '/khach-hang/tong-quan',
  // Chi tiêu 2: dùng quyền của "Chi tiêu"
  '/khach-hang/chi-tieu-2': '/khach-hang/chi-tieu',
  // Tài chính & lợi nhuận: tạm dùng quyền của Thu chi / Sổ quỹ
  '/bao-cao-thu-chi/tai-chinh-loi-nhuan': '/bao-cao-thu-chi/tong-quan',
  // Tổng quan nhân viên: tạm dùng quyền của Lương ca dịch vụ
  '/nhan-vien/tong-quan-nhan-vien': '/nhan-vien/luong-ca-dich-vu',
  // Tổng quan dịch vụ: dùng quyền của "Dịch vụ thực hiện"
  '/dich-vu/tong-quan-dich-vu': '/dich-vu/tong-quan',
  // Tổng quan kho: dùng quyền của "Tồn kho"
  '/ton-kho/tong-quan-kho': '/ton-kho/danh-sach'
}

export const getPermissionPath = pathname =>
  PERMISSION_PATH_ALIAS[pathname] || pathname
