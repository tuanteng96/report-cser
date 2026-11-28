import { sets } from '../CustomerOverview/query'

// Tên API theo tab: POST /api/v3/r23/tai-chinh/{name}
export const API = {
  products: 'loi-nhuan-san-pham',
  services: 'loi-nhuan-dich-vu',
  adjustments: 'dieu-chinh-loi-nhuan',
  liabilities: 'tai-san-cong-no',
  costs: 'chi-phi',
  cashflow: 'dong-tien'
}

// API cần cho từng tab (cái đầu là API chính; các API sau dùng thêm số liệu, có cache chung)
export const TAB_APIS = {
  products: ['products'],
  services: ['services'],
  adjustments: ['adjustments', 'products', 'services'],
  liabilities: ['liabilities'],
  costs: ['costs'],
  cashflow: ['cashflow'],
  // Tổng quan + AI: ghép số liệu các tab (dùng chung cache)
  overview: [
    'products',
    'services',
    'adjustments',
    'costs',
    'cashflow',
    'liabilities'
  ],
  ai: [
    'products',
    'services',
    'adjustments',
    'costs',
    'cashflow',
    'liabilities'
  ]
}

const n = v => Number(v) || 0
export const change = (cur, prev) =>
  prev ? ((cur - prev) / Math.abs(prev)) * 100 : undefined
export const marginOf = (rev, cogs) =>
  rev > 0 ? ((rev - cogs) / rev) * 100 : null

export const PROD_TYPE = { 0: 'Sản phẩm', 3: 'Nguyên vật liệu' }

/* loi-nhuan-san-pham: SET 1 tổng (kỳ này + kỳ trước), SET 2 từng sản phẩm */
export function parseProducts(res) {
  const [sum = [], rows = [], stocks = []] = sets(res)
  const s = sum[0] || {}
  const t = {
    revenue: n(s.Revenue),
    qty: n(s.Qty),
    cogs: n(s.Cogs),
    products: n(s.Products),
    noCost: n(s.NoCost),
    revenuePrev: n(s.RevenuePrev),
    qtyPrev: n(s.QtyPrev),
    cogsPrev: n(s.CogsPrev)
  }
  t.profit = t.revenue - t.cogs
  t.profitPrev = t.revenuePrev - t.cogsPrev
  t.margin = marginOf(t.revenue, t.cogs)
  t.marginPrev = marginOf(t.revenuePrev, t.cogsPrev)
  return {
    total: t,
    stocks: stocks.map(r => {
      const revenue = n(r.Revenue)
      const cogs = n(r.Cogs)
      const revenuePrev = n(r.RevenuePrev)
      return {
        id: n(r.StockID),
        revenue,
        cogs,
        profit: revenue - cogs,
        qty: n(r.Qty),
        products: n(r.Products),
        margin: marginOf(revenue, cogs),
        share: t.revenue ? (revenue / t.revenue) * 100 : 0,
        revenuePrev,
        profitPrev: revenuePrev - n(r.CogsPrev)
      }
    }),
    rows: rows.map(r => {
      const revenue = n(r.Revenue)
      const cogs = n(r.Cogs)
      return {
        id: r.ProdID,
        code: r.ProdCode || '',
        name: r.ProdTitle || `#${r.ProdID}`,
        category: PROD_TYPE[n(r.ProdOrService)] || 'Sản phẩm',
        priceBase: n(r.PriceBase),
        sales: n(r.Qty),
        revenue,
        cogs,
        profit: n(r.Profit) || revenue - cogs,
        margin: marginOf(revenue, cogs)
      }
    })
  }
}

/* Theo cơ sở (dùng chung): qty = số lượng bán / lượt thực hiện */
const parseStocks = (stocks, totalRevenue, qtyKey) =>
  stocks.map(r => {
    const revenue = n(r.Revenue)
    const cogs = n(r.Cogs)
    const revenuePrev = n(r.RevenuePrev)
    return {
      id: n(r.StockID),
      revenue,
      cogs,
      profit: revenue - cogs,
      qty: n(r[qtyKey]),
      feeRevenue: n(r.FeeRevenue),
      margin: marginOf(revenue, cogs),
      share: totalRevenue ? (revenue / totalRevenue) * 100 : 0,
      revenuePrev,
      profitPrev: revenuePrev - n(r.CogsPrev)
    }
  })

export const SERVICE_KIND = {
  course: 'Liệu trình',
  single: 'Dịch vụ lẻ',
  fee: 'Phụ phí'
}

