import { buildOnStock, stockColumns, matchRow } from '../onStock'

const lst = [
  {
    ProdID: 1,
    ProdTitle: 'Toner Pro',
    ProdCode: 'NVL 1',
    Qty: 21,
    Stocks: [
      { ID: 10, Title: 'HN', Qty: 20 },
      { ID: 30, Title: 'HL', Qty: 1 }
    ]
  },
  {
    ProdID: 2,
    ProdTitle: 'Gội đầu',
    ProdCode: 'DV1',
    Qty: 2,
    Stocks: [{ ID: 20, Title: 'BCN', Qty: 2 }]
  }
]
const role = [
  { value: '', label: 'Tất cả cơ sở' },
  { value: 778, label: 'Quản lý cơ sở' },
  { value: 10, label: 'Cơ sở HN' },
  { value: 20, label: 'Báo cáo ngày' },
  { value: 40, label: 'Cơ sở Vinh' }
]

describe('stockColumns', () => {
  it('tất cả cơ sở: mọi cơ sở được xem (bỏ "Tất cả", kho 778) + cơ sở có dữ liệu ngoài danh sách', () => {
    expect(stockColumns(lst, { selectedId: '', roleStocks: role })).toEqual([
      { id: 10, title: 'Cơ sở HN' },
      { id: 20, title: 'Báo cáo ngày' },
      { id: 40, title: 'Cơ sở Vinh' },
      { id: 30, title: 'HL' }
    ])
  })
  it('chọn 1 cơ sở: chỉ 1 cột đó (và cơ sở lạ nếu API trả về)', () => {
    expect(
      stockColumns([lst[1]], { selectedId: 20, roleStocks: role })
    ).toEqual([{ id: 20, title: 'Báo cáo ngày' }])
  })
})

it('buildOnStock: số theo cơ sở, cột Tổng = tổng các cột, dòng tổng', () => {
  const r = buildOnStock(lst, { selectedId: '', roleStocks: role.slice(2, 4) })
  expect(r.columns.map(c => c.id)).toEqual([10, 20, 30])
  expect(r.rows[0]).toMatchObject({
    title: 'Toner Pro',
    code: 'NVL 1',
    total: 21,
    byStock: { 10: 20, 30: 1 }
  })
  expect(r.rows[1].total).toBe(2)
  expect(r.totals).toEqual({ 10: 20, 20: 2, 30: 1 })
  expect(r.grand).toBe(23)
})

it('matchRow: tìm theo tên không dấu hoặc mã', () => {
  const row = { title: 'Gội đầu dưỡng sinh', code: 'DV1' }
  expect(matchRow(row, 'goi dau')).toBe(true)
  expect(matchRow(row, 'dv1')).toBe(true)
  expect(matchRow(row, 'toner')).toBe(false)
  expect(matchRow(row, '')).toBe(true)
})
