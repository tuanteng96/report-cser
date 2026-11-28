/* Kho & Hàng tồn / Tổng quan kho — chuẩn hoá & tính số liệu từ API (api.js)
   Giá trị = số lượng × Products.PriceBase. Chuyển kho nội bộ (2 đầu cùng thuộc cơ sở đang xem) không tính vào nhập / xuất. */

const n = v => Number(v) || 0
const D = 86400000

/* ===== Định dạng ===== */
export const num = (v, d = 0) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n(v))
export const money = v => `${num(Math.round(n(v)))}đ`
export const short = v => {
  const x = n(v)
  const a = Math.abs(x)
  const s = x < 0 ? '-' : ''
  if (a >= 1e9) return `${s}${num(a / 1e9, 2)} tỷ`
  if (a >= 1e6) return `${s}${num(a / 1e6, 1)} tr`
  if (a >= 1e3) return `${s}${num(a / 1e3, 0)}k`
  return `${s}${num(a)}`
}
export const pct = (v, d = 1) =>
  v === null || v === undefined || !Number.isFinite(v) ? '—' : `${num(v, d)}%`
export const fmtDate = s => {
  if (!s) return ''
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return String(s)
  const p = x => String(x).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}
export const fmtDateTime = s => {
  if (!s) return ''
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return String(s)
  const p = x => String(x).padStart(2, '0')
  return `${fmtDate(s)} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const STATUS_TONE = {
  'Bình thường': 'green',
  Đủ: 'green',
  'Tồn lâu': 'violet',
  'Dưới tối thiểu': 'amber',
  Thiếu: 'amber',
  'Hết hàng': 'slate',
  'Tồn âm': 'rose',
  'Khẩn cấp': 'rose'
}
export const KIND_LABEL = {
  MUA: 'Nhập thường',
  NHAN: 'Nhận chuyển kho',
  NVL: 'Chuyển SP ↔ NVL',
  CAN: 'Cân kho',
  CHUYEN: 'Chuyển kho đi',
  KHAC: 'Xuất khác'
}

/* ===== Danh mục ===== */
export function parseCatalog(s = []) {
  const groups = (s[0] || []).map(g => ({
    id: n(g.GroupID),
    name: g.GroupName || '',
    parent: n(g.ParentID)
  }))
  return {
    groups,
    groupName: Object.fromEntries(groups.map(g => [g.id, g.name])),
    manuName: Object.fromEntries(
      (s[1] || []).map(m => [n(m.ManuID), m.ManuName || ''])
    ),
    tags: (s[2] || []).map(t => t.Tag)
  }
}
// Nhóm đã chọn + toàn bộ nhóm con
export function groupTree(groups, id) {
  if (!id) return null
  const out = new Set([id])
  const queue = [id]
  while (queue.length) {
    const p = queue.shift()
    for (const g of groups)
      if (g.parent === p && !out.has(g.id)) {
        out.add(g.id)
        queue.push(g.id)
      }
  }
  return out
}

/* ===== Bộ lọc mã hàng (Loại, Phân nhóm, Nhà cung cấp) ===== */
export const makeMatch =
  ({ type, groups, manu }) =>
  it =>
    it &&
    (type === null || type === undefined || it.isNVL === (type === 1)) &&
    (!groups || groups.has(it.group)) &&
    (!manu || it.manu === manu)

/* ===== Xuất nhập tồn ===== */
export function parseStock(s = [], { from, to, slowDays }) {
  const end = Math.min(new Date(to).getTime() + D, Date.now())
  const days = Math.max(1, Math.round((end - new Date(from).getTime()) / D))
  const items = (s[0] || []).map(r => {
    const it = {
      id: n(r.ProdID),
      code: r.Code || '',
      name: (r.Title || '').trim(),
      unit: r.Unit || '',
      isNVL: !!r.IsNVL && r.IsNVL !== 'False',
      group: n(r.GroupID),
      manu: n(r.Manu),
      price: n(r.Price),
      minQty: n(r.MinQty),
      active: n(r.Active) === 1,
      opening: n(r.Opening),
      inMua: n(r.InMua),
      inNhan: n(r.InNhan),
      inNhanNB: n(r.InNhanNoiBo),
      inNVL: n(r.InNVL),
      inCan: n(r.InCan),
      inTra: n(r.InTra),
      inKhac: n(r.InKhac),
      outBan: n(r.OutBan),
      outTieuHao: n(r.OutTieuHao),
      outChuyen: n(r.OutChuyen),
      outChuyenNB: n(r.OutChuyenNoiBo),
      outNVL: n(r.OutNVL),
      outCan: n(r.OutCan),
      outKhac: n(r.OutKhac),
      ending: Math.round(n(r.Ending) * 1e4) / 1e4,
      lastOut: r.LastOut || null
    }
    // Cùng cách chia với báo cáo Tồn kho (/ton-kho/danh-sach):
    //   Nhập = Nhập thực tế (theo phiếu nhập) + Nhập trả hàng + Nhập cân kho
    //   Xuất = Bán + Tiêu hao + Xuất thực tế (theo phiếu xuất) + Xuất cân kho
    //   Tồn cuối = Tồn đầu + Nhập − Xuất (gồm cả chuyển kho giữa các cơ sở)
    it.inPhieu = it.inMua + it.inNhan + it.inNVL + it.inKhac
    it.outPhieu = it.outChuyen + it.outNVL + it.outKhac
    it.inQty = it.inPhieu + it.inTra + it.inCan
    it.outQty = it.outBan + it.outTieuHao + it.outPhieu + it.outCan
    it.value = it.ending * it.price
    it.daysNoOut = it.lastOut
      ? Math.max(0, Math.floor((end - new Date(it.lastOut).getTime()) / D))
      : null
    it.status =
      it.ending < 0
        ? 'Tồn âm'
        : it.ending === 0
        ? 'Hết hàng'
        : it.minQty > 0 && it.ending <= it.minQty
        ? 'Dưới tối thiểu'
        : it.daysNoOut === null || it.daysNoOut >= slowDays
        ? 'Tồn lâu'
        : 'Bình thường'
    return it
  })
  return {
    days,
    items,
    byId: new Map(items.map(it => [it.id, it])),
    tags: (s[1] || []).map(t => ({
      tag: t.Tag,
      qty: n(t.Qty),
      value: n(t.Value),
      docs: n(t.Docs)
    })),
    stockQty: (s[2] || []).map(r => ({
      stock: n(r.StockID),
      id: n(r.ProdID),
      qty: n(r.Qty)
    })),
    assets: (() => {
      const r = (s[4] || [])[0] || {}
      return { items: n(r.Items), qty: n(r.Qty), value: n(r.Value) }
    })(),
    transit: (s[3] || []).map(r => ({
      id: n(r.ID),
      code: r.Code,
      from: n(r.FromStockID),
      to: n(r.ToStockID),
      date: r.CreateDate,
      qty: n(r.Qty),
      value: n(r.Value)
    }))
  }
}

const sum = (list, f) => list.reduce((a, x) => a + n(f(x)), 0)

/** Chỉ số tổng hợp trên danh sách mã đã lọc */
export function kpisOf(items, days, slowDays) {
  const pos = items.filter(x => x.ending > 0)
  const sp = pos.filter(x => !x.isNVL)
  const nvl = pos.filter(x => x.isNVL)
  const v = x => x.value
  const val = (x, q) => q * x.price
  const spVal = sum(sp, v)
  const nvlVal = sum(nvl, v)
  const slow = pos.filter(x => x.daysNoOut === null || x.daysNoOut >= slowDays)
  const year = 365 / days
  const spCogs = sum(
    items.filter(x => !x.isNVL),
    x => val(x, x.outBan)
  )
  const nvlUse = sum(
    items.filter(x => x.isNVL),
    x => val(x, x.outTieuHao)
  )
  return {
    totalVal: spVal + nvlVal,
    spVal,
    nvlVal,
    spCount: sp.length,
    nvlCount: nvl.length,
    skuStock: pos.length,
    openingVal: sum(items, x => val(x, x.opening)),
    inVal: sum(items, x => val(x, x.inQty)),
    outVal: sum(items, x => val(x, x.outQty)),
    inPhieuVal: sum(items, x => val(x, x.inPhieu)),
    inMuaVal: sum(items, x => val(x, x.inMua)),
    inNhanVal: sum(items, x => val(x, x.inNhan)),
    inNVLVal: sum(items, x => val(x, x.inNVL)),
    inKhacVal: sum(items, x => val(x, x.inKhac)),
    inTraVal: sum(items, x => val(x, x.inTra)),
    inCanVal: sum(items, x => val(x, x.inCan)),
    outBanVal: sum(items, x => val(x, x.outBan)),
    outTieuHaoVal: sum(items, x => val(x, x.outTieuHao)),
    outPhieuVal: sum(items, x => val(x, x.outPhieu)),
    outChuyenVal: sum(items, x => val(x, x.outChuyen)),
    outNVLVal: sum(items, x => val(x, x.outNVL)),
    outKhacVal: sum(items, x => val(x, x.outKhac)),
    outCanVal: sum(items, x => val(x, x.outCan)),
    internalVal: sum(items, x => val(x, x.outChuyenNB)),
    endingVal: sum(items, x => x.value),
    belowMin: items.filter(x => x.status === 'Dưới tối thiểu').length,
    negCount: items.filter(x => x.ending < 0).length,
    negVal: sum(
      items.filter(x => x.ending < 0),
      x => -x.value
    ),
    outOfStock: items.filter(x => x.ending === 0).length,
    slowCount: slow.length,
    slowVal: sum(slow, v),
    spTurn: spVal > 0 ? (spCogs * year) / spVal : 0,
    nvlTurn: nvlVal > 0 ? (nvlUse * year) / nvlVal : 0
  }
}

/* ===== Xu hướng 12 tháng ===== */
export function parseTrend(s = []) {
  const ses = new Map((s[1] || []).map(r => [`${r.Y}-${r.M}`, n(r.Sessions)]))
  return (s[0] || []).map(r => {
    const sessions = ses.get(`${r.Y}-${r.M}`) || 0
    return {
      y: n(r.Y),
      m: n(r.M),
      label: `T${n(r.M)}/${String(n(r.Y)).slice(2)}`,
      inVal: n(r.InVal),
      outVal: n(r.OutVal),
      banVal: n(r.BanVal),
      useVal: n(r.TieuHaoVal),
      useNVLVal: n(r.TieuHaoNVLVal),
      endVal: n(r.EndVal),
      sessions,
      costPerSession: sessions ? n(r.TieuHaoNVLVal) / sessions : 0
    }
  })
}

/* ===== Tiêu hao ===== */
export function parseUsage(s = []) {
  const t = (s[0] || [])[0] || {}
  return {
    sessions: n(t.Sessions),
    noBom: n(t.NoBomSessions),
    over: n(t.OverSessions),
    stdVal: n(t.StdVal),
    actVal: n(t.ActVal),
    items: (s[1] || []).map(r => ({
      id: n(r.ItemID),
      code: r.Code,
      name: (r.Title || '').trim(),
      unit: r.Unit || '',
      price: n(r.Price),
      std: n(r.StdQty),
      act: n(r.ActQty)
    })),
    services: (s[2] || []).map(r => ({
      id: n(r.ServiceID),
      name: (r.Title || '').trim(),
      sessions: n(r.Sessions),
      noBom: n(r.NoBomSessions),
      stdVal: n(r.StdVal),
      actVal: n(r.ActVal)
    })),
    staff: (s[3] || []).map(r => ({
      id: n(r.UserID),
      name: r.FullName || `NV #${r.UserID}`,
      stock: n(r.StockID),
      sessions: n(r.Sessions),
      stdVal: n(r.StdVal),
      actVal: n(r.ActVal)
    })),
    logs: (s[4] || []).map((r, i) => ({
      key: `${r.OSID}-${r.ItemID}-${i}`,
      osId: n(r.OSID),
      date: r.BookDate,
      stock: n(r.StockID),
      service: r.Service || '',
      member: r.Member || '',
      staff: r.Staff || '',
      itemId: n(r.ItemID),
      material: (r.Title || '').trim(),
      unit: r.Unit || '',
      std: n(r.StdQty),
      act: n(r.ActQty),
      price: n(r.Price)
    }))
  }
}

