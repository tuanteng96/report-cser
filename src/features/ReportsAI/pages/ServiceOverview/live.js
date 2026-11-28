import moment from 'moment'
import { sets } from '../CustomerOverview/query'
import { TIME_SLOTS } from './mock'

/* Dữ liệu buổi dịch vụ thật — API /api/v3/r23/dich-vu/tq-ds-luot (sql/dich-vu-tong-quan/DV_DsLuot.sql)
   Chuẩn hoá về cùng dạng "lượt" mà các tab đang dùng. */
export const SESSIONS_API = 'tq-ds-luot'

export const KIND_LABEL = {
  CARD: 'Thẻ nhiều buổi',
  SINGLE: 'Mua lẻ',
  GIFT: 'Được tặng',
  TRAN: 'Nhận chuyển nhượng',
  BH: 'Bảo hành'
}
export const KINDS = Object.values(KIND_LABEL)

const n = v => Number(v) || 0
const rate = (r, k) => (r[k] === null || r[k] === undefined ? null : n(r[k]))
// Kỳ dài hơn số ngày này: API chỉ trả số đã gom, không trả danh sách từng buổi
export const DETAIL_MAX_DAYS = 31
export const periodDays = (from, to) =>
  moment(to).startOf('day').diff(moment(from).startOf('day'), 'day') + 1

// 1 buổi trong danh sách chi tiết (SET 12) + phụ phí của buổi (SET 13)
function toSession(r, fees) {
  const t = moment(r.BookDate)
  const rev = n(r.BaseRev)
  const cross = n(r.IsCross) === 1
  return {
    id: String(r.ID),
    serviceId: String(r.ServiceID),
    serviceName: r.ServiceName || `Dịch vụ #${r.ServiceID}`,
    customerId: String(r.MemberID),
    customerName: r.MemberName || `Khách #${r.MemberID}`,
    sellStockId: n(r.SellStockID) || n(r.StockID),
    serveStockId: n(r.StockID),
    inServe: n(r.InServe) === 1,
    cross,
    iso: t.format('YYYY-MM-DD'),
    date: t.format('DD/MM/YYYY'),
    start: t.format('HH:mm'),
    expectedDuration: n(r.Mins),
    kind: r.Kind,
    sourceType: KIND_LABEL[r.Kind] || KIND_LABEL.SINGLE,
    // Doanh thu buổi đã gồm phụ phí đi kèm (giống báo cáo tài chính)
    revenue: rev + n(r.FeeSum),
    baseRevenue: rev,
    cost: n(r.Cogs),
    surcharges: fees,
    rating: rate(r, 'Rate'),
    settle: cross ? rev : 0
  }
}

