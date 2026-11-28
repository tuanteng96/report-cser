import moment from 'moment'

/* Khách hàng / Tổng quan khách hàng — mỗi tab một API độc lập /api/v3/r23/khach-hang/<tên>
   (logic SQL tương ứng: sql/khach-hang-tong-quan/KH_TQ_*.sql) */
export const API = {
  overview: 'tong-quan-2',
  trend: 'xu-huong',
  demographics: 'chan-dung',
  retention: 'giu-chan',
  behavior: 'hanh-vi',
  comparison: 'so-sanh',
  rfm: 'rfm',
  app: 'app',
  list: 'danh-sach-2'
}

// API cần cho từng tab (Insights tổng hợp từ nhiều API)
export const TAB_APIS = {
  overview: ['overview', 'trend'],
  demographics: ['demographics'],
  retention: ['retention'],
  behavior: ['behavior'],
  comparison: ['comparison'],
  rfm: ['rfm'],
  app: ['app'],
  insights: ['overview', 'retention', 'behavior', 'comparison', 'app']
}

/** Thông báo lỗi dễ hiểu: server trả "Khong_ton_tai" khi chưa tạo dQuery tên đó */
export const apiErrorText = (error, name) => {
  const s = typeof error === 'string' ? error : error?.message || ''
  if (/khong_ton_tai/i.test(s))
    return `Chưa có API /api/v3/r23/khach-hang/${name} trên server.`
  return s || 'Không tải được dữ liệu'
}

const uniq = arr => arr.filter((x, i) => arr.indexOf(x) === i)
const toIdList = ids =>
  uniq(
    (Array.isArray(ids) ? ids : String(ids ?? '').split(','))
      .map(x => String(x ?? '').trim())
      .filter(x => /^\d+$/.test(x) && Number(x) > 0)
  )

/** Body chung: cơ sở đã chọn, trống = mọi cơ sở được xem (không bao giờ gửi '' = mọi cơ sở). */
export const buildParams = (
  { StockID, DateStart, DateEnd },
  visibleStockIds,
  allStocks = false // được xem mọi cơ sở + chọn "Tất cả cơ sở" -> gửi '' = toàn hệ thống
) => {
  const picked = toIdList(StockID ? [StockID] : [])
  return {
    StockIDs: picked.length
      ? picked.join(',')
      : allStocks
      ? ''
      : toIdList(visibleStockIds).join(','),
    From: moment(DateStart || new Date()).format('YYYY-MM-DD'),
    To: moment(DateEnd || DateStart || new Date()).format('YYYY-MM-DD')
  }
}

const n = v => Number(v) || 0
// Các bảng kết quả: chấp nhận { data: [[...], ...] } hoặc { result: [[...]] } / { result: { data } }
export const sets = res => {
  const c = [res?.data, res?.result?.data, res?.result, res?.data?.data].find(
    Array.isArray
  )
  if (!c) return []
  // SQL chỉ có 1 câu SELECT: server trả thẳng mảng dòng [{...}] -> bọc thành [[{...}]]
  return c.length && !Array.isArray(c[0]) ? [c] : c
}
const first = (res, i = 0) => sets(res)[i]?.[0] || {}

/** % thay đổi so với kỳ trước; undefined nếu kỳ trước = 0 */
export const trendOf = (cur, prev) =>
  n(prev) ? ((n(cur) - n(prev)) / Math.abs(n(prev))) * 100 : undefined
export const ratio = (a, b) => (n(b) ? n(a) / n(b) : 0)

/* ===== Định dạng ===== */
export const fmtNum = v =>
  new Intl.NumberFormat('vi-VN').format(Math.round(n(v)))
export const fmtVND = v => fmtNum(v)
export const fmtMoney = v => {
  const x = n(v)
  const a = Math.abs(x)
  if (a >= 1e9) return `${+(x / 1e9).toFixed(2)} Tỷ`
  if (a >= 1e6) return `${+(x / 1e6).toFixed(1)} Tr`
  return fmtNum(x)
}
export const fmtPct = (v, d = 1) =>
  `${(+n(v).toFixed(d)).toLocaleString('vi-VN')}%`
export const fmtDec = (v, d = 1) => (+n(v).toFixed(d)).toLocaleString('vi-VN')
export const vnDate = s => (s ? moment(s).format('DD/MM/YYYY') : '')
export const monthLabel = ym => {
  const [y, m] = String(ym).split('-')
  return `T${Number(m)}/${String(y).slice(2)}`
}