/* ===== Dự báo NVL cho buổi đã bán chưa làm ===== */
export function parseForecast(s = [], match, stockByItemFallback) {
  const t = (s[0] || [])[0] || {}
  const info = new Map(
    (s[4] || []).map(r => [
      n(r.ItemID),
      {
        id: n(r.ItemID),
        code: r.Code,
        name: (r.Title || '').trim(),
        unit: r.Unit || '',
        price: n(r.Price),
        minQty: n(r.MinQty),
        services: n(r.Services)
      }
    ])
  )
  const ok = id => {
    const it = stockByItemFallback?.get(id)
    return it ? match(it) : true
  }
  const demand = (s[2] || []).filter(r => ok(n(r.ItemID)))
  const stock = (s[3] || []).filter(r => ok(n(r.ItemID)))
  // Theo mã NVL (cộng các cơ sở) + theo cơ sở
  const per = new Map()
  const get = id => {
    if (!per.has(id))
      per.set(id, {
        ...(info.get(id) || { id, name: `#${id}`, unit: '', price: 0 }),
        demand: 0,
        stock: 0,
        byStock: new Map()
      })
    return per.get(id)
  }
  const slot = (m, st) => {
    if (!m.byStock.has(st)) m.byStock.set(st, { demand: 0, stock: 0 })
    return m.byStock.get(st)
  }
  demand.forEach(r => {
    const m = get(n(r.ItemID))
    m.demand += n(r.Demand)
    slot(m, n(r.StockID)).demand += n(r.Demand)
  })
  stock.forEach(r => {
    const id = n(r.ItemID)
    if (!per.has(id)) return
    const m = per.get(id)
    m.stock += n(r.Qty)
    slot(m, n(r.StockID)).stock += n(r.Qty)
  })
  // Quy đổi SP → NVL (Products.Meta.otherUnit): 1 SP = Qty đơn vị NVL
  const conv = new Map()
  ;(s[6] || []).forEach(r => {
    const id = n(r.ItemID)
    if (!conv.has(id)) conv.set(id, [])
    conv.get(id).push({
      prodId: n(r.ProdID),
      qty: n(r.Qty),
      unit: r.ProdUnit || '',
      title: (r.ProdTitle || '').trim()
    })
  })
  const spStock = new Map() // `${stock}-${prod}` -> SL SP còn tồn
  ;(s[7] || []).forEach(r =>
    spStock.set(`${n(r.StockID)}-${n(r.ProdID)}`, n(r.Qty))
  )
  const spStocks = [...new Set((s[7] || []).map(r => n(r.StockID)))]
  per.forEach(m => {
    m.sources = conv.get(m.id) || []
    m.conv = 0
    m.sources.forEach(c => (c.stock = 0))
    if (!m.sources.length) return
    spStocks.forEach(st => {
      let q = 0
      m.sources.forEach(c => {
        const sq = spStock.get(`${st}-${c.prodId}`) || 0
        c.stock += sq
        q += sq * c.qty
      })
      if (q > 0) {
        slot(m, st).conv = (slot(m, st).conv || 0) + q
        m.conv += q
      }
    })
  })
  const transfers = []
  const materials = [...per.values()].map(m => {
    const nvlUsable = Math.max(0, m.stock)
    const usable = nvlUsable + m.conv
    const shortage = Math.max(0, m.demand - usable)
    // Phần nhu cầu cần quy đổi từ SP (sau khi dùng hết NVL lẻ)
    const needConv = Math.min(m.conv, Math.max(0, m.demand - nvlUsable))
    const rate = m.demand > 0 ? Math.min(999, (usable / m.demand) * 100) : 100
    // Thiếu theo từng cơ sở (nếu không điều chuyển)
    let branchShort = 0
    const deficits = []
    const surpluses = []
    m.byStock.forEach((v, st) => {
      const net = Math.max(0, v.stock) + (v.conv || 0) - v.demand
      if (net < 0) {
        branchShort += -net
        deficits.push({ st, amt: -net })
      } else if (net > 0) surpluses.push({ st, amt: net })
    })
    deficits.forEach(df =>
      surpluses.forEach(sp => {
        if (df.amt > 0 && sp.amt > 0) {
          const a = Math.min(df.amt, sp.amt)
          transfers.push({
            key: `${m.id}-${sp.st}-${df.st}`,
            id: m.id,
            name: m.name,
            unit: m.unit,
            from: sp.st,
            to: df.st,
            qty: a,
            value: a * m.price
          })
          df.amt -= a
          sp.amt -= a
        }
      })
    )
    return {
      ...m,
      usable,
      needConv,
      shortage,
      branchShort,
      rate,
      demandVal: m.demand * m.price,
      coveredVal: Math.min(m.demand, usable) * m.price,
      convVal: needConv * m.price,
      buyVal: shortage * m.price,
      status:
        shortage > 0 && rate < 65 ? 'Khẩn cấp' : shortage > 0 ? 'Thiếu' : 'Đủ'
    }
  })
  const bom = new Map()
  ;(s[5] || []).forEach(r => {
    const k = n(r.BomID)
    if (!bom.has(k)) bom.set(k, [])
    bom.get(k).push({ itemId: n(r.ItemID), qty: n(r.Qty), unit: r.Unit || '' })
  })
  return {
    sessions: n(t.Sessions),
    customers: n(t.Customers),
    noBom: n(t.NoBomSessions),
    services: (s[1] || []).map(r => ({
      id: n(r.BomID),
      name: (r.Title || '').trim(),
      sessions: n(r.Sessions),
      customers: n(r.Customers),
      cost: n(r.CostPerSession),
      hasBom: n(r.HasBom) === 1,
      total: n(r.Sessions) * n(r.CostPerSession)
    })),
    materials,
    transfers,
    bom,
    info,
    totals: {
      required: materials.filter(m => m.demand > 0).length,
      short: materials.filter(m => m.shortage > 0).length,
      enough: materials.filter(m => m.demand > 0 && m.shortage === 0).length,
      demandVal: sum(materials, m => m.demandVal),
      coveredVal: sum(materials, m => m.coveredVal),
      convVal: sum(materials, m => m.convVal),
      convCount: materials.filter(m => m.needConv > 0).length,
      buyVal: sum(materials, m => m.buyVal),
      branchBuyVal: sum(materials, m => m.branchShort * m.price),
      transferVal: sum(transfers, x => x.value)
    }
  }
}