/* loi-nhuan-dich-vu: SET 1 tổng, SET 2 theo dịch vụ + loại, SET 3 theo cơ sở */
export function parseServices(res) {
  const [sum = [], rows = [], stocks = []] = sets(res)
  const s = sum[0] || {}
  const t = {
    revenue: n(s.Revenue),
    feeRevenue: n(s.FeeRevenue),
    sessions: n(s.Sessions),
    feeCount: n(s.FeeCount),
    cogs: n(s.Cogs),
    feeCogs: n(s.FeeCogs),
    services: n(s.Services),
    courseRevenue: n(s.CourseRevenue),
    singleRevenue: n(s.SingleRevenue),
    revenuePrev: n(s.RevenuePrev),
    sessionsPrev: n(s.SessionsPrev),
    cogsPrev: n(s.CogsPrev)
  }
  t.profit = t.revenue - t.cogs
  t.profitPrev = t.revenuePrev - t.cogsPrev
  t.margin = marginOf(t.revenue, t.cogs)
  t.marginPrev = marginOf(t.revenuePrev, t.cogsPrev)
  return {
    total: t,
    stocks: parseStocks(stocks, t.revenue, 'Sessions'),
    rows: rows.map(r => {
      const revenue = n(r.Revenue)
      const cogs = n(r.Cogs)
      const sessions = n(r.Sessions)
      return {
        id: `${r.ProdServiceID}-${r.Kind}`,
        name: r.Title || `Dịch vụ #${r.ProdServiceID}`,
        kind: r.Kind,
        category: SERVICE_KIND[r.Kind] || r.Kind,
        sessions,
        revenue,
        cogs,
        profit: revenue - cogs,
        margin: marginOf(revenue, cogs),
        perSession: sessions ? (revenue - cogs) / sessions : 0
      }
    })
  }
}

/* dieu-chinh-loi-nhuan: SET 1 tổng, SET 2 theo cơ sở, SET 3 theo tháng, SET 4 giao dịch */
export function parseAdjustments(res) {
  const [sum = [], stocks = [], months = [], tx = []] = sets(res)
  const s = sum[0] || {}
  const t = {
    expired: n(s.Expired),
    expiredCards: n(s.ExpiredCards),
    expiredLeft: n(s.ExpiredCardsLeft),
    promo: n(s.Promo),
    promoCards: n(s.PromoCards),
    promoWith: n(s.PromoCardsWith),
    badDebt: n(s.BadDebt),
    badDebtCount: n(s.BadDebtCount),
    expiredPrev: n(s.ExpiredPrev),
    promoPrev: n(s.PromoPrev),
    badDebtPrev: n(s.BadDebtPrev),
    debtLock: n(s.DebtLock),
    debtLockCount: n(s.DebtLockCount),
    debtLockPrev: n(s.DebtLockPrev),
    returned: n(s.Returned),
    returnedRevenue: n(s.ReturnedRevenue),
    returnedOrders: n(s.ReturnedOrders),
    returnedPrev: n(s.ReturnedPrev),
    walletGift: n(s.WalletGift),
    walletGiftCount: n(s.WalletGiftCount),
    walletGiftPrev: n(s.WalletGiftPrev),
    walletRecover: n(s.WalletRecover),
    walletRecoverCount: n(s.WalletRecoverCount),
    walletRecoverPrev: n(s.WalletRecoverPrev)
  }
  t.inc = t.expired + t.walletRecover
  t.dec = t.promo + t.walletGift + t.badDebt + t.debtLock + t.returned
  t.net = t.inc - t.dec
  t.decPrev =
    t.promoPrev +
    t.walletGiftPrev +
    t.badDebtPrev +
    t.debtLockPrev +
    t.returnedPrev
  t.netPrev = t.expiredPrev + t.walletRecoverPrev - t.decPrev
  return {
    total: t,
    stocks: stocks.map(r => {
      const expired = n(r.Expired)
      const promo = n(r.Promo)
      const badDebt = n(r.BadDebt)
      const debtLock = n(r.DebtLock)
      const returned = n(r.Returned)
      const walletGift = n(r.WalletGift)
      const walletRecover = n(r.WalletRecover)
      const dec = promo + walletGift + badDebt + debtLock + returned
      const inc = expired + walletRecover
      return {
        id: n(r.StockID),
        expired,
        walletRecover,
        promo,
        walletGift,
        badDebt,
        debtLock,
        returned,
        inc,
        dec,
        net: inc - dec
      }
    }),
    trend: months.map(r => {
      const [y, m] = String(r.Month || '').split('-')
      return {
        name: `Th ${Number(m)}/${String(y).slice(2)}`,
        expired: n(r.Expired),
        promo: -n(r.Promo),
        debt: -n(r.BadDebt),
        lock: -n(r.DebtLock),
        returned: -n(r.Returned),
        walletGift: -n(r.WalletGift),
        walletRecover: n(r.WalletRecover)
      }
    }),
    tx: tx.map((r, i) => ({
      id: `${r.Kind}-${r.RefID}-${i}`,
      kind: r.Kind,
      refId: r.RefID,
      date: r.Dt,
      stockId: n(r.StockID),
      memberId: n(r.MemberID),
      customer: r.FullName || (r.MemberID ? `KH #${r.MemberID}` : ''),
      phone: r.Phone || '',
      title: r.Title || '',
      amount: n(r.Amount),
      nominal: n(r.Nominal),
      paid: r.Paid === null || r.Paid === undefined ? null : n(r.Paid),
      used: r.Used === null || r.Used === undefined ? null : n(r.Used),
      remain: r.Remain === null || r.Remain === undefined ? null : n(r.Remain),
      endDate: r.EndDate
    }))
  }
}

