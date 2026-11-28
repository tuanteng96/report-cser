import { sets } from '../CustomerOverview/query'

/* Tab "Phân tích đặt lịch" — API /api/v3/r23/dich-vu/tq-nhan-vien-khach (sql/dich-vu-tong-quan/DV_NhanVienKhach.sql)
   Danh mục bộ lọc — API /dich-vu/tq-danh-muc (DV_DanhMuc.sql) */
export const BOOKING_API = 'tq-nhan-vien-khach'
export const CATALOG_API = 'tq-danh-muc'

const n = v => Number(v) || 0
const rate = (a, b) => (n(b) ? (n(a) / n(b)) * 100 : 0)

/** Chỉ số 1 kỳ từ dòng KPI (SET 1) */
export function bookingMetrics(r) {
  if (!r) return null
  const booked = n(r.Booked)
  const cancelAll = n(r.Cancel) + n(r.AppCancel)
  // Lịch đã tới giờ hẹn = bỏ lịch còn chờ / đã xác nhận chưa tới giờ
  const due = booked - n(r.Pending) - n(r.Confirmed)
  return {
    booked,
    due,
    came: n(r.Came),
    noShow: n(r.NoShow),
    cancel: n(r.Cancel),
    appCancel: n(r.AppCancel),
    cancelAll,
    lateCancel: n(r.LateCancel),
    forgot: n(r.Forgot),
    pending: n(r.Pending),
    openPast: n(r.OpenPast),
    confirmed: n(r.Confirmed),
    online: n(r.Online),
    guestBooked: n(r.GuestBooked),
    tagged: n(r.Tagged),
    atHome: n(r.AtHome),
    guests: n(r.Guests),
    sessions: n(r.Sessions),
    linked: n(r.LinkedSessions),
    noBook: n(r.NoBookSessions),
    revenue: n(r.Revenue),
    linkedRevenue: n(r.LinkedRevenue),
    showUpRate: rate(r.Came, due),
    noShowRate: rate(r.NoShow, due),
    cancelRate: rate(cancelAll, booked),
    onlineRate: rate(r.Online, booked),
    taggedRate: rate(r.Tagged, booked),
    sameDayRate: rate(r.SameDay, booked),
    avgLead: booked ? n(r.LeadDaysSum) / booked : 0,
    guestsPerBook: booked ? n(r.Guests) / booked : 0,
    noBookRate: rate(r.NoBookSessions, r.Sessions)
  }
}

export function parseBooking(res) {
  const s = sets(res)
  const kpi = s[0] || []
  const cur = kpi.find(x => n(x.Cur) === 1) || kpi[0]
  const prev = kpi.find(x => String(x.Cur) === '0')
  const tagRows = (s[2] || []).map(x => ({
    name: x.Tag || '',
    booked: n(x.Booked),
    came: n(x.Came),
    cancel: n(x.Cancel),
    noShow: n(x.NoShow),
    lead: n(x.Booked) ? n(x.LeadDaysSum) / n(x.Booked) : 0,
    revenue: n(x.Revenue)
  }))
  // Tag cấu hình chưa có lịch nào -> vẫn hiện với 0
  ;(s[5] || []).forEach(x => {
    const t = String(x.Tag || '').trim()
    if (t && !tagRows.some(r => r.name === t))
      tagRows.push({
        name: t,
        booked: 0,
        came: 0,
        cancel: 0,
        noShow: 0,
        lead: 0,
        revenue: 0
      })
  })
  return {
    m: bookingMetrics(cur),
    prev:
      prev && n(prev.Booked) + n(prev.Sessions) ? bookingMetrics(prev) : null,
    trend: (s[1] || []).map(x => ({
      date: String(x.Date || '').slice(0, 10),
      booked: n(x.Booked),
      came: n(x.Came),
      cancel: n(x.Cancel),
      noShow: n(x.NoShow),
      open: n(x.Unresolved)
    })),
    tags: tagRows,
    lead: (s[3] || []).map(x => ({
      label: x.Bucket,
      booked: n(x.Booked),
      noShow: n(x.NoShow),
      cancel: n(x.Cancel)
    })),
    services: (s[4] || []).map(x => ({
      id: x.ServiceID,
      name: x.ServiceName || `Dịch vụ #${x.ServiceID}`,
      groupId: x.GroupID,
      group: x.GroupName || '',
      booked: n(x.Booked),
      came: n(x.Came),
      cancel: n(x.Cancel),
      noShow: n(x.NoShow),
      lead: n(x.Booked) ? n(x.LeadDaysSum) / n(x.Booked) : 0,
      sessions: n(x.Sessions),
      noBook: n(x.NoBookSessions)
    }))
  }
}

export function parseCatalog(res) {
  const s = sets(res)
  const groups = (s[0] || []).map(g => ({
    value: String(g.GroupID),
    label: g.GroupName || `Nhóm #${g.GroupID}`
  }))
  const services = (s[1] || []).map(x => ({
    value: String(x.ServiceID),
    label: x.ServiceName || `Dịch vụ #${x.ServiceID}`,
    group: String(x.GroupID)
  }))
  return groups.length || services.length ? { groups, services } : null
}