/* ===== Phân tích ABC ===== */
export function abcOf(items, metric, cutA, cutB) {
  const list = items
    .map(x => ({
      id: x.id,
      name: x.name,
      cat: x.isNVL ? 'Nguyên vật liệu' : 'Sản phẩm',
      v:
        metric === 'consumption'
          ? (x.outBan + x.outTieuHao) * x.price
          : Math.max(0, x.value)
    }))
    .filter(x => x.v > 0)
    .sort((a, b) => b.v - a.v)
  const total = sum(list, x => x.v) || 1
  let cum = 0
  return list.map(x => {
    cum += x.v
    const cumPct = (cum / total) * 100
    return {
      ...x,
      cumPct,
      grade: cumPct <= cutA ? 'A' : cumPct <= cutB ? 'B' : 'C'
    }
  })
}

/* ===== Giải thích chỉ số (nút ⓘ) ===== */
const kk = (desc, formula, source, note) => ({ desc, formula, source, note })
export const INFO = {
  total_inv: kk(
    'Giá trị hàng đang tồn (số dư dương) tại cuối kỳ của các cơ sở đang xem.',
    'Σ SL tồn cuối × giá nhập (Products.PriceBase)',
    'Stock (IsPending = 0) — tq-ton-kho',
    'Không gồm tài sản cố định (IsNVL = 1 và PhacDo = 1). Mã tồn âm không cộng vào, xem riêng ở tab Cảnh báo.'
  ),
  sp_inv: kk(
    'Giá trị tồn của sản phẩm (Products.IsNVL = 0).',
    'Σ SL tồn × PriceBase'
  ),
  nvl_inv: kk(
    'Giá trị tồn của nguyên vật liệu (Products.IsNVL = 1).',
    'Σ SL tồn × PriceBase'
  ),
  sku_stock: kk('Số mã còn tồn > 0 tại cuối kỳ.'),
  in_val: kk(
    'Giá trị nhập trong kỳ, chia như báo cáo Tồn kho: Nhập thực tế (theo phiếu nhập: nhập thường, nhận chuyển kho, quy đổi NVL) + Nhập trả hàng + Nhập cân kho.',
    'Σ SL nhập × PriceBase',
    'Stock + ImportExport',
    'Tồn cuối = Tồn đầu + Nhập − Xuất (gồm cả chuyển kho giữa các cơ sở, giống báo cáo Tồn kho).'
  ),
  out_val: kk(
    'Giá trị xuất trong kỳ, chia như báo cáo Tồn kho: Bán + Tiêu hao + Xuất thực tế (theo phiếu xuất: chuyển kho đi, xuất làm NVL, xuất khác) + Xuất cân kho.',
    'Σ SL xuất × PriceBase',
    'Stock + ImportExport',
    'Tồn cuối = Tồn đầu + Nhập − Xuất (gồm cả chuyển kho giữa các cơ sở, giống báo cáo Tồn kho).'
  ),
  use_val: kk(
    'Giá trị NVL / vật tư xuất cho các buổi dịch vụ trong kỳ.',
    'Σ SL tiêu hao (Stock.Source = ServiceItem) × PriceBase'
  ),
  other_out: kk(
    'Xuất khác theo phân loại phiếu (hủy, tặng, training, trả NCC…) và cân kho giảm.',
    'Σ SL × PriceBase'
  ),
  below_min: kk(
    'Số mã có tồn cuối ≤ tồn tối thiểu (Products.StockMinQty > 0).'
  ),
  slow_stock: kk(
    'Số mã còn tồn nhưng không phát sinh xuất trong số ngày đang chọn (hoặc chưa từng xuất).'
  ),
  future_demand: kk(
    'Giá trị NVL theo định mức cho các buổi dịch vụ khách đã mua nhưng chưa làm.',
    'Σ buổi còn lại × định mức (ServiceItems) × PriceBase',
    'OrderService: IsPending = 0, EndDate > hôm nay, Status rỗng',
    'Định mức tra theo ProdServiceID2 → ProdID → ProdServiceID. Tính tại thời điểm hiện tại, không theo kỳ.'
  ),
  purchase_need: kk(
    'Giá trị NVL còn thiếu so với nhu cầu, tính trên tổng các cơ sở đang xem (đã tính điều chuyển nội bộ).',
    'Σ MAX(0, Nhu cầu − Tồn hiện tại) × PriceBase'
  ),
  trend_12m: kk(
    'Giá trị nhập, xuất và tồn cuối tháng trong 12 tháng (triệu đ).',
    'Giá trị = SL × PriceBase hiện tại',
    'tq-xu-huong',
    'Theo cơ sở đang xem; chưa áp dụng lọc Loại / Phân nhóm / Nhà cung cấp.'
  ),
  inv_mix: kk('Cơ cấu giá trị tồn giữa sản phẩm và nguyên vật liệu.'),
  top_items: kk(
    'Top mã hàng theo giá trị tồn, số ngày không xuất, lượng xuất hoặc số lượng.'
  ),
  consume_trend: kk(
    'Giá trị NVL tiêu hao dịch vụ từng tháng và chi phí NVL bình quân mỗi buổi.',
    'Chi phí / buổi = Giá trị tiêu hao NVL / Số buổi đã làm'
  ),
  waterfall: kk(
    'Biến động giá trị tồn từ đầu kỳ đến cuối kỳ qua từng loại nghiệp vụ (triệu đ).',
    'Tồn cuối = Tồn đầu + Nhập − Xuất'
  ),
  forecast_table: kk(
    'Nhu cầu NVL cho buổi đã bán chưa làm so với tồn NVL hiện tại và lượng quy đổi được từ sản phẩm còn tồn.',
    'Quy đổi được = Σ SL SP còn tồn × hệ số (Products.Meta.otherUnit của NVL); Thiếu = MAX(0, Nhu cầu − Tồn NVL − Quy đổi được); Đáp ứng = (Tồn NVL + Quy đổi) / Nhu cầu'
  ),
  transfers: kk(
    'Đề xuất chuyển NVL từ cơ sở dư sang cơ sở thiếu trước khi nhập mới.',
    'Dư / thiếu của cơ sở = Tồn hiện tại − Nhu cầu của cơ sở đó'
  ),
  usage: kk(
    'So sánh tiêu hao theo định mức và thực tế của các buổi đã làm trong kỳ.',
    'Định mức = buổi × ServiceItems.Qty; Thực tế = Stock ServiceItem của buổi',
    'tq-tieu-hao'
  ),
  abc: kk(
    'Phân loại A/B/C theo tỷ trọng giá trị tích lũy.',
    'A ≤ ngưỡng A, B ≤ 95%, còn lại C'
  ),
  aging: kk(
    'Giá trị tồn chia theo số ngày từ lần xuất gần nhất.',
    null,
    null,
    '"Chưa từng xuất" = mã có tồn nhưng chưa có dòng xuất nào.'
  ),
  transit: kk(
    'Phiếu chuyển kho đã xuất nhưng cơ sở nhận chưa xác nhận (TargetCreated = 0).'
  ),

  /* --- Tổng quan --- */
  short_top: kk(
    'Các NVL thiếu nhiều nhất cho các buổi đã bán chưa làm, tính trên tổng các cơ sở đang xem.',
    'Thiếu = MAX(0, Nhu cầu − Tồn NVL − Quy đổi từ SP) × PriceBase',
    'tq-du-bao',
    'Tính tại thời điểm hiện tại, không theo kỳ. Bấm để sang tab Dự báo nhu cầu NVL.'
  ),
  quick_alerts: kk(
    'Tóm tắt số mã cần chú ý: NVL thiếu cho buổi đã bán chưa làm, tồn âm, dưới tồn tối thiểu, NVL tiêu hao vượt định mức > 6%, hàng lâu không xuất…',
    null,
    null,
    'Bấm từng ô để mở tab chi tiết tương ứng.'
  ),

  /* --- Tồn kho sản phẩm --- */
  sp_count: kk('Số mã sản phẩm (IsNVL = 0) có tồn cuối kỳ > 0.'),
  sp_cogs: kk(
    'Giá vốn của hàng bán trong kỳ (sản phẩm).',
    'Σ SL bán (Stock.Source = OrderEnt) × PriceBase',
    'tq-ton-kho',
    'Tính theo giá nhập hiện tại, không phải giá bán. Không trừ hàng khách trả (xem ở Nhập trả hàng).'
  ),
  sp_turn: kk(
    'Số lần hàng sản phẩm "quay vòng" trong một năm nếu giữ tốc độ bán như kỳ này.',
    'Vòng quay = Giá vốn hàng bán × (365 / số ngày của kỳ) / Giá trị tồn sản phẩm cuối kỳ; Số ngày bán hết ≈ 365 / Vòng quay',
    null,
    'Vòng quay càng cao càng tốt — hàng ít nằm kho.'
  ),
  sp_slow: kk(
    'Số mã sản phẩm còn tồn nhưng không phát sinh xuất trong số ngày đang chọn (hoặc chưa từng xuất).',
    'Số ngày không xuất = Cuối kỳ − Ngày xuất gần nhất',
    null,
    'Ngưỡng ngày chọn ở tab Cảnh báo & Hiệu quả.'
  ),
  sp_below_min: kk(
    'Số mã sản phẩm có 0 < tồn cuối ≤ tồn tối thiểu.',
    null,
    'Products.StockMinQty',
    'Chỉ tính mã đã cài tồn tối thiểu (> 0).'
  ),
  sp_neg: kk(
    'Số mã sản phẩm có tồn cuối < 0 — đã xuất nhiều hơn nhập.',
    null,
    null,
    'Thường do bán / xuất trước khi nhập phiếu. Cần kiểm kê hoặc cân kho.'
  ),
  sp_out: kk(
    'Số mã sản phẩm có phát sinh trong dữ liệu nhưng tồn cuối kỳ = 0.'
  ),
  sp_xnt: kk(
    'Xuất – nhập – tồn từng sản phẩm trong kỳ, chia cột như báo cáo Tồn kho.',
    'Tồn cuối = Tồn đầu + Nhập (thực tế + trả hàng + cân kho) − Xuất (bán + tiêu hao + thực tế + cân kho)',
    'tq-ton-kho',
    'Bật "Hiện đủ cột" để xem từng loại nhập / xuất. Bấm một dòng để xem chi tiết mã.'
  ),
  sp_groups: kk(
    'Giá trị tồn và vòng quay của sản phẩm theo phân nhóm (Products.Type).',
    'Vòng quay nhóm = Giá vốn hàng bán của nhóm (quy năm) / Giá trị tồn của nhóm; Tỷ trọng = Giá trị tồn nhóm / Tổng tồn sản phẩm'
  ),
  sp_by_stock: kk(
    'Tồn cuối kỳ của 25 sản phẩm có giá trị tồn lớn nhất, chia theo từng cơ sở.',
    'Giá trị = SL tồn tại cơ sở × PriceBase',
    'tq-ton-kho'
  ),

  /* --- Xuất nhập & biến động --- */
  opening: kk(
    'Giá trị tồn tại thời điểm đầu kỳ.',
    'Σ SL tồn trước ngày bắt đầu × PriceBase',
    'Stock (IsPending = 0)',
    'Gồm cả mã tồn âm (giá trị âm) để khớp Tồn cuối = Tồn đầu + Nhập − Xuất.'
  ),
  in_tra: kk(
    'Giá trị hàng khách trả lại nhập về kho trong kỳ.',
    'Σ SL × PriceBase',
    'Stock.Source = AfterReturn'
  ),
  in_can: kk(
    'Giá trị cân kho tăng (kiểm kê thấy thừa) trong kỳ.',
    'Σ SL × PriceBase',
    'Phiếu ImportExport có Code bắt đầu "CK", số lượng dương'
  ),
  out_ban: kk(
    'Giá vốn hàng bán trong kỳ.',
    'Σ SL bán × PriceBase',
    'Stock.Source = OrderEnt'
  ),
  out_use: kk(
    'Giá trị sản phẩm / NVL xuất cho các buổi dịch vụ đã làm trong kỳ.',
    'Σ SL × PriceBase',
    'Stock.Source = ServiceItem'
  ),
  out_can: kk(
    'Giá trị cân kho giảm (kiểm kê thấy thiếu) trong kỳ.',
    'Σ SL × PriceBase',
    'Phiếu ImportExport có Code bắt đầu "CK", số lượng âm'
  ),
  out_tags: kk(
    'Phiếu xuất khác (không phải chuyển kho, làm NVL, cân kho) gom theo phân loại phiếu.',
    'Giá trị = Σ SL × PriceBase',
    'ImportExport.Tags (danh sách tagie)',
    'Phiếu không gắn phân loại hiện "Chưa phân loại".'
  ),
  docs: kk(
    'Danh sách phiếu nhập / xuất trong kỳ, lọc theo loại phiếu.',
    'Giá trị vốn = Σ SL × PriceBase của các dòng trong phiếu',
    'ImportExport + Stock — tq-chung-tu',
    'Tối đa 1.000 phiếu mới nhất. Bấm phiếu để xem chi tiết và phiếu liên quan.'
  ),

  /* --- NVL & tiêu hao --- */
  nvl_in: kk(
    'Giá trị NVL nhập trong kỳ (mọi loại nhập).',
    'Σ SL nhập NVL × PriceBase',
    null,
    '"Từ SP chuyển sang" = NVL nhập từ phiếu quy đổi (Private).'
  ),
  use_act: kk(
    'Giá trị NVL thực tế đã xuất cho các buổi dịch vụ đã làm trong kỳ.',
    'Σ SL (Stock.Source = ServiceItem) × PriceBase',
    'tq-tieu-hao'
  ),
  use_diff: kk(
    'Chênh lệch giữa tiêu hao thực tế và tiêu hao theo định mức.',
    'Chênh lệch = Thực tế − Định mức; % = Chênh lệch / Định mức',
    'tq-tieu-hao',
    'Dương = dùng nhiều hơn định mức. Chỉ dùng để rà soát, chưa kết luận thất thoát.'
  ),
  use_per_session: kk(
    'Chi phí NVL bình quân cho một buổi dịch vụ đã làm trong kỳ.',
    'Tiêu hao thực tế / Số buổi đã làm'
  ),
  use_over: kk(
    'Số buổi có giá trị tiêu hao thực tế lớn hơn định mức.',
    'Đếm buổi có định mức và Thực tế > Định mức',
    'tq-tieu-hao'
  ),
  use_nobom: kk(
    'Số buổi đã làm nhưng dịch vụ chưa cài định mức NVL (ServiceItems) nên không so sánh được.',
    null,
    null,
    'Định mức tra theo ProdServiceID2 → ProdID → ProdServiceID.'
  ),
  nvl_turn: kk(
    'Số lần NVL "quay vòng" trong một năm nếu giữ tốc độ tiêu hao như kỳ này.',
    'Vòng quay = Giá trị tiêu hao NVL × (365 / số ngày của kỳ) / Giá trị tồn NVL cuối kỳ; Số ngày dùng hết ≈ 365 / Vòng quay'
  ),
  nvl_neg: kk(
    'Số mã NVL có tồn cuối < 0.',
    null,
    null,
    'Thường do tiêu hao trước khi quy đổi từ SP sang NVL. Cần kiểm kê hoặc cân kho.'
  ),
  nvl_stock: kk(
    'Xuất – nhập – tồn từng NVL trong kỳ.',
    'Tồn cuối = Tồn đầu + Nhập − Xuất',
    'tq-ton-kho',
    'Bấm một dòng để xem chi tiết mã.'
  ),
  use_top: kk(
    '10 NVL có giá trị tiêu hao thực tế lớn nhất trong kỳ, so với định mức.',
    'Định mức = Σ buổi × ServiceItems.Qty × PriceBase; Thực tế = Σ SL ServiceItem × PriceBase'
  ),
  use_service: kk(
    'Tiêu hao định mức vs thực tế theo dịch vụ.',
    'Chênh lệch = Thực tế − Định mức',
    'tq-tieu-hao',
    'Dịch vụ = ProdServiceID2 nếu có, ngược lại ProdServiceID.'
  ),
  use_staff: kk(
    'Tiêu hao định mức vs thực tế theo kỹ thuật viên làm buổi.',
    'Buổi nhiều KTV: chia đều giá trị cho từng người; Tỷ lệ = (Thực tế − Định mức) / Định mức',
    'Salary (IsPending = 0) theo OrderServiceID',
    'Chỉ tính buổi có định mức.'
  ),
  use_logs: kk(
    'Từng buổi dịch vụ × NVL: định mức và thực tế xuất.',
    null,
    'tq-tieu-hao',
    'Tối đa 500 dòng mới nhất.'
  ),

  /* --- Dự báo --- */
  fc_customers: kk(
    'Số khách còn buổi dịch vụ đã mua nhưng chưa làm (còn hạn).',
    null,
    'OrderService: IsPending = 0, EndDate > hôm nay, Status rỗng'
  ),
  fc_sessions: kk(
    'Số buổi dịch vụ đã bán chưa làm cần phục vụ.',
    null,
    'OrderService: IsPending = 0, EndDate > hôm nay, Status rỗng',
    'Buổi chưa có định mức không tính vào nhu cầu NVL.'
  ),
  fc_enough: kk(
    'Số mã NVL đủ / thiếu so với nhu cầu của buổi chưa làm.',
    'Đủ khi Tồn NVL + Quy đổi từ SP ≥ Nhu cầu'
  ),
  fc_covered: kk(
    'Phần nhu cầu NVL mà tồn hiện tại đáp ứng được.',
    'Σ MIN(Nhu cầu, Tồn NVL + Quy đổi từ SP) × PriceBase',
    null,
    'Quy đổi từ SP = SL sản phẩm còn tồn × hệ số trong Products.Meta.otherUnit của NVL.'
  ),
  fc_branch: kk(
    'Giá trị cần nhập nếu mỗi cơ sở tự nhập phần thiếu của mình, không điều chuyển giữa cơ sở.',
    'Σ theo cơ sở MAX(0, Nhu cầu cơ sở − Tồn cơ sở) × PriceBase',
    null,
    'So với "Cần nhập bổ sung" để thấy khoản tiết kiệm nhờ điều chuyển.'
  ),
  fc_chart: kk(
    '8 NVL có nhu cầu lớn nhất: nhu cầu, phần tồn đáp ứng và phần cần nhập (triệu đ).'
  ),
  fc_services: kk(
    'Số buổi chưa làm theo dịch vụ (theo định mức áp dụng) và giá trị NVL cần.',
    'Nhu cầu = Buổi × định mức × PriceBase',
    null,
    'Định mức tra theo ProdServiceID2 → ProdID → ProdServiceID.'
  ),
  fc_buy: kk(
    'Danh sách NVL cần mua thêm sau khi trừ tồn, quy đổi từ SP và điều chuyển nội bộ.',
    'SL cần mua = MAX(0, Nhu cầu − Tồn NVL − Quy đổi từ SP)',
    null,
    'Chọn dòng để xuất file CSV.'
  ),

  /* --- Cảnh báo --- */
  neg: kk(
    'Số mã có tồn cuối < 0 và tổng giá trị âm.',
    'Giá trị = |Σ SL tồn âm × PriceBase|',
    null,
    'Không cộng vào giá trị tồn kho. Cần kiểm kê hoặc cân kho.'
  ),
  slow_val: kk(
    'Giá trị các mã còn tồn nhưng không xuất trong số ngày đang chọn.',
    'Σ SL tồn × PriceBase; % = Giá trị tồn lâu / Tổng giá trị tồn'
  ),
  turnover: kk(
    'Vòng quay tồn kho của sản phẩm và NVL, tính theo giá nhập.',
    'Sản phẩm = Giá vốn hàng bán (quy năm) / Tồn SP; NVL = Giá trị tiêu hao (quy năm) / Tồn NVL; Số ngày tồn ≈ 365 / Vòng quay'
  ),
  slow_list: kk(
    'Các mã còn tồn không phát sinh xuất từ số ngày đang chọn, sắp theo giá trị tồn.',
    'Số ngày không xuất = Cuối kỳ − Ngày xuất gần nhất',
    null,
    '"Chưa từng xuất" = có tồn nhưng chưa có dòng xuất nào.'
  ),
  neg_list: kk('Danh sách mã có tồn cuối < 0, sắp theo giá trị âm lớn nhất.'),
  below_list: kk(
    'Danh sách mã có 0 < tồn cuối ≤ tồn tối thiểu.',
    null,
    'Products.StockMinQty',
    'Chỉ tính mã đã cài tồn tối thiểu (> 0).'
  )
}