/** Kết quả API tq-ds-luot: số đã gom (luôn có) + danh sách từng buổi (chỉ khi kỳ ≤ 31 ngày) */
export function parseSessions(res, params) {
  const s = sets(res)
  const rows = i => s[i] || []
  const kpi = rows(0)
  const detail = periodDays(params.From, params.To) <= DETAIL_MAX_DAYS
  const feeMap = {}
  rows(12).forEach(f => {
    const k = String(f.MainID)
    ;(feeMap[k] = feeMap[k] || []).push({
      id: String(f.FeeID),
      typeName: f.Title || 'Phụ phí',
      amount: n(f.Rev)
    })
  })
  const t = rows(9)[0] || {}
  const e = rows(10)[0] || {}
  return {
    detail,
    kpi: kpi.find(x => n(x.Cur) === 1) || {},
    prevKpi: kpi.find(x => String(x.Cur) === '0') || null,
    byDay: rows(1).map(x => ({
      iso: moment(x.Date).format('YYYY-MM-DD'),
      n: n(x.N),
      rev: n(x.Rev)
    })),
    services: rows(2).map(x => ({
      id: String(x.ServiceID),
      name: x.ServiceName || `Dịch vụ #${x.ServiceID}`,
      groupId: String(x.GroupID),
      groupName: x.GroupName || 'Chưa phân nhóm',
      std: n(x.StdMins),
      count: n(x.N),
      customers: n(x.Customers),
      revenue: n(x.Rev),
      cost: n(x.Cogs),
      st: n(x.RateSum),
      rt: n(x.RateCnt)
    })),
    stocks: rows(3).map(x => ({
      id: n(x.StockID),
      count: n(x.N),
      customers: n(x.Customers),
      revenue: n(x.Rev),
      surcharge: n(x.FeeSum),
      st: n(x.RateSum),
      rt: n(x.RateCnt),
      cross: n(x.CrossN)
    })),
    dowSlot: rows(4).map(x => ({
      dow: n(x.Dow),
      slotId: (TIME_SLOTS[n(x.Slot) - 1] || TIME_SLOTS[0]).id,
      n: n(x.N),
      mins: n(x.Mins)
    })),
    kinds: rows(5).map(x => ({
      name: KIND_LABEL[x.Kind] || KIND_LABEL.SINGLE,
      kind: x.Kind,
      count: n(x.N),
      revenue: n(x.Rev)
    })),
    feeTypes: rows(6).map(x => ({
      name: x.Title || 'Phụ phí',
      count: n(x.N),
      value: n(x.Rev)
    })),
    crossPairs: rows(7).map(x => ({
      sell: n(x.SellStockID),
      serve: n(x.StockID),
      n: n(x.N),
      settle: n(x.Rev),
      cost: n(x.Cogs)
    })),
    crossMonths: rows(8).map(x => ({
      k: `${x.Y}-${String(x.M).padStart(2, '0')}`,
      label: `T${x.M}/${String(x.Y).slice(2)}`,
      n: n(x.N),
      v: n(x.Rev)
    })),
    crossTotal: {
      total: n(t.Total),
      cross: n(t.CrossN),
      customers: n(t.CrossCustomers)
    },
    expiry: {
      expiredCount: n(e.ExpiredCount),
      expiredValue: n(e.ExpiredValue),
      expiringCount: n(e.ExpiringCount),
      expiringValue: n(e.ExpiringValue)
    },
    sessions: detail
      ? rows(11).map(r => toSession(r, feeMap[String(r.ID)] || []))
      : null
  }
}

/* ===== Nút ⓘ: Mô tả + Công thức (+ nguồn dữ liệu, lưu ý) ===== */
const k = (desc, formula, source, note) => ({ desc, formula, source, note })
const OS =
  'OrderService: Status = done, IsAddFee = 0, IsPending = 0, giờ làm (BookDate) trong kỳ'