/* tai-san-cong-no: SET 1 tổng (số dư tới hết ngày To), SET 2 theo cơ sở */
export function parseLiabilities(res) {
  const [sum = [], stocks = [], inv = []] = sets(res)
  const s = sum[0] || {}
  const pick = r => ({
    cash: Math.round(n(r.CashEnd)),
    fixedAssets: Math.round(n(r.FixedAssets)),
    productStock: Math.round(n(r.ProductStock)),
    materialStock: Math.round(n(r.MaterialStock)),
    staffAdvance: Math.round(n(r.StaffAdvance)),
    agencyDebt: Math.round(n(r.AgencyDebt)),
    salaryHeld: Math.round(n(r.SalaryHeld)),
    supplierDebt: Math.round(n(r.SupplierDebt)),
    customerDebt: Math.round(n(r.CustomerDebt)),
    cardBalance: Math.round(n(r.CardBalance)),
    packageBalance: Math.round(n(r.PackageBalance)),
    walletBalance: Math.round(n(r.WalletBalance))
  })
  return {
    t: pick(s),
    stocks: stocks.map(r => ({ id: n(r.StockID), ...pick(r) })),
    // Phân tích tồn kho: chỉ SP + NVL
    inventory: inv.map(r => ({
      code: r.Code,
      name: r.Title || r.Code,
      type: r.Grp === 'nvl' ? 'Nguyên vật liệu' : 'Sản phẩm',
      start: n(r.QOpen),
      in: n(r.QIn),
      sell: n(r.QSell),
      use: n(r.QUse),
      out: n(r.QOut),
      end: n(r.QEnd),
      cost: n(r.PriceBase),
      value: Math.round(n(r.Value))
    }))
  }
}

/* chi-phi: SET 1 tổng, SET 2 chi phí khác theo nhóm, SET 3 theo tháng, SET 4 theo cơ sở */
export const NO_GROUP = 'Chưa phân loại'
export function parseCosts(res) {
  const [sum = [], groups = [], months = [], stocks = []] = sets(res)
  const s = sum[0] || {}
  const t = {
    hr: n(s.Hr),
    other: n(s.Other),
    revenue: n(s.Revenue),
    hrPrev: n(s.HrPrev),
    otherPrev: n(s.OtherPrev),
    revenuePrev: n(s.RevenuePrev),
    tx: n(s.Tx)
  }
  t.total = t.hr + t.other
  t.totalPrev = t.hrPrev + t.otherPrev
  t.ratio = t.revenue > 0 ? (t.total / t.revenue) * 100 : null
  t.ratioPrev = t.revenuePrev > 0 ? (t.totalPrev / t.revenuePrev) * 100 : null
  return {
    t,
    // "Chưa phân loại" luôn xếp cuối
    groups: groups
      .map(r => ({
        name: String(r.CustomType || '').trim() || NO_GROUP,
        inConfig: !!n(r.InConfig),
        value: n(r.Value),
        prev: n(r.ValuePrev),
        tx: n(r.Tx)
      }))
      .sort((a, b) => (a.name === NO_GROUP) - (b.name === NO_GROUP)),
    months: months.map(r => ({
      key: r.Month,
      hr: n(r.Hr),
      other: n(r.Other),
      revenue: n(r.Revenue)
    })),
    stocks: stocks.map(r => ({
      id: n(r.StockID),
      hr: n(r.Hr),
      other: n(r.Other),
      revenue: n(r.Revenue)
    }))
  }
}

