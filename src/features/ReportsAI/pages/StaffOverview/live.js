import reportsApi from 'src/api/reports.api'
import { EMPLOYEES } from './mock'

/* Nhân viên / Tổng quan — dữ liệu thật tab "Tổng quan cơ sở" + "Hiệu suất nhân sự"
   API: POST /api/v3/r23/nhan-vien/tong-quan-1 { StockID ('' = tất cả), Mon: 'MM/YYYY' }
   (Report1/Funcs/Staff_TongQuan.cs). 1 request = 1 tháng; kỳ nhiều tháng -> gọi từng tháng rồi cộng dồn
   (chính sách lương / chỉ tiêu đổi theo tháng). */

const n = v => Number(v) || 0
const pad = m => String(m).padStart(2, '0')
export const monKey = ({ y, m }) => `${pad(m)}/${y}`

// Các trường cộng dồn của 1 nhân viên (khớp TQ_Item phía server)
const SUM_KEYS = [
  'totalSalary',
  'paidAmount',
  'remainingPayable',
  'actualWorkDays',
  'standardWorkDays',
  'dailyAllowance',
  'otMins',
  'otBonus',
  'earlyInCount',
  'lateOutCount',
  'lateInCount',
  'earlyOutCount',
  'lateEarlyMins',
  'penaltyDeduction',
  'totalSales',
  'productSales',
  'serviceSales',
  'cardSales',
  'totalSessions',
  'totalIndex',
  'totalSessionSalary',
  'ratingCount',
  'totalStars',
  'doneSales',
  'totalCommission',
  'productCommission',
  'serviceCommission',
  'cardCommission',
  'taskAssigned',
  'taskDone',
  'taskOnTime',
  'taskLate',
  'taskOverdue',
  'taskOpen',
  // Cột bảng lương
  'baseSalary',
  'workDaySalary',
  'monthlyAllowance',
  'totalAllowance',
  'kpiBonus',
  'otherBonus',
  'otherPenalty',
  'incomeExpected',
  'bhxh',
  'tncn',
  'holdAmount',
  'expectedPay',
  'advance',
  'payable',
  'paidOnSlip',
  'heldBalance',
  // Chấm công chi tiết
  'allowanceDays',
  'halfAllowanceDays',
  'checkInDays',
  'actualMins',
  'scheduledMins',
  'lateInMins',
  'lateInAmount',
  'earlyOutMins',
  'earlyOutAmount',
  'earlyInMins',
  'earlyInAmount',
  'lateOutMins',
  'lateOutAmount',
  'fiveStarCount',
  'lowStarCount'
]
// Tổng cơ sở không cộng được từ từng NV (buổi / việc làm chung đếm 1 lần)
const STOCK_KEYS = [
  'totalSessions',
  'doneSales',
  'ratingCount',
  'totalStars',
  'taskAssigned',
  'taskDone',
  'taskOnTime',
  'taskLate',
  'taskOverdue',
  'taskOpen'
]

/* ===== Gọi API có cache (theo cơ sở + tháng) ===== */
// Lỗi tạm thời của server khi app vừa khởi động lại mà nhận nhiều request song song
// ("An item with the same key has already been added") -> tự gọi lại (tối đa 3 lần)
const TRANSIENT = /same key has already been added/i
const sleep = ms => new Promise(r => setTimeout(r, ms))
async function withRetry(run, times = 3) {
  for (let i = 0; ; i++) {
    try {
      return await run()
    } catch (err) {
      if (i >= times || !TRANSIENT.test(err?.message || '')) throw err
      await sleep(400 * (i + 1))
    }
  }
}

const cache = new Map()
const CUR_TTL = 2 * 60 * 1000 // tháng hiện tại: số liệu còn thay đổi -> cache ngắn

const unwrap = data => {
  let r = data
  if (typeof r === 'string') r = JSON.parse(r)
  if (r?.isRight) {
    const e = new Error(r.error || 'Không có quyền xem báo cáo')
    e.isRight = true
    e.raw = r.error
    throw e
  }
  if (r?.error) throw new Error(String(r.error))
  const res = typeof r?.result === 'string' ? JSON.parse(r.result) : r?.result
  if (!res || !Array.isArray(res.Items))
    throw new Error(
      'Chưa có API /nhan-vien/tong-quan-1 trên server (cần Report1.dll mới + R23List.json).'
    )
  return res
}

