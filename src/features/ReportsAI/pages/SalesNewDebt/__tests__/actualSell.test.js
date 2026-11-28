import { buildActualSell, buildActualGroup } from '../actualSell'

describe('buildActualGroup', () => {
  it('tổng TM/CK/QT, Ví/Thẻ tiền và tỉ trọng từng loại', () => {
    const g = buildActualGroup({
      tong_thu: 1000,
      sp_nvl: { tong: 400, tm: 100, ck: 100, qt: 0, vi: 200, tt: 0 },
      dv_pp: { tong: 600, tm: 300, ck: 0, qt: 100, vi: 0, tt: 200 },
      the_tien: { tong: 0 }
    })
    expect(g.total).toMatchObject({ total: 1000, cash: 600, wallet: 400 })
    expect(g.rows.map(r => r.label)).toEqual([
      'Sản phẩm & NVL',
      'Dịch vụ & Phụ phí',
      'Thẻ tiền'
    ])
    expect(g.rows[0]).toMatchObject({
      total: 400,
      cash: 200,
      wallet: 200,
      totalPct: 40
    })
    expect(g.rows[1].cashPct).toBe(66.7)
    expect(g.rows[2]).toMatchObject({
      total: 0,
      cash: 0,
      wallet: 0,
      totalPct: 0
    })
  })

  it('nhóm trống: số 0, không có tỉ trọng', () => {
    const g = buildActualGroup(undefined)
    expect(g.total).toMatchObject({ total: 0, cash: 0, wallet: 0 })
    expect(g.rows[0].totalPct).toBeNull()
  })
})

it('buildActualSell: 3 nhóm Tổng / Bán mới / Thanh toán nợ', () => {
  const r = buildActualSell({ tong: { tong_thu: 5 }, ban_moi: {}, thu_no: {} })
  expect(r.map(x => x.label)).toEqual(['Tổng', 'Bán mới', 'Thanh toán nợ'])
  expect(r[0].total.total).toBe(5)
})
