// Chế độ "Theo cơ sở" (ShowsType 3) — API r27@OrderQtyByStock
// Phản hồi: { lst: [{ ProdID, ProdTitle, ProdCode, Qty, Unit, ProdOrService, Stocks: [{ ID, Title, Qty }] }] }
// Bảng: Tên mặt hàng · Mã · 1 cột / cơ sở được xem · Tổng

const WAREHOUSE_ID = 778 // "Quản lý cơ sở" / kho tổng — không phải cơ sở bán

const num = v => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

/**
 * Cột cơ sở.
 * - selectedId: cơ sở đang lọc ('' = tất cả) -> chỉ 1 cột
 * - roleStocks: danh sách cơ sở bộ lọc cho xem ({value,label} hoặc {ID,Title})
 * Cơ sở có dữ liệu nhưng không nằm trong danh sách vẫn được thêm cột (không mất số).
 */
export const stockColumns = (
  lst,
  { selectedId = '', roleStocks = [] } = {}
) => {
  const cols = []
  const seen = new Set()
  const add = (id, title) => {
    const n = Number(id)
    if (!Number.isInteger(n) || n <= 0 || n === WAREHOUSE_ID || seen.has(n))
      return
    seen.add(n)
    cols.push({ id: n, title: title || `Cơ sở ${n}` })
  }
  const sel = Number(selectedId)
  if (selectedId !== '' && Number.isInteger(sel) && sel > 0) {
    const s = (roleStocks || []).find(x => Number(x.value ?? x.ID) === sel)
    add(sel, s?.label || s?.Title)
  } else {
    ;(roleStocks || []).forEach(x => add(x.value ?? x.ID, x.label || x.Title))
  }
  ;(Array.isArray(lst) ? lst : []).forEach(p =>
    (p?.Stocks || []).forEach(s => add(s.ID, s.Title))
  )
  return cols
}

/** Dòng: số lượng theo từng cơ sở + tổng các cột cơ sở đang hiện */
export const buildOnStock = (lst, opts) => {
  const columns = stockColumns(lst, opts)
  const ids = columns.map(c => c.id)
  const rows = (Array.isArray(lst) ? lst : []).map((p, i) => {
    const byStock = {}
    ;(p?.Stocks || []).forEach(s => {
      const id = Number(s.ID)
      byStock[id] = (byStock[id] || 0) + num(s.Qty)
    })
    return {
      key: `${p?.ProdID ?? 'x'}-${i}`,
      title: p?.ProdTitle || '',
      code: p?.ProdCode || '',
      unit: p?.Unit || '',
      byStock,
      total: ids.reduce((s, id) => s + (byStock[id] || 0), 0)
    }
  })
  const totals = Object.fromEntries(
    ids.map(id => [id, rows.reduce((s, r) => s + (r.byStock[id] || 0), 0)])
  )
  const grand = ids.reduce((s, id) => s + totals[id], 0)
  return { columns, rows, totals, grand }
}

/** Tìm theo tên hoặc mã (không phân biệt dấu, hoa thường) */
const fold = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
export const matchRow = (row, q) => {
  const k = fold(q).trim()
  if (!k) return true
  return fold(row.title).includes(k) || fold(row.code).includes(k)
}