export function fetchMonth(StockID, ym) {
  const key = `${StockID}|${monKey(ym)}`
  const now = new Date()
  const isCur = ym.y === now.getFullYear() && ym.m === now.getMonth() + 1
  const hit = cache.get(key)
  if (hit && (!isCur || Date.now() - hit.t < CUR_TTL)) return hit.p
  const p = withRetry(() =>
    reportsApi
      .getStaffOverview('tong-quan-1', { StockID, Mon: monKey(ym) })
      .then(({ data }) => unwrap(data))
  )
  cache.set(key, { p, t: Date.now() })
  p.catch(() => cache.delete(key))
  return p
}

/** Gọi nhiều (cơ sở × tháng), tối đa `limit` request song song */
export async function fetchAll(stockIds, months, limit = 4) {
  const jobs = []
  stockIds.forEach(st => months.forEach(ym => jobs.push({ st, ym })))
  const out = new Map()
  let i = 0
  const worker = async () => {
    while (i < jobs.length) {
      const j = jobs[i++]
      const res = await fetchMonth(j.st, j.ym)
      const k = monKey(j.ym)
      out.set(k, [...(out.get(k) || []), res])
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, jobs.length) }, worker)
  )
  return out // Mon -> [kết quả từng cơ sở]
}

/* ===== Nhân viên: ghép thông tin thật + khuôn demo (cho các tab chưa nối API) ===== */
const initialsOf = name =>
  String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map(w => w[0] || '')
    .join('')
    .toUpperCase()

export function staffFromUsers(users) {
  return users.map((u, i) => {
    const tpl = EMPLOYEES[i % EMPLOYEES.length]
    return {
      ...tpl,
      id: u.ID,
      name: u.FullName || u.UserName || `NV #${u.ID}`,
      code: u.UserName || `#${u.ID}`,
      role: u.Address || 'Nhân viên',
      address: u.Address || '',
      status: u.Address || tpl.status,
      initials: initialsOf(u.FullName || u.UserName),
      stockId: n(u.StockID),
      stockName: u.StockTitle || '',
      live: true // nhân viên thật (không có ngày vào làm trong dữ liệu)
    }
  })
}

/* ===== Cộng dồn ===== */
const rate = (a, b) => (b > 0 ? (a / b) * 100 : 0)

// BHXH công ty đóng = 21,5% mức đóng; API trả bhxh = 10,5% phần NV (chỉ chế độ nâng cao + Chính thức)
export const bhxhCompanyOf = bhxhEmp => Math.round((n(bhxhEmp) * 21.5) / 10.5)

function finishEmp(m) {
  // Quỹ lương công ty trả = Thu nhập dự kiến + BHXH công ty đóng (TNCN, BHXH phần NV không liên quan công ty)
  m.bhxhCompany = bhxhCompanyOf(m.bhxh)
  m.fundTotal = m.incomeExpected + m.bhxhCompany
  m.workDayRate = rate(m.actualWorkDays, m.standardWorkDays)
  m.indexAchievementRate = rate(m.totalIndex, m.indexTarget)
  m.salesAchievementRate = rate(m.totalSales, m.salesTarget)
  m.avgRating = m.ratingCount ? m.totalStars / m.ratingCount : null
  m.avgIndex = m.totalSessions ? m.totalIndex / m.totalSessions : 0
  m.avgSessionSalary = m.totalSessions
    ? m.totalSessionSalary / m.totalSessions
    : 0
  m.taskDoneRate = rate(m.taskDone, m.taskAssigned)
  m.taskOnTimeRate = rate(m.taskOnTime, m.taskAssigned)
  m.otHours = m.otMins / 60
  m.totalActualHours = m.actualMins / 60
  m.totalScheduledHours = m.scheduledMins / 60
  m.sessionsPerWorkDay = m.actualWorkDays
    ? m.totalSessions / m.actualWorkDays
    : 0
  m.salesPerWorkDay = m.actualWorkDays ? m.totalSales / m.actualWorkDays : 0
  m.ratedRate = rate(m.ratingCount, m.totalSessions)
  m.fiveStarRate = rate(m.fiveStarCount, m.ratingCount)
  m.lowStarRate = rate(m.lowStarCount, m.ratingCount)
  // Doanh số / chỉ số của NV có chỉ tiêu (tử số % đạt mục tiêu toàn cơ sở)
  m.targetedSales = m.salesTarget > 0 ? m.totalSales : 0
  m.targetedIndex = m.indexTarget > 0 ? m.totalIndex : 0
  return m
}

