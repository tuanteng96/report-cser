// Doanh số thực thu (thay trang /ban-hang/doanh-so-thuc-thu đã bỏ khỏi menu).
// API cũ: POST /ban-hang/bao-cao-thuc-thu -> result = { tong, ban_moi, thu_no }
// mỗi nhóm: { tong_thu, sp_nvl, dv_pp, the_tien }, mỗi loại { tong, tm, ck, qt, vi, tt }.

const n = v => Number(v || 0)
const cash = x => n(x?.tm) + n(x?.ck) + n(x?.qt)
const wallet = x => n(x?.vi) + n(x?.tt)
const pct = (v, total) =>
  total ? Math.round((n(v) / n(total)) * 1000) / 10 : null

export const ACTUAL_GROUPS = [
  { key: 'tong', label: 'Tổng' },
  { key: 'ban_moi', label: 'Bán mới' },
  { key: 'thu_no', label: 'Thanh toán nợ' }
]

const KINDS = [
  ['sp_nvl', 'Sản phẩm & NVL'],
  ['dv_pp', 'Dịch vụ & Phụ phí'],
  ['the_tien', 'Thẻ tiền']
]

/** Một nhóm -> { total: dòng tổng, rows: 3 loại kèm tỉ trọng } */
export const buildActualGroup = g => {
  const kinds = KINDS.map(([k, label]) => ({
    key: k,
    label,
    total: n(g?.[k]?.tong),
    cash: cash(g?.[k]),
    wallet: wallet(g?.[k])
  }))
  const total = {
    label: 'Tổng thu bán hàng',
    total: n(g?.tong_thu),
    cash: kinds.reduce((s, x) => s + x.cash, 0),
    wallet: kinds.reduce((s, x) => s + x.wallet, 0)
  }
  return {
    total,
    rows: kinds.map(x => ({
      ...x,
      totalPct: pct(x.total, total.total),
      cashPct: pct(x.cash, total.cash),
      walletPct: pct(x.wallet, total.wallet)
    }))
  }
}

export const buildActualSell = result =>
  ACTUAL_GROUPS.map(g => ({ ...g, ...buildActualGroup(result?.[g.key]) }))
