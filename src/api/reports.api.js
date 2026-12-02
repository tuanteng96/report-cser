import http from './configs/http'

const SubApi = '/api/v3/r23'

const reportsApi = {
  getAllDay: data => {
    return http.post(`${SubApi}/bao-cao-ngay/danh-sach`, JSON.stringify(data))
  },
  // data: { StockIDs, From, To, PayType, PageIndex, PageSize } — xem buildSalesPaymentParams
  // Đi qua r23 (kiểm tra quyền nhóm "Doanh số" + cơ sở): gọi thẳng /api/v6/dQuery chỉ admin (ID 1) được phép.
  // r23 bọc kết quả { result, param, seconds } -> bóc về dạng cũ { data: [[tổng], [dòng]] }; lỗi/isRight giữ ở ngoài.
  getSalesPayment: data => {
    return http
      .post(
        `${SubApi}/ban-hang/bao-cao-thanh-toan-don-hang`,
        JSON.stringify(data)
      )
      .then(res => {
        const d = res?.data
        if (d && !d.error && !d.isRight && d.result !== undefined) {
          const r = d.result
          res.data = Array.isArray(r) ? { data: r } : r
        }
        return res
      })
  },
  // Khách hàng / Tổng quan khách hàng: các file dQuery KH_TQ_* (sql/khach-hang-tong-quan)
  // data: { StockIDs: 'id,id', From: 'YYYY-MM-DD', To } (+ Key, Sub, Q, PageIndex, PageSize cho KH_TQ_DanhSach)
  // name = đường dẫn sau /khach-hang/ (tong-quan-2, xu-huong, chan-dung, giu-chan, hanh-vi, so-sanh, rfm, app, danh-sach-2)
  // Tài chính & Lợi nhuận / Tổng quan tài chính: /tai-chinh/{loi-nhuan-san-pham,...}
  getFinanceOverview: (name, data) => {
    return http.post(`${SubApi}/tai-chinh/${name}`, JSON.stringify(data))
  },
  // Nhân viên / Tổng quan nhân viên: /nhan-vien/{tong-quan-1, hieu-suat, cham-cong, quy-luong, ct-*} (sql/nhan-vien)
  // data: { StockIDs, From: 'YYYY-MM-DD', To } (+ UserID cho ct-*)
  getStaffOverview: (name, data) => {
    return http.post(`${SubApi}/nhan-vien/${name}`, JSON.stringify(data))
  },
  // Đặt lịch & Dịch vụ / Tổng quan dịch vụ và đặt lịch (sql/dich-vu-tong-quan):
  //   tq-ds-luot (DV_DsLuot.sql)     { StockIDs, From, To, PrevFrom, PrevTo, ServiceID, GroupID } — buổi dịch vụ cho các tab
  //   tq-nhan-vien-khach (DV_NhanVienKhach.sql) { StockIDs, From, To, PrevFrom, PrevTo, ServiceID, GroupID } — phân tích đặt lịch
  //   tq-danh-muc (DV_DanhMuc.sql) { StockIDs } — nhóm / dịch vụ cho bộ lọc
  getServiceOverview: (name, data) => {
    return http.post(`${SubApi}/dich-vu/${name}`, JSON.stringify(data))
  },
  // Kho & Hàng tồn / Tổng quan kho (sql/kho-tong-quan/KHO_TQ_*.sql): tq-danh-muc, tq-ton-kho, tq-xu-huong,
  //   tq-chung-tu, tq-chung-tu-ct, tq-tieu-hao, tq-du-bao
  getInventoryOverview: (name, data) => {
    return http.post(`${SubApi}/ton-kho/${name}`, JSON.stringify(data))
  },
  // Khách hàng / Chi tiêu 2 (dQuery sql/khach-hang-chi-tieu-2/KH_TQ_ChiTieu.sql) — xem CustomerSpend2/query.js
  getCustomerSpend2: data => {
    return http.post(`${SubApi}/khach-hang/chi-tieu-2`, JSON.stringify(data))
  },
  getCustomerOverview: (name, data) => {
    return http.post(`${SubApi}/khach-hang/${name}`, JSON.stringify(data))
  },
  // Tổng quan ngày theo nhóm (giống trang act20=daily). type: khach-hang | ban-hang | dich-vu | thu-chi | nhan-vien
  // data: { Type, StockID: [ids], DateStart: 'DD/MM/YYYY', DateEnd: 'DD/MM/YYYY' }
  getDailyGroups: (type, data) => {
    return http.post(`${SubApi}/hang-ngay/tong#${type}`, JSON.stringify(data))
  },
  // Danh sách chi tiết của một nhóm (vd. đơn hàng mới trong ngày): result.List = [[row, ...]]
  getDailyList: (type, data) => {
    return http.post(
      `${SubApi}/hang-ngay/danh-sach#${type}`,
      JSON.stringify(data)
    )
  },
  // Biểu đồ dịch vụ theo nhóm KH / giới tính / KH cũ-mới / phương thức TT (như trang mẫu)
  // body: { From: 'YYYY-MM-DD', To, StockIDs: 'id,id', Status: 'done' }
  getServiceGroups: data => {
    return http.post(`/api/v3/OrderService25@groups`, JSON.stringify(data))
  },
  // Gọi dịch vụ ngoài qua server (dùng cho đọc báo cáo bằng giọng nói — Google / Zalo TTS)
  urlAction: body => {
    return http.post(`/api/v3/UrlAction@invoke`, JSON.stringify(body))
  },
  getMemberDay: data => {
    return http.post(`${SubApi}/khach-hang/chi-tiet-ngay`, JSON.stringify(data))
  },
  getOverviewCustomer: data => {
    return http.post(`${SubApi}/khach-hang/tong-quan`, JSON.stringify(data))
  },
  getListCustomer: data => {
    return http.post(`${SubApi}/khach-hang/danh-sach`, JSON.stringify(data))
  },
  getListCustomerGeneral: data => {
    return http.post(`${SubApi}/khach-hang/tong-hop`, JSON.stringify(data))
  },
  getListCustomerLevelUp: data => {
    return http.post(`/api/v3/r23/khach-hang/len-cap`, JSON.stringify(data))
  },
  getListCustomerConvert: data => {
    return http.post(`${SubApi}/khach-hang/chuyen-doi`, JSON.stringify(data))
  },
  getListCustomerExpense: data => {
    return http.post(`${SubApi}/khach-hang/chi-tieu`, JSON.stringify(data))
  },
  getListCustomerExpected: data => {
    return http.post(`${SubApi}/khach-hang/du-kien`, JSON.stringify(data))
  },
  getListCustomerUseService: data => {
    return http.post(
      `${SubApi}/khach-hang/su-dung-dich-vu`,
      JSON.stringify(data)
    )
  },
  getListCustomerFrequencyUse: data => {
    return http.post(
      `${SubApi}/khach-hang/tan-suat-su-dung`,
      JSON.stringify(data)
    )
  },
  getListCustomerFrequencyUse2: data => {
    return http.post(
      `${SubApi}/khach-hang/tan-suat-thang`,
      JSON.stringify(data)
    )
  },
  getListOddService: data => {
    return http.post(`${SubApi}/khach-hang/chinh-sua-the`, JSON.stringify(data))
  },
  getListServiceNoImage: data => {
    return http.post(`/api/v3/OrderService25@get`, JSON.stringify(data))
  },
  getListSaleReduced: data => {
    return http.post(
      `${SubApi}/ban-hang/doanh-so-giam-tru`,
      JSON.stringify(data)
    )
  },
  getListSale2: data => {
    return http.post(`/api/v3/MemberGroup27@Get`, JSON.stringify(data))
  },
  getListSaleStocks: data => {
    return http.post(
      `/api/v3/r23/ban-hang/doanh-so-co-so`,
      JSON.stringify(data)
    )
  },
  getListTransactionInfo: data => {
    return http.post(`/api/v3/r23/ban-hang/tien-hang`, JSON.stringify(data))
  },
  getOverviewServices: data => {
    return http.post(`${SubApi}/dich-vu/tong-quan`, JSON.stringify(data))
  },
  getListServices: data => {
    return http.post(`${SubApi}/dich-vu/danh-sach`, JSON.stringify(data))
  },
  getListServicesAndPayed: data => {
    return http.post(`/api/v3/user24@ServiceAndPayed`, JSON.stringify(data))
  },
  getListUsedElsewhere: data => {
    return http.post(
      `${SubApi}/dich-vu/dich-vu-kh-khac-diem`,
      JSON.stringify(data)
    )
  },
  getInventoryService: data => {
    return http.post(`${SubApi}/dich-vu/ton-dich-vu`, JSON.stringify(data))
  },
  getBookService: data => {
    return http.post(`${SubApi}/dich-vu/bao-cao-dat-lich`, JSON.stringify(data))
  },
  getListOllCardService: data => {
    return http.post(
      `${SubApi}/khac/chi-tiet-vi-khach-hang`,
      JSON.stringify(data)
    )
  },
  getOverviewSell: data => {
    return http.post(
      `${SubApi}/ban-hang/doanh-so-tong-quan`,
      JSON.stringify(data)
    )
  },
  getListSell: data => {
    return http.post(
      `${SubApi}/ban-hang/doanh-so-danh-sach`,
      JSON.stringify(data)
    )
  },
  getAdvancedSales: data => {
    return http.post(
      `${SubApi}/nhan-vien/bang-luong-nang-cao-1`,
      JSON.stringify(data)
    )
  },
  getListSalesDetail: data => {
    return http.post(
      `${SubApi}/ban-hang/doanh-so-chi-tiet`,
      JSON.stringify(data)
    )
  },
  getChartSalesDetail2: data => {
    return http.post(`/api/v5/OI27@Compare`, JSON.stringify(data))
  },
  getListSalesDetail2: data => {
    return http.post(`/api/v5/OI27@Get`, JSON.stringify(data))
  },
  getListSalesOnStock: data => {
    return http.post(`/api/v4/r27@OrderQtyByStock`, JSON.stringify(data))
  },
  getListTopSalesDetail: data => {
    return http.post(
      `${SubApi}/ban-hang/top-ban-hang-doanh-so`,
      JSON.stringify(data)
    )
  },
  getListReturns: data => {
    return http.post(`${SubApi}/ban-hang/tra-hang`, JSON.stringify(data))
  },
  getListProfit: data => {
    return http.post(`${SubApi}/loi-nhuan/danh-sach`, JSON.stringify(data))
  },
  getListDebtPayment: data => {
    return http.post(
      `${SubApi}/ban-hang/thanh-toan-tra-no`,
      JSON.stringify(data)
    )
  },
  getListInvoiceServices: data => {
    return http.post(
      `/api/v3/r23/cong-no/cong-no-dich-vu`,
      JSON.stringify(data)
    )
  },
  getListPriceSell: data => {
    return http.post(
      `${SubApi}/ban-hang/gia-ban-san-pham-dich-vu`,
      JSON.stringify(data)
    )
  },
  getGiaNVLTb: data => {
    return http.post(
      `/api/v3/r23/ban-hang/gia-nvl-trung-binh`,
      JSON.stringify(data)
    )
  },
  getListActualSell: data => {
    return http.post(
      `${SubApi}/ban-hang/bao-cao-thuc-thu`,
      JSON.stringify(data)
    )
  },
  getOverviewReEx: data => {
    return http.post(
      `${SubApi}/bao-cao-thu-chi/tong-quan`,
      JSON.stringify(data)
    )
  },
  getListReEx: data => {
    if (Number(data?.ShowsX) === 1) {
      return http.post(
        `${SubApi}/bao-cao-thu-chi/danh-sach-2`,
        JSON.stringify(data)
      )
    }
    return http.post(
      `${SubApi}/bao-cao-thu-chi/danh-sach`,
      JSON.stringify(data)
    )
  },
  getListDebt: async data => {
    if (Number(data.ShowsType) === 3) {
      let rs = await http.post(
        `/api/v4/r27@InvokePath?Path=Report1/cong-no/danh-sach-2`,
        JSON.stringify(data)
      )

      return {
        ...rs,
        data: {
          param: {
            Body: data
          },
          result: rs?.data
        }
      }
    }

    return http.post(`${SubApi}/cong-no/danh-sach`, JSON.stringify(data))
  },
  getListDebt2: data => {
    return http.post(`/api/v3/Member27@DebtInTimes`, JSON.stringify(data))
  },
  getListDebtLock: data => {
    return http.post(`${SubApi}/cong-no/khoa-no`, JSON.stringify(data))
  },
  getListDebtGift: data => {
    return http.post(`${SubApi}/cong-no/tang`, JSON.stringify(data))
  },
  getListStaffSalarySV: data => {
    return http.post(
      `${SubApi}/nhan-vien/luong-ca-dich-vu`,
      JSON.stringify(data)
    )
  },
  getListStaffTip: data => {
    return http.post(`/api/v3/Tip@Get`, JSON.stringify(data))
  },
  getListStaffRose: data => {
    return http.post(`${SubApi}/nhan-vien/hoa-hong`, JSON.stringify(data))
  },
  getListStaffSales: data => {
    return http.post(`${SubApi}/nhan-vien/doanh-so`, JSON.stringify(data))
  },
  cashAdds: data => {
    return http.post(`/api/v3/cash25@Insert`, JSON.stringify(data))
  },
  getListStaffPayroll: data => {
    return http.post(`${SubApi}/nhan-vien/bang-luong`, JSON.stringify(data))
  },
  // Bảng lương mới: API viết lại, kết quả cùng cấu trúc với bảng lương cũ
  getListStaffPayrollNew: data => {
    return http.post(`${SubApi}/nhan-vien/bang-luong-moi`, JSON.stringify(data))
  },
  getListInventory: data => {
    return http.post(`${SubApi}/ton-kho/danh-sach`, JSON.stringify(data))
  },
  getInventoryAttrition: data => {
    return http.post(`${SubApi}/ton-kho/tieu-hao`, JSON.stringify(data))
  },
  getInventoryWarning: data => {
    return http.post(`${SubApi}/ton-kho/du-kien-nvl`, JSON.stringify(data))
  },
  getListUseCustomerApp: data => {
    return http.post(`${SubApi}/khach-hang/su-dung-app`, JSON.stringify(data))
  },
  getListBirthdayCustomer: data => {
    return http.post(
      `${SubApi}/cskh/khach-hang-sinh-nhat`,
      JSON.stringify(data)
    )
  },
  getListTotalWallet: data => {
    return http.post(
      `${SubApi}/khac/tong-tien-vi-khach-hang`,
      JSON.stringify(data)
    )
  },
  getListTotalWalletDetail: data => {
    return http.post(
      `${SubApi}/khac/chi-tiet-vi-khach-hang`,
      JSON.stringify(data)
    )
  },
  getListTotalCard: data => {
    return http.post(`${SubApi}/khac/bao-cao-the-tien`, JSON.stringify(data))
  },
  getListTotalUseCard: data => {
    return http.post(
      `${SubApi}/khac/bao-cao-su-dung-the-tien`,
      JSON.stringify(data)
    )
  },
  getListBanksOrder: data =>
    http.post(
      `${SubApi}/bao-cao-thu-chi/cac-phuong-thuc-thanh-toan`,
      JSON.stringify(data)
    ),
  getCourse: data => http.post(`/api/v3/course@list`, JSON.stringify(data)),
  getListCourses: data =>
    http.post(`${SubApi}/khac/bao-cao-khoa-hoc`, JSON.stringify(data)),
  getDetailPayroll: (data, params) =>
    http.post(`/api/v3/r23detail@${params}`, JSON.stringify(data)),
  getSalarySettings2: body =>
    http.post(`/api/v3/common?cmd=UserSalaryConfigLst`, JSON.stringify(body)),
  getViewSaleDetail: data => {
    return http.post(
      `/api/v3/r23/ban-hang/doanh-so-chi-tiet-2`,
      JSON.stringify(data)
    )
  },
  getAccordingTimeService: data => {
    return http.post(`/api/v4/r27@invokeMain`, JSON.stringify(data))
  },
  getBookID: id => http.get(`/api/v3/mbookadmin?cmd=getbooks&id=${id}`),
  getConfigsCriterias: () =>
    http.get(`/brand/global/json-information.json?` + new Date().getTime()),
  getMemberCustome: body =>
    http.post(`/api/v4/MemberCustome@get`, JSON.stringify(body)),
  getGuestsCount: body =>
    http.post(`/api/v3/MemberCheckIn@GuestCountList`, JSON.stringify(body)),
  updateGuestsCount: body =>
    http.post(`/api/v3/MemberCheckIn@GuestCount`, JSON.stringify(body)),
  getConfigSalary: data =>
    http.post(`/api/v3/UserSalaryConfig27@get`, JSON.stringify(data)),
  getConfigSalaryOther: data =>
    http.post(`/api/v4/UserAllow@get`, JSON.stringify(data)),
  getMonSalary: data =>
    http.post(`/api/v3/UserSalary24@get`, JSON.stringify(data)),
  userSalary: params => {
    return http.get('/api/v3/usersalary', {
      params: params
    })
  },
  getRootsMinutes: data =>
    http.post(`/api/v5/Auth@Roots`, JSON.stringify(data)),
  getBaselineSales: data =>
    http.post(
      `/api/v3/r23/hang-ngay/tien-vi-datlich-dichvu`,
      JSON.stringify(data)
    ),
  getUserWork23: data =>
    http.post(`/api/v3/userwork23@workList`, JSON.stringify(data)),
  getRosters: data => http.post(`/api/v4/roster@get`, data)
}
export default reportsApi