/** Tổng hợp 1 kỳ (danh sách tháng) từ dữ liệu đã tải: { rows, summary } giống aggregateBranch (mock)
 *  attByUser (tuỳ chọn): UserID -> danh sách lượt chấm công (popover tab Chấm công) */
export function aggregateLive(byMon, months, staffById, attByUser) {
  const emp = new Map() // UserID -> metrics
  const st = Object.fromEntries(STOCK_KEYS.map(k => [k, 0]))
  months.forEach(ym => {
    ;(byMon.get(monKey(ym)) || []).forEach(res => {
      STOCK_KEYS.forEach(k => (st[k] += n(res.Stock?.[k])))
      res.Items.forEach(it => {
        let m = emp.get(it.UserID)
        if (!m) {
          m = Object.fromEntries(SUM_KEYS.map(k => [k, 0]))
          m.salesTarget = 0
          m.indexTarget = 0
          emp.set(it.UserID, m)
        }
        SUM_KEYS.forEach(k => (m[k] += n(it[k])))
        // Chỉ tiêu: chỉ cộng tháng có chỉ tiêu > 0
        if (n(it.salesTarget) > 0) m.salesTarget += n(it.salesTarget)
        if (n(it.indexTarget) > 0) m.indexTarget += n(it.indexTarget)
      })
    })
  })

  const rows = []
  emp.forEach((m, id) => {
    const e = staffById.get(id)
    if (e) rows.push({ emp: e, m: finishEmp(m), att: attByUser?.get(id) || [] })
  })
  rows.sort((a, b) => a.emp.name.localeCompare(b.emp.name, 'vi'))

  const sum = f => rows.reduce((a, r) => a + n(f(r.m)), 0)
  const s = {
    totalStaff: rows.length,
    // Cộng mọi trường của từng NV, sau đó ghi đè các trường đếm 1 lần ở tổng cơ sở
    ...Object.fromEntries(SUM_KEYS.map(k => [k, sum(m => m[k])])),
    targetedSales: sum(m => m.targetedSales),
    salesTarget: sum(m => m.salesTarget),
    targetedIndex: sum(m => m.targetedIndex),
    indexTarget: sum(m => m.indexTarget),
    kpiStaff: rows.filter(r => r.m.salesTarget > 0).length,
    kpiPassedCount: rows.filter(
      r => r.m.salesTarget > 0 && r.m.totalSales >= r.m.salesTarget
    ).length,
    // Đếm 1 lần ở tổng cơ sở
    ...st
  }
  s.taskOverdueStaff = rows.filter(r => r.m.taskOverdue > 0).length
  s.workDayRate = rate(s.actualWorkDays, s.standardWorkDays)
  s.avgIndex = s.totalSessions ? s.totalIndex / s.totalSessions : 0
  s.avgRating = s.ratingCount ? s.totalStars / s.ratingCount : null
  s.salesAchievementRate = rate(s.targetedSales, s.salesTarget)
  s.indexAchievementRate = rate(s.targetedIndex, s.indexTarget)
  s.kpiPassedRate = rate(s.kpiPassedCount, s.kpiStaff)
  s.tourToDoneRatio = rate(s.totalSessionSalary, s.doneSales)
  s.bhxhCompany = sum(m => m.bhxhCompany)
  s.fundTotal = sum(m => m.fundTotal)
  s.payrollToSalesRatio = rate(s.fundTotal, s.totalSales)
  s.taskDoneRate = rate(s.taskDone, s.taskAssigned)
  s.taskOnTimeRate = rate(s.taskOnTime, s.taskAssigned)
  s.otHours = s.otMins / 60
  s.totalScheduledHours = s.scheduledMins / 60
  s.otRate = rate(s.otHours, s.totalScheduledHours)
  return { rows, summary: s }
}

/* ===== Lượt chấm công: POST /nhan-vien/cham-cong-1 { StockID, Mon, UserID? } ===== */
const attCache = new Map()