/* dong-tien: SET 1 tổng, SET 2 theo SysTag, SET 3 theo tháng, SET 4 theo cơ sở, SET 5 giao dịch */
export const CASH_TAGS = {
  2041: 'Thu khác',
  2037: 'Thu nạp ví',
  2034: 'Thu bán hàng',
  2042: 'Thu xuất kho đại lý',
  2044: 'Thu hoàn ứng',
  2058: 'Thu giữ lương',
  2038: 'Khách rút ví',
  2040: 'Chi lương',
  2049: 'Chi khác',
  2050: 'Chi nhập hàng',
  2059: 'Chi trả tiền đã giữ lương',
  2052: 'Chi tạm ứng'
}
const tagName = id => CASH_TAGS[id] || `SysTag ${id}`
export function parseCashflow(res) {
  const [sum = [], tags = [], months = [], stocks = [], tx = []] = sets(res)
  const s = sum[0] || {}
  const t = {
    start: n(s.Opening),
    inflow: n(s.Inflow),
    outflow: n(s.Outflow),
    inflowPrev: n(s.InflowPrev),
    outflowPrev: n(s.OutflowPrev),
    tx: n(s.Tx)
  }
  t.net = t.inflow - t.outflow
  t.netPrev = t.inflowPrev - t.outflowPrev
  t.end = t.start + t.net
  const tag = r => ({
    id: n(r.SysTagID),
    name: tagName(n(r.SysTagID)),
    value: n(r.Value),
    prev: n(r.ValuePrev),
    tx: n(r.Tx)
  })
  return {
    t,
    cashIn: tags.filter(r => n(r.Dir) > 0).map(tag),
    cashOut: tags.filter(r => n(r.Dir) < 0).map(tag),
    trend: months.map(r => {
      const [y, m] = String(r.Month || '').split('-')
      return {
        name: `Th ${Number(m)}/${String(y).slice(2)}`,
        inflow: n(r.Inflow),
        outflow: n(r.Outflow)
      }
    }),
    stocks: stocks.map(r => {
      const start = n(r.Opening)
      const inflow = n(r.Inflow)
      const outflow = n(r.Outflow)
      return {
        id: n(r.StockID),
        start,
        inflow,
        outflow,
        net: inflow - outflow,
        end: start + inflow - outflow
      }
    }),
    tx: tx.map(r => ({
      id: n(r.ID),
      date: r.CreateDate,
      stockId: n(r.StockID),
      type: n(r.Dir) > 0 ? 'in' : 'out',
      category: tagName(n(r.SysTagID)),
      ref: r.SourceID ? `${r.Source || ''} #${r.SourceID}`.trim() : '',
      refId: r.SourceID ? n(r.SourceID) : 0,
      desc: r.Desc || '',
      amount: n(r.Value)
    }))
  }
}

/* ===== Tổng hợp tài chính từ các API (Tổng quan + AI Advisor). Thiếu API -> null ===== */
const addN = (...a) =>
  a.every(v => typeof v === 'number') ? a.reduce((s, v) => s + v, 0) : null
const subN = (a, b) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : null
const ratio = (a, b) =>
  typeof a === 'number' && typeof b === 'number' && b > 0 ? (a / b) * 100 : null