/* ===== Tách dữ liệu từng API ===== */
export const parseOverview = res => {
  const r = first(res)
  const months = r.Days ? r.Days / 30 : 1
  return {
    ...r,
    retention: ratio(r.Retained, r.ActivePrev) * 100,
    retentionPrev: ratio(r.RetainedPrev, r.ActivePP) * 100,
    arpu: ratio(r.Revenue, r.Buyers),
    arpuPrev: ratio(r.RevenuePrev, r.BuyersPrev),
    aov: ratio(r.Revenue, r.OrderCount),
    aovPrev: ratio(r.RevenuePrev, r.OrderCountPrev),
    visitFreq: ratio(r.Visits, r.Active),
    visitFreqPrev: ratio(r.VisitsPrev, r.ActivePrev),
    months
  }
}

export const parseTrend = res => ({
  months: (sets(res)[0] || []).map(m => ({
    month: m.Month,
    label: monthLabel(m.Month),
    newCustomers: n(m.NewCustomers),
    activeCustomers: n(m.ActiveCustomers),
    returningCustomers: Math.max(0, n(m.ActiveCustomers) - n(m.NewCustomers)),
    revenue: n(m.Revenue)
  })),
  sources: (sets(res)[1] || []).map(s => ({ name: s.Name, value: n(s.Value) }))
})

const AGE_ORDER = ['<18', '18-24', '25-34', '35-44', '45+', 'Chưa nhập']
export const parseDemographics = res => {
  const rows = sets(res)[0] || []
  const dim = key =>
    rows
      .filter(r => r.Dim === key)
      .map(r => ({ name: r.Name, value: n(r.Value) }))
      .sort((a, b) =>
        key === 'AGE'
          ? AGE_ORDER.indexOf(a.name) - AGE_ORDER.indexOf(b.name)
          : b.value - a.value
      )
  const tiers = (sets(res)[1] || []).map(t => ({
    name: t.Name,
    customers: n(t.Customers),
    revenue: n(t.Revenue),
    orders: n(t.Orders),
    buyers: n(t.Buyers)
  }))
  const totalC = tiers.reduce((s, t) => s + t.customers, 0)
  const totalR = tiers.reduce((s, t) => s + t.revenue, 0)
  return {
    gender: dim('GENDER'),
    age: dim('AGE'),
    tier: dim('TIER'),
    job: dim('JOB'),
    source: dim('SOURCE'),
    tiers: tiers.map(t => ({
      ...t,
      customerShare: ratio(t.customers, totalC) * 100,
      revenueShare: ratio(t.revenue, totalR) * 100,
      aov: ratio(t.revenue, t.orders),
      freq: ratio(t.orders, t.buyers)
    }))
  }
}

export const parseRetention = res => {
  const r = sets(res)
  const rates = {}
  ;(r[0] || []).forEach(x => {
    rates[x.Days] = {
      cohort: n(x.Cohort),
      returned: n(x.Returned),
      rate: ratio(x.Returned, x.Cohort) * 100
    }
  })
  // cohort: K = -1 là quy mô; K = 0..5 số khách có hoạt động ở tháng thứ K
  const byMonth = {}
  ;(r[1] || []).forEach(x => {
    const m = (byMonth[x.Month] = byMonth[x.Month] || { size: 0, counts: [] })
    if (x.K < 0) m.size = n(x.N)
    else if (x.K <= 5) m.counts[x.K] = n(x.N)
  })
  const cohort = Object.keys(byMonth)
    .sort()
    .map(month => {
      const { size, counts } = byMonth[month]
      const ages = moment().diff(moment(month + '-01'), 'months')
      return {
        month,
        label: monthLabel(month),
        size,
        r: [0, 1, 2, 3, 4, 5].map(k =>
          k > ages
            ? null
            : { k, n: counts[k] || 0, pct: ratio(counts[k] || 0, size) * 100 }
        )
      }
    })
  return { rates, cohort, cards: r[2]?.[0] || {} }
}

export const parseBehavior = res => {
  const r = sets(res)
  const k = r[0]?.[0] || {}
  const grp = (rows, map) =>
    Object.entries(map).map(([key, name]) => ({
      key,
      name,
      value: n((rows || []).find(x => String(x.Grp ?? x.Bucket) === key)?.Value)
    }))
  return {
    ...k,
    avgTx: ratio(k.OrderCount, k.Buyers),
    avgTxPrev: ratio(k.OrderCountPrev, k.BuyersPrev),
    crossRate: ratio(k.CrossSell, k.Buyers) * 100,
    returningSplit: grp(r[1], {
      1: 'Chỉ trừ thẻ / dùng DV cũ',
      2: 'Chỉ mua mới',
      3: 'Cả trừ thẻ & mua mới'
    }),
    mix: grp(r[2], {
      SVC: 'Chỉ dịch vụ / thẻ',
      PROD: 'Chỉ sản phẩm',
      BOTH: 'Cả dịch vụ & sản phẩm'
    }),
    spend: grp(r[3], {
      1: '< 1 Tr',
      2: '1 - 3 Tr',
      3: '3 - 5 Tr',
      4: '5 - 10 Tr',
      5: '> 10 Tr'
    })
  }
}