const unwrapAtt = data => {
  let r = data
  if (typeof r === 'string') r = JSON.parse(r)
  if (r?.isRight) {
    const e = new Error(r.error || 'Không có quyền xem báo cáo')
    e.isRight = true
    e.raw = r.error
    throw e
  }
  if (r?.error) throw new Error(String(r.error))
  const res = typeof r?.result === 'string' ? JSON.parse(r.result) : r?.result
  if (!res || !Array.isArray(res.Items))
    throw new Error(
      'Chưa có API /nhan-vien/cham-cong-1 trên server (cần Report1.dll mới + R23List.json).'
    )
  return res.Items
}

const kind = k => (k ? { mins: n(k.mins), amount: n(k.amount) } : null)

/** Đổi 1 lượt API về dạng dùng chung với giao diện (giống mock monthData().attendance) */
export function mapTrack(x) {
  const rec = {
    id: x.ID,
    userId: x.UserID,
    day: n(x.Day),
    month: n(x.Mon),
    year: n(x.Year),
    date: x.Date,
    shiftTitle: x.ShiftTitle || '',
    shiftFrom: x.ShiftFrom || '',
    shiftTo: x.ShiftTo || '',
    checkIn: x.CheckIn || '',
    checkOut: x.CheckOut || '',
    workQty: n(x.WorkQty),
    scheduledMins: n(x.ScheduledMins),
    actualMins: n(x.ActualMins),
    diMuon: kind(x.DiMuon),
    veSom: kind(x.VeSom),
    diSom: kind(x.DiSom),
    veMuon: kind(x.VeMuon),
    amountAdd: n(x.AmountAdd),
    amountSub: n(x.AmountSub),
    live: true
  }
  rec.otMins = (rec.diSom?.mins || 0) + (rec.veMuon?.mins || 0)
  rec.penaltyMins = (rec.diMuon?.mins || 0) + (rec.veSom?.mins || 0)
  rec.status =
    rec.diMuon && rec.veSom
      ? 'Muộn & sớm'
      : rec.diMuon
      ? 'Đi muộn'
      : rec.veSom
      ? 'Về sớm'
      : rec.otMins
      ? 'Tăng ca'
      : rec.workQty > 0 && rec.workQty < 1
      ? 'Nửa công'
      : rec.workQty > 0 || rec.checkIn
      ? 'Đủ công'
      : 'Không chấm công'
  return rec
}

export function fetchAttMonth(StockID, ym, UserID) {
  const key = `${StockID}|${UserID || ''}|${monKey(ym)}`
  const now = new Date()
  const isCur = ym.y === now.getFullYear() && ym.m === now.getMonth() + 1
  const hit = attCache.get(key)
  if (hit && (!isCur || Date.now() - hit.t < CUR_TTL)) return hit.p
  const body = { StockID, Mon: monKey(ym) }
  if (UserID) body.UserID = UserID
  const p = withRetry(() =>
    reportsApi
      .getStaffOverview('cham-cong-1', body)
      .then(({ data }) => unwrapAtt(data).map(mapTrack))
  )
  attCache.set(key, { p, t: Date.now() })
  p.catch(() => attCache.delete(key))
  return p
}

/** Lượt chấm công của các cơ sở × tháng -> Map UserID -> [lượt] (theo ngày) */
export async function fetchAtt(stockIds, months, limit = 4) {
  const jobs = []
  stockIds.forEach(st => months.forEach(ym => jobs.push({ st, ym })))
  const byUser = new Map()
  let i = 0
  const worker = async () => {
    while (i < jobs.length) {
      const j = jobs[i++]
      const list = await fetchAttMonth(j.st, j.ym)
      list.forEach(a =>
        byUser.set(a.userId, [...(byUser.get(a.userId) || []), a])
      )
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, jobs.length) }, worker)
  )
  byUser.forEach(list =>
    list.sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day)
  )
  return byUser
}

/** Danh sách nhân viên (thông tin mới nhất) từ mọi tháng đã tải */
export function usersOf(byMon, months) {
  const map = new Map()
  months.forEach(ym =>
    (byMon.get(monKey(ym)) || []).forEach(res =>
      (res.Users || []).forEach(u => map.set(u.ID, u))
    )
  )
  return [...map.values()]
}

/* ===== Chi tiết 1 nhân viên ===== */
const zeroMetrics = () => {
  const m = Object.fromEntries(SUM_KEYS.map(k => [k, 0]))
  m.salesTarget = 0
  m.indexTarget = 0
  return m
}

