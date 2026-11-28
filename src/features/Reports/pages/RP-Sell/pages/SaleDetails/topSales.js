// TOP bán hàng / TOP doanh số (thay trang /ban-hang/top-ban-hang-doanh-so đã bỏ khỏi menu).
// API cũ: POST /ban-hang/top-ban-hang-doanh-so -> result = [{ ProdTitle, SumQTy, SumTopay, Format }]
// Format: 1 = Sản phẩm, NVL · 2 = Dịch vụ, Phụ phí · 3 = Thẻ tiền

export const TOP_LIMIT = 15

export const TOP_TABS = [
  { key: 'all', label: 'Tất cả', format: null },
  { key: 'sp', label: 'Sản phẩm, NVL', format: 1 },
  { key: 'dv', label: 'Dịch vụ, PP', format: 2 },
  { key: 'tt', label: 'Thẻ tiền', format: 3 }
]

export const TOP_MODES = {
  qty: {
    title: 'TOP bán hàng',
    sortKey: 'SumQTy',
    hint: 'Xếp theo số lượng bán'
  },
  money: {
    title: 'TOP doanh số',
    sortKey: 'SumTopay',
    hint: 'Xếp theo doanh số'
  }
}

const num = v => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

/** Lọc theo tab (format) rồi xếp giảm dần theo sortKey, lấy `limit` dòng đầu */
export const topList = (list, { format = null, sortKey, limit = TOP_LIMIT }) =>
  (Array.isArray(list) ? list : [])
    .filter(x => format === null || Number(x?.Format) === format)
    .slice()
    .sort((a, b) => num(b?.[sortKey]) - num(a?.[sortKey]))
    .slice(0, limit)

/** Số dòng mỗi tab có dữ liệu (để hiện trên tab) */
export const tabCounts = list =>
  Object.fromEntries(
    TOP_TABS.map(t => [
      t.key,
      (Array.isArray(list) ? list : []).filter(
        x => t.format === null || Number(x?.Format) === t.format
      ).length
    ])
  )