export const parseComparison = (res, stockName) =>
  (sets(res)[0] || []).map(s => ({
    id: s.StockID,
    name: stockName(s.StockID),
    active: n(s.Active),
    newCount: n(s.NewCount),
    returning: Math.max(0, n(s.Active) - n(s.NewCount)),
    revenue: n(s.Revenue),
    orders: n(s.Orders),
    aov: ratio(s.Revenue, s.Orders),
    retention: ratio(s.Retained, s.ActivePrev) * 100,
    activePrev: n(s.ActivePrev),
    totalUnique: n(s.TotalUnique),
    appRate: ratio(s.AppUsers, s.TotalUnique) * 100
  }))

export const RFM_SEGMENTS = [
  {
    key: 'CHAMPIONS',
    name: 'Khách VIP (Champions)',
    action: 'Tri ân, ưu đãi độc quyền, mời giới thiệu bạn bè',
    tone: 'amber'
  },
  {
    key: 'LOYAL',
    name: 'Khách trung thành',
    action: 'Bán thêm liệu trình / sản phẩm đi kèm',
    tone: 'blue'
  },
  {
    key: 'POTENTIAL',
    name: 'Tiềm năng',
    action: 'Mời lên hạng thành viên, tặng buổi trải nghiệm',
    tone: 'green'
  },
  {
    key: 'NEW',
    name: 'Khách mới',
    action: 'Chăm sóc sau buổi đầu, ưu đãi lần 2',
    tone: 'cyan'
  },
  {
    key: 'AT_RISK',
    name: 'Có nguy cơ mất',
    action: 'Gọi điện / SMS tặng voucher quay lại',
    tone: 'rose'
  },
  {
    key: 'HIBERNATING',
    name: 'Ngủ đông',
    action: 'Ưu đãi kích hoạt lại, nhắc thẻ còn buổi',
    tone: 'slate'
  }
]

export const parseRfm = res => {
  const rows = sets(res)[0] || []
  const total = rows.reduce((s, r) => s + n(r.Count), 0)
  return RFM_SEGMENTS.map(seg => {
    const r = rows.find(x => x.Seg === seg.key) || {}
    return {
      ...seg,
      count: n(r.Count),
      pct: ratio(r.Count, total) * 100,
      revenue: n(r.Revenue),
      spend: n(r.AvgSpend),
      freq: n(r.AvgFreq),
      recency: n(r.AvgRecency)
    }
  })
}

export const parseApp = res => {
  const r = sets(res)
  const k = r[0]?.[0] || {}
  return {
    ...k,
    installRate: ratio(k.AppUsers, k.TotalUnique) * 100,
    installRatePrev: ratio(k.AppUsersPrev, k.TotalPrev) * 100,
    tiers: (r[1] || []).map(t => ({
      dir: t.Dir,
      title: t.Title,
      point: n(t.Point),
      cur: n(t.Cur),
      prev: n(t.Prev)
    }))
  }
}

export const parseList = res => {
  const s = first(res)
  return {
    total: n(s.TotalRows),
    pageCount: Math.ceil(n(s.TotalPages)),
    sumV: n(s.SumV),
    rows: sets(res)[1] || []
  }
}

