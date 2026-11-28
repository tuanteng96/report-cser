import {
  buildParams,
  groupNames,
  parseDetail,
  parseList,
  stockParam,
  modeLabel
} from '../query'

describe('stockParam', () => {
  it('cơ sở đã chọn -> id', () => {
    expect(stockParam(5, [1, 2], false)).toBe('5')
  })
  it('chưa chọn + được xem mọi cơ sở -> rỗng', () => {
    expect(stockParam('', [1, 2], true)).toBe('')
  })
  it('chưa chọn + quyền giới hạn -> danh sách cơ sở được xem', () => {
    expect(stockParam('', [1, 2, 'x', 0], false)).toBe('1,2')
  })
})

describe('buildParams', () => {
  const base = {
    DateStart: new Date(2026, 0, 1),
    DateEnd: new Date(2026, 10, 27),
    StockID: '',
    OrderStockID: '',
    MStockID: 7,
    TypeOrder: [{ value: 'DV' }, { value: 'THE_TIEN' }],
    BrandOrderID: { value: 12 },
    ProductOrderID: null,
    MemberID: { value: 99 },
    MDateStart: null,
    MDateEnd: null,
    GroupCustomerID: { value: 167 },
    SourceName: { value: 'Facebook' },
    Mode: 'DEBT',
    PriceFrom: 10000000,
    PriceTo: '',
    Pi: 2,
    Ps: 20
  }
  it('chuyển bộ lọc sang tham số dQuery', () => {
    const p = buildParams(base, [1, 2], true)
    expect(p).toMatchObject({
      StockID: '1,2', // cơ sở thanh toán luôn gửi danh sách (server kiểm tra quyền)
      From: '2026-01-01',
      To: '2026-11-27',
      Mode: 'DEBT',
      OrderStockIDs: '',
      MStockIDs: '7',
      Types: 'DV,THE_TIEN',
      BrandID: 12,
      ProdID: 0,
      MemberID: 99,
      MFrom: '',
      MTo: '',
      GroupID: 167,
      Source: 'Facebook',
      PriceFrom: 10000000,
      PriceTo: 0,
      View: 'LIST',
      PageIndex: 2,
      PageSize: 20
    })
  })
  it('quyền giới hạn: cơ sở đơn / cơ sở khách trống -> danh sách được xem', () => {
    const p = buildParams({ ...base, MStockID: '' }, [3, 4], false)
    expect(p.OrderStockIDs).toBe('3,4')
    expect(p.MStockIDs).toBe('3,4')
  })
  it('ngày tạo khách chỉ có ngày bắt đầu -> đến = bắt đầu', () => {
    const p = buildParams(
      { ...base, MDateStart: new Date(2026, 9, 5) },
      [1],
      true
    )
    expect(p.MFrom).toBe('2026-10-05')
    expect(p.MTo).toBe('2026-10-05')
  })
})

describe('parse', () => {
  it('danh sách: [0] tổng, [1] trang', () => {
    const res = {
      result: [
        [
          {
            TotalRows: 2,
            TotalPages: 1,
            BanMoi: 10,
            ThuNo: 5,
            Tong: 15,
            SoDon: 3
          }
        ],
        [{ MemberID: 1, BanMoi: '10', ThuNo: 0, Tong: 10, SoDon: 2 }]
      ]
    }
    const r = parseList(res)
    expect(r.Total).toBe(2)
    expect(r.Sum).toEqual({ BanMoi: 10, ThuNo: 5, Tong: 15, SoDon: 3 })
    expect(r.Items[0].BanMoi).toBe(10)
  })
  it('chi tiết: 1 bảng trả thẳng mảng dòng', () => {
    const rows = parseDetail({
      result: [
        { Amt: 100, IsNew: true },
        { Amt: '50', IsNew: false }
      ]
    })
    expect(rows.map(r => [r.Amt, r.IsNew])).toEqual([
      [100, true],
      [50, false]
    ])
  })
  it('tách tên nhóm từ GroupJSON', () => {
    expect(
      groupNames(
        '[{"ID":167,"Title":"KH trải nghiệm"},{},{"ID":58,"Title":"Thành viên"}]'
      )
    ).toBe('KH trải nghiệm, Thành viên')
    expect(groupNames('')).toBe('')
    expect(groupNames('không phải json')).toBe('')
    const r = parseList({
      result: [
        [{ TotalRows: 1 }],
        [{ MemberID: 1, GroupJSON: '[{"ID":5,"Title":"VIP"}]' }]
      ]
    })
    expect(r.Items[0].Groups).toBe('VIP')
  })
  it('nhãn cách tính', () => {
    expect(modeLabel('NEW')).toBe('Bán mới')
    expect(modeLabel(undefined)).toBe('Bán mới & thu nợ')
  })
})
