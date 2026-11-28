import { topList, tabCounts, TOP_MODES } from '../topSales'

const list = [
  { ProdTitle: 'A', SumQTy: 5, SumTopay: 100, Format: 1 },
  { ProdTitle: 'B', SumQTy: 9, SumTopay: 50, Format: 2 },
  { ProdTitle: 'C', SumQTy: '2', SumTopay: '900', Format: 3 },
  { ProdTitle: 'D', SumQTy: 7, SumTopay: 300, Format: 1 }
]

describe('topList', () => {
  it('TOP bán hàng: tất cả, xếp theo số lượng', () => {
    expect(topList(list, { sortKey: TOP_MODES.qty.sortKey }).map(x => x.ProdTitle)).toEqual([
      'B',
      'D',
      'A',
      'C'
    ])
  })
  it('TOP doanh số: tất cả, xếp theo doanh số (chuỗi số vẫn đúng)', () => {
    expect(topList(list, { sortKey: TOP_MODES.money.sortKey }).map(x => x.ProdTitle)).toEqual([
      'C',
      'D',
      'A',
      'B'
    ])
  })
  it('lọc theo loại + giới hạn số dòng, không đổi mảng gốc', () => {
    const r = topList(list, { format: 1, sortKey: 'SumQTy', limit: 1 })
    expect(r.map(x => x.ProdTitle)).toEqual(['D'])
    expect(list[0].ProdTitle).toBe('A')
  })
})

it('tabCounts: số mặt hàng mỗi tab', () => {
  expect(tabCounts(list)).toEqual({ all: 4, sp: 2, dv: 1, tt: 1 })
  expect(tabCounts(null)).toEqual({ all: 0, sp: 0, dv: 0, tt: 0 })
})