/* ===== Insights: gợi ý tự động từ số liệu đã tải ===== */
export const buildInsights = ({
  overview,
  retention,
  behavior,
  comparison,
  app
}) => {
  const out = []
  const o = overview
  if (o) {
    const tNew = trendOf(o.NewCount, o.NewPrev)
    if (tNew !== undefined)
      out.push(
        tNew >= 0
          ? {
              tone: 'green',
              icon: 'fa-arrow-trend-up',
              title: `Khách mới tăng ${fmtPct(tNew)} so với kỳ trước`,
              desc: `${fmtNum(
                o.NewCount
              )} khách có đơn đầu tiên trong kỳ (kỳ trước ${fmtNum(
                o.NewPrev
              )}).`,
              action:
                'Duy trì kênh thu hút đang hiệu quả; chăm sóc sau buổi đầu để tăng tỷ lệ quay lại.',
              list: { key: 'NEW', title: 'Khách mới trong kỳ' }
            }
          : {
              tone: 'rose',
              icon: 'fa-arrow-trend-down',
              title: `Khách mới giảm ${fmtPct(-tNew)} so với kỳ trước`,
              desc: `${fmtNum(o.NewCount)} khách mới (kỳ trước ${fmtNum(
                o.NewPrev
              )}).`,
              action:
                'Rà soát ngân sách quảng cáo & chương trình giới thiệu bạn bè.',
              list: { key: 'NEW', title: 'Khách mới trong kỳ' }
            }
      )
    if (o.Churn > 0)
      out.push({
        tone: 'rose',
        icon: 'fa-user-clock',
        title: `${fmtNum(o.Churn)} khách có nguy cơ rời bỏ`,
        desc: 'Đã 60–180 ngày không mua hàng, làm dịch vụ hay check-in.',
        action:
          'Chiến dịch SMS/Zalo tặng voucher quay lại, ưu tiên khách còn thẻ.',
        list: { key: 'CHURN', title: 'Khách nguy cơ rời bỏ' }
      })
  }
  if (retention?.cards?.ForgottenCards > 0)
    out.push({
      tone: 'amber',
      icon: 'fa-battery-quarter',
      title: `${fmtNum(
        retention.cards.ForgottenCards
      )} khách bỏ quên thẻ (${fmtMoney(retention.cards.ForgottenCardsValue)})`,
      desc: 'Còn buổi dịch vụ / thẻ tiền nhưng hơn 60 ngày chưa quay lại.',
      action:
        'Nhắc lịch, đặt hẹn chủ động — đây là doanh thu đã thu tiền cần phục vụ.',
      list: { key: 'FORGOT', title: 'Khách bỏ quên thẻ' }
    })
  if (behavior?.Buyers) {
    const svcOnly = ratio(behavior.ServiceOnlyNoProduct, behavior.Buyers) * 100
    out.push({
      tone: 'indigo',
      icon: 'fa-bag-shopping',
      title: `${fmtPct(svcOnly)} khách mua trong kỳ chưa từng mua sản phẩm`,
      desc: `${fmtNum(behavior.ServiceOnlyNoProduct)} / ${fmtNum(
        behavior.Buyers
      )} khách chỉ dùng dịch vụ.`,
      action:
        'Tư vấn sản phẩm chăm sóc tại nhà sau liệu trình; thưởng hoa hồng bán lẻ.',
      list: { key: 'SVC_ONLY', title: 'Khách chỉ dùng dịch vụ' }
    })
  }
  if (comparison?.length > 1) {
    const best = [...comparison].sort((a, b) => b.revenue - a.revenue)[0]
    // chỉ xét cơ sở đủ lớn (>= 20 khách kỳ trước) để tỷ lệ có ý nghĩa
    const withPrev = comparison.filter(s => s.activePrev >= 20)
    const worst = withPrev.sort((a, b) => a.retention - b.retention)[0]
    out.push({
      tone: 'green',
      icon: 'fa-trophy',
      title: `${best.name} dẫn đầu doanh số (${fmtMoney(best.revenue)})`,
      desc: `${fmtNum(best.active)} khách hoạt động, AOV ${fmtMoney(
        best.aov
      )}.`,
      action: 'Chia sẻ cách làm của cơ sở này cho các cơ sở khác.',
      list: {
        key: 'STOCK',
        sub: `${best.id}|ACTIVE`,
        title: `Khách hoạt động — ${best.name}`
      }
    })
    if (worst && worst.id !== best.id)
      out.push({
        tone: 'rose',
        icon: 'fa-store-slash',
        title: `${worst.name} giữ chân thấp nhất (${fmtPct(worst.retention)})`,
        desc: 'Tỷ lệ khách kỳ trước quay lại trong kỳ này thấp nhất hệ thống.',
        action: 'Kiểm tra chất lượng dịch vụ, lịch nhắc tái khám tại cơ sở.',
        list: {
          key: 'STOCK',
          sub: `${worst.id}|RETAINED`,
          title: `Khách quay lại — ${worst.name}`
        }
      })
  }
  if (app?.TotalUnique) {
    const rate = ratio(app.AppBookers, o?.Active || 0) * 100
    out.push({
      tone: 'blue',
      icon: 'fa-mobile-screen',
      title: `${fmtPct(app.installRate)} khách đã cài App, ${fmtNum(
        app.AppBookings
      )} lịch tự đặt trong kỳ`,
      desc: o?.Active
        ? `Khách tự đặt lịch chiếm ${fmtPct(rate)} khách hoạt động.`
        : '',
      action: 'Tặng điểm / ưu đãi cho lịch đặt trên App để giảm tải lễ tân.',
      list: { key: 'APP_BOOK', title: 'Khách tự đặt lịch trên App' }
    })
  }
  return out
}
