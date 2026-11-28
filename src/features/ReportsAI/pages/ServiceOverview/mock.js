// Dữ liệu DEMO cho giao diện Tổng quan dịch vụ — sẽ thay bằng API (sql/dich-vu-tong-quan) khi có mô tả database
// Sinh lượt dịch vụ cố định (seeded) theo từng tháng bất kỳ; cơ sở bán / cơ sở làm là "ô" 0..3,
// trang sẽ gán ô -> cơ sở thật của tài khoản.
import {
  money,
  num,
  short,
  pct,
  dec,
  delta,
  axisM,
  periodMonths,
  prevMonths,
  periodLabel,
  prevLabel
} from '../StaffOverview/mock'

export {
  money,
  num,
  short,
  pct,
  dec,
  delta,
  axisM,
  periodMonths,
  prevMonths,
  periodLabel,
  prevLabel
}

export const stars = r => (r === null || r === undefined ? '—' : `${dec(r)} ★`)
export const mins = v => `${Math.round(v || 0)}p`

function seeded(seed) {
  let a = seed
  return () => {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ===== Danh mục ===== */
export const SLOT_COUNT = 4 // số "ô cơ sở" của dữ liệu demo
export const ROOMS = [10, 8, 12, 7] // số phòng mỗi ô cơ sở
export const OPEN_HOURS = 12 // giờ mở cửa / ngày

export const GROUPS = [
  { id: 'G1', name: 'Chăm sóc da mặt' },
  { id: 'G2', name: 'Công nghệ cao (Hifu/Laser)' },
  { id: 'G3', name: 'Massage & Thư giãn' },
  { id: 'G4', name: 'Triệt lông công nghệ' },
  { id: 'G5', name: 'Peel & Tái tạo da' },
  { id: 'G6', name: 'Gội đầu dưỡng sinh' },
  { id: 'G7', name: 'Giảm béo & Tạo dáng' },
  { id: 'G8', name: 'Chăm sóc mẹ & bầu' }
]

// [mã, nhóm, tên, phút, giá, cost, chỉ số, giá nội bộ]
const SV = [
  ['DV01', 'G1', 'Hydrafacial chuyên sâu 7 bước', 75, 850, 220, 2.0, 520],
  ['DV02', 'G1', 'Cấy tinh chất HA căng bóng', 60, 950, 280, 2.2, 600],
  ['DV03', 'G1', 'Chăm sóc da mụn chuẩn y khoa', 75, 650, 160, 1.8, 410],
  ['DV04', 'G1', 'Thải độc chì & oxy tươi', 60, 520, 120, 1.4, 320],
  ['DV05', 'G2', 'Nâng cơ trẻ hóa Hifu 4D toàn mặt', 90, 3200, 850, 3.5, 2050],
  ['DV06', 'G2', 'Laser Pico trị nám tàn nhang', 45, 1850, 480, 2.8, 1200],
  ['DV07', 'G2', 'Thermage FLX vùng mắt', 60, 2400, 690, 3.0, 1550],
  ['DV08', 'G2', 'RF nâng cơ định hình V-line', 60, 1450, 340, 2.4, 920],
  ['DV09', 'G3', 'Massage body đá nóng 90 phút', 90, 580, 110, 1.8, 380],
  ['DV10', 'G3', 'Massage cổ vai gáy trị liệu', 45, 380, 75, 1.3, 240],
  ['DV11', 'G3', 'Massage tinh dầu Aroma thư giãn', 60, 450, 90, 1.5, 290],
  ['DV12', 'G3', 'Bấm huyệt chân & ngâm thảo dược', 45, 320, 60, 1.1, 210],
  ['DV13', 'G4', 'Triệt lông Diode Laser toàn thân', 90, 1200, 260, 2.3, 760],
  ['DV14', 'G4', 'Triệt lông nách lạnh không đau', 20, 220, 45, 0.7, 140],
  ['DV15', 'G4', 'Triệt lông tay chân Diode', 45, 550, 115, 1.4, 350],
  ['DV16', 'G4', 'Triệt lông Bikini tạo hình', 30, 480, 95, 1.2, 310],
  ['DV17', 'G5', 'Peel da sinh học tảo biển', 60, 1100, 340, 2.1, 700],
  ['DV18', 'G5', 'Peel Retinol trẻ hóa bề mặt', 45, 980, 310, 1.9, 630],
  ['DV19', 'G5', 'Phi kim tế bào gốc phục hồi', 75, 1350, 420, 2.4, 880],
  ['DV20', 'G5', 'Peel lưng trị thâm mụn', 60, 890, 240, 1.8, 560],
  ['DV21', 'G6', 'Gội đầu dưỡng sinh Trung Hoa 60p', 60, 290, 55, 1.1, 190],
  ['DV22', 'G6', 'Gội đầu thảo dược & đắp mắt ngải', 45, 240, 45, 1.0, 155],
  ['DV23', 'G6', 'Gội dưỡng sinh VIP 90p + cổ vai', 90, 490, 95, 1.7, 320],
  ['DV24', 'G7', 'Giảm béo công nghệ Cavitation', 75, 1400, 360, 2.3, 890],
  ['DV25', 'G7', 'Đả thông kinh lạc giảm mỡ bụng', 60, 780, 150, 1.7, 490],
  ['DV26', 'G7', 'Quấn nóng định hình vòng eo', 60, 620, 130, 1.4, 390],
  ['DV27', 'G7', 'Combo điêu khắc body 125 phút', 125, 1950, 480, 3.1, 1250],
  ['DV28', 'G8', 'Massage bầu thư giãn giảm phù nề', 75, 540, 95, 1.7, 350],
  ['DV29', 'G8', 'Chăm sóc phục hồi sau sinh', 90, 750, 165, 2.0, 480],
  ['DV30', 'G8', 'Xông hơi thảo dược hậu sản', 45, 390, 80, 1.2, 250]
]
export const SERVICES = SV.map(
  ([id, groupId, name, duration, price, cost, index, internal]) => ({
    id,
    groupId,
    name,
    duration,
    price: price * 1000,
    cost: cost * 1000,
    index,
    internalPrice: internal * 1000
  })
)

const STAFF_NAMES = [
  'Nguyễn Minh Anh',
  'Trần Thảo Vy',
  'Lê Hoàng Yến',
  'Phạm Quỳnh Chi',
  'Vũ Thu Hà',
  'Đỗ Khánh Linh',
  'Hoàng Mai Anh',
  'Nguyễn Ngọc Trâm',
  'Huỳnh Bảo Ngọc',
  'Bùi Thanh Trúc',
  'Đặng Phương Anh',
  'Phan Mỹ Duyên',
  'Ngô Gia Hân',
  'Lý Tú Anh',
  'Trương Kim Ngân',
  'Dương Hải Yến',
  'Cao Thùy Linh',
  'Đinh Thanh Thảo',
  'Võ Minh Thư',
  'Tạ Hồng Nhung',
  'Chu Bảo Trân',
  'Lương Ánh Nguyệt',
  'Mai Tuyết Nhi',
  'Tô Khánh Vân',
  'Hồ Phương Linh'
]
export const STAFF = STAFF_NAMES.map((name, i) => ({
  id: `NV${String(i + 1).padStart(2, '0')}`,
  name,
  slot: i % SLOT_COUNT,
  level: i % 3 === 0 ? 'KTV cao cấp' : 'KTV chuyên nghiệp',
  skill: i % 3 === 0 ? 1.15 : 1
}))

const FN = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Ngô', 'Phan', 'Lý'] // prettier-ignore
const MN = ['Thị', 'Minh', 'Thu', 'Ngọc', 'Phương', 'Thanh', 'Bảo', 'Hồng', 'Khánh', 'Thùy'] // prettier-ignore
const LN = ['Lan', 'Hương', 'Trang', 'Linh', 'Thư', 'Châu', 'Dương', 'Thảo', 'Nhung', 'Tâm', 'Huyền', 'Diệp', 'Anh', 'Vy', 'My'] // prettier-ignore
export const CUSTOMERS = Array.from({ length: 500 }, (_, i) => ({
  id: `KH${String(i + 1).padStart(4, '0')}`,
  name: `${FN[i % FN.length]} ${MN[Math.floor(i / 7) % MN.length]} ${
    LN[Math.floor(i / 3) % LN.length]
  }`,
  // tháng lần đầu đến (chỉ số tháng tuyệt đối) — dùng tách khách mới / quay lại
  firstIdx: 2024 * 12 + ((i * 7) % 36)
}))

export const SOURCES = [
  'Liệu trình/Gói',
  'Thẻ tiền',
  'Mua lẻ',
  'Ví điện tử',
  'Ưu đãi/Voucher'
]
export const STATUSES = ['Hoàn thành', 'Đã hủy', 'Không đến']

// Đặt lịch
export const WALK_IN = 'Khách vãng lai'
export const CHANNELS = [
  WALK_IN,
  'Gọi điện / Hotline',
  'Zalo / Fanpage',
  'App / Website',
  'Lễ tân tái hẹn'
]
export const ONLINE_CHANNELS = ['Zalo / Fanpage', 'App / Website']
// Tags đặt lịch (thật: Configs [Name]='ArticleRel', tách theo dấu phẩy)
export const BOOK_TAGS = [
  'Khách VIP',
  'Khách tiềm năng',
  'Khách mới',
  'Khách quen',
  'Khách giới thiệu',
  'Khách khó tính'
]
export const NO_TAG = 'Không gắn tag'

export const SURCHARGES = [
  { id: 'OT', name: 'Phụ phí ngoài giờ', amount: 100000 },
  { id: 'VIP', name: 'Phụ phí phòng VIP', amount: 150000 },
  { id: 'STAFF', name: 'Phụ phí chọn nhân viên', amount: 80000 },
  { id: 'UPG', name: 'Phụ phí nâng cấp dịch vụ', amount: 200000 },
  { id: 'OTH', name: 'Phụ phí khác', amount: 60000 }
]

export const POLICIES = [
  {
    id: 'PCT',
    name: 'Phương án 1: 70% giá trị dịch vụ',
    formula: 'Tiền đối soát = Giá trị phân bổ lượt DV × 70%'
  },
  {
    id: 'FIX',
    name: 'Phương án 2: Cố định 250.000đ/lượt',
    formula: 'Tiền đối soát = 250.000đ mỗi lượt hoàn thành'
  },
  {
    id: 'COST',
    name: 'Phương án 3: Cost trực tiếp + 35%',
    formula: 'Tiền đối soát = Chi phí thực hiện × 135%'
  },
  {
    id: 'INT',
    name: 'Phương án 4: Bảng giá nội bộ',
    formula: 'Tiền đối soát = Đơn giá nội bộ cấu hình theo từng dịch vụ'
  }
]

export const TIME_SLOTS = [
  { id: 'S1', label: '08–10h', min: 8, max: 10 },
  { id: 'S2', label: '10–12h', min: 10, max: 12 },
  { id: 'S3', label: '12–14h', min: 12, max: 14 },
  { id: 'S4', label: '14–16h', min: 14, max: 16 },
  { id: 'S5', label: '16–18h', min: 16, max: 18 },
  { id: 'S6', label: '18–20h', min: 18, max: 20 },
  { id: 'S7', label: 'Sau 20h', min: 20, max: 24 }
]
export const DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

const GOOD = [
  'Kỹ thuật viên làm rất nhẹ tay, tư vấn kỹ và nhiệt tình.',
  'Không gian sạch sẽ, đúng giờ hẹn, da sáng mịn rõ rệt.',
  'Rất hài lòng với buổi dịch vụ, sẽ tiếp tục đặt lịch bạn này.'
]
const LOW = [
  'Phải chờ chuẩn bị phòng lâu hơn dự kiến khoảng 15 phút.',
  'Nhiệt độ phòng hơi lạnh, lực tay chưa đều.'
]

export const SERVICE_MAP = Object.fromEntries(SERVICES.map(s => [s.id, s]))
export const GROUP_MAP = Object.fromEntries(GROUPS.map(g => [g.id, g]))
export const STAFF_MAP = Object.fromEntries(STAFF.map(s => [s.id, s]))
export const POLICY_MAP = Object.fromEntries(POLICIES.map(p => [p.id, p]))

export function settleAmount(policy, svc, revenue, cost) {
  if (policy === 'PCT') return Math.round(revenue * 0.7)
  if (policy === 'FIX') return 250000
  if (policy === 'COST') return Math.round(cost * 1.35)
  return svc.internalPrice
}

/* ===== Sinh lượt dịch vụ theo tháng ===== */
const p2 = n => String(n).padStart(2, '0')
const cache = new Map()

export function daysOfMonth({ y, m }) {
  const now = new Date()
  const ny = now.getFullYear()
  const nm = now.getMonth() + 1
  if (y > ny || (y === ny && m > nm)) return 0
  if (y === ny && m === nm) return now.getDate()
  return new Date(y, m, 0).getDate()
}

export function monthSessions({ y, m }) {
  const key = `${y}-${m}`
  if (cache.has(key)) return cache.get(key)
  const maxDay = daysOfMonth({ y, m })
  const full = new Date(y, m, 0).getDate()
  const rng = seeded(y * 100 + m * 7 + 20261)
  const season = 0.88 + (m / 12) * 0.22 + (m === 11 ? 0.06 : 0)
  const count = maxDay
    ? Math.round(270 * season * (0.9 + rng() * 0.2) * (maxDay / full))
    : 0
  const q = Math.ceil(m / 3)
  const policy = ['PCT', 'FIX', 'COST', 'INT'][q - 1]
  const now = new Date()
  const current = y === now.getFullYear() && m === now.getMonth() + 1
  const list = []
  // Bộ sinh riêng cho dữ liệu đặt lịch (không làm lệch dữ liệu cũ)
  const rb = seeded(y * 100 + m * 7 + 99173)

  for (let i = 0; i < count; i++) {
    const day = Math.floor(rng() * maxDay) + 1
    const js = new Date(y, m - 1, day).getDay()
    const dow = js === 0 ? 6 : js - 1
    const rH = rng()
    const hour =
      rH < 0.1
        ? 8 + Math.floor(rng() * 2)
        : rH < 0.28
        ? 10 + Math.floor(rng() * 2)
        : rH < 0.39
        ? 12 + Math.floor(rng() * 2)
        : rH < 0.56
        ? 14 + Math.floor(rng() * 2)
        : rH < 0.77
        ? 16 + Math.floor(rng() * 2)
        : rH < 0.93
        ? 18 + Math.floor(rng() * 2)
        : 20 + Math.floor(rng() * 2)
    const minute = rng() > 0.5 ? 30 : 0
    const waitMins =
      rng() < 0.65 ? Math.floor(rng() * 6) : 6 + Math.floor(rng() * 18)
    const startTot = hour * 60 + minute + waitMins
    const svc = SERVICES[Math.floor(rng() * SERVICES.length)]
    const actualDuration = Math.max(
      15,
      svc.duration + Math.floor((rng() - 0.38) * 20)
    )
    const endTot = startTot + actualDuration
    const rSt = rng()
    const status =
      rSt < 0.91 ? 'Hoàn thành' : rSt < 0.97 ? 'Đã hủy' : 'Không đến'
    const done = status === 'Hoàn thành'

    const rSell = rng()
    const sellSlot = rSell < 0.34 ? 0 : rSell < 0.55 ? 1 : rSell < 0.85 ? 2 : 3
    let serveSlot = sellSlot
    if (rng() < 0.17)
      serveSlot = (sellSlot + 1 + Math.floor(rng() * 3)) % SLOT_COUNT

    const team = STAFF.filter(s => s.slot === serveSlot)
    const primary = team[Math.floor(rng() * team.length)]
    const staffIds = [primary.id]
    if (rng() < 0.08) {
      const second = team.find(s => s.id !== primary.id)
      if (second) staffIds.push(second.id)
    }
    const requested = rng() < 0.34
    let requestedStaffId = null
    if (requested)
      requestedStaffId =
        rng() < 0.89
          ? primary.id
          : (team.find(s => s.id !== primary.id) || primary).id
    const pickSource = rng() < 0.32 ? 'Tự chọn' : 'Được giao'

    const cIdx =
      rng() < 0.68 ? Math.floor(rng() * 220) : Math.floor(rng() * 500)
    const cust = CUSTOMERS[cIdx]
    const rSrc = rng()
    const sourceType =
      rSrc < 0.38
        ? SOURCES[0]
        : rSrc < 0.64
        ? SOURCES[1]
        : rSrc < 0.84
        ? SOURCES[2]
        : rSrc < 0.93
        ? SOURCES[3]
        : SOURCES[4]

    const revenue = done ? svc.price : 0
    const cost = done ? svc.cost : 0
    const salary = done ? Math.round(svc.index * 55000 * primary.skill) : 0

    const surcharges = []
    if (done && (hour >= 19 || rng() < 0.21)) {
      const t =
        hour >= 19 && rng() < 0.65
          ? SURCHARGES[0]
          : requested && rng() < 0.35
          ? SURCHARGES[2]
          : SURCHARGES[1 + Math.floor(rng() * 4)]
      const ok = rng() >= 0.06
      surcharges.push({
        id: `PP-${y}${p2(m)}-${i + 1}`,
        typeId: t.id,
        typeName: t.name,
        amount: t.amount,
        collected: ok && rng() < 0.92 ? t.amount : 0,
        status: ok ? 'Hợp lệ' : 'Đã hoàn/hủy'
      })
    }

    let rating = null
    let comment = ''
    if (done && rng() < 0.72) {
      const r = rng()
      const boost = requested ? 0.06 : 0
      if (r < 0.74 + boost) {
        rating = 5
        comment = rng() < 0.32 ? GOOD[Math.floor(rng() * GOOD.length)] : ''
      } else if (r < 0.91 + boost * 0.5) rating = 4
      else if (r < 0.97) {
        rating = 3
        comment = rng() < 0.45 ? LOW[Math.floor(rng() * LOW.length)] : ''
      } else {
        rating = rng() < 0.7 ? 2 : 1
        comment = LOW[Math.floor(rng() * LOW.length)]
      }
    }
    const settled = rng() < (current ? 0.35 : 0.92)
    const slot =
      TIME_SLOTS.find(s => hour >= s.min && hour < s.max) ||
      TIME_SLOTS[TIME_SLOTS.length - 1]
    const hm = t => `${p2(Math.floor(t / 60) % 24)}:${p2(t % 60)}`

    const rc = rb()
    let channel =
      rc < 0.14
        ? CHANNELS[0]
        : rc < 0.38
        ? CHANNELS[1]
        : rc < 0.65
        ? CHANNELS[2]
        : rc < 0.82
        ? CHANNELS[3]
        : CHANNELS[4]
    if (!done && channel === WALK_IN)
      channel = CHANNELS[1 + Math.floor(rb() * 4)]
    const walkIn = channel === WALK_IN
    const rl = rb()
    const leadDays = walkIn
      ? 0
      : rl < 0.22
      ? 0
      : rl < 0.47
      ? 1
      : rl < 0.72
      ? 2 + Math.floor(rb() * 2)
      : rl < 0.9
      ? 4 + Math.floor(rb() * 4)
      : 8 + Math.floor(rb() * 7)
    const rCh = rb()
    const cancelHours =
      status === 'Đã hủy' ? (rCh < 0.3 ? 1 : rCh < 0.65 ? 12 : 48) : null
    // 0–2 tag / lịch; khách vãng lai ít gắn tag
    const tags = []
    const rt = rb()
    const nTag = rt < (walkIn ? 0.75 : 0.35) ? 0 : rt < 0.85 ? 1 : 2
    while (tags.length < nTag) {
      const t = BOOK_TAGS[Math.floor(rb() * BOOK_TAGS.length)]
      if (!tags.includes(t)) tags.push(t)
    }

    list.push({
      id: `L${String(y).slice(2)}${p2(m)}-${String(i + 1).padStart(4, '0')}`,
      serviceId: svc.id,
      serviceName: svc.name,
      groupId: svc.groupId,
      customerId: cust.id,
      customerName: cust.name,
      custFirstIdx: cust.firstIdx,
      sellSlot,
      serveSlot,
      y,
      m,
      day,
      iso: `${y}-${p2(m)}-${p2(day)}`,
      date: `${p2(day)}/${p2(m)}/${y}`,
      dow,
      hour,
      slotId: slot.id,
      scheduled: hm(hour * 60 + minute),
      start: hm(startTot),
      end: hm(endTot),
      waitMins,
      expectedDuration: svc.duration,
      actualDuration,
      status,
      sourceType,
      staffIds,
      primaryStaffId: primary.id,
      requested,
      requestedStaffId,
      pickSource,
      index: done ? svc.index : 0,
      revenue,
      cost,
      salary,
      surcharges,
      rating,
      comment,
      policy,
      settledRaw: settled,
      price: svc.price,
      channel,
      walkIn,
      leadDays,
      cancelHours,
      tags
    })
  }
  cache.set(key, list)
  return list
}

// Gán ô -> cơ sở thật; tính lại cờ liên chi nhánh & đối soát
export function withStocks(list, slots) {
  return list.map(s => {
    const sellStockId = slots[s.sellSlot]
    const serveStockId = slots[s.serveSlot]
    const cross = sellStockId !== serveStockId
    const done = s.status === 'Hoàn thành'
    let settleStatus = 'Nội bộ'
    let settle = 0
    if (cross && done) {
      settle = settleAmount(
        s.policy,
        SERVICE_MAP[s.serviceId],
        s.revenue,
        s.cost
      )
      settleStatus = s.settledRaw ? 'Đã đối soát' : 'Chưa đối soát'
    } else if (cross) settleStatus = 'Đã đảo đối soát'
    return { ...s, sellStockId, serveStockId, cross, settle, settleStatus }
  })
}

/* ===== Chỉ số tổng hợp (1 nguồn duy nhất) ===== */
export function computeMetrics(sessions, days) {
  const done = sessions.filter(s => s.status === 'Hoàn thành')
  const cancelled = sessions.filter(s => s.status === 'Đã hủy').length
  const noShow = sessions.filter(s => s.status === 'Không đến').length
  const total = sessions.length
  const n = done.length
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0)
  const expMins = sum(done, s => s.expectedDuration)
  const actMins = sum(done, s => s.actualDuration)
  const revenue = sum(done, s => s.revenue)
  const cost = sum(done, s => s.cost)

  let validSur = 0
  let refundSur = 0
  let collectedSur = 0
  let surHits = 0
  done.forEach(s => {
    let hit = false
    s.surcharges.forEach(x => {
      if (x.status === 'Hợp lệ') {
        validSur += x.amount
        collectedSur += x.collected
        hit = true
      } else refundSur += x.amount
    })
    if (hit) surHits += 1
  })

  const rated = done.filter(s => s.rating !== null)
  const req = done.filter(s => s.requested)
  const reqOk = req.filter(s => s.staffIds.includes(s.requestedStaffId)).length
  const cross = done.filter(s => s.cross)
  const settle = sum(cross, s => s.settle)
  const settled = sum(
    cross.filter(s => s.settleStatus === 'Đã đối soát'),
    s => s.settle
  )
  const div = (a, b) => (b > 0 ? a / b : 0)

  // Đặt lịch
  const booked = sessions.filter(s => !s.walkIn)
  const isNoShow = s => s.status === 'Không đến'
  const lateCancel = sessions.filter(
    s => s.cancelHours !== null && s.cancelHours < 2
  ).length

  return {
    bookedCount: booked.length,
    walkInCount: total - booked.length,
    walkInRate: div(total - booked.length, total) * 100,
    showUpRate:
      div(booked.filter(s => !isNoShow(s)).length, booked.length) * 100,
    bookedDoneRate:
      div(booked.filter(s => s.status === 'Hoàn thành').length, booked.length) *
      100,
    noShowRate: div(noShow, total) * 100,
    cancelOnlyRate: div(cancelled, total) * 100,
    lateCancelCount: lateCancel,
    lateCancelRate: div(lateCancel, cancelled) * 100,
    avgLeadDays: div(
      sum(booked, s => s.leadDays),
      booked.length
    ),
    sameDayRate:
      div(booked.filter(s => s.leadDays === 0).length, booked.length) * 100,
    onlineRate:
      div(
        booked.filter(s => ONLINE_CHANNELS.includes(s.channel)).length,
        booked.length
      ) * 100,
    taggedRate:
      div(booked.filter(s => s.tags.length).length, booked.length) * 100,
    onTimeRate: div(done.filter(s => s.waitMins <= 5).length, n) * 100,

    totalBookings: total,
    completedCount: n,
    cancelledCount: cancelled,
    noShowCount: noShow,
    cancelRate: div(cancelled + noShow, total) * 100,
    completionRate: div(n, total) * 100,
    uniqueCustomers: new Set(done.map(s => s.customerId)).size,
    totalExpectedHours: expMins / 60,
    totalActualHours: actMins / 60,
    avgDurationMins: div(actMins, n),
    avgWaitMins: div(
      sum(done, s => s.waitMins),
      n
    ),
    avgOvertimeMins: div(actMins - expMins, n),
    avgSessionsPerDay: div(n, days),
    revenue,
    directCost: cost,
    grossProfit: revenue - cost,
    grossMargin: div(revenue - cost, revenue) * 100,
    avgRevPerSession: div(revenue, n),
    totalIndex: sum(done, s => s.index),
    totalSalary: sum(done, s => s.salary),
    validSurcharge: validSur,
    refundedSurcharge: refundSur,
    collectedSurcharge: collectedSur,
    sessionsWithSurcharge: surHits,
    surchargeRate: div(surHits, n) * 100,
    avgSurchargePerHit: div(validSur, surHits),
    ratingCount: rated.length,
    avgRating: rated.length
      ? div(
          sum(rated, s => s.rating),
          rated.length
        )
      : null,
    fiveStarRate:
      div(rated.filter(s => s.rating === 5).length, rated.length) * 100,
    lowStarRate:
      div(rated.filter(s => s.rating <= 2).length, rated.length) * 100,
    ratedRate: div(rated.length, n) * 100,
    requestedCount: req.length,
    requestedRate: div(req.length, n) * 100,
    requestedFulfillRate: req.length ? div(reqOk, req.length) * 100 : null,
    crossCount: cross.length,
    crossRate: div(cross.length, n) * 100,
    crossValue: sum(cross, s => s.revenue),
    crossCost: sum(cross, s => s.cost),
    totalSettle: settle,
    settled,
    unsettled: settle - settled
  }
}

/* ===== Từ điển chỉ số (nút ⓘ) ===== */
const k = (desc, formula, source, note) => ({ desc, formula, source, note })
export const INFO = {
  booked_count: k(
    'Số lịch hẹn khách đặt trước (không tính khách vãng lai đến trực tiếp).',
    'COUNT(lịch hẹn) có kênh đặt ≠ Khách vãng lai',
    'Đặt lịch',
    'Gồm cả lịch sau đó bị hủy hoặc khách không đến.'
  ),
  show_up_rate: k(
    'Tỷ lệ lịch đặt trước mà khách có đến (không tính lịch "Không đến").',
    'Lịch đặt trước − Không đến / Lịch đặt trước × 100%',
    'Đặt lịch',
    'Lịch hủy có báo trước vẫn tính là không "bỏ lịch". VD: 300 lịch, 9 không đến → 97%.'
  ),
  no_show_rate: k(
    'Tỷ lệ lịch khách không đến và không báo trước.',
    'Lịch "Không đến" / Tổng lịch × 100%',
    'Đặt lịch',
    'Mất phòng và nhân viên đã giữ chỗ. So sánh lịch có / không nhắc lịch để thấy hiệu quả nhắc.'
  ),
  cancel_rate: k(
    'Tỷ lệ lịch bị hủy có báo. Hủy sát giờ = hủy trước giờ hẹn dưới 2 tiếng.',
    'Lịch "Đã hủy" / Tổng lịch × 100%',
    'Đặt lịch',
    'Hủy sát giờ khó lấp chỗ trống nên cần theo dõi riêng.'
  ),
  lead_time: k(
    'Khách đặt lịch trước giờ hẹn bao nhiêu ngày (bình quân).',
    'Σ(Ngày hẹn − Ngày đặt) / Số lịch đặt trước',
    'Đặt lịch',
    'Đặt trong ngày cao → khó lên kế hoạch phòng & nhân sự.'
  ),
  online_rate: k(
    'Tỷ lệ lịch khách tự đặt online (app / web), không qua nhân viên.',
    'Lịch có người tạo = khách (UserID = 0) / Lịch đặt trước × 100%',
    'Đặt lịch',
    'Còn lại là lịch do nhân viên / lễ tân tạo cho khách.'
  ),
  book_tag: k(
    'Kết quả lịch hẹn theo tag gắn khi đặt lịch (VIP, tiềm năng...).',
    'Nhóm lịch theo từng tag trong ghi chú đặt lịch',
    'Đặt lịch × Danh sách tag',
    '1 lịch có thể gắn nhiều tag nên tổng các dòng có thể lớn hơn tổng lịch.'
  ),
  completed_sessions: k(
    'Tổng số lượt thực hiện dịch vụ đã hoàn tất hợp lệ trong kỳ. Không cộng trùng lượt có nhiều nhân viên tham gia.',
    'COUNT(DISTINCT lượt) có trạng thái = Hoàn thành',
    'Lượt thực hiện dịch vụ',
    'Ghi nhận theo thời điểm hoàn thành. Loại trừ lượt Đã hủy, Không đến. VD: 380 lượt đặt, 346 hoàn thành → 346 lượt.'
  ),
  unique_customers: k(
    'Số khách hàng duy nhất có ít nhất 1 lượt dịch vụ hoàn thành trong kỳ.',
    'COUNT(DISTINCT khách) trên các lượt hoàn thành',
    'Lượt thực hiện dịch vụ × Khách hàng',
    'Không tính khách chỉ đặt lịch rồi hủy toàn bộ. VD: 346 lượt / 195 khách → 1,77 lượt/khách.'
  ),
  total_duration: k(
    'Tổng thời gian thực tế phục vụ khách, đối chiếu với thời lượng dự kiến chuẩn của dịch vụ.',
    'Σ(Giờ kết thúc − Giờ bắt đầu thực tế), quy đổi ra giờ',
    'Log bắt đầu & kết thúc dịch vụ',
    'Không tính thời gian chờ trước khi vào phòng. VD: 382 giờ thực tế so với 368 giờ dự kiến (+14 giờ).'
  ),
  avg_sessions_day: k(
    'Mật độ phục vụ trung bình mỗi ngày trong kỳ báo cáo.',
    'Tổng lượt hoàn thành / Số ngày trong kỳ (tháng hiện tại tính đến hôm nay)',
    'Lượt thực hiện dịch vụ',
    'VD: 346 lượt trong 21 ngày → 16,5 lượt/ngày.'
  ),
  recognized_revenue: k(
    'Giá trị dịch vụ đã thực hiện hoàn tất. Không cộng tiền bán thẻ/gói chưa dùng, không cộng trùng phụ phí đã tách riêng.',
    'Σ(Giá trị ghi nhận các lượt hoàn thành)',
    'Doanh thu dịch vụ thực hiện',
    'Ghi nhận theo ngày hoàn thành buổi. Loại trừ tiền nạp thẻ/mua gói chưa thực hiện và tiền đối soát nội bộ giữa cơ sở.'
  ),
  net_surcharges: k(
    'Tổng phụ phí hợp lệ đi kèm lượt dịch vụ (ngoài giờ, phòng VIP, chọn nhân viên...) sau khi loại phụ phí hoàn/hủy.',
    'Σ(Phụ phí có trạng thái = Hợp lệ)',
    'Phụ phí dịch vụ',
    'Tách bạch với số đã thu tiền. VD: phát sinh 12,5 Tr, hoàn hủy 0,8 Tr → phụ phí ròng 11,7 Tr.'
  ),
  avg_rev_session: k(
    'Doanh thu ghi nhận trung bình trên mỗi lượt dịch vụ hoàn thành.',
    'Doanh thu dịch vụ ghi nhận / Tổng lượt hoàn thành',
    'Lượt thực hiện dịch vụ',
    'VD: 310 Tr / 346 lượt → 896.000đ/lượt.'
  ),
  gross_profit: k(
    'Chênh lệch giữa doanh thu dịch vụ ghi nhận và chi phí trực tiếp (vật tư tiêu hao, cost buổi).',
    'Doanh thu ghi nhận − Σ(Cost trực tiếp các lượt hoàn thành)',
    'Doanh thu & cost lượt dịch vụ',
    'Chưa trừ chi phí vận hành cố định và đối soát nội bộ. VD: 310 Tr − 78 Tr = 232 Tr (biên 74,8%).'
  ),
  avg_rating: k(
    'Điểm sao trung bình của các lượt dịch vụ có đánh giá hợp lệ 1–5 sao.',
    'Σ(Số sao) / Số lượt có đánh giá',
    'Đánh giá sau dịch vụ',
    'Lượt chưa đánh giá KHÔNG bị tính là 0 sao. VD: 250 lượt, tổng 1.195 sao → 4,78 ★.'
  ),
  requested_staff_rate: k(
    'Tỷ lệ lượt mà khách yêu cầu đích danh kỹ thuật viên (tách bạch với "nhân viên tự chọn ca").',
    'Số lượt có NV khách chỉ định / Tổng lượt hoàn thành × 100%',
    'Đặt lịch & lượt thực hiện',
    'VD: 118 lượt chỉ định / 346 lượt → 34,1%.'
  ),
  cross_branch_count: k(
    'Số lượt hoàn thành có cơ sở bán khác cơ sở thực hiện.',
    'Đếm lượt hoàn thành có Cơ sở bán ≠ Cơ sở thực hiện',
    'Lượt thực hiện dịch vụ (cơ sở bán, cơ sở làm)',
    'VD: khách mua gói tại cơ sở A nhưng làm tại cơ sở B → 1 lượt liên chi nhánh.'
  ),
  cross_branch_settlement: k(
    'Tổng nghĩa vụ phân bổ nội bộ giữa cơ sở bán và cơ sở thực hiện theo chính sách đối soát hiệu lực.',
    'Σ(Tiền đối soát từng lượt liên chi nhánh theo chính sách của lượt)',
    'Đối soát nội bộ liên chi nhánh',
    'Không phải doanh thu mới của chuỗi; loại trừ khi hợp nhất. Lượt hủy được đảo đối soát.'
  ),
  chart_trend: k(
    'Số lượt hoàn thành (cột) và doanh thu dịch vụ ghi nhận (đường) theo ngày / tuần / tháng.',
    'Gom nhóm lượt hoàn thành theo ngày hoàn thành',
    'Lượt thực hiện dịch vụ'
  ),
  chart_group: k(
    'Tỷ trọng doanh thu hoặc số lượt theo nhóm dịch vụ.',
    'Giá trị nhóm / Tổng × 100%',
    'Lượt thực hiện dịch vụ × Nhóm dịch vụ'
  ),
  chart_top: k(
    'Top 10 dịch vụ theo số lượt, doanh thu, chỉ số hoặc đánh giá. Bấm dòng để lọc nhanh theo dịch vụ.',
    'Xếp hạng giảm dần theo tiêu chí đang chọn',
    'Lượt thực hiện dịch vụ'
  ),
  branch_table: k(
    'Hiệu suất phục vụ theo cơ sở thực hiện (nơi khách đến làm).',
    'Gom lượt hoàn thành theo Cơ sở thực hiện',
    'Lượt thực hiện dịch vụ'
  ),
  group_table: k(
    'Doanh thu, cost, lợi nhuận gộp theo nhóm dịch vụ; bấm nhóm để mở từng dịch vụ.',
    'LN gộp = Doanh thu − Cost trực tiếp; Biên = LN gộp / Doanh thu',
    'Lượt thực hiện dịch vụ'
  ),
  source_use: k(
    'Nguồn thanh toán / quyền lợi khách dùng để làm lượt dịch vụ (thẻ tiền, liệu trình, ví...).',
    'Số lượt theo nguồn / Tổng lượt hoàn thành',
    'Lượt thực hiện dịch vụ',
    'Đây là cơ cấu nguồn, KHÔNG phải doanh thu cộng thêm.'
  ),
  duration_dist: k(
    'Phân bố số lượt theo khoảng thời lượng thực tế hoặc dự kiến.',
    'Đếm lượt hoàn thành theo khoảng phút',
    'Log bắt đầu & kết thúc dịch vụ'
  ),
  staff_table: k(
    'Hiệu suất từng nhân viên thực hiện. Lượt có 2 nhân viên chia 0,5/người để không cộng trùng.',
    'Lượt (PB) = Σ(1 / số NV của lượt)',
    'Lượt thực hiện × Nhân viên'
  ),
  customer_table: k(
    'Khách sử dụng dịch vụ nhiều nhất trong kỳ và nhân viên thường phục vụ.',
    'Đếm lượt hoàn thành theo khách',
    'Lượt thực hiện × Khách hàng',
    'Khách mới: lần đầu đến nằm trong kỳ đang xem.'
  ),
  heatmap: k(
    'Mật độ lượt hoàn thành theo thứ trong tuần × khung giờ bắt đầu thực tế.',
    'Đếm lượt theo (Thứ, Khung giờ)',
    'Lượt thực hiện dịch vụ'
  ),
  room_util: k(
    'Tỷ lệ giờ phòng đã dùng so với giờ phòng sẵn có.',
    'Giờ phục vụ thực tế / (Số phòng × Giờ mở cửa × Số ngày) × 100%',
    'Cấu hình phòng của cơ sở & log dịch vụ',
    'Chỉ hiển thị khi cơ sở đã cấu hình số phòng.'
  ),
  surcharge_table: k(
    'Danh sách từng khoản phụ phí phát sinh kèm lượt dịch vụ.',
    'Trạng thái Hợp lệ được tính; Đã hoàn/hủy không tính doanh thu',
    'Phụ phí dịch vụ'
  ),
  cross_matrix: k(
    'Ma trận hàng = cơ sở bán, cột = cơ sở thực hiện. Bấm ô chéo để lọc bảng chi tiết.',
    'Đếm / cộng giá trị lượt theo (Cơ sở bán, Cơ sở làm)',
    'Lượt thực hiện dịch vụ'
  ),
  cross_net: k(
    'Phải thu (phục vụ khách cơ sở khác) và phải trả (khách của mình làm ở cơ sở khác) theo từng cơ sở.',
    'Số dư ròng = Phải thu nội bộ − Phải trả nội bộ',
    'Đối soát nội bộ liên chi nhánh',
    'Toàn chuỗi: tổng phải thu = tổng phải trả (số dư hợp nhất = 0).'
  )
}