/** Chỉ số 1 nhân viên trong các tháng (từ dữ liệu tong-quan-1 đã tải) */
export function empMetrics(byMon, months, empId) {
  const m = zeroMetrics()
  months.forEach(ym =>
    (byMon.get(monKey(ym)) || []).forEach(res =>
      res.Items.forEach(it => {
        if (it.UserID !== empId) return
        SUM_KEYS.forEach(k => (m[k] += n(it[k])))
        if (n(it.salesTarget) > 0) m.salesTarget += n(it.salesTarget)
        if (n(it.indexTarget) > 0) m.indexTarget += n(it.indexTarget)
      })
    )
  )
  return finishEmp(m)
}

/** Dòng bảng lương 1 tháng của 1 nhân viên (cùng tên trường với mock monthData().payroll) */
export function empPayroll(byMon, ym, empId) {
  let it = null
  ;(byMon.get(monKey(ym)) || []).forEach(res =>
    res.Items.forEach(x => {
      if (x.UserID === empId) it = x
    })
  )
  const g = k => n(it?.[k])
  const paidAmount = g('paidAmount')
  return {
    month: ym.m,
    year: ym.y,
    workQty: g('actualWorkDays'),
    allowanceDays: g('allowanceDays'),
    halfAllowanceDays: g('halfAllowanceDays'),
    workDaySalary: g('workDaySalary'),
    otBonus: g('otBonus'),
    penaltyDeduction: g('penaltyDeduction'),
    dailyAllowance: g('dailyAllowance'),
    baseSalary: g('baseSalary'),
    monthlyAllowance: g('monthlyAllowance'),
    otherBonus: g('otherBonus'),
    otherPenalty: g('otherPenalty'),
    totalSessionSalary: g('totalSessionSalary'),
    productCommission: g('productCommission'),
    serviceCommission: g('serviceCommission'),
    cardCommission: g('cardCommission'),
    totalCommission: g('totalCommission'),
    totalSales: g('totalSales'),
    kpiBonus: g('kpiBonus'),
    calculatedTotal: g('incomeExpected'),
    bhxh: g('bhxh'),
    tncn: g('tncn'),
    totalSalary: g('totalSalary'),
    holdAmount: g('holdAmount'),
    expectedPay: g('expectedPay'),
    advance: g('advance'),
    payable: g('payable'),
    paidOnSlip: g('paidOnSlip'),
    heldBalance: g('heldBalance'),
    paidAmount,
    remainingPayable: g('remainingPayable'),
    paymentDate: '',
    status: it?.paidFull
      ? 'Đã thanh toán'
      : paidAmount > 0
      ? 'Thanh toán một phần'
      : 'Chưa thanh toán',
    live: true
  }
}

const dayOf = d => n(String(d || '').split('/')[0])

const mapSession = x => ({
  id: x.OSID,
  day: dayOf(x.Date),
  date: x.Date || '',
  time: x.Time || '',
  customer: x.MemberName || '—',
  phone: x.MemberPhone || '',
  serviceName: x.Title || '',
  stockTitle: x.StockTitle || '',
  indexPoints: n(x.Ratio),
  sessionValue: n(x.SessionValue),
  serviceValue: n(x.DoneSales), // phần doanh số DV của NV (chia đều số KTV)
  fee: n(x.Fee),
  ktv: n(x.Ktv),
  sessionSalary: n(x.Salary),
  salaryExtra: n(x.SalaryExtra),
  rating: x.Rate === null || x.Rate === undefined ? null : n(x.Rate),
  reviewComment: x.RateNote || '',
  live: true
})

const mapSale = x => ({
  id: x.ID,
  day: dayOf(x.Date),
  date: x.Date || '',
  invoiceId: x.OrderID ? `#${x.OrderID}` : '—',
  orderId: x.OrderID,
  customer: x.MemberName || '—',
  prodTitle: x.ProdTitle || '',
  type: x.Kind || 'Khác',
  group: x.Group || '',
  stockTitle: x.StockTitle || '',
  recognizedSales: n(x.Value), // doanh số ghi nhận cho NV (OrderItemUser)
  commissionAmount: n(x.Commission),
  live: true
})

const mapTask = x => ({
  id: x.ID,
  title: x.Title || `Việc #${x.ID}`,
  type: x.Type,
  assigner: x.AssignerName || '—',
  members: n(x.Members) || 1,
  fromDate: x.FromDate || '',
  toDate: x.ToDate || '',
  doneDate: x.DoneDate || '',
  lateDays: n(x.LateDays),
  items: n(x.Items),
  itemsDone: n(x.ItemsDone),
  status: x.Status
})

