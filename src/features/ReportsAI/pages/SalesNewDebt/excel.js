// Xuất Excel "Danh sách thanh toán" — cột theo mẫu Doanh số bán hàng (h.pdf),
// thêm NGÀY THANH TOÁN + LOẠI vì mỗi dòng là 1 lần thanh toán (mới / nợ / khấu trừ).
import {
  TYPE_LABEL,
  ktOf,
  normPhone,
  orderItems,
  sumCash,
  sumMoneyCard,
  vnDate
} from './format'
import {
  saveSheet as saveSheetBase,
  sheetToHtml as sheetToHtmlBase
} from 'src/helpers/excelSheet'

const n = v => Number(v || 0)

export const EXCEL_HEAD = [
  'STT',
  'MÃ ĐƠN HÀNG',
  'CƠ SỞ',
  'NGÀY ĐƠN HÀNG',
  'NGÀY THANH TOÁN',
  'LOẠI',
  'MÃ KHÁCH HÀNG',
  'KHÁCH HÀNG',
  'SỐ ĐIỆN THOẠI',
  'NGUYÊN GIÁ',
  'GIẢM / TĂNG GIÁ',
  'TỔNG TIỀN',
  'VOUCHER',
  'CÒN LẠI',
  'GIẢM GIÁ CẢ ĐƠN',
  'GIÁ TRỊ GIẢM CẢ ĐƠN',
  'CẦN THANH TOÁN',
  'KHẤU TRỪ TRẢ HÀNG - KT',
  'TỔNG ĐÃ THANH TOÁN',
  'TM+CK+QT',
  'TIỀN MẶT',
  'CHUYỂN KHOẢN',
  'QUẸT THẺ',
  'VÍ',
  'THẺ TIỀN',
  'CÒN NỢ',
  'NGÀY HẸN THANH TOÁN',
  'GHI CHÚ',
  'CHI TIẾT'
]

// Chỉ số (0-based) các cột tiền -> định dạng #,##0
export const MONEY_COLS = [
  9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25
]

const blank = v => (n(v) ? n(v) : '')

// Cột CHI TIẾT (index) — mỗi thành phần 1 dòng trong ô
export const DETAIL_COL = EXCEL_HEAD.indexOf('CHI TIẾT')
const fmtNum = v => n(v).toLocaleString('vi-VN')

/** Thành phần đơn: "Mã - Tên [x2] - Tiền", mỗi thành phần 1 dòng */
export const itemLines = r =>
  orderItems(r)
    .map(x =>
      [
        x.pcode,
        `${String(x.name || '').trim()} [x${fmtNum(x.qty)}]`,
        fmtNum(x.tp)
      ]
        .filter(s => s !== undefined && s !== null && String(s).trim() !== '')
        .join(' - ')
    )
    .join('\n')

/** rows: dòng API (data[1]); stockName(id) -> tên cơ sở */
export const buildPaymentSheet = (rows, stockName = id => String(id || '')) => {
  const body = (rows || []).map((r, i) => {
    const cash = sumCash(r)
    const mm = sumMoneyCard(r)
    const kt = ktOf(r).value
    const items = itemLines(r)
    return [
      i + 1,
      `#${r.OrderID}`,
      stockName(r.PayStockID),
      vnDate(r.OrderDay),
      vnDate(r.PayDay),
      TYPE_LABEL[r.PayCode] || r.PayType || 'Khác',
      r.SenderID ? `#${r.SenderID}` : '',
      r.SenderName || '',
      normPhone(r.SenderPhone),
      n(r.TotalProdValue),
      blank(n(r.TotalProdValue) - n(r.TotalValue)),
      n(r.TotalValue),
      r.VCode ? r.VCode : 'Chưa có',
      n(r.ToMoney),
      blank(r.CustomeDiscount),
      blank(n(r.ToMoney) - n(r.ToPay)),
      n(r.ToPay),
      blank(kt),
      blank(cash + mm),
      blank(cash),
      blank(r.TienMat),
      blank(r.ChuyenKhoan),
      blank(r.QuetThe),
      n(r.Vi),
      n(r.TheTien),
      n(r.NoCuoiNgay),
      r.DayToPay ? vnDate(r.DayToPay) : '',
      r.Desc || '',
      items
    ]
  })
  return [EXCEL_HEAD, ...body]
}

// Ghi file: helper dùng chung (thư viện Excel của code cũ; không có thì .xls dạng HTML)
export const sheetToHtml = (title, table) =>
  sheetToHtmlBase(title, table, { numberCols: MONEY_COLS })

export const saveSheet = ({ fileName, title, table }) =>
  saveSheetBase({
    fileName,
    title,
    table,
    numberCols: MONEY_COLS,
    wrapCols: [DETAIL_COL]
  })