/* ===== Nút ⓘ: Mô tả + Công thức (+ nguồn, lưu ý) ===== */
const k = (desc, formula, source, note) => ({ desc, formula, source, note })
const SRC = 'MemberBook (lịch hẹn), lọc theo giờ hẹn trong kỳ'
export const INFO_BK = {
  booked: k(
    'Số lịch hẹn có giờ hẹn nằm trong kỳ. Không tính lịch "Tự động đặt lịch" (lịch dự kiến buổi sau khách chưa xác nhận).',
    'COUNT(lịch) có BookDate trong kỳ − lịch tự động',
    SRC,
    'Lịch nhiều khách vẫn tính 1 lịch. Dòng phụ: số buổi dịch vụ khách đến làm mà không có lịch hẹn.'
  ),
  show_up: k(
    'Tỷ lệ lịch đã tới giờ hẹn mà khách có đến.',
    'Lịch "Khách đến" / (Lịch đặt − lịch chờ xác nhận chưa tới giờ − lịch đã xác nhận chưa tới giờ) × 100%',
    SRC,
    'Lịch đã qua giờ nhưng lễ tân chưa cập nhật kết quả vẫn nằm trong mẫu số → cập nhật trạng thái đầy đủ để số liệu chính xác.'
  ),
  no_show: k(
    'Tỷ lệ lịch khách không đến và không báo trước.',
    'Lịch "Khách không đến" / Lịch đã tới giờ hẹn × 100%',
    SRC,
    'Lịch không đến làm mất giường và nhân viên đã giữ chỗ.'
  ),
  cancel: k(
    'Tỷ lệ lịch bị hủy: khách báo hủy với lễ tân hoặc tự hủy trên app.',
    '(Lịch "Từ chối" + lịch có ngày hủy từ app) / Lịch đặt × 100%',
    SRC,
    'Hủy sát giờ = khách hủy trên app trước giờ hẹn dưới 2 tiếng.'
  ),
  lead: k(
    'Khách đặt lịch trước giờ hẹn bao nhiêu ngày (bình quân).',
    'Σ(Ngày hẹn − Ngày tạo lịch) / Lịch đặt',
    SRC,
    'Đặt trong ngày = lịch tạo cùng ngày với ngày hẹn. Tỷ lệ cao → khó chuẩn bị giường và nhân sự.'
  ),
  online: k(
    'Tỷ lệ lịch khách tự đặt trên app / web, không qua nhân viên.',
    'Lịch có người tạo = khách (UserID = 0) / Lịch đặt × 100%',
    SRC,
    'Quên xác nhận = lịch online vẫn "Chưa xác nhận" khi đã qua giờ hẹn.'
  ),
  trend: k(
    'Kết quả lịch hẹn theo ngày / tuần / tháng của giờ hẹn.',
    'Đếm lịch theo trạng thái; Tỷ lệ đến = Đến / (Đến + Hủy + Không đến + Chưa cập nhật) × 100%',
    SRC,
    'Chưa cập nhật = lịch đã qua giờ hẹn nhưng vẫn "Chưa xác nhận" hoặc "Đã xác nhận".'
  ),
  funnel: k(
    'Đường đi của lịch hẹn: từ lúc đặt tới khi khách đến và buổi dịch vụ được ghi nhận.',
    'Lịch đặt → Đã tới giờ hẹn → Khách đến → Buổi DV gắn với lịch (OrderService done, cùng khách, cùng ngày)',
    'MemberBook × OrderService',
    'Buổi gắn với lịch: lịch đầu ngày nhận buổi từ 0h; lịch sau nhận buổi từ 30 phút trước giờ hẹn. Buổi không gắn được = đến không đặt lịch.'
  ),
  tag: k(
    'Kết quả lịch hẹn theo tag gắn khi đặt lịch (VIP, khách mới...).',
    'Nhóm lịch theo tag trong ghi chú đặt lịch; Doanh thu = Σ doanh thu buổi DV gắn với lịch',
    'MemberBook.Desc (Tags) × OrderService; danh sách tag: Configs ArticleRel',
    '1 lịch có thể gắn nhiều tag nên tổng các dòng có thể lớn hơn tổng lịch.'
  ),
  lead_chart: k(
    'Số lịch theo khoảng thời gian khách đặt trước, kèm tỷ lệ không đến của từng khoảng.',
    'Nhóm theo (Ngày hẹn − Ngày tạo lịch); Không đến = lịch không đến / lịch trong nhóm × 100%',
    SRC
  ),
  service: k(
    'Kết quả đặt lịch theo từng dịch vụ khách chọn khi đặt, và tỷ lệ buổi làm không qua đặt lịch.',
    'Đến = lịch đến / lịch có DV; Hủy + không đến = (hủy + không đến) / lịch có DV; Không đặt lịch = buổi DV không gắn lịch / buổi DV done',
    'MemberBook.RootIDs × OrderService (DV thực làm = ProdServiceID2 nếu có, ngược lại ProdServiceID)',
    'Lịch nhiều dịch vụ được tính cho từng dịch vụ.'
  )
}
