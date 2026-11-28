import moment from 'moment'

/* Khách hàng / Chi tiêu 2 — API /api/v3/r23/khach-hang/chi-tieu-2
   (dQuery sql/khach-hang-chi-tieu-2/KH_TQ_ChiTieu.sql, quyền chung với "Chi tiêu") */

export const MODES = [
  {
    value: 'ALL',
    label: 'Bán mới & thu nợ',
    desc: 'Mọi thanh toán trong khoảng thời gian'
  },
  {
    value: 'NEW',
    label: 'Bán mới',
    desc: 'Thanh toán của đơn tạo trong khoảng thời gian'
  },
  {
    value: 'DEBT',
    label: 'Thu nợ',
    desc: 'Thanh toán của đơn tạo trước ngày bắt đầu'
  }
]

export const modeLabel = v => (MODES.find(x => x.value === v) || MODES[0]).label

const ids = arr =>
  (arr || []).map(x => Number(x)).filter(x => Number.isInteger(x) && x > 0)

/** Cơ sở gửi lên: đã chọn -> id đó; chưa chọn -> '' nếu được xem mọi cơ sở, ngược lại danh sách cơ sở được xem */
export const stockParam = (picked, visibleIds, isAllStock) => {
  const id = Number(picked)
  if (picked && Number.isInteger(id) && id > 0) return String(id)
  return isAllStock ? '' : ids(visibleIds).join(',')
}

const day = d => (d ? moment(d).format('YYYY-MM-DD') : '')
const num = v => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}
const valOf = o => (o && typeof o === 'object' ? o.value : o) ?? ''

/** filters (state của trang) -> body API */
export const buildParams = (filters, visibleIds, isAllStock) => {
  const f = filters || {}
  return {
    // Thanh toán tại cơ sở: luôn gửi danh sách cơ sở (server kiểm tra quyền theo khóa StockID)
    StockID: stockParam(f.StockID, visibleIds, false),
    From: day(f.DateStart || new Date()),
    To: day(f.DateEnd || f.DateStart || new Date()),
    Mode: f.Mode || 'ALL',
    OrderStockIDs: stockParam(f.OrderStockID, visibleIds, isAllStock),
    Types: (f.TypeOrder || []).map(valOf).filter(Boolean).join(','),
    BrandID: Number(valOf(f.BrandOrderID)) || 0,
    ProdID: Number(valOf(f.ProductOrderID)) || 0,
    MemberID: Number(valOf(f.MemberID)) || 0,
    MFrom: day(f.MDateStart),
    MTo: day(f.MDateEnd || f.MDateStart),
    MStockIDs: stockParam(f.MStockID, visibleIds, isAllStock),
    GroupID: Number(valOf(f.GroupCustomerID)) || 0,
    Source: String(valOf(f.SourceName) || ''),
    PriceFrom: num(f.PriceFrom),
    PriceTo: num(f.PriceTo),
    View: 'LIST',
    PageIndex: f.Pi || 1,
    PageSize: f.Ps || 15
  }
}

// Kết quả dQuery: { data: [[...], ...] } hoặc { result: ... }; 1 bảng -> mảng dòng
export const sets = res => {
  const c = [res?.data, res?.result?.data, res?.result, res?.data?.data].find(
    Array.isArray
  )
  if (!c) return []
  return c.length && !Array.isArray(c[0]) ? [c] : c
}

const n = v => Number(v) || 0

/** Members.GroupJSON '[{"ID":167,"Title":"KH trải nghiệm"}]' (chuỗi hoặc mảng) -> 'KH trải nghiệm, ...'
    SQL không tách sẵn để chạy được trên DB mức tương thích thấp (không có OPENJSON / STRING_AGG) */
export const groupNames = v => {
  let arr = v
  if (typeof v === 'string') {
    try {
      arr = JSON.parse(v)
    } catch {
      return ''
    }
  }
  if (!Array.isArray(arr)) return ''
  return arr
    .filter(g => g && Number(g.ID) > 0 && g.Title)
    .map(g => g.Title)
    .join(', ')
}

export const parseList = res => {
  const s = sets(res)
  const sum = s[0]?.[0] || {}
  return {
    Total: n(sum.TotalRows),
    PCount: n(sum.TotalPages),
    Sum: {
      BanMoi: n(sum.BanMoi),
      ThuNo: n(sum.ThuNo),
      Tong: n(sum.Tong),
      SoDon: n(sum.SoDon)
    },
    Items: (s[1] || []).map(x => ({
      ...x,
      Groups: x.Groups ?? groupNames(x.GroupJSON),
      BanMoi: n(x.BanMoi),
      ThuNo: n(x.ThuNo),
      Tong: n(x.Tong),
      SoDon: n(x.SoDon)
    }))
  }
}

export const parseDetail = res =>
  (sets(res)[0] || []).map(x => ({
    ...x,
    Amt: n(x.Amt),
    IsNew:
      x.IsNew === true || x.IsNew === 1 || x.IsNew === '1' || x.IsNew === 'True'
  }))

export const fmtDate = (d, f = 'DD/MM/YYYY') => (d ? moment(d).format(f) : '')

/** Lỗi dễ hiểu */
export const apiErrorText = error => {
  const s = typeof error === 'string' ? error : error?.message || ''
  if (/khong_ton_tai/i.test(s))
    return 'Chưa có API /khach-hang/chi-tieu-2 trên server (chưa chép file KH_TQ_ChiTieu.sql).'
  return s || 'Không tải được dữ liệu'
}