export function finance(all = {}, range) {
  const p = all.products?.total
  const s = all.services?.total
  const a = all.adjustments?.total
  const c = all.costs?.t
  const f = all.cashflow?.t
  const l = all.liabilities?.t
  const days =
    range?.From && range?.To
      ? Math.max(
          1,
          Math.round((new Date(range.To) - new Date(range.From)) / 864e5) + 1
        )
      : null

  const revenue = p && s ? p.revenue + s.revenue : null
  const cogs = p && s ? p.cogs + s.cogs : null
  const grossBefore = subN(revenue, cogs)
  const inc = a ? a.inc : null
  const dec = a ? a.dec : null
  const grossAfter = a
    ? addN(grossBefore, inc, dec === null ? null : -dec)
    : null
  const opex = c ? c.total : null
  const ebit = subN(grossAfter, opex)

  const revenuePrev = p && s ? p.revenuePrev + s.revenuePrev : null
  const cogsPrev = p && s ? p.cogsPrev + s.cogsPrev : null
  const grossBeforePrev = subN(revenuePrev, cogsPrev)
  const incPrev = a ? a.expiredPrev + a.walletRecoverPrev : null
  const decPrev = a ? a.decPrev : null
  const grossAfterPrev = a
    ? addN(grossBeforePrev, incPrev, decPrev === null ? null : -decPrev)
    : null
  const opexPrev = c ? c.totalPrev : null
  const ebitPrev = subN(grossAfterPrev, opexPrev)

  const inventory = l ? l.productStock + l.materialStock : null
  const receivables = l ? l.customerDebt + l.agencyDebt : null
  const payables = l ? l.supplierDebt : null
  const obligations = l
    ? l.cardBalance + l.packageBalance + l.walletBalance
    : null

  // Chi trung bình / tháng: các tháng đủ trong 6 tháng (bỏ tháng hiện tại đang dở)
  const months = all.cashflow?.trend || []
  const full = months.slice(0, -1).filter(m => m.outflow > 0)
  const avgOut = full.length
    ? full.reduce((x, m) => x + m.outflow, 0) / full.length
    : null

  // Theo cơ sở: DT, giá vốn, ĐC, chi phí -> EBIT
  const st = {}
  const pick = id =>
    (st[id] = st[id] || { id, revenue: 0, cogs: 0, inc: 0, dec: 0, opex: 0 })
  ;(all.products?.stocks || []).forEach(x => {
    const r = pick(x.id)
    r.revenue += x.revenue
    r.cogs += x.cogs
  })
  ;(all.services?.stocks || []).forEach(x => {
    const r = pick(x.id)
    r.revenue += x.revenue
    r.cogs += x.cogs
  })
  ;(all.adjustments?.stocks || []).forEach(x => {
    const r = pick(x.id)
    r.inc += x.inc
    r.dec += x.dec
  })
  ;(all.costs?.stocks || []).forEach(x => {
    pick(x.id).opex += x.hr + x.other
  })
  const stocks = Object.values(st)
    .filter(x => x.id > 0)
    .map(x => {
      const ebitS = x.revenue - x.cogs + x.inc - x.dec - x.opex
      return {
        ...x,
        ebit: ebitS,
        margin: x.revenue > 0 ? (ebitS / x.revenue) * 100 : null
      }
    })

  return {
    ready: {
      products: !!p,
      services: !!s,
      adjustments: !!a,
      costs: !!c,
      cashflow: !!f,
      liabilities: !!l
    },
    days,
    p,
    s,
    a,
    c,
    f,
    l,
    revenue,
    cogs,
    grossBefore,
    inc,
    dec,
    grossAfter,
    opex,
    ebit,
    revenuePrev,
    cogsPrev,
    grossBeforePrev,
    incPrev,
    decPrev,
    grossAfterPrev,
    opexPrev,
    ebitPrev,
    grossMargin: ratio(grossBefore, revenue),
    ebitMargin: ratio(ebit, revenue),
    ebitMarginPrev: ratio(ebitPrev, revenuePrev),
    decRate: ratio(dec, grossBefore),
    costRate: ratio(opex, revenue),
    inventory,
    receivables,
    payables,
    obligations,
    cashEnd: f ? f.end : l ? l.cash : null,
    cashNet: f ? f.net : null,
    cashNetPrev: f ? f.netPrev : null,
    avgOut,
    runway: f && avgOut ? f.end / avgOut : null,
    // Tiền mặt + phải thu so với nghĩa vụ ngắn hạn (thẻ/gói/ví + NCC + giữ lương)
    coverage:
      l && obligations + payables + l.salaryHeld > 0
        ? (l.cash + receivables) / (obligations + payables + l.salaryHeld)
        : null,
    cashToObl: ratio(l ? l.cash : null, obligations),
    invDays:
      days && cogs > 0 && inventory !== null ? inventory / (cogs / days) : null,
    dso: days && revenue > 0 && l ? l.customerDebt / (revenue / days) : null,
    stocks
  }
}

export const PARSERS = {
  products: parseProducts,
  services: parseServices,
  adjustments: parseAdjustments,
  liabilities: parseLiabilities,
  costs: parseCosts,
  cashflow: parseCashflow
}
