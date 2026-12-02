import {
  buildPaymentSheet,
  EXCEL_HEAD,
  MONEY_COLS,
  sheetToHtml
} from '../excel'

const row = {
  OrderID: 65448,
  PayStockID: 12757,
  OrderDay: '2026-11-16T00:00:00',
  PayDay: '2026-11-16T00:00:00',
  PayCode: 'KHAU_TRU',
  SenderID: 45978,
  SenderName: 'KH(Vãng lai)',
  SenderPhone: '45978',
  TotalProdValue: 2000000,
  TotalValue: 2000000,
  ToMoney: 2000000,
  ToPay: 2000000,
  VCode: '',
  CustomeDiscount: 0,
  TraHang: 2000000,
  TienMat: 0,
  ChuyenKhoan: 0,
  QuetThe: 0,
  Vi: 0,
  TheTien: 0,
  NoCuoiNgay: 0,
  Desc: '',
  ChiTietJSON:
    '[{"id":1,"pcode":"NVL 729","name":"Toner Pro","qty":2,"tp":2000000},{"id":2,"pcode":"","name":"Son ","qty":1,"tp":0}]'
}

it('bảng Excel: tiêu đề theo mẫu + 1 dòng / lần thanh toán', () => {
  const t = buildPaymentSheet([row], id =>
    id === 12757 ? 'Cơ sở Thanh Hóa' : ''
  )
  expect(t[0]).toBe(EXCEL_HEAD)
  const r = t[1]
  const at = h => r[EXCEL_HEAD.indexOf(h)]
  expect(at('STT')).toBe(1)
  expect(at('MÃ ĐƠN HÀNG')).toBe('#65448')
  expect(at('CƠ SỞ')).toBe('Cơ sở Thanh Hóa')
  expect(at('NGÀY ĐƠN HÀNG')).toBe('16/11/2026')
  expect(at('LOẠI')).toBe('Khấu trừ')
  expect(at('MÃ KHÁCH HÀNG')).toBe('#45978')
  expect(at('SỐ ĐIỆN THOẠI')).toBe('0000045978')
  expect(at('NGUYÊN GIÁ')).toBe(2000000)
  expect(at('VOUCHER')).toBe('Chưa có')
  expect(at('CẦN THANH TOÁN')).toBe(2000000)
  expect(at('KHẤU TRỪ TRẢ HÀNG - KT')).toBe(2000000)
  expect(at('TỔNG ĐÃ THANH TOÁN')).toBe('')
  expect(at('CÒN NỢ')).toBe(0)
  // Mã - Tên [xSL] - Tiền, mỗi thành phần 1 dòng (thiếu mã thì bỏ phần mã)
  expect(at('CHI TIẾT')).toBe(
    'NVL 729 - Toner Pro [x2] - 2.000.000\nSon [x1] - 0'
  )
  expect(r).toHaveLength(EXCEL_HEAD.length)
})

it('cột tiền đúng vị trí tiêu đề', () => {
  const names = MONEY_COLS.map(i => EXCEL_HEAD[i])
  expect(names).toContain('NGUYÊN GIÁ')
  expect(names).toContain('CÒN NỢ')
  expect(names).not.toContain('VOUCHER')
  expect(names).not.toContain('NGÀY HẸN THANH TOÁN')
})

it('HTML dự phòng có tiêu đề và thoát ký tự', () => {
  const html = sheetToHtml('Doanh số <x>', [['A'], ['<b>']])
  expect(html).toContain('Doanh số &lt;x&gt;')
  expect(html).toContain('&lt;b&gt;')
})

it('CHI TIẾT: ChiTietJSON dạng mảng (dQuery đã tự đổi) cho kết quả như dạng chuỗi', () => {
  const asArray = { ...row, ChiTietJSON: JSON.parse(row.ChiTietJSON) }
  const col = EXCEL_HEAD.indexOf('CHI TIẾT')
  expect(buildPaymentSheet([asArray], () => '')[1][col]).toBe(
    buildPaymentSheet([row], () => '')[1][col]
  )
  expect(buildPaymentSheet([asArray], () => '')[1][col]).toBe(
    'NVL 729 - Toner Pro [x2] - 2.000.000\nSon [x1] - 0'
  )
})