const REV = 'Doanh thu buổi = Cost1 / Cost2 / Cost3 theo CostMerthod'
export const INFO = {
  completed_sessions: k(
    'Số buổi dịch vụ đã làm xong trong kỳ tại cơ sở thực hiện đang xem. Không tính phụ phí.',
    'COUNT(buổi) có trạng thái done',
    OS,
    'Khách mới = khách có buổi đầu tiên (ở mọi cơ sở) nằm trong kỳ.'
  ),
  unique_customers: k(
    'Số khách khác nhau có ít nhất 1 buổi dịch vụ đã làm trong kỳ.',
    'COUNT(DISTINCT khách) trên các buổi đã làm; Lượt/khách = Buổi / Khách',
    OS
  ),
  total_duration: k(
    'Tổng giờ phục vụ tính theo thời lượng chuẩn của từng dịch vụ (hệ thống không lưu giờ kết thúc thực tế).',
    'Σ(Thời lượng chuẩn của dịch vụ thực làm) / 60',
    'Products.ServiceMinutes của dịch vụ thực làm (ProdServiceID2 nếu có, ngược lại ProdServiceID)',
    'Dịch vụ chưa cài thời lượng chuẩn được tính 0 phút.'
  ),
  avg_sessions_day: k(
    'Số buổi trung bình mỗi ngày trong kỳ.',
    'Buổi đã làm / Số ngày trong kỳ (kỳ đang chạy tính đến hôm nay)',
    OS
  ),
  recognized_revenue: k(
    'Giá trị các buổi dịch vụ đã làm, cộng phụ phí đi kèm. Không gồm tiền bán thẻ chưa dùng.',
    `Σ(${REV}) + Σ(phụ phí của buổi)`,
    `${OS}; phụ phí qua OrderServiceFee`,
    'Ghi nhận theo ngày làm, không theo ngày bán thẻ.'
  ),
  gross_profit: k(
    'Doanh thu dịch vụ trừ giá vốn vật tư của từng buổi.',
    'Σ(Doanh thu buổi − CostBase); Biên = Lợi nhuận gộp / Doanh thu × 100%',
    OS,
    'Chưa trừ lương, chi phí vận hành cố định.'
  ),
  avg_rating: k(
    'Điểm sao trung bình của các buổi khách đã đánh giá.',
    'Σ(Số sao) / Số buổi có đánh giá; Độ phủ = Buổi có đánh giá / Buổi đã làm',
    'OrderService.Rate (1–5)',
    'Buổi chưa đánh giá không bị tính là 0 sao.'
  ),
  net_surcharges: k(
    'Tổng phụ phí khách mua kèm buổi dịch vụ (ngoài giờ, phòng VIP...). Phụ phí mua và dùng luôn, không có hoàn.',
    'Σ(Doanh thu phụ phí) — phụ phí tính theo ngày và cơ sở của buổi chính',
    'OrderService IsAddFee = 1 gắn với buổi chính qua OrderServiceFee'
  ),
  surcharge_share: k(
    'Phụ phí chiếm bao nhiêu phần trăm doanh thu dịch vụ.',
    'Doanh thu phụ phí / Doanh thu dịch vụ × 100%',
    'OrderService × OrderServiceFee'
  ),
  avg_rev_session: k(
    'Doanh thu trung bình mỗi buổi đã làm.',
    'Doanh thu dịch vụ / Buổi đã làm',
    OS
  ),
  services_used: k(
    'Số dịch vụ có ít nhất 1 buổi đã làm trong kỳ, so với tổng dịch vụ gốc đang có.',
    'COUNT(DISTINCT dịch vụ thực làm) / COUNT(dịch vụ gốc)',
    'OrderService × Products (IsService = 1)'
  ),
  show_up_rate: k(
    'Tỷ lệ lịch đã tới giờ hẹn mà khách có đến.',
    'Lịch "Khách đến" / Lịch đã tới giờ hẹn × 100%',
    'MemberBook'
  ),
  cross_branch_count: k(
    'Số buổi khách mua ở cơ sở này nhưng làm ở cơ sở khác.',
    'COUNT(buổi) có Orders.StockID ≠ OrderService.StockID',
    'OrderService.OrderID → Orders.StockID (cơ sở bán); OrderService.StockID (cơ sở làm)'
  ),
  cross_branch_settlement: k(
    'Tổng giá trị cơ sở bán cần trả cho cơ sở làm cho các buổi liên chi nhánh.',
    `Σ(${REV}) của buổi liên chi nhánh`,
    'OrderService × Orders',
    'Không phải doanh thu mới của chuỗi; khi hợp nhất phải thu = phải trả.'
  ),
  cross_cost: k(
    'Giá vốn vật tư cơ sở làm bỏ ra cho các buổi liên chi nhánh.',
    'Σ(CostBase) của buổi liên chi nhánh',
    'OrderService'
  ),
  chart_trend: k(
    'Số buổi đã làm (cột) và doanh thu dịch vụ (đường) theo ngày / tuần / tháng.',
    'Gom buổi theo ngày làm; Doanh thu = Σ doanh thu buổi + phụ phí',
    OS
  ),
  chart_group: k(
    'Tỷ trọng doanh thu hoặc số buổi theo nhóm dịch vụ.',
    'Giá trị nhóm / Tổng × 100%',
    'Nhóm = Products.Type, tên nhóm = Categories.Title (tên hiện tại)'
  ),
  chart_top: k(
    '10 dịch vụ đứng đầu theo số buổi, doanh thu hoặc đánh giá. Bấm cột để lọc cả trang theo dịch vụ.',
    'Xếp giảm dần theo tiêu chí đang chọn; Đánh giá = Σ sao / buổi có đánh giá',
    OS
  ),
  branch_table: k(
    'Kết quả theo cơ sở thực hiện (nơi khách đến làm).',
    'Gom buổi theo OrderService.StockID; Liên chi nhánh = buổi mua ở cơ sở khác',
    OS
  ),
  group_table: k(
    'Doanh thu, giá vốn, lợi nhuận gộp theo nhóm dịch vụ; bấm nhóm để mở từng dịch vụ.',
    'LN gộp = Doanh thu − Giá vốn (CostBase); Biên = LN gộp / Doanh thu × 100%',
    OS
  ),
  source_use: k(
    'Buổi khách dùng thuộc loại nào.',
    'Bảo hành (IsWarrant = 1) > Được tặng (Meta gift) > Nhận chuyển nhượng (Meta tranby) > Thẻ nhiều buổi (TotalItem > 1) > Mua lẻ; Tỷ lệ = Buổi theo loại / Tổng buổi',
    OS,
    'Mỗi buổi chỉ thuộc 1 loại, xét theo thứ tự trên.'
  ),
  duration_dist: k(
    'Số buổi theo khoảng thời lượng chuẩn của dịch vụ.',
    'Đếm buổi theo khoảng phút của Products.ServiceMinutes',
    'OrderService × Products'
  ),
  heatmap: k(
    'Mật độ buổi đã làm theo thứ trong tuần × khung giờ làm.',
    'Đếm buổi theo (Thứ, Khung giờ của BookDate)',
    OS
  ),
  surcharge_table: k(
    'Từng khoản phụ phí đi kèm buổi dịch vụ trong kỳ.',
    'Số tiền = Cost1 / Cost2 / Cost3 theo CostMerthod của bản ghi phụ phí',
    'OrderServiceFee → OrderService (IsAddFee = 1)'
  ),
  cross_matrix: k(
    'Hàng = cơ sở bán, cột = cơ sở làm. Bấm ô để lọc bảng chi tiết.',
    'Đếm buổi / cộng giá trị đối soát theo (Cơ sở bán, Cơ sở làm)',
    'OrderService × Orders'
  ),
  cross_net: k(
    'Phải thu (làm cho khách mua ở cơ sở khác) và phải trả (khách mua ở mình đi làm nơi khác) theo từng cơ sở.',
    'Số dư ròng = Phải thu − Phải trả; giá trị = doanh thu buổi',
    'OrderService × Orders',
    'Toàn chuỗi: tổng phải thu = tổng phải trả (số dư hợp nhất = 0).'
  )
}

