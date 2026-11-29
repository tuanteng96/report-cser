const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const test = require('node:test')

const root = path.join(__dirname, '..')
const component = fs.readFileSync(
  path.join(
    root,
    'src/features/Reports/pages/RP-Sell/pages/SaleDetails/index.js'
  ),
  'utf8'
)
const stockDetails = component.slice(
  component.indexOf('  const withStockDetails ='),
  component.indexOf('  const useSalesProduct =')
)
const onExport = component.slice(
  component.indexOf('  const onExport ='),
  component.indexOf('  const onRefresh =')
)

for (const file of ['excel/index.js', 'public/index.js']) {
  test(`${file} exports list rows without Format`, async () => {
    const requests = []
    const loading = []
    const alerts = []
    const written = []
    const chain = new Proxy({}, { get: () => () => chain })
    const sheet = new Proxy(
      {
        setArray: (_, __, rows) =>
          written.push(JSON.parse(JSON.stringify(rows)))
      },
      { get: (target, key) => target[key] || (() => chain) }
    )
    const workbook = {
      suspendPaint() {},
      suspendEvent() {},
      resumePaint() {},
      resumeEvent() {}
    }
    const filters = { ShowsType: '4', StockID: 7, Pi: 2 }
    const item = {
      ID: 11,
      StockID: '7',
      OrderID: 31,
      SenderPhone: '0900012345',
      ProdCode: '001',
      ProdTitle: 'A',
      ProdOrService: 0,
      Qty: 2,
      Price: 100,
      PriceOrder: 80,
      ToMoney: 160,
      VoucherValue: 10,
      ToPay: 150,
      CPayed: 100,
      CPayedReal: 90,
      MPayed: 20,
      CustomeDiscount: 0,
      TagOrder: 'Tại quầy'
    }
    const context = vm.createContext({
      window: { top: { Info: { Stocks: [{ ID: 7, Title: 'Cơ sở A' }] } } },
      document: { createElement: () => ({}), head: { appendChild() {} } },
      GC: {
        Spread: {
          Sheets: { Range: class {}, Filter: { HideRowFilter: class {} } }
        }
      },
      console: { log() {} },
      View: 0,
      filters,
      salesProductParams: {
        StockID: 7,
        Pi: 2,
        Ps: 20,
        BlockTime: ['2026-11-01', '2026-11-30']
      },
      useSalesProduct: { data: { Total: 2 } },
      Stocks: [
        { ID: 7, Title: 'Cơ sở A', TitleSEO: 'CS-A', DescSEO: 'mô tả cũ' }
      ],
      GlobalConfig: {
        Admin: { dinh_dang_ma_don_nhap_xuat_kho: true, tagorder_show: true }
      },
      setLoadingExport: value => loading.push(value),
      Swal: { fire: (...args) => alerts.push(args) },
      reportsApi: {
        getListSalesDetail2: async params => {
          requests.push(params)
          return {
            data: {
              Pcount: 2,
              Items: [params.Pi === 1 ? item : { ...item, ID: 12, Qty: 0 }]
            }
          }
        }
      }
    })
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context)
    context.dataToExcel = (fileName, write, done) => {
      assert.match(fileName, /2026-11-01-2026-11-30.*\.xlsx$/)
      write(sheet, workbook)
      done()
    }
    const run = () =>
      vm.runInContext(
        `{ ${stockDetails} ${onExport} this.runExport = onExport }\nrunExport()`,
        context
      )
    await run()

    assert.deepEqual(
      requests.map(params => [params.Pi, params.Ps, params.StockID]),
      [
        [1, 2, 7],
        [2, 2, 7]
      ]
    )
    assert.deepEqual(loading, [true, false])
    assert.equal(alerts.length, 0)
    assert.equal(written.length, 1)
    const [header, first, second] = written[0]
    assert.equal(first.length, header.length)
    assert.equal(second.length, header.length)
    assert.deepEqual([first[0], first[1], second[0], second[1]], [1, 11, 2, 12])
    for (const [column, value] of Object.entries({
      'Cơ sở': 'Cơ sở A',
      'Mã cơ sở': 'CS-A',
      'Số điện thoại': '0900012345',
      'Mã mặt hàng': '001',
      'Thành tiền': 200,
      'Giảm / tăng giá': 40,
      'Giá sau Voucher': 150,
      'Trả hàng / KTT': 10,
      'Còn nợ': 30,
      'Tags đơn hàng': 'Tại quầy'
    })) {
      assert.equal(first[header.indexOf(column)], value)
    }
    assert.equal(second[header.indexOf('Số lượng')], 0)

    context.reportsApi.getListSalesDetail2 = async () => ({ data: {} })
    await run()
    assert.equal(written.length, 1)
    assert.equal(alerts.length, 1)
    assert.deepEqual(loading, [true, false, true, false])
  })
}