const ctCache = new Map()
function fetchCtMonth(UserID, ym) {
  const key = `${UserID}|${monKey(ym)}`
  const now = new Date()
  const isCur = ym.y === now.getFullYear() && ym.m === now.getMonth() + 1
  const hit = ctCache.get(key)
  if (hit && (!isCur || Date.now() - hit.t < CUR_TTL)) return hit.p
  const p = withRetry(() =>
    reportsApi
      .getStaffOverview('ct-nhan-vien', { UserID, Mon: monKey(ym) })
      .then(({ data }) => {
        let r = data
        if (typeof r === 'string') r = JSON.parse(r)
        if (r?.isRight) {
          const e = new Error(r.error || 'Không có quyền xem báo cáo')
          e.isRight = true
          throw e
        }
        if (r?.error) throw new Error(String(r.error))
        const res =
          typeof r?.result === 'string' ? JSON.parse(r.result) : r?.result
        if (!res || !Array.isArray(res.Sessions))
          throw new Error(
            'Chưa có API /nhan-vien/ct-nhan-vien trên server (cần Report1.dll mới + R23List.json).'
          )
        return {
          sessions: res.Sessions.map(mapSession),
          sales: res.Sales.map(mapSale),
          tasks: res.Tasks.map(mapTask)
        }
      })
  )
  ctCache.set(key, { p, t: Date.now() })
  p.catch(() => ctCache.delete(key))
  return p
}

/** Ca dịch vụ, giao dịch doanh số, công việc, lượt chấm công của 1 nhân viên trong các tháng */
export async function fetchEmpDetail(UserID, months) {
  const [ct, att] = await Promise.all([
    Promise.all(months.map(ym => fetchCtMonth(UserID, ym))),
    Promise.all(months.map(ym => fetchAttMonth('', ym, UserID)))
  ])
  return {
    sessions: ct.flatMap(x => x.sessions),
    sales: ct.flatMap(x => x.sales),
    tasks: ct.flatMap(x => x.tasks),
    attendance: att
      .flat()
      .sort((a, b) => a.year - b.year || a.month - b.month || a.day - b.day)
  }
}

/** Lịch 1 tháng: mỗi ngày 1 ô (gộp các lượt cùng ngày; ngày không có lượt = Không chấm công) */
export function calendarOf(attendance, ym) {
  const days = new Date(ym.y, ym.m, 0).getDate()
  const pad2 = v => String(v).padStart(2, '0')
  const out = []
  for (let d = 1; d <= days; d++) {
    const list = attendance.filter(
      a => a.year === ym.y && a.month === ym.m && a.day === d
    )
    const date = `${pad2(d)}/${pad2(ym.m)}/${ym.y}`
    if (!list.length) {
      out.push({
        id: `cal-${ym.y}${ym.m}-${d}`,
        day: d,
        date,
        workQty: 0,
        checkIn: '',
        checkOut: '',
        shiftFrom: '',
        shiftTo: '',
        diMuon: null,
        veSom: null,
        diSom: null,
        veMuon: null,
        otMins: 0,
        amountAdd: 0,
        amountSub: 0,
        actualMins: 0,
        status: 'Không chấm công',
        live: true
      })
      continue
    }
    const a = { ...list[0] }
    list.slice(1).forEach(x => {
      a.workQty += x.workQty
      a.amountAdd += x.amountAdd
      a.amountSub += x.amountSub
      a.actualMins += x.actualMins
      a.otMins += x.otMins
      a.checkOut = x.checkOut || a.checkOut
      a.shiftTo = x.shiftTo || a.shiftTo
      ;['diMuon', 'veSom', 'diSom', 'veMuon'].forEach(k => {
        if (!a[k] && x[k]) a[k] = x[k]
      })
    })
    a.status =
      a.diMuon && a.veSom
        ? 'Muộn & sớm'
        : a.diMuon
        ? 'Đi muộn'
        : a.veSom
        ? 'Về sớm'
        : a.otMins
        ? 'Tăng ca'
        : a.workQty > 0 && a.workQty < 1
        ? 'Nửa công'
        : 'Đủ công'
    out.push(a)
  }
  return out
}