/** Chỉ số tổng hợp từ dòng KPI (SET 1 của tq-ds-luot) */
export function metricsFromKpi(r, days) {
  if (!r) return null
  const div = (a, b) => (b > 0 ? a / b : 0)
  const cnt = n(r.Sessions)
  const revenue = n(r.Rev)
  const cost = n(r.Cogs)
  const mins = n(r.Mins)
  const fee = n(r.FeeSum)
  const feeN = n(r.FeeSessions)
  const rc = n(r.RateCnt)
  return {
    completedCount: cnt,
    uniqueCustomers: n(r.Customers),
    newCustomers: n(r.NewCustomers),
    repeatCustomers: n(r.RepeatCustomers),
    cardCount: n(r.CardN),
    totalActualHours: mins / 60,
    avgDurationMins: div(mins, cnt),
    avgSessionsPerDay: div(cnt, days),
    revenue,
    directCost: cost,
    grossProfit: revenue - cost,
    grossMargin: div(revenue - cost, revenue) * 100,
    avgRevPerSession: div(revenue, cnt),
    validSurcharge: fee,
    sessionsWithSurcharge: feeN,
    surchargeRate: div(feeN, cnt) * 100,
    avgSurchargePerHit: div(fee, feeN),
    ratingCount: rc,
    avgRating: rc ? n(r.RateSum) / rc : null,
    fiveStarRate: div(n(r.R5), rc) * 100,
    lowStarRate: div(n(r.R12), rc) * 100,
    ratedRate: div(rc, cnt) * 100,
    crossCount: n(r.CrossN),
    crossRate: div(n(r.CrossN), cnt) * 100,
    crossValue: n(r.CrossRev),
    crossCost: n(r.CrossCogs),
    totalSettle: n(r.CrossRev)
  }
}

/** Chỉ số đặt lịch (từ API tq-nhan-vien-khach) gộp vào bộ chỉ số chung để tab Tổng quan / AI dùng */
export function bookingOverlay(b) {
  if (!b) return {}
  return {
    hasBooking: true,
    bookedCount: b.booked,
    showUpRate: b.showUpRate,
    noShowRate: b.noShowRate,
    noShowCount: b.noShow,
    cancelOnlyRate: b.cancelRate,
    cancelledCount: b.cancelAll,
    lateCancelCount: b.lateCancel,
    lateCancelRate: b.appCancel ? (b.lateCancel / b.appCancel) * 100 : null,
    onlineRate: b.onlineRate,
    sameDayRate: b.sameDayRate,
    taggedRate: b.taggedRate,
    forgotCount: b.forgot,
    walkInRate: b.noBookRate
  }
}
