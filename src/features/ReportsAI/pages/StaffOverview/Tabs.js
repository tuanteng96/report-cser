import React, { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Offcanvas, OverlayTrigger, Popover } from 'react-bootstrap'
import { Bar, Chart, Doughnut } from 'react-chartjs-2'
import { Card, InfoTip, KpiCard, finiteTicks } from '../CustomerOverview/ui'
import {
  INFO,
  SERVICES,
  aggregateEmployee,
  axisM,
  cong,
  dec,
  delta,
  hmins,
  lastMonths,
  mLabel,
  money,
  monthData,
  num,
  pct,
  short,
  timesMins
} from './mock'
import { calendarOf, empMetrics, empPayroll, fetchEmpDetail } from './live'

/* ===== Dùng chung ===== */
const MOBILE_MQ = '(max-width: 767px)'
function useMobile() {
  const get = () =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia(MOBILE_MQ).matches
      : false
  const [m, setM] = useState(get)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(MOBILE_MQ)
    const f = () => setM(mq.matches)
    f()
    if (mq.addEventListener) mq.addEventListener('change', f)
    else mq.addListener(f)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', f)
      else mq.removeListener(f)
    }
  }, [])
  return m
}
// order (mobile): chỉ hiện các cột này; bấm dòng để xem chi tiết
const Tr = ({ order, children, ...rest }) => {
  const a = React.Children.toArray(children)
  const cells = order ? order.map(i => a[i]).filter(Boolean) : a
  return <tr {...rest}>{cells}</tr>
}
const clickRow = fn => ({
  className: 'is-click',
  tabIndex: 0,
  onClick: fn,
  onKeyDown: e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }
})

const legend = {
  position: 'bottom',
  // Chấm nhỏ (boxHeight) + ô rộng hơn chấm (pointStyleWidth) để chữ cách chấm ~10px
  labels: {
    usePointStyle: true,
    boxHeight: 6,
    pointStyleWidth: 14,
    padding: 18,
    font: { size: 12 }
  }
}
const xAxis = { grid: { display: false }, ticks: { color: '#64748b' } }
const yAxis = { grid: { color: '#f1f5f9' }, ticks: { color: '#64748b' } }

// Biểu đồ cột + đường (2 trục Y khi có y1)
function Combo({ labels, sets, height = 260, y, y1, tip, stacked = false }) {
  return (
    <div className="co-chart" style={{ height }}>
      <Chart
        type="bar"
        plugins={[finiteTicks]}
        data={{
          labels,
          datasets: sets.map(({ color, ...d }) =>
            d.type === 'line'
              ? {
                  borderColor: color,
                  backgroundColor: color,
                  borderWidth: 2,
                  pointRadius: 3,
                  tension: 0.3,
                  spanGaps: true,
                  order: 1,
                  ...d
                }
              : {
                  type: 'bar',
                  backgroundColor: color,
                  borderRadius: 4,
                  maxBarThickness: 22,
                  order: 2,
                  ...d
                }
          )
        }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend, tooltip: tip ? { callbacks: tip } : {} },
          scales: {
            x: stacked ? { ...xAxis, stacked: true } : xAxis,
            y: {
              ...yAxis,
              ...(stacked ? { stacked: true } : {}),
              ...(y || {})
            },
            ...(y1
              ? {
                  y1: {
                    ...yAxis,
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    ...y1
                  }
                }
              : {})
          }
        }}
      />
    </div>
  )
}

const Kpi = ({ k, ...rest }) => <KpiCard info={INFO[k]} {...rest} />

const Sub = ({ a, b, c }) => (
  <>
    {a}
    {b && <span className="so-sub2">{b}</span>}
    {c && <span className="so-sub2">{c}</span>}
  </>
)
// Doanh số / hoa hồng chia 3 nhóm: SP/NVL · DV/PP · Thẻ tiền
const split3 = (sp, dv, card) =>
  `SP/NVL ${short(sp || 0)} · DV/PP ${short(dv || 0)} · Thẻ tiền ${short(
    card || 0
  )}`

const Tag = ({ tone = 'slate', children }) => (
  <span className={clsx('fp-tag', `tone-${tone}`)}>{children}</span>
)

// sub: dòng phụ dưới tên (mặc định: mã · chức danh / cơ sở)
const EmpCell = ({ emp, compare, sub }) => (
  <div className="so-emp">
    <span className={clsx('so-ava', `tone-${emp.tone}`)} aria-hidden="true">
      {emp.initials}
    </span>
    <span className="so-emp-txt">
      <b>{emp.name}</b>
      {sub !== undefined ? (
        sub && <small>{sub}</small>
      ) : (
        <small>
          {emp.code} · {compare && emp.stockName ? emp.stockName : emp.role}
        </small>
      )}
    </span>
  </div>
)
// Bảng chấm công / hiệu suất: dưới tên = Users.Address
const addrOf = emp => emp.address || ''

const kpiTone = v => (v >= 100 ? 'green' : 'amber')
const payTone = s => (s === 'Đã thanh toán' ? 'green' : 'amber')
const stars = r => (r === null || r === undefined ? '—' : `${dec(r)} ★`)

function More({ shown, total, onMore }) {
  if (shown >= total) return null
  return (
    <div className="fp-more">
      <button type="button" className="btn btn-sm btn-light" onClick={onMore}>
        Xem thêm ({num(total - shown)})
      </button>
    </div>
  )
}

/* ============ 1. Tổng quan cơ sở ============ */
// Tab so sánh từng nhân viên: svc = % chỉ số thao tác / chỉ tiêu; còn lại = tiền, xếp giảm dần
const CMP_MODES = [
  ['svc', 'Chỉ số thao tác'],
  ['tour', 'Lương tour'],
  ['commission', 'Hoa hồng'],
  ['sales', 'Doanh số bán hàng']
]
const CMP_MONEY = {
  tour: {
    label: 'Lương tour',
    color: '#10b981',
    total: s => s.totalSessionSalary,
    v: m => m.totalSessionSalary || 0,
    note: m => `${num(m.totalSessions || 0)} ca`
  },
  commission: {
    label: 'Hoa hồng',
    color: '#f59e0b',
    total: s => s.totalCommission,
    v: m => m.totalCommission || 0,
    note: m =>
      split3(m.productCommission, m.serviceCommission, m.cardCommission)
  },
  sales: {
    label: 'Doanh số bán hàng',
    color: '#3b82f6',
    total: s => s.totalSales,
    v: m => m.totalSales || 0,
    note: m =>
      `${split3(m.productSales, m.serviceSales, m.cardSales)}${
        m.salesTarget > 0 ? ` · KPI ${pct(m.salesAchievementRate)}` : ''
      }`
  }
}
const share = (a, b) => (b ? (a / b) * 100 : 0)
const TREND_MODES = [
  ['sales', 'Doanh số bán hàng'],
  ['done', 'Doanh số dịch vụ']
]

/* Khung cảnh báo tab Tổng quan: mỗi khung 2 tab Tốt / Cần hỗ trợ (tối đa 4 người) */
const SIG_MAX = 4
const lateEarly = m => m.lateInCount + m.earlyOutCount

function buildSignals(rows) {
  const ktv = rows.filter(r => r.m.indexTarget > 0)
  const sale = rows.filter(r => r.m.salesTarget > 0)
  const take = (list, cmp) => {
    const all = [...list].sort(cmp)
    return { count: all.length, list: all.slice(0, SIG_MAX) }
  }
  return [
    {
      id: 'ktv',
      icon: 'fa-spa',
      title: 'KTV',
      tab: 'services',
      good: {
        ...take(
          ktv.filter(
            r => (r.m.avgRating || 0) > 4 && r.m.indexAchievementRate > 100
          ),
          (a, b) =>
            b.m.indexAchievementRate - a.m.indexAchievementRate ||
            (b.m.avgRating || 0) - (a.m.avgRating || 0)
        ),
        empty: 'Chưa có KTV đạt > 100% chỉ số thao tác và > 4★.'
      },
      bad: {
        ...take(
          ktv.filter(
            r =>
              r.m.indexAchievementRate < 50 ||
              (r.m.avgRating != null && r.m.avgRating < 4)
          ),
          (a, b) => a.m.indexAchievementRate - b.m.indexAchievementRate
        ),
        empty: 'Không có KTV dưới 50% chỉ số thao tác hoặc dưới 4★.'
      },
      right: m => ({
        sub: `${dec(m.totalIndex, 1)}/${dec(m.indexTarget, 1)} điểm · ${stars(
          m.avgRating
        )}`,
        main: `${pct(m.indexAchievementRate)} chỉ số`,
        note: `${num(m.ratingCount)} đánh giá`
      })
    },
    {
      id: 'sale',
      icon: 'fa-bullseye-arrow',
      title: 'Sale tư vấn',
      tab: 'sales',
      good: {
        ...take(
          sale.filter(r => r.m.salesAchievementRate >= 100),
          (a, b) => b.m.salesAchievementRate - a.m.salesAchievementRate
        ),
        empty: 'Chưa có nhân viên đạt 100% chỉ tiêu doanh số.'
      },
      bad: {
        ...take(
          sale.filter(r => r.m.salesAchievementRate < 50),
          (a, b) => a.m.salesAchievementRate - b.m.salesAchievementRate
        ),
        empty: 'Không có nhân viên dưới 50% chỉ tiêu doanh số.'
      },
      right: m => ({
        sub: `Doanh số ${short(m.totalSales)}`,
        main: `${pct(m.salesAchievementRate)} KPI`,
        note:
          m.totalSales >= m.salesTarget
            ? `Mục tiêu ${short(m.salesTarget)}`
            : `Thiếu ${short(m.salesTarget - m.totalSales)}`
      })
    },
    {
      id: 'att',
      icon: 'fa-clock',
      title: 'Chấm công',
      tab: 'attendance',
      defaultKind: 'bad', // mở sẵn tab Cần hỗ trợ
      good: {
        ...take(
          rows.filter(
            r =>
              lateEarly(r.m) === 0 &&
              r.m.standardWorkDays > 0 &&
              r.m.actualWorkDays >= r.m.standardWorkDays
          ),
          (a, b) => b.m.workDayRate - a.m.workDayRate || b.m.otMins - a.m.otMins
        ),
        empty: 'Chưa có nhân sự đủ công và không đi muộn / về sớm.'
      },
      bad: {
        ...take(
          rows.filter(r => lateEarly(r.m) >= 2),
          (a, b) =>
            lateEarly(b.m) - lateEarly(a.m) ||
            b.m.lateEarlyMins - a.m.lateEarlyMins
        ),
        empty: 'Không có nhân sự đi muộn / về sớm từ 2 lần trở lên.'
      },
      right: (m, kind) =>
        kind === 'good'
          ? {
              sub: `${cong(m.actualWorkDays)}/${cong(
                m.standardWorkDays
              )} công · đúng giờ`,
              main: pct(m.workDayRate),
              note: m.otMins ? `Tăng ca ${hmins(m.otMins)}` : 'Không tăng ca'
            }
          : {
              sub: `Muộn ${m.lateInCount} · Sớm ${m.earlyOutCount} (${hmins(
                m.lateEarlyMins
              )})`,
              main: `${lateEarly(m)} lần`,
              note: `Phạt -${short(m.penaltyDeduction)}`
            }
    },
    {
      id: 'task',
      icon: 'fa-list-check',
      title: 'Công việc',
      tab: 'tasks',
      good: {
        ...take(
          rows.filter(
            r =>
              r.m.taskOnTime > 0 && r.m.taskLate === 0 && r.m.taskOverdue === 0
          ),
          (a, b) => b.m.taskOnTime - a.m.taskOnTime
        ),
        empty: 'Chưa có nhân sự hoàn thành đúng hạn 100% việc đã tới hạn.'
      },
      bad: {
        ...take(
          rows.filter(
            r =>
              r.m.taskAssigned > 0 &&
              (r.m.taskOverdue > 0 || r.m.taskDoneRate < 70)
          ),
          (a, b) =>
            b.m.taskOverdue - a.m.taskOverdue ||
            a.m.taskDoneRate - b.m.taskDoneRate
        ),
        empty: 'Không có nhân sự quá hạn việc hoặc hoàn thành dưới 70%.'
      },
      right: (m, kind) => ({
        sub: `Xong ${m.taskDone}/${m.taskAssigned} việc · trễ ${m.taskLate}`,
        main: pct(m.taskDoneRate),
        note:
          kind === 'good'
            ? `Đúng hạn ${m.taskOnTime} · đang làm ${m.taskOpen}`
            : `Quá hạn ${m.taskOverdue} việc`
      })
    }
  ]
}

function SignalBox({ box, onEmp }) {
  const [kind, setKind] = useState(box.defaultKind || 'good')
  const cur = box[kind]
  const tone = kind === 'good' ? 'green' : 'rose'
  const tabs = [
    ['good', 'Tốt', 'fa-circle-check'],
    ['bad', 'Cần hỗ trợ', 'fa-triangle-exclamation']
  ]
  return (
    <section className={clsx('co-card so-sig', `tone-${tone}`)}>
      <header className="co-card-head so-sig-head">
        <h4>
          <i className={`fa-regular ${box.icon}`} aria-hidden="true"></i>{' '}
          {box.title} <InfoTip title={box.title} text={INFO.branch_signals} />
        </h4>
        <div
          className="so-sig-tabs"
          role="group"
          aria-label={`${box.title}: chọn nhóm`}
        >
          {tabs.map(([id, name, icon]) => (
            <button
              key={id}
              type="button"
              className={clsx('so-sig-tab', `is-${id}`, kind === id && 'on')}
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
            >
              <i className={`fa-regular ${icon}`} aria-hidden="true"></i>
              {name}
              <span className="so-sig-count">{box[id].count}</span>
            </button>
          ))}
        </div>
      </header>
      <div className="co-card-body">
        {!cur.list.length ? (
          <p className="co-muted mb-0">{cur.empty}</p>
        ) : (
          <ul className="so-sig-list">
            {cur.list.map(({ emp, m }) => {
              const r = box.right(m, kind)
              return (
                <li key={emp.id}>
                  <button type="button" onClick={() => onEmp(emp, box.tab)}>
                    <span>
                      <b>{emp.name}</b>
                      <small>{r.sub}</small>
                    </span>
                    <span className="r">
                      <b>{r.main}</b>
                      <small>{r.note}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {cur.count > SIG_MAX && (
          <p className="co-note so-sig-more mb-0">
            Đang hiện {SIG_MAX}/{cur.count} người
          </p>
        )}
      </div>
    </section>
  )
}

export function TabOverview({ data, onEmp }) {
  const { rows, s, p, trend } = data
  const [crit, setCrit] = useState('svc')
  const [salesMode, setSalesMode] = useState('sales')
  const isDone = salesMode === 'done'
  const d = (a, b) => (p ? delta(a, b) : undefined)
  const cmp = useMemo(
    () =>
      rows.map(({ emp, m }) => ({
        name: emp.name.split(' ').slice(-2).join(' '),
        full: emp.name,
        m
      })),
    [rows]
  )
  // Chỉ số thao tác: chỉ NV có chỉ tiêu thao tác > 0
  const cmpIdx = useMemo(() => cmp.filter(x => x.m.indexTarget > 0), [cmp])
  const mode = CMP_MONEY[crit]
  const cmpMoney = useMemo(
    () =>
      mode
        ? cmp
            .map(x => ({ ...x, v: mode.v(x.m), note: mode.note(x.m) }))
            .sort((a, b) => b.v - a.v)
        : [],
    [cmp, mode]
  )
  const signals = useMemo(() => buildSignals(rows), [rows])

  return (
    <div className="co-stack">
      {/* 5 cột × 2 dòng: dòng 1 nhân sự & vận hành · dòng 2 hiệu suất & thu nhập */}
      <div className="so-ovgrid">
        <Kpi
          k="branch_payroll"
          title="Tổng quỹ lương kỳ"
          value={<span title={money(s.fundTotal)}>{short(s.fundTotal)}</span>}
          sub={
            <Sub
              a={`Bảng lương NV: ${short(s.totalSalary)}`}
              b={
                <>
                  Đã trả {short(s.paidAmount)} · Còn phải trả{' '}
                  <b className="co-bad">{short(s.remainingPayable)}</b>
                </>
              }
              c={`Quỹ lương / DS bán: ${pct(s.payrollToSalesRatio)}`}
            />
          }
          trend={d(s.fundTotal, p?.fundTotal)}
          invertTrend
          icon="fa-wallet"
          tone="indigo"
          className="so-hl"
        />
        <Kpi
          k="branch_workdays"
          title="Ngày công toàn cơ sở"
          value={`${cong(s.actualWorkDays)}/${cong(s.standardWorkDays)}`}
          suffix=" công"
          sub={
            <Sub
              a={`Tỷ lệ đi làm ${pct(s.workDayRate)} · ${s.totalStaff} NS`}
              b={`Phụ cấp ngày: ${short(s.dailyAllowance)}`}
            />
          }
          trend={d(s.actualWorkDays, p?.actualWorkDays)}
          icon="fa-calendar-check"
          tone="blue"
        />
        <Kpi
          k="branch_overtime"
          title="Tăng ca (việc công ty)"
          value={hmins(s.otMins)}
          sub={
            <Sub
              a={`Đi sớm ${s.earlyInCount} · Về muộn ${s.lateOutCount} lần`}
              b={`Thưởng OT: ${short(s.otBonus)}`}
            />
          }
          trend={d(s.otMins, p?.otMins)}
          icon="fa-business-time"
          tone="green"
        />
        <Kpi
          k="branch_discipline"
          title="Đi muộn / Về sớm (cá nhân)"
          value={num(s.lateInCount + s.earlyOutCount)}
          suffix=" lần"
          sub={
            <Sub
              a={`Muộn ${s.lateInCount} · Sớm ${s.earlyOutCount} · ${hmins(
                s.lateEarlyMins
              )}`}
              b={`Phạt: -${short(s.penaltyDeduction)}`}
            />
          }
          trend={d(
            s.lateInCount + s.earlyOutCount,
            p ? p.lateInCount + p.earlyOutCount : undefined
          )}
          invertTrend
          icon="fa-clock"
          tone="amber"
        />
        <Kpi
          k="branch_tasks"
          title="Công việc hoàn thành"
          value={`${num(s.taskDone)}/${num(s.taskAssigned)}`}
          suffix=" việc"
          sub={
            <Sub
              a={`Tỷ lệ hoàn thành ${pct(s.taskDoneRate)}`}
              b={`Đúng hạn ${num(s.taskOnTime)} · Trễ hạn ${num(s.taskLate)}`}
              c={
                <>
                  Quá hạn <b className="co-bad">{num(s.taskOverdue)}</b> · Đang
                  làm {num(s.taskOpen)}
                </>
              }
            />
          }
          trend={d(s.taskDoneRate, p?.taskDoneRate)}
          icon="fa-list-check"
          tone="teal"
        />
        <Kpi
          k="branch_kpi_pass"
          title="Nhân sự đạt KPI doanh số"
          value={`${s.kpiPassedCount}/${s.kpiStaff}`}
          suffix=" nhân sự"
          sub={
            <Sub
              a={`Tỷ lệ đạt KPI: ${pct(s.kpiPassedRate)}`}
              b={`Mục tiêu: ${short(s.salesTarget)}`}
            />
          }
          trend={d(s.kpiPassedRate, p?.kpiPassedRate)}
          icon="fa-award"
          tone="violet"
        />
        <Kpi
          k="branch_sessions"
          title="Tổng ca dịch vụ & Chỉ số"
          value={num(s.totalSessions)}
          suffix=" ca"
          sub={
            <Sub
              a={`Đạt ${pct(s.indexAchievementRate)} chỉ tiêu (${num(
                s.indexTarget,
                1
              )} điểm)`}
              b={`Chỉ số ${num(s.totalIndex, 1)} điểm · TB ${dec(
                s.avgIndex
              )}/ca`}
            />
          }
          trend={d(s.totalSessions, p?.totalSessions)}
          icon="fa-spa"
          tone="indigo"
        />
        <Kpi
          k="session_salary"
          title="Tổng lương tour"
          value={
            <span title={money(s.totalSessionSalary)}>
              {short(s.totalSessionSalary)}
            </span>
          }
          sub={
            <Sub
              a={`TB ${short(
                s.totalSessions ? s.totalSessionSalary / s.totalSessions : 0
              )}/ca`}
              b={`Đánh giá TB ${
                s.avgRating ? `${dec(s.avgRating)}★` : '—'
              } · ${num(s.ratingCount)} lượt`}
              c={
                <>
                  Lương tour / DT dịch vụ: <b>{pct(s.tourToDoneRatio)}</b>
                </>
              }
            />
          }
          trend={d(s.totalSessionSalary, p?.totalSessionSalary)}
          icon="fa-hand-holding-dollar"
          tone="green"
        />
        <Kpi
          k="branch_commission"
          title="Tổng hoa hồng"
          value={
            <span title={money(s.totalCommission)}>
              {short(s.totalCommission)}
            </span>
          }
          sub={
            <Sub
              a={split3(
                s.productCommission,
                s.serviceCommission,
                s.cardCommission
              )}
              b={`Chiếm ${pct(
                share(s.totalCommission, s.fundTotal)
              )} quỹ lương`}
            />
          }
          trend={d(s.totalCommission, p?.totalCommission)}
          icon="fa-percent"
          tone="orange"
        />
        <Kpi
          k="branch_sales"
          title="Tổng doanh số"
          value={<span title={money(s.totalSales)}>{short(s.totalSales)}</span>}
          sub={
            <Sub
              a={`Đạt ${pct(s.salesAchievementRate)} mục tiêu`}
              b={split3(s.productSales, s.serviceSales, s.cardSales)}
            />
          }
          trend={d(s.totalSales, p?.totalSales)}
          icon="fa-arrow-trend-up"
          tone="teal"
        />
      </div>

      <div className="so-grid75">
        <Card
          title="So sánh hiệu suất từng nhân viên"
          info={INFO.branch_chart_staff_compare}
          className="so-cmp"
          action={
            <div
              className="co-chips so-mini"
              role="group"
              aria-label="Tiêu chí so sánh"
            >
              {CMP_MODES.map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  className={clsx('co-chip', crit === id && 'on')}
                  aria-pressed={crit === id}
                  onClick={() => setCrit(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          }
        >
          {crit === 'svc' ? (
            <>
              <p className="co-note mt-0">
                % chỉ số thao tác so với chỉ tiêu thao tác · chỉ nhân viên có
                chỉ tiêu ({cmpIdx.length})
              </p>
              <div className="co-chart" style={{ height: 290 }}>
                <Bar
                  plugins={[finiteTicks]}
                  data={{
                    labels: cmpIdx.map(x => x.name),
                    datasets: [
                      {
                        label: 'Chỉ số thao tác',
                        data: cmpIdx.map(
                          x => +x.m.indexAchievementRate.toFixed(1)
                        ),
                        backgroundColor: cmpIdx.map(x =>
                          x.m.indexAchievementRate >= 100
                            ? '#8b5cf6'
                            : '#c4b5fd'
                        ),
                        borderRadius: 3,
                        maxBarThickness: 18
                      },
                      {
                        type: 'line',
                        label: 'Mốc 100%',
                        data: cmpIdx.map(() => 100),
                        borderColor: '#94a3b8',
                        borderDash: [4, 4],
                        borderWidth: 1.5,
                        pointRadius: 0,
                        fill: false
                      }
                    ]
                  }}
                  options={{
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                      legend,
                      tooltip: {
                        filter: i => i.dataset.type !== 'line',
                        callbacks: {
                          title: items =>
                            cmpIdx[items[0]?.dataIndex]?.full || '',
                          label: c => {
                            const m = cmpIdx[c.dataIndex].m
                            return ` ${c.dataset.label}: ${pct(c.raw)} (${dec(
                              m.totalIndex,
                              1
                            )} / ${dec(m.indexTarget, 1)} điểm · ${num(
                              m.totalSessions
                            )} ca)`
                          }
                        }
                      }
                    },
                    scales: {
                      x: xAxis,
                      y: {
                        ...yAxis,
                        ticks: { ...yAxis.ticks, callback: v => `${v}%` }
                      }
                    }
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <p className="co-note mt-0">
                {mode.label} từng nhân viên · Tổng {short(mode.total(s))}
              </p>
              <div className="co-chart" style={{ height: 290 }}>
                <Bar
                  plugins={[finiteTicks]}
                  data={{
                    labels: cmpMoney.map(x => x.name),
                    datasets: [
                      {
                        label: mode.label,
                        data: cmpMoney.map(x => x.v),
                        backgroundColor: mode.color,
                        borderRadius: 3,
                        maxBarThickness: 18
                      }
                    ]
                  }}
                  options={{
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          title: items =>
                            cmpMoney[items[0]?.dataIndex]?.full || '',
                          label: c => {
                            const x = cmpMoney[c.dataIndex]
                            return ` ${c.dataset.label}: ${money(c.raw)}${
                              x.note ? ` (${x.note})` : ''
                            }`
                          }
                        }
                      }
                    },
                    scales: {
                      x: xAxis,
                      y: {
                        ...yAxis,
                        ticks: { ...yAxis.ticks, callback: axisM }
                      }
                    }
                  }}
                />
              </div>
            </>
          )}
        </Card>

        <Card
          title="Doanh số & Quỹ lương (12 tháng)"
          info={INFO.branch_chart_trend}
          className="so-cmp"
          action={
            <div
              className="co-chips so-mini"
              role="group"
              aria-label="Loại doanh số"
            >
              {TREND_MODES.map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  className={clsx('co-chip', salesMode === id && 'on')}
                  aria-pressed={salesMode === id}
                  onClick={() => setSalesMode(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          }
        >
          <p className="co-note mt-0">
            {isDone
              ? 'Doanh số làm dịch vụ (giá trị buổi DV đã làm) và tỷ lệ quỹ lương trên doanh số'
              : 'Doanh số bán hàng (tư vấn SP + DV) và tỷ lệ quỹ lương trên doanh số'}
          </p>
          <Combo
            height={290}
            labels={trend.map(x => `T${x.m}`)}
            sets={[
              {
                label: isDone ? 'Doanh số dịch vụ' : 'Doanh số bán hàng',
                data: trend.map(x => (isDone ? x.done : x.sales)),
                color: isDone ? '#8b5cf6' : '#3b82f6',
                maxBarThickness: 14
              },
              {
                label: 'Quỹ lương',
                data: trend.map(x => x.payroll),
                color: '#cbd5e1',
                maxBarThickness: 14
              },
              {
                type: 'line',
                label: 'Quỹ lương/DS (%)',
                data: trend.map(
                  x => +(isDone ? x.ratioDone : x.ratio).toFixed(1)
                ),
                color: '#f59e0b',
                yAxisID: 'y1'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, callback: axisM } }}
            y1={{ ticks: { color: '#f59e0b', callback: v => `${v}%` } }}
            tip={{
              title: items => mLabel(trend[items[0]?.dataIndex] || {}),
              label: c =>
                c.dataset.yAxisID === 'y1'
                  ? ` ${c.dataset.label}: ${pct(c.raw)}`
                  : ` ${c.dataset.label}: ${money(c.raw)}`
            }}
          />
        </Card>
      </div>

      <div className="co-grid4 so-sig-grid">
        {signals.map(box => (
          <SignalBox key={box.id} box={box} onEmp={onEmp} />
        ))}
      </div>
    </div>
  )
}

/* ============ 2. Hiệu suất nhân sự ============ */
export function TabMatrix({ data, onEmp, compare }) {
  const { rows, s } = data
  const [q, setQ] = useState('')
  const [kpi, setKpi] = useState('ALL')
  const [sort, setSort] = useState('sales')
  const mobile = useMobile()
  // Mobile: Nhân viên · DV thực hiện · Doanh số (% KPI)
  const ord = mobile ? [0, 5, 9] : null
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows
      .filter(({ emp, m }) => {
        if (
          t &&
          !emp.name.toLowerCase().includes(t) &&
          !emp.code.toLowerCase().includes(t)
        )
          return false
        // KPI doanh số: chỉ NV có chỉ tiêu tháng; KPI chỉ số thao tác: chỉ NV có chỉ tiêu thao tác
        const hasSales = m.salesTarget > 0
        const hasIdx = m.indexTarget > 0
        if (kpi === 'SALES_PASS')
          return hasSales && m.salesAchievementRate >= 100
        if (kpi === 'SALES_FAIL')
          return hasSales && m.salesAchievementRate < 100
        if (kpi === 'IDX_PASS') return hasIdx && m.indexAchievementRate >= 100
        if (kpi === 'IDX_FAIL') return hasIdx && m.indexAchievementRate < 100
        return true
      })
      .sort((a, b) => {
        if (sort === 'sessions') return b.m.totalSessions - a.m.totalSessions
        if (sort === 'rating')
          return (b.m.avgRating || 0) - (a.m.avgRating || 0)
        if (sort === 'index')
          return b.m.indexAchievementRate - a.m.indexAchievementRate
        if (sort === 'tour')
          return b.m.totalSessionSalary - a.m.totalSessionSalary
        if (sort === 'commission')
          return b.m.totalCommission - a.m.totalCommission
        if (sort === 'late')
          return (
            b.m.lateInCount +
              b.m.earlyOutCount -
              (a.m.lateInCount + a.m.earlyOutCount) ||
            b.m.lateEarlyMins - a.m.lateEarlyMins
          )
        if (sort === 'ot') return b.m.otMins - a.m.otMins
        if (sort === 'task')
          return (
            b.m.taskOverdue - a.m.taskOverdue ||
            a.m.taskDoneRate - b.m.taskDoneRate
          )
        return b.m.totalSales - a.m.totalSales
      })
  }, [rows, q, kpi, sort])

  return (
    <Card
      title={`Bảng hiệu suất nhân sự (${list.length})`}
      info={INFO.branch_matrix_table}
      bodyClass="p-0"
      action={
        <div className="fp-tools so-tools">
          <input
            type="search"
            className="form-control form-control-sm"
            placeholder="Tìm tên, mã NV"
            aria-label="Tìm nhân viên"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <select
            className="form-select form-select-sm"
            aria-label="Lọc KPI"
            value={kpi}
            onChange={e => setKpi(e.target.value)}
          >
            <option value="ALL">Tất cả KPI</option>
            <optgroup label="KPI doanh số">
              <option value="SALES_PASS">Doanh số: Đạt (≥100%)</option>
              <option value="SALES_FAIL">Doanh số: Chưa đạt</option>
            </optgroup>
            <optgroup label="KPI chỉ số thao tác">
              <option value="IDX_PASS">Chỉ số thao tác: Đạt (≥100%)</option>
              <option value="IDX_FAIL">Chỉ số thao tác: Chưa đạt</option>
            </optgroup>
          </select>
          <select
            className="form-select form-select-sm"
            aria-label="Sắp xếp"
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            <option value="sales">Sắp xếp: Doanh số</option>
            <option value="sessions">Sắp xếp: DV thực hiện</option>
            <option value="index">Sắp xếp: % chỉ số</option>
            <option value="tour">Sắp xếp: Lương ca</option>
            <option value="commission">Sắp xếp: Hoa hồng</option>
            <option value="late">Sắp xếp: Chuyên cần</option>
            <option value="ot">Sắp xếp: Tăng ca</option>
            <option value="task">Sắp xếp: Việc quá hạn</option>
            <option value="rating">Sắp xếp: Đánh giá</option>
          </select>
        </div>
      }
    >
      <div className="co-table-wrap so-ops-wrap">
        <table className="co-table fp-mtable so-matrix">
          <thead>
            <Tr order={ord}>
              <th>Nhân viên</th>
              <th className="r">Công</th>
              <th className="r" title="Đi muộn, về sớm (việc cá nhân)">
                Chuyên cần
              </th>
              <th className="r" title="Đi sớm, về muộn (việc công ty)">
                Tăng ca
              </th>
              <th className="r" title="Hoàn thành / được giao · quá hạn">
                Công việc
              </th>
              <th className="r">
                DV thực hiện
                <small className="so-th-sub">% chỉ số / chỉ tiêu</small>
              </th>
              <th className="r">Lương ca</th>
              <th className="r">Hoa hồng</th>
              <th className="r">Đánh giá</th>
              <th className="r">
                Doanh số
                <small className="so-th-sub">% KPI</small>
              </th>
              <th className="c">Chi tiết</th>
            </Tr>
          </thead>
          <tbody>
            {list.map(({ emp, m }) => (
              <Tr
                key={emp.id}
                order={ord}
                {...clickRow(() => onEmp(emp, 'overview'))}
              >
                <td>
                  <EmpCell emp={emp} compare={compare} sub={addrOf(emp)} />
                </td>
                <td className="r">
                  {cong(m.actualWorkDays)}/{cong(m.standardWorkDays)}
                </td>
                <td
                  className={clsx(
                    'r so-nw',
                    m.lateInCount + m.earlyOutCount > 0 && 'fp-amber'
                  )}
                  title={`Đi muộn ${m.lateInCount} · Về sớm ${m.earlyOutCount} (việc cá nhân)`}
                >
                  {m.lateInCount + m.earlyOutCount > 0 ? (
                    <>
                      {m.lateInCount + m.earlyOutCount}
                      <span className="co-muted">
                        {' '}
                        ({hmins(m.lateEarlyMins)})
                      </span>
                    </>
                  ) : (
                    <span className="co-muted">0</span>
                  )}
                </td>
                <td
                  className="r so-nw"
                  title={`Đi sớm ${m.earlyInCount} · Về muộn ${m.lateOutCount} (việc công ty)`}
                >
                  {m.otMins > 0 ? (
                    <>
                      {hmins(m.otMins)}
                      <span className="co-muted">
                        {' '}
                        ({m.earlyInCount + m.lateOutCount} lần)
                      </span>
                    </>
                  ) : (
                    <span className="co-muted">0</span>
                  )}
                </td>
                <td
                  className="r so-nw so-task-cell"
                  title={`Được giao ${m.taskAssigned} · Hoàn thành ${m.taskDone} (đúng hạn ${m.taskOnTime}, trễ ${m.taskLate}) · Quá hạn ${m.taskOverdue} · Đang làm ${m.taskOpen}`}
                >
                  <span className="good">{m.taskDone}</span>
                  <span className="co-muted">/{m.taskAssigned}</span>
                  {' · '}
                  <span className={m.taskOverdue ? 'bad' : 'co-muted'}>
                    {m.taskOverdue}
                  </span>
                </td>
                <td
                  className="r"
                  title={`${num(m.totalSessions)} ca · chỉ số ${dec(
                    m.totalIndex,
                    1
                  )} / chỉ tiêu ${dec(m.indexTarget, 1)}`}
                >
                  <b className="accent">{num(m.totalSessions)}</b>
                  <span className="so-sub2">
                    {m.indexTarget > 0 ? pct(m.indexAchievementRate) : '—'}
                  </span>
                </td>
                <td className="r" title={money(m.totalSessionSalary)}>
                  {short(m.totalSessionSalary)}
                </td>
                <td
                  className="r"
                  title={`${money(m.totalCommission)} · ${split3(
                    m.productCommission,
                    m.serviceCommission,
                    m.cardCommission
                  )}`}
                >
                  {short(m.totalCommission)}
                </td>
                <td className="r">{stars(m.avgRating)}</td>
                <td className="r" title={money(m.totalSales)}>
                  <b>{short(m.totalSales)}</b>
                  <span className="so-sub2">
                    {m.salesTarget > 0 ? (
                      <Tag tone={kpiTone(m.salesAchievementRate)}>
                        {pct(m.salesAchievementRate)}
                      </Tag>
                    ) : (
                      <span title="Không có chỉ tiêu doanh số">—</span>
                    )}
                  </span>
                </td>
                <td className="c">
                  <button
                    type="button"
                    className="btn btn-sm so-detail-btn"
                    aria-label={`Xem chi tiết ${emp.name}`}
                    onClick={e => {
                      e.stopPropagation()
                      onEmp(emp, 'overview')
                    }}
                    onKeyDown={e => e.stopPropagation()}
                  >
                    Chi tiết
                  </button>
                </td>
              </Tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={ord ? 3 : 11} className="co-empty">
                  Không có nhân sự phù hợp
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <Tr order={ord}>
              <td>Tổng / TB cơ sở</td>
              <td className="r">
                {cong(s.actualWorkDays)}/{cong(s.standardWorkDays)}
              </td>
              <td className="r">
                {num(s.lateInCount + s.earlyOutCount)}
                <span className="co-muted"> ({hmins(s.lateEarlyMins)})</span>
              </td>
              <td className="r">{hmins(s.otMins)}</td>
              <td className="r so-nw so-task-cell">
                <span className="good">{num(s.taskDone)}</span>
                <span className="co-muted">/{num(s.taskAssigned)}</span>
                {' · '}
                <span className="bad">{num(s.taskOverdue)}</span>
              </td>
              <td className="r">
                {num(s.totalSessions)}
                <span className="so-sub2">
                  {s.indexTarget > 0 ? pct(s.indexAchievementRate) : '—'}
                </span>
              </td>
              <td className="r" title={money(s.totalSessionSalary)}>
                {short(s.totalSessionSalary)}
              </td>
              <td className="r" title={money(s.totalCommission)}>
                {short(s.totalCommission)}
              </td>
              <td className="r">{stars(s.avgRating)}</td>
              <td className="r" title={money(s.totalSales)}>
                {short(s.totalSales)}
                <span className="so-sub2">{pct(s.salesAchievementRate)}</span>
              </td>
              <td></td>
            </Tr>
          </tfoot>
        </table>
      </div>
    </Card>
  )
}

/* ============ 3. Chấm công ============ */
// 4 loại ghi nhận chấm công: cá nhân -> phạt (âm), công ty -> tăng ca (dương)
export const TK = {
  diMuon: {
    title: 'Đi muộn',
    reason: 'việc cá nhân',
    count: 'lateInCount',
    mins: 'lateInMins',
    amount: 'lateInAmount',
    amountTitle: 'Phạt đi muộn',
    sign: -1
  },
  diSom: {
    title: 'Đi sớm',
    reason: 'việc công ty',
    count: 'earlyInCount',
    mins: 'earlyInMins',
    amount: 'earlyInAmount',
    amountTitle: 'Tăng ca đi sớm',
    sign: 1
  },
  veMuon: {
    title: 'Về muộn',
    reason: 'việc công ty',
    count: 'lateOutCount',
    mins: 'lateOutMins',
    amount: 'lateOutAmount',
    amountTitle: 'Tăng ca về muộn',
    sign: 1
  },
  veSom: {
    title: 'Về sớm',
    reason: 'việc cá nhân',
    count: 'earlyOutCount',
    mins: 'earlyOutMins',
    amount: 'earlyOutAmount',
    amountTitle: 'Phạt về sớm',
    sign: -1
  }
}
// Thứ tự cột: việc cá nhân (đi muộn, về sớm) rồi việc công ty (đi sớm, về muộn)
const TK_AMOUNT = ['diMuon', 'veSom', 'diSom', 'veMuon']
const signed = (v, sign) => (!v ? '0' : `${sign < 0 ? '-' : '+'}${num(v)}`)

// Nút ⓘ cạnh số lần: rê chuột hoặc bấm để xem từng lượt (ngày, ca, giờ vào – ra)
// Ô muộn/sớm: "số lần (phút) · tiền" trên 1 dòng; 0 lần và 0 đồng -> "-"
function OpsVal({ x, k }) {
  const t = TK[k]
  const cnt = x[t.count] || 0
  const amt = x[t.amount] || 0
  if (!cnt && !amt) return <span className="co-muted">-</span>
  return (
    <span className="so-ops-val">
      {cnt > 0 && <span>{timesMins(cnt, x[t.mins])}</span>}
      {cnt > 0 && amt > 0 && <span className="so-sep"> · </span>}
      {amt > 0 && (
        <span className={t.sign < 0 ? 'co-bad' : 'good'}>
          {signed(amt, t.sign)}
        </span>
      )}
    </span>
  )
}

// Bọc nội dung ô: rê chuột / focus vào ô sẽ hiện từng lượt (ngày, ca, giờ vào – ra)
function TrackPop({ name, type, list, children }) {
  const items = (list || []).filter(a => a[type])
  if (!items.length) return children
  const t = TK[type]
  return (
    <OverlayTrigger
      trigger={['hover', 'focus']}
      placement="auto"
      overlay={
        <Popover className="so-pop">
          <Popover.Header as="h3">
            {t.title} {t.reason} — {name}
          </Popover.Header>
          <Popover.Body>
            <ul className="so-pop-list">
              {items.map(a => (
                <li key={a.id}>
                  <b>
                    {a.date} ({a.shiftFrom} – {a.shiftTo})
                  </b>
                  <span>
                    Vào {a.checkIn || '—'} · Ra {a.checkOut || '—'} ·{' '}
                    {hmins(a[type].mins)}
                  </span>
                </li>
              ))}
            </ul>
          </Popover.Body>
        </Popover>
      }
    >
      <span
        className="so-pop-cell"
        tabIndex={0}
        aria-label={`${items.length} lượt ${t.title.toLowerCase()} của ${name}`}
      >
        {children}
      </span>
    </OverlayTrigger>
  )
}

export function TabOps({ data, onEmp, compare }) {
  const { rows, s } = data
  const ord = useMobile() ? [0, 1, 3] : null
  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="branch_workdays"
          title="Ngày công toàn cơ sở"
          value={`${cong(s.actualWorkDays)}/${cong(s.standardWorkDays)}`}
          suffix=" công"
          sub={`Đạt ${pct(s.workDayRate)} · ${num(
            s.checkInDays
          )} ngày có chấm công`}
          icon="fa-calendar-check"
          tone="blue"
        />
        <Kpi
          k="emp_attendance_salary"
          title="Lương chấm công & Phụ cấp ngày"
          value={
            <span title={money(s.workDaySalary + s.dailyAllowance)}>
              {short(s.workDaySalary + s.dailyAllowance)}
            </span>
          }
          sub={`Lương công ${short(s.workDaySalary)} · PC ngày ${short(
            s.dailyAllowance
          )}`}
          icon="fa-calendar-days"
          tone="indigo"
        />
        <Kpi
          k="overtime"
          title="Tăng ca (việc công ty)"
          value={hmins(s.otMins)}
          sub={
            <Sub
              a={`Đi sớm: ${num(s.earlyInCount)} lần · ${hmins(
                s.earlyInMins
              )} · +${short(s.earlyInAmount)}`}
              b={`Về muộn: ${num(s.lateOutCount)} lần · ${hmins(
                s.lateOutMins
              )} · +${short(s.lateOutAmount)}`}
              c={`Tổng tăng ca: +${short(s.otBonus)}`}
            />
          }
          icon="fa-business-time"
          tone="green"
        />
        <Kpi
          k="late_early"
          title="Đi muộn / Về sớm (cá nhân)"
          value={num(s.lateInCount + s.earlyOutCount)}
          suffix=" lần"
          sub={
            <Sub
              a={`Đi muộn: ${num(s.lateInCount)} lần · ${hmins(
                s.lateInMins
              )} · -${short(s.lateInAmount)}`}
              b={`Về sớm: ${num(s.earlyOutCount)} lần · ${hmins(
                s.earlyOutMins
              )} · -${short(s.earlyOutAmount)}`}
              c={`Tổng phạt: -${short(s.penaltyDeduction)}`}
            />
          }
          icon="fa-clock"
          tone="amber"
        />
      </div>

      <Card
        title="Chấm công tháng từng nhân sự"
        info={INFO.branch_ops_table}
        bodyClass="p-0"
      >
        <div className="co-table-wrap so-ops-wrap">
          <table className="co-table fp-mtable so-ops">
            <thead>
              <Tr order={ord}>
                <th>Nhân viên</th>
                <th className="r">Công</th>
                <th className="r">PC ngày</th>
                <th className="r">Lương CC</th>
                {TK_AMOUNT.map(k => (
                  <th key={k} className="r">
                    <span className="so-th-i">
                      {TK[k].title}
                      <InfoTip
                        title={`${TK[k].title} (${TK[k].reason})`}
                        text={`Số lần (phút) · Tiền — ${
                          TK[k].sign < 0
                            ? 'việc cá nhân, bị phạt'
                            : 'việc công ty, được cộng tiền tăng ca'
                        }`}
                      />
                    </span>
                  </th>
                ))}
              </Tr>
            </thead>
            <tbody>
              {rows.map(({ emp, m, att }) => (
                <Tr
                  key={emp.id}
                  order={ord}
                  {...clickRow(() => onEmp(emp, 'attendance'))}
                >
                  <td>
                    <EmpCell emp={emp} compare={compare} sub={addrOf(emp)} />
                  </td>
                  <td className="r b">
                    {cong(m.actualWorkDays)}
                    <span className="co-muted">
                      /{cong(m.standardWorkDays)}
                    </span>
                  </td>
                  <td className="r" title={money(m.dailyAllowance)}>
                    {num(m.dailyAllowance)}
                  </td>
                  <td className="r b" title={money(m.workDaySalary)}>
                    {num(m.workDaySalary)}
                  </td>
                  {TK_AMOUNT.map(k => (
                    <td key={k} className="r">
                      <TrackPop name={emp.name} type={k} list={att}>
                        <OpsVal x={m} k={k} />
                      </TrackPop>
                    </td>
                  ))}
                </Tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={ord ? 3 : 8} className="co-empty">
                    Chưa có dữ liệu chấm công
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <Tr order={ord}>
                <td>Tổng cơ sở</td>
                <td className="r">
                  {cong(s.actualWorkDays)}/{cong(s.standardWorkDays)}
                </td>
                <td className="r">{num(s.dailyAllowance)}</td>
                <td className="r">{num(s.workDaySalary)}</td>
                {TK_AMOUNT.map(k => (
                  <td key={k} className="r">
                    <OpsVal x={s} k={k} />
                  </td>
                ))}
              </Tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ============ 4. Quỹ lương ============ */
// 12 màu phân biệt cho biểu đồ tròn thu nhập nhân viên
/* ============ Tab Giao việc (UserToDo) ============ */
const TASK_STAFF_FILTERS = [
  ['all', 'Có việc'],
  ['overdue', 'Có việc quá hạn'],
  ['late', 'Có việc trễ hạn'],
  ['open', 'Đang làm']
]
export function TabTasks({ data, onEmp, compare }) {
  const { rows, s, p, trend = [] } = data
  const d = (a, b) => (p ? delta(a, b) : undefined)
  const [filter, setFilter] = useState('all')
  const ord = useMobile() ? [0, 1, 5] : null
  const withTask = rows.filter(r => r.m.taskAssigned > 0)
  const list = useMemo(() => {
    const f = {
      all: () => true,
      overdue: r => r.m.taskOverdue > 0,
      late: r => r.m.taskLate > 0,
      open: r => r.m.taskOpen > 0
    }[filter]
    return withTask
      .filter(f)
      .sort(
        (a, b) =>
          b.m.taskOverdue - a.m.taskOverdue ||
          b.m.taskAssigned - a.m.taskAssigned
      )
  }, [withTask, filter])
  const taskBox = useMemo(
    () => buildSignals(rows).find(b => b.id === 'task'),
    [rows]
  )
  const series = trend.slice(-12)
  const labels = series.map(x => `T${x.m}`)
  const ta = x => x.a || {}
  const sum = k => list.reduce((a, r) => a + r.m[k], 0)
  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="task_assigned"
          title="Việc được giao"
          value={num(s.taskAssigned)}
          suffix=" việc"
          sub={
            <Sub
              a={`${num(withTask.length)}/${num(s.totalStaff)} nhân sự có việc`}
              b={`Đang làm ${num(s.taskOpen)} việc`}
            />
          }
          trend={d(s.taskAssigned, p?.taskAssigned)}
          icon="fa-list-check"
          tone="indigo"
          className="so-hl"
        />
        <Kpi
          k="task_done"
          title="Hoàn thành"
          value={num(s.taskDone)}
          suffix=" việc"
          sub={`Tỷ lệ hoàn thành ${pct(s.taskDoneRate)}`}
          trend={d(s.taskDoneRate, p?.taskDoneRate)}
          icon="fa-circle-check"
          tone="green"
        />
        <Kpi
          k="task_ontime"
          title="Đúng hạn"
          value={num(s.taskOnTime)}
          suffix=" việc"
          sub={
            <Sub
              a={`Tỷ lệ đúng hạn ${pct(s.taskOnTimeRate)}`}
              b={`Hoàn thành sau hạn (trễ hạn): ${num(s.taskLate)}`}
            />
          }
          trend={d(s.taskOnTimeRate, p?.taskOnTimeRate)}
          icon="fa-calendar-check"
          tone="teal"
        />
        <Kpi
          k="task_overdue"
          title="Quá hạn"
          value={num(s.taskOverdue)}
          suffix=" việc"
          sub={`${num(s.taskOverdueStaff)} nhân sự có việc quá hạn`}
          trend={d(s.taskOverdue, p?.taskOverdue)}
          invertTrend
          icon="fa-triangle-exclamation"
          tone="rose"
        />
      </div>

      <div className="so-grid48">
        {taskBox && <SignalBox box={taskBox} onEmp={onEmp} />}
        <Card title="Công việc 12 tháng" info={INFO.task_chart}>
          <Combo
            stacked
            labels={labels}
            sets={[
              {
                label: 'Đúng hạn',
                data: series.map(x => ta(x).taskOnTime || 0),
                color: '#10b981'
              },
              {
                label: 'Trễ hạn',
                data: series.map(x => ta(x).taskLate || 0),
                color: '#f59e0b'
              },
              {
                label: 'Quá hạn',
                data: series.map(x => ta(x).taskOverdue || 0),
                color: '#f43f5e'
              },
              {
                label: 'Đang làm',
                data: series.map(x => ta(x).taskOpen || 0),
                color: '#cbd5e1'
              },
              {
                type: 'line',
                label: 'Tỷ lệ hoàn thành',
                data: series.map(x => +(ta(x).taskDoneRate || 0).toFixed(1)),
                color: '#0f766e',
                yAxisID: 'y1'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, precision: 0 } }}
            y1={{
              min: 0,
              max: 100,
              ticks: { color: '#0f766e', callback: v => `${v}%` }
            }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c =>
                c.dataset.yAxisID === 'y1'
                  ? ` ${c.dataset.label}: ${pct(c.raw)}`
                  : ` ${c.dataset.label}: ${num(c.raw)} việc`
            }}
          />
        </Card>
      </div>

      <Card
        title="Công việc từng nhân sự"
        info={INFO.task_table}
        bodyClass="p-0"
        action={
          <div className="co-chips" role="group" aria-label="Lọc nhân sự">
            {TASK_STAFF_FILTERS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={clsx('co-chip', filter === id && 'on')}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {name}
              </button>
            ))}
          </div>
        }
      >
        {!list.length ? (
          <div className="co-empty">Không có nhân sự phù hợp.</div>
        ) : (
          <div className="co-table-wrap so-ops-wrap">
            <table className="co-table fp-mtable">
              <thead>
                <Tr order={ord}>
                  <th>Nhân viên</th>
                  <th className="r">Được giao</th>
                  <th className="r">Hoàn thành</th>
                  <th className="r">Đúng hạn</th>
                  <th className="r">Trễ hạn</th>
                  <th className="r">Quá hạn</th>
                  <th className="r">Đang làm</th>
                </Tr>
              </thead>
              <tbody>
                {list.map(({ emp, m }) => (
                  <Tr
                    key={emp.id}
                    order={ord}
                    {...clickRow(() => onEmp(emp, 'tasks'))}
                  >
                    <td>
                      <EmpCell emp={emp} compare={compare} sub={addrOf(emp)} />
                    </td>
                    <td className="r b">{num(m.taskAssigned)}</td>
                    <td className="r">
                      {num(m.taskDone)}
                      <span className="so-sub2">{pct(m.taskDoneRate)}</span>
                    </td>
                    <td className="r co-good">{m.taskOnTime || '-'}</td>
                    <td className="r fp-amber">{m.taskLate || '-'}</td>
                    <td className="r co-bad">{m.taskOverdue || '-'}</td>
                    <td className="r">{m.taskOpen || '-'}</td>
                  </Tr>
                ))}
              </tbody>
              <tfoot>
                <Tr order={ord}>
                  <td>Tổng {num(list.length)} nhân sự</td>
                  <td className="r">{num(sum('taskAssigned'))}</td>
                  <td className="r">{num(sum('taskDone'))}</td>
                  <td className="r">{num(sum('taskOnTime'))}</td>
                  <td className="r">{num(sum('taskLate'))}</td>
                  <td className="r">{num(sum('taskOverdue'))}</td>
                  <td className="r">{num(sum('taskOpen'))}</td>
                </Tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
      <p className="co-note mb-0">
        Việc làm chung nhiều người được tính cho từng người ở bảng trên, nhưng
        chỉ tính 1 lần ở các box tổng. Bấm vào nhân viên để xem danh sách việc
        chi tiết.
      </p>
    </div>
  )
}

const EMP_COLORS = [
  '#4f46e5',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#3b82f6',
  '#84cc16',
  '#64748b'
]
/* Quỹ lương công ty trả = Thu nhập dự kiến (LUONG_DU_KIEN) + BHXH công ty đóng.
   BHXH công ty = 21,5% mức đóng BHXH (chỉ chế độ bảng lương nâng cao; API trả bhxh = 10,5% phần NV). */
const BHXH_CO = 21.5
const BHXH_NV = 10.5
function fundOf(s, live) {
  const g = k => Number(s[k]) || 0
  const daily = g('dailyAllowance')
  const ot = g('otBonus')
  const pen = g('penaltyDeduction')
  const month = g('monthlyAllowance')
  const bonus = g('otherBonus')
  const fine = g('otherPenalty')
  const tour = g('totalSessionSalary')
  const comm = g('totalCommission')
  const kpi = g('kpiBonus')
  const rest = daily - pen + ot + month + bonus - fine + tour + comm + kpi
  // Thật: lương chấm công gốc = phần còn lại của thu nhập dự kiến (lương chấm công
  // của bảng lương đã gồm OT, phạt muộn/sớm và có thể gồm phụ cấp ngày)
  const income = live ? g('incomeExpected') : g('workDaySalary') + rest
  const base = live ? income - rest : g('workDaySalary')
  const bhxhCo =
    s.bhxhCompany !== undefined
      ? g('bhxhCompany')
      : Math.round((g('bhxh') * BHXH_CO) / BHXH_NV)
  const groups = [
    {
      name: 'Chấm công',
      color: '#4f46e5',
      items: [
        ['Lương chấm công', base],
        ['Phụ cấp ngày', daily],
        ['Phạt chuyên cần (đi muộn, về sớm)', -pen],
        ['Tăng ca (OT)', ot],
        ['Phụ cấp tháng', month]
      ]
    },
    {
      name: 'Thưởng / phạt',
      color: '#f59e0b',
      items: [
        ['Thưởng', bonus],
        ['Phạt', -fine]
      ]
    },
    {
      name: 'Dịch vụ & bán hàng',
      color: '#10b981',
      items: [
        ['Lương tour', tour],
        ['Hoa hồng', comm],
        ['KPI doanh số', kpi]
      ]
    }
  ].map(x => ({ ...x, total: x.items.reduce((a, [, v]) => a + v, 0) }))
  return { groups, income, bhxhCo, total: income + bhxhCo }
}

const FUND_COLORS = [
  '#4f46e5',
  '#06b6d4',
  '#8b5cf6',
  '#3b82f6',
  '#f59e0b',
  '#10b981',
  '#14b8a6',
  '#ec4899',
  '#64748b'
]

// Biểu đồ tròn nhỏ đặt trong card (không kèm chú thích; chú thích là danh sách bên dưới)
function MiniDonut({ data, colors, center, height = 190 }) {
  const shown = data.filter(d => d.value > 0)
  const total = shown.reduce((a, d) => a + d.value, 0)
  if (!total) return <div className="co-empty">Chưa có dữ liệu</div>
  return (
    <div className="co-donut-chart" style={{ height }}>
      <Doughnut
        data={{
          labels: shown.map(d => d.name),
          datasets: [
            {
              data: shown.map(d => d.value),
              backgroundColor: shown.map(d => d.color || colors[0]),
              borderWidth: 2,
              borderColor: '#fff'
            }
          ]
        }}
        options={{
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: c =>
                  ` ${c.label}: ${money(c.raw)} (${pct(share(c.raw, total))})`
              }
            }
          }
        }}
      />
      <div className="co-donut-total" aria-hidden="true">
        <b>{center}</b>
      </div>
    </div>
  )
}

function FundCard({ fund }) {
  const { groups, income, bhxhCo, total } = fund
  // Lát tròn: các cấu phần dương + BHXH công ty đóng (khoản phạt không vẽ)
  const slices = []
  groups.forEach(gr =>
    gr.items.forEach(([name, v]) => v > 0 && slices.push({ name, value: v }))
  )
  if (bhxhCo > 0) slices.push({ name: 'BHXH công ty đóng', value: bhxhCo })
  slices.forEach((x, i) => (x.color = FUND_COLORS[i % FUND_COLORS.length]))
  const colorOf = name => slices.find(x => x.name === name)?.color
  const val = v => (
    <b className={clsx(v < 0 && 'co-bad')} title={money(v)}>
      {v < 0 ? '−' : ''}
      {short(Math.abs(v))}
      <small>{pct(share(Math.abs(v), total))}</small>
    </b>
  )
  const label = name => (
    <span>
      <i
        className="so-fund-dot"
        style={{ background: colorOf(name) || 'transparent' }}
        aria-hidden="true"
      />
      {name}
    </span>
  )
  return (
    <Card
      title="Cơ cấu quỹ lương"
      info={INFO.branch_payroll_structure}
      bodyClass="so-fund"
    >
      <MiniDonut
        data={slices}
        colors={FUND_COLORS}
        center={short(total)}
        height={200}
      />
      {groups.map(gr => (
        <div key={gr.name} className="so-fund-grp">
          <div className="so-fund-head">
            <span>{gr.name}</span>
            {val(gr.total)}
          </div>
          {gr.items.map(([name, v]) => (
            <div key={name} className="so-fund-row">
              {label(name)}
              {val(v)}
            </div>
          ))}
        </div>
      ))}
      <div className="so-fund-head so-fund-sum">
        <span>Thu nhập dự kiến</span>
        {val(income)}
      </div>
      <div className="so-fund-row">
        {label('BHXH công ty đóng')}
        {val(bhxhCo)}
      </div>
      <div className="so-fund-head so-fund-sum so-fund-end">
        <span>= Quỹ lương công ty trả</span>
        {val(total)}
      </div>
    </Card>
  )
}

// Quỹ lương theo nhân viên (kỳ đang xem)
function FundByEmpCard({ rows, onEmp }) {
  const list = rows
    .map(({ emp, m }) => ({
      emp,
      name: emp.name,
      value: m.fundTotal ?? m.totalSalary ?? 0
    }))
    .sort((a, b) => b.value - a.value)
    .map((x, i) => ({ ...x, color: EMP_COLORS[i % EMP_COLORS.length] }))
  const total = list.reduce((a, x) => a + x.value, 0)
  return (
    <Card
      title="Quỹ lương theo nhân viên"
      info={INFO.branch_income_donut}
      bodyClass="so-fund"
    >
      <MiniDonut
        data={list}
        colors={EMP_COLORS}
        center={short(total)}
        height={200}
      />
      <div className="so-fund-emps">
        {list.map(x => (
          <div key={x.emp.id} className="so-fund-row">
            <span>
              <i
                className="so-fund-dot"
                style={{ background: x.value > 0 ? x.color : 'transparent' }}
                aria-hidden="true"
              />
              <button
                type="button"
                className="so-link so-link-plain"
                title={`${x.name} — xem bảng lương`}
                onClick={() => onEmp(x.emp, 'salary')}
              >
                {x.name}
              </button>
            </span>
            <b title={money(x.value)}>
              {x.value ? short(x.value) : '-'}
              <small>{pct(share(x.value, total))}</small>
            </b>
          </div>
        ))}
      </div>
      <div className="so-fund-head so-fund-sum so-fund-end">
        <span>Tổng quỹ lương</span>
        <b title={money(total)}>
          {short(total)}
          <small>100%</small>
        </b>
      </div>
    </Card>
  )
}

export function TabPayroll({ data, onEmp, live }) {
  const { rows, s, p, year } = data
  const fund = useMemo(() => fundOf(s, live), [s, live])
  const g = k => Number(s[k]) || 0
  const fundTotal = s.fundTotal ?? fund.total
  const contrib = g('bhxh') + g('tncn') // tiền NV nộp (khấu trừ từ lương NV)
  const paid = g('paidAmount')
  const remain = fundTotal - contrib - paid

  // Bảng 12 tháng của năm: NV xếp theo tổng quỹ lương năm giảm dần
  const yRows = useMemo(() => {
    if (!year) return []
    return year.emps
      .map(emp => ({
        emp,
        total: year.months.reduce((a, x) => a + (x.byEmp[emp.id] || 0), 0)
      }))
      .sort((a, b) => b.total - a.total)
  }, [year])
  const yTotal = year ? year.months.reduce((a, x) => a + x.total, 0) : 0
  const cell = (v, future) =>
    future || !v ? '-' : <span title={money(v)}>{short(v)}</span>

  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="branch_payroll"
          title="Tổng quỹ lương (công ty trả)"
          value={<span title={money(fundTotal)}>{short(fundTotal)}</span>}
          sub={
            <Sub
              a={`Thu nhập dự kiến ${short(fund.income)}`}
              b={`BHXH công ty đóng ${short(fund.bhxhCo)}`}
            />
          }
          trend={p ? delta(fundTotal, p.fundTotal) : undefined}
          invertTrend
          icon="fa-wallet"
          tone="indigo"
          className="so-hl"
        />
        <Kpi
          k="pay_emp_contrib"
          title="Tiền NV nộp (BHXH, Thuế TNCN)"
          value={<span title={money(contrib)}>{short(contrib)}</span>}
          sub={
            <Sub
              a={`BHXH NV 10,5%: ${short(g('bhxh'))}`}
              b={`Thuế TNCN: ${short(g('tncn'))}`}
            />
          }
          icon="fa-building-columns"
          tone="amber"
        />
        <Kpi
          k="pay_paid"
          title="Đã trả"
          value={<span title={money(paid)}>{short(paid)}</span>}
          sub="Phiếu chi lương − thu giữ lương (không gồm tạm ứng)"
          icon="fa-money-check-dollar"
          tone="green"
        />
        <Kpi
          k="pay_remain"
          title="Còn lại"
          value={<span title={money(remain)}>{short(remain)}</span>}
          sub="Quỹ lương − Tiền NV nộp − Đã trả"
          icon="fa-hourglass-half"
          tone="rose"
        />
      </div>

      <div className="co-grid2 so-fund-grid">
        <FundCard fund={fund} />
        <FundByEmpCard rows={rows} onEmp={onEmp} />
      </div>

      {year && (
        <Card
          title={`Quỹ lương từng nhân viên theo tháng — năm ${year.y}`}
          info={INFO.branch_income_share}
          bodyClass="p-0"
        >
          <div className="co-table-wrap so-ops-wrap">
            <table className="co-table so-income">
              <thead>
                <tr>
                  <th scope="col">Nhân viên</th>
                  {year.months.map(x => (
                    <th key={x.m} scope="col" className="r">
                      T{x.m}
                    </th>
                  ))}
                  <th scope="col" className="r">
                    Cả năm
                  </th>
                </tr>
              </thead>
              <tbody>
                {yRows.map(({ emp, total }) => (
                  <tr key={emp.id}>
                    <th scope="row">
                      <button
                        type="button"
                        className="so-link so-link-plain"
                        title={`${emp.name} — xem bảng lương`}
                        onClick={() => onEmp(emp, 'salary')}
                      >
                        {emp.name}
                      </button>
                    </th>
                    {year.months.map(x => (
                      <td key={x.m} className="r">
                        {cell(x.byEmp[emp.id], x.future)}
                      </td>
                    ))}
                    <td className="r b">{cell(total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Tổng quỹ lương</th>
                  {year.months.map(x => (
                    <td key={x.m} className="r">
                      {cell(x.total, x.future)}
                    </td>
                  ))}
                  <td className="r">{cell(yTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

/* ============ Chi tiết nhân viên (5 tab) ============ */
export const EMP_TABS = [
  { id: 'overview', name: 'Tổng quan', icon: 'fa-gauge-high' },
  { id: 'attendance', name: 'Chấm công', icon: 'fa-clock' },
  { id: 'services', name: 'Hiệu suất dịch vụ', icon: 'fa-spa' },
  { id: 'sales', name: 'Doanh số & KPI', icon: 'fa-arrow-trend-up' },
  { id: 'commission', name: 'Hoa hồng bán hàng', icon: 'fa-percent' },
  { id: 'tasks', name: 'Công việc', icon: 'fa-list-check' },
  { id: 'salary', name: 'Lương & Thu nhập', icon: 'fa-wallet' }
]

// Trạng thái ngày chấm công -> [class màu, nhãn ngắn trong ô lịch]
const DAY_CLS = {
  'Đủ công': ['ok', 'Đủ'],
  'Nửa công': ['half', '½ công'],
  'Tăng ca': ['ot', 'Tăng ca'],
  'Đi muộn': ['late', 'Muộn'],
  'Về sớm': ['early', 'Sớm'],
  'Muộn & sớm': ['both', 'Muộn+sớm'],
  'Không chấm công': ['off', '—']
}
const TRACK_FILTERS = [
  ['ALL', 'Tất cả lượt'],
  ['MARK', 'Có ghi nhận'],
  ['diMuon', 'Đi muộn (cá nhân)'],
  ['veSom', 'Về sớm (cá nhân)'],
  ['diSom', 'Đi sớm (công ty)'],
  ['veMuon', 'Về muộn (công ty)']
]
const trackMarks = a =>
  ['diMuon', 'veSom', 'diSom', 'veMuon']
    .filter(k => a[k])
    .map(k => ({ k, ...TK[k], ...a[k] }))
const WEEKS = [
  ['Tuần 1 (1–7)', 1, 7],
  ['Tuần 2 (8–14)', 8, 14],
  ['Tuần 3 (15–21)', 15, 21],
  ['Tuần 4 (22–31)', 22, 31]
]

export function EmployeeView({
  emp,
  tab,
  setTab,
  months,
  prev,
  staff,
  onSwitch,
  onBack,
  open,
  compare,
  liveByMon // dữ liệu /nhan-vien/tong-quan-1 đã tải (null = chạy mô phỏng)
}) {
  const mobile = useMobile()
  const isLive = !!liveByMon
  const end = months[months.length - 1]
  const last12 = useMemo(() => lastMonths(end, 12), [end])

  // Mô phỏng (khi chưa có API)
  const mock = useMemo(
    () => (isLive ? null : aggregateEmployee(emp, months)),
    [isLive, emp, months]
  )

  // Thật: danh sách chi tiết (ca DV, doanh số, công việc, chấm công) theo các tháng của kỳ
  const [det, setDet] = useState({ status: 'idle' })
  const [reload, setReload] = useState(0)
  useEffect(() => {
    if (!isLive) return undefined
    let alive = true
    setDet({ status: 'loading' })
    fetchEmpDetail(emp.id, months)
      .then(x => alive && setDet({ status: 'ok', ...x }))
      .catch(err => {
        if (!alive) return
        console.log(err)
        setDet({
          status: 'error',
          error: err?.message || 'Không tải được chi tiết nhân viên'
        })
      })
    return () => {
      alive = false
    }
  }, [isLive, emp.id, months, reload])

  const m = useMemo(
    () => (isLive ? empMetrics(liveByMon, months, emp.id) : mock.metrics),
    [isLive, liveByMon, months, emp.id, mock]
  )
  const pv = useMemo(() => {
    if (!prev) return null
    return isLive
      ? empMetrics(liveByMon, prev, emp.id)
      : aggregateEmployee(emp, prev).metrics
  }, [isLive, liveByMon, prev, emp])
  const d = (a, b) => (pv ? delta(a, b) : undefined)
  const series = useMemo(
    () =>
      last12.map(x => ({
        ...x,
        a: isLive
          ? empMetrics(liveByMon, [x], emp.id)
          : aggregateEmployee(emp, [x]).metrics
      })),
    [isLive, liveByMon, emp, last12]
  )
  const cur = useMemo(() => {
    if (!isLive) return mock
    return {
      sessions: det.sessions || [],
      sales: det.sales || [],
      tasks: det.tasks || [],
      attendance: det.attendance || []
    }
  }, [isLive, mock, det])

  // Tháng cuối kỳ: lịch chấm công + ca DV theo tuần
  const endRec = isLive ? null : monthData(emp, end.y, end.m)
  const cal = isLive ? calendarOf(cur.attendance, end) : endRec.attendance
  const endSessions = isLive
    ? cur.sessions.filter(s => {
        const [, mm, yy] = String(s.date).split('/')
        return Number(mm) === end.m && Number(yy) === end.y
      })
    : endRec.sessions
  // Bảng lương 12 tháng (mới nhất trước)
  const salaryRows = useMemo(
    () =>
      [...last12]
        .reverse()
        .map(x =>
          isLive
            ? { ...x, payroll: empPayroll(liveByMon, x, emp.id), policy: null }
            : { ...x, ...monthData(emp, x.y, x.m) }
        ),
    [isLive, liveByMon, last12, emp]
  )
  const needList = ['attendance', 'services', 'sales', 'commission', 'tasks']

  return (
    <div className="co-stack so-empview">
      <section className="so-emp-head">
        <button
          type="button"
          className="co-btn so-back"
          onClick={onBack}
          aria-label="Quay lại danh sách nhân sự"
        >
          <i className="fa-regular fa-arrow-left" aria-hidden="true"></i>
          <span>Quay lại</span>
        </button>
        <span
          className={clsx('so-ava lg', `tone-${emp.tone}`)}
          aria-hidden="true"
        >
          {emp.initials}
        </span>
        <div className="so-emp-info">
          <h3>{emp.name}</h3>
          <p>
            {emp.code}
            {emp.live ? '' : ` · ${emp.role} · Vào làm ${emp.startDate}`}
            {compare && emp.stockName ? ` · ${emp.stockName}` : ''}{' '}
            {emp.status && (
              <Tag tone={emp.status === 'Thử việc' ? 'amber' : 'green'}>
                {emp.status}
              </Tag>
            )}
          </p>
        </div>
        <label className="so-switch">
          <span className="sr-only">Chuyển nhân viên</span>
          <select
            className="form-select form-select-sm"
            value={emp.id}
            onChange={e => onSwitch(Number(e.target.value))}
          >
            {staff.map(x => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="co-chips so-emp-tabs" role="tablist">
        {EMP_TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={clsx('co-chip', tab === t.id && 'on')}
            onClick={() => setTab(t.id)}
          >
            <i className={`fa-regular ${t.icon}`} aria-hidden="true"></i>
            {t.name}
          </button>
        ))}
      </div>

      {isLive && needList.includes(tab) && det.status === 'loading' && (
        <p className="co-note mb-0" role="status">
          Đang tải chi tiết nhân viên…
        </p>
      )}
      {isLive && needList.includes(tab) && det.status === 'error' && (
        <p className="co-note so-demo mb-0" role="alert">
          {det.error}{' '}
          <button
            type="button"
            className="btn btn-sm btn-link p-0"
            onClick={() => setReload(x => x + 1)}
          >
            Tải lại
          </button>
        </p>
      )}

      {tab === 'overview' && (
        <EmpOverview m={m} d={d} pv={pv} series={series} setTab={setTab} />
      )}
      {tab === 'attendance' && (
        <EmpAttendance
          m={m}
          cur={cur}
          cal={cal}
          endSessions={endSessions}
          trend={series.slice(-6)}
          end={end}
          open={open}
          mobile={mobile}
        />
      )}
      {tab === 'services' && (
        <EmpServices
          m={m}
          cur={cur}
          open={open}
          mobile={mobile}
          isLive={isLive}
        />
      )}
      {tab === 'sales' && (
        <EmpSales
          m={m}
          d={d}
          pv={pv}
          cur={cur}
          policy={isLive ? null : endRec.policy}
          open={open}
          mobile={mobile}
        />
      )}
      {tab === 'commission' && (
        <EmpCommission m={m} d={d} pv={pv} cur={cur} mobile={mobile} />
      )}
      {tab === 'tasks' && <EmpTasks m={m} cur={cur} mobile={mobile} />}
      {tab === 'salary' && (
        <EmpSalary
          m={m}
          emp={emp}
          list={salaryRows}
          open={open}
          mobile={mobile}
        />
      )}
    </div>
  )
}

function EmpOverview({ m, d, pv, series, setTab }) {
  const [win, setWin] = useState(12)
  const go = (t, title) => ({
    onOpen: () => setTab(t),
    goText: 'Chi tiết',
    goLabel: `${title}: xem chi tiết`
  })
  const labels = series.map(x => `T${x.m}`)
  const sw = win === 6 ? series.slice(6) : series
  // Chỉ vẽ đường chỉ tiêu khi nhân viên có chỉ tiêu (KTV thường không có chỉ tiêu doanh số)
  const hasSalesTarget = series.some(x => x.a.salesTarget > 0)
  const hasIdxTarget = series.some(x => x.a.indexTarget > 0)
  return (
    <div className="co-stack">
      <div className="so-empgrid">
        <Kpi
          k="work_days"
          title="Ngày công"
          value={`${cong(m.actualWorkDays)}/${cong(m.standardWorkDays)}`}
          suffix=" công"
          sub={
            <Sub
              a={`Hoàn thành ${pct(m.workDayRate)}`}
              b={`${m.checkInDays} ngày có chấm công`}
            />
          }
          trend={d(m.actualWorkDays, pv?.actualWorkDays)}
          icon="fa-calendar-check"
          tone="blue"
          {...go('attendance', 'Ngày công')}
        />
        <Kpi
          k="emp_attendance_salary"
          title="Lương chấm công"
          value={
            <span title={money(m.workDaySalary)}>{short(m.workDaySalary)}</span>
          }
          sub={
            <Sub
              a={`Phụ cấp ngày: ${short(m.dailyAllowance)}`}
              b={`${m.allowanceDays} ngày đủ · ${m.halfAllowanceDays} ngày ½`}
            />
          }
          trend={d(m.workDaySalary, pv?.workDaySalary)}
          icon="fa-calendar-days"
          tone="indigo"
          {...go('attendance', 'Lương chấm công')}
        />
        <Kpi
          k="overtime"
          title="Tăng ca (việc công ty)"
          value={hmins(m.otMins)}
          sub={
            <Sub
              a={`Đi sớm ${m.earlyInCount} · Về muộn ${m.lateOutCount} lần`}
              b={`Tiền tăng ca: +${short(m.otBonus)}`}
            />
          }
          trend={d(m.otMins, pv?.otMins)}
          icon="fa-business-time"
          tone="green"
          {...go('attendance', 'Tăng ca')}
        />
        <Kpi
          k="late_early"
          title="Đi muộn / Về sớm (cá nhân)"
          value={`${m.lateInCount} / ${m.earlyOutCount}`}
          suffix=" lần"
          sub={
            <Sub
              a={`Tổng ${hmins(m.lateEarlyMins)}`}
              b={`Phạt: -${short(m.penaltyDeduction)}`}
            />
          }
          trend={d(
            m.lateInCount + m.earlyOutCount,
            pv ? pv.lateInCount + pv.earlyOutCount : undefined
          )}
          invertTrend
          icon="fa-clock"
          tone="amber"
          {...go('attendance', 'Đi muộn về sớm')}
        />
        <Kpi
          k="total_sessions"
          title="Tổng số ca dịch vụ"
          value={num(m.totalSessions)}
          suffix=" ca"
          sub={
            <Sub
              a={`Đánh giá TB: ${
                m.avgRating ? `${dec(m.avgRating)} ★` : '—'
              } · ${num(m.ratingCount)} lượt (${pct(m.ratedRate)})`}
              b={`Tỷ lệ 5 sao: ${pct(m.fiveStarRate)} · TB ${dec(
                m.sessionsPerWorkDay,
                1
              )} ca/ngày`}
            />
          }
          trend={d(m.totalSessions, pv?.totalSessions)}
          icon="fa-spa"
          tone="violet"
          {...go('services', 'Số ca dịch vụ')}
        />
        <Kpi
          k="service_index"
          title="Tổng chỉ số dịch vụ"
          value={num(m.totalIndex, 1)}
          suffix=" điểm"
          sub={
            <Sub
              a={`TB/ca: ${dec(m.avgIndex)} điểm`}
              b={`TB ${dec(m.sessionsPerWorkDay, 1)} ca/ngày`}
            />
          }
          trend={d(m.totalIndex, pv?.totalIndex)}
          icon="fa-layer-group"
          tone="cyan"
          {...go('services', 'Chỉ số dịch vụ')}
        />
        <Kpi
          k="done_sales"
          title="Doanh số dịch vụ"
          value={<span title={money(m.doneSales)}>{short(m.doneSales)}</span>}
          sub={
            <Sub
              a={`TB ${short(
                m.totalSessions ? m.doneSales / m.totalSessions : 0
              )}/ca`}
              b={`Lương tour / DT DV: ${pct(
                m.doneSales ? (m.totalSessionSalary / m.doneSales) * 100 : 0
              )}`}
            />
          }
          trend={d(m.doneSales, pv?.doneSales)}
          icon="fa-sack-dollar"
          tone="sky"
          {...go('services', 'Doanh số dịch vụ')}
        />
        <Kpi
          k="session_salary"
          title="Lương ca dịch vụ"
          value={short(m.totalSessionSalary)}
          sub={
            <Sub
              a={`Số ca tính lương: ${m.totalSessions}`}
              b={`Bình quân: ${short(m.avgSessionSalary)}/ca`}
            />
          }
          trend={d(m.totalSessionSalary, pv?.totalSessionSalary)}
          icon="fa-hand-holding-dollar"
          tone="green"
          {...go('salary', 'Lương ca')}
        />
        <Kpi
          k="sales_kpi"
          title="Doanh số bán hàng"
          value={<span title={money(m.totalSales)}>{short(m.totalSales)}</span>}
          sub={
            <Sub
              a={split3(m.productSales, m.serviceSales, m.cardSales)}
              b={
                m.salesTarget > 0
                  ? `Mục tiêu ${short(m.salesTarget)} · Đạt KPI ${pct(
                      m.salesAchievementRate
                    )}`
                  : 'Không có chỉ tiêu doanh số'
              }
            />
          }
          trend={d(m.totalSales, pv?.totalSales)}
          icon="fa-arrow-trend-up"
          tone="teal"
          {...go('sales', 'Doanh số')}
        />
        <Kpi
          k="commission"
          title="Tổng hoa hồng"
          value={short(m.totalCommission)}
          sub={
            <Sub
              a={split3(
                m.productCommission,
                m.serviceCommission,
                m.cardCommission
              )}
              b={`Chiếm ${pct(
                m.totalSalary ? (m.totalCommission / m.totalSalary) * 100 : 0
              )} tổng lương`}
            />
          }
          trend={d(m.totalCommission, pv?.totalCommission)}
          icon="fa-award"
          tone="violet"
          {...go('salary', 'Hoa hồng')}
        />
        <Kpi
          k="emp_tasks"
          title="Công việc hoàn thành"
          value={`${m.taskDone}/${m.taskAssigned}`}
          suffix=" việc"
          sub={
            <Sub
              a={`Hoàn thành ${pct(m.taskDoneRate)} · Đúng hạn ${m.taskOnTime}`}
              b={
                <>
                  Trễ hạn {m.taskLate} · Quá hạn{' '}
                  <b className={m.taskOverdue ? 'co-bad' : undefined}>
                    {m.taskOverdue}
                  </b>
                </>
              }
            />
          }
          trend={d(m.taskDoneRate, pv?.taskDoneRate)}
          icon="fa-list-check"
          tone="teal"
          {...go('tasks', 'Công việc')}
        />
        <Kpi
          k="total_salary"
          title="Tổng lương kỳ"
          value={
            <span title={money(m.totalSalary)}>{short(m.totalSalary)}</span>
          }
          sub={
            <Sub
              a={`Đã trả: ${short(m.paidAmount)}`}
              b={`Còn phải trả: ${short(m.remainingPayable)}`}
            />
          }
          trend={d(m.totalSalary, pv?.totalSalary)}
          icon="fa-wallet"
          tone="indigo"
          className="so-hl"
          {...go('salary', 'Tổng lương')}
        />
      </div>

      <div className="co-grid2">
        <Card
          title="1. Doanh số dịch vụ & Chỉ số dịch vụ (12 tháng)"
          info={INFO.emp_chart_done}
        >
          <Combo
            labels={labels}
            sets={[
              {
                label: 'Doanh số dịch vụ',
                data: series.map(x => x.a.doneSales),
                color: '#0ea5e9'
              },
              {
                type: 'line',
                label: 'Chỉ số dịch vụ',
                data: series.map(x => +x.a.totalIndex.toFixed(1)),
                color: '#8b5cf6',
                yAxisID: 'y1'
              },
              ...(hasIdxTarget
                ? [
                    {
                      type: 'line',
                      label: 'Chỉ tiêu thao tác',
                      data: series.map(x => x.a.indexTarget || null),
                      color: '#c4b5fd',
                      borderDash: [4, 4],
                      pointRadius: 0,
                      yAxisID: 'y1'
                    }
                  ]
                : [])
            ]}
            y={{ ticks: { ...yAxis.ticks, callback: v => short(v) } }}
            y1={{ ticks: { color: '#8b5cf6' } }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c =>
                c.dataset.yAxisID === 'y1'
                  ? ` ${c.dataset.label}: ${dec(c.raw, 1)} điểm`
                  : ` ${c.dataset.label}: ${money(c.raw)}`
            }}
          />
        </Card>
        <Card
          title="2. Doanh số bán hàng & Chỉ tiêu"
          info={INFO.emp_chart_sales}
          action={
            <div className="co-chips so-mini">
              {[6, 12].map(w => (
                <button
                  key={w}
                  type="button"
                  className={clsx('co-chip', win === w && 'on')}
                  aria-pressed={win === w}
                  onClick={() => setWin(w)}
                >
                  {w}T
                </button>
              ))}
            </div>
          }
        >
          <Combo
            labels={sw.map(x => `T${x.m}`)}
            sets={[
              {
                label: 'Doanh số bán hàng',
                data: sw.map(x => x.a.totalSales),
                color: '#10b981'
              },
              ...(hasSalesTarget
                ? [
                    {
                      type: 'line',
                      label: 'Chỉ tiêu tháng',
                      data: sw.map(x => x.a.salesTarget || null),
                      color: '#ef4444',
                      borderDash: [4, 4],
                      pointRadius: 0
                    }
                  ]
                : [])
            ]}
            y={{ ticks: { ...yAxis.ticks, callback: v => short(v) } }}
            tip={{
              title: i => mLabel(sw[i[0]?.dataIndex] || {}),
              label: c => ` ${c.dataset.label}: ${money(c.raw)}`
            }}
          />
        </Card>
        <Card title="3. Hoa hồng (12 tháng)" info={INFO.emp_chart_commission}>
          <Combo
            stacked
            labels={labels}
            sets={[
              {
                label: 'SP/NVL',
                data: series.map(x => x.a.productCommission),
                color: '#3b82f6'
              },
              {
                label: 'DV/PP',
                data: series.map(x => x.a.serviceCommission),
                color: '#10b981'
              },
              {
                label: 'Thẻ tiền',
                data: series.map(x => x.a.cardCommission),
                color: '#f59e0b'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, callback: v => short(v) } }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c => ` ${c.dataset.label}: ${money(c.raw)}`,
              footer: items =>
                `Tổng: ${money(items.reduce((t, x) => t + (x.raw || 0), 0))}`
            }}
          />
        </Card>
        <Card title="4. Lương tour (12 tháng)" info={INFO.emp_chart_tour}>
          <Combo
            labels={labels}
            sets={[
              {
                label: 'Lương tour',
                data: series.map(x => x.a.totalSessionSalary),
                color: '#22c55e'
              },
              {
                type: 'line',
                label: 'Số ca',
                data: series.map(x => x.a.totalSessions),
                color: '#64748b',
                yAxisID: 'y1'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, callback: v => short(v) } }}
            y1={{ ticks: { color: '#64748b' } }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c =>
                c.dataset.yAxisID === 'y1'
                  ? ` ${c.dataset.label}: ${num(c.raw)} ca`
                  : ` ${c.dataset.label}: ${money(c.raw)}`
            }}
          />
        </Card>
        <Card title="5. Công việc (12 tháng)" info={INFO.emp_chart_tasks}>
          <Combo
            stacked
            labels={labels}
            sets={[
              {
                label: 'Đúng hạn',
                data: series.map(x => x.a.taskOnTime),
                color: '#10b981'
              },
              {
                label: 'Trễ hạn',
                data: series.map(x => x.a.taskLate),
                color: '#f59e0b'
              },
              {
                label: 'Quá hạn',
                data: series.map(x => x.a.taskOverdue),
                color: '#f43f5e'
              },
              {
                label: 'Đang làm',
                data: series.map(x => x.a.taskOpen),
                color: '#cbd5e1'
              },
              {
                type: 'line',
                label: 'Tỷ lệ hoàn thành',
                data: series.map(x => +x.a.taskDoneRate.toFixed(1)),
                color: '#0f766e',
                yAxisID: 'y1'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, precision: 0 } }}
            y1={{
              min: 0,
              max: 100,
              ticks: { color: '#0f766e', callback: v => `${v}%` }
            }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c =>
                c.dataset.yAxisID === 'y1'
                  ? ` ${c.dataset.label}: ${pct(c.raw)}`
                  : ` ${c.dataset.label}: ${num(c.raw)} việc`
            }}
          />
        </Card>
        <Card
          title="6. Đi muộn, về sớm & Tăng ca (12 tháng)"
          info={INFO.emp_chart_lateearly}
        >
          <Combo
            labels={labels}
            sets={[
              {
                label: 'Đi muộn, về sớm (cá nhân)',
                data: series.map(x => x.a.lateInCount + x.a.earlyOutCount),
                color: '#f43f5e'
              },
              {
                label: 'Đi sớm, về muộn (công ty)',
                data: series.map(x => x.a.earlyInCount + x.a.lateOutCount),
                color: '#10b981'
              }
            ]}
            y={{ ticks: { ...yAxis.ticks, precision: 0 } }}
            tip={{
              title: i => mLabel(series[i[0]?.dataIndex] || {}),
              label: c => {
                const a = series[c.dataIndex].a
                return c.datasetIndex === 0
                  ? ` ${c.dataset.label}: ${c.raw} lần · ${hmins(
                      a.lateEarlyMins
                    )} · phạt -${short(a.penaltyDeduction)}`
                  : ` ${c.dataset.label}: ${c.raw} lần · ${hmins(
                      a.otMins
                    )} · +${short(a.otBonus)}`
              }
            }}
          />
        </Card>
      </div>
    </div>
  )
}

/* Công việc được giao (UserToDo) */
const TASK_FILTERS = [
  ['ALL', 'Tất cả'],
  ['Đúng hạn', 'Đúng hạn'],
  ['Trễ hạn', 'Trễ hạn'],
  ['Quá hạn', 'Quá hạn'],
  ['Đang làm', 'Đang làm']
]
const TASK_TONE = {
  'Đúng hạn': 'green',
  'Trễ hạn': 'amber',
  'Quá hạn': 'rose',
  'Đang làm': 'slate'
}
const TASK_TYPE = { VIEC_RIENG: 'Việc riêng', CUNG_LAM: 'Cùng làm' }
const TASK_PAGE = 20

function EmpTasks({ m, cur, mobile }) {
  const [f, setF] = useState('ALL')
  const [shown, setShown] = useState(TASK_PAGE)
  const list = useMemo(
    () =>
      [...cur.tasks]
        .filter(t => f === 'ALL' || t.status === f)
        .sort(
          (a, b) =>
            b.toDate.split('/').reverse().join('') -
            a.toDate.split('/').reverse().join('')
        ),
    [cur.tasks, f]
  )
  useEffect(() => setShown(TASK_PAGE), [f])
  const ord = mobile ? [0, 3, 6] : null
  const cnt = st =>
    st === 'ALL'
      ? cur.tasks.length
      : cur.tasks.filter(t => t.status === st).length
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="emp_tasks"
          title="Được giao"
          value={num(m.taskAssigned)}
          suffix=" việc"
          sub={`${num(
            cur.tasks.reduce((a, t) => a + (t.items || 0), 0)
          )} đầu việc · xong ${num(
            cur.tasks.reduce((a, t) => a + (t.itemsDone || 0), 0)
          )}`}
          icon="fa-list-check"
          tone="indigo"
        />
        <Kpi
          k="emp_tasks"
          title="Hoàn thành"
          value={num(m.taskDone)}
          suffix=" việc"
          sub={`Tỷ lệ hoàn thành ${pct(m.taskDoneRate)}`}
          icon="fa-circle-check"
          tone="teal"
        />
        <Kpi
          k="emp_tasks"
          title="Đúng hạn"
          value={num(m.taskOnTime)}
          suffix=" việc"
          sub={`${pct(m.taskOnTimeRate)} việc được giao`}
          icon="fa-calendar-check"
          tone="green"
        />
        <Kpi
          k="emp_tasks"
          title="Trễ hạn"
          value={num(m.taskLate)}
          suffix=" việc"
          sub="Hoàn thành sau hạn"
          icon="fa-hourglass-end"
          tone="amber"
        />
        <Kpi
          k="emp_tasks"
          title="Quá hạn"
          value={num(m.taskOverdue)}
          suffix=" việc"
          sub={`Chưa xong, đã qua hạn · Đang làm ${num(m.taskOpen)}`}
          icon="fa-triangle-exclamation"
          tone="rose"
        />
      </div>

      <Card
        title={`Danh sách công việc (${list.length})`}
        info={INFO.emp_task_table}
        bodyClass="p-0"
        action={
          <div
            className="co-chips so-mini"
            role="group"
            aria-label="Lọc trạng thái"
          >
            {TASK_FILTERS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={clsx('co-chip', f === id && 'on')}
                aria-pressed={f === id}
                onClick={() => setF(id)}
              >
                {name} ({cnt(id)})
              </button>
            ))}
          </div>
        }
      >
        <div className="co-table-wrap so-ops-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Công việc</th>
                <th>Loại</th>
                <th>Người giao</th>
                <th className="r">Hạn</th>
                <th className="r">Hoàn thành</th>
                <th className="r">Đầu việc</th>
                <th>Trạng thái</th>
              </Tr>
            </thead>
            <tbody>
              {list.slice(0, shown).map(t => (
                <Tr key={t.id} order={ord}>
                  <td>
                    <b>{t.title}</b>
                    <span className="so-sub2">Giao {t.fromDate}</span>
                  </td>
                  <td>
                    {TASK_TYPE[t.type]}
                    {t.type === 'CUNG_LAM' && (
                      <span className="co-muted"> · {t.members} người</span>
                    )}
                  </td>
                  <td>{t.assigner}</td>
                  <td className="r so-nw">{t.toDate}</td>
                  <td className="r so-nw">
                    {t.doneDate || <span className="co-muted">—</span>}
                    {t.lateDays > 0 && (
                      <span className="so-sub2 fp-amber">
                        Trễ {t.lateDays} ngày
                      </span>
                    )}
                  </td>
                  <td className="r">
                    {t.itemsDone}/{t.items}
                  </td>
                  <td>
                    <Tag tone={TASK_TONE[t.status]}>{t.status}</Tag>
                  </td>
                </Tr>
              ))}
              {!list.length && (
                <tr>
                  <td colSpan={ord ? 3 : 7} className="co-empty">
                    Không có công việc phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <More
          shown={shown}
          total={list.length}
          onMore={() => setShown(x => x + TASK_PAGE)}
        />
      </Card>
    </div>
  )
}

// cal: các ngày của tháng cuối kỳ · endSessions: ca DV tháng cuối kỳ · trend: chỉ số 6 tháng gần nhất
function EmpAttendance({ m, cur, cal, endSessions, trend, end, open, mobile }) {
  const [limit, setLimit] = useState(15)
  const [kind, setKind] = useState('ALL')
  const days = cal
  const lead = (new Date(end.y, end.m - 1, 1).getDay() + 6) % 7 // T2 đầu tuần
  const weeks = WEEKS.map(([label, a, b]) => {
    const inWeek = x => x.day >= a && x.day <= b
    const att = cal.filter(inWeek)
    return {
      label,
      workQty: att.reduce((t, x) => t + x.workQty, 0),
      sessions: endSessions.filter(inWeek).length,
      late: att.filter(x => x.diMuon || x.veSom).length,
      ot: att.reduce((t, x) => t + x.otMins, 0)
    }
  })
  const tracks = useMemo(
    () =>
      cur.attendance.filter(a => {
        if (!a.workQty && !a.checkIn) return false
        if (kind === 'MARK') return trackMarks(a).length > 0
        if (kind !== 'ALL') return !!a[kind]
        return true
      }),
    [cur.attendance, kind]
  )
  const openDay = x =>
    open({
      type: 'attendance',
      title: `Chấm công ngày ${x.date}`,
      subtitle: x.shiftFrom ? `Ca ${x.shiftFrom} – ${x.shiftTo}` : x.status,
      data: x
    })
  const ord = mobile ? [0, 2, 5] : null
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="work_days"
          title="Số công / QĐ"
          value={`${cong(m.actualWorkDays)}/${cong(m.standardWorkDays)}`}
          suffix=" công"
          sub={`Đạt ${pct(m.workDayRate)} · ${m.checkInDays} ngày chấm công`}
          icon="fa-calendar-check"
          tone="blue"
        />
        <Kpi
          k="emp_attendance_salary"
          title="Lương chấm công"
          value={short(m.workDaySalary)}
          sub={`PC ngày ${short(m.dailyAllowance)} (${m.allowanceDays} đủ · ${
            m.halfAllowanceDays
          } ½)`}
          icon="fa-calendar-days"
          tone="indigo"
        />
        <Kpi
          k="emp_actual_hours"
          title="Giờ làm thực tế"
          value={num(m.totalActualHours, 1)}
          suffix=" giờ"
          sub={`Theo ca: ${num(m.totalScheduledHours, 1)}h`}
          icon="fa-hourglass-half"
          tone="cyan"
        />
        <Kpi
          k="overtime"
          title="Tăng ca (công ty)"
          value={hmins(m.otMins)}
          sub={`+${short(m.otBonus)} · Sớm ${m.earlyInCount} · Muộn ${
            m.lateOutCount
          }`}
          icon="fa-business-time"
          tone="green"
        />
        <Kpi
          k="late_early"
          title="Đi muộn / Về sớm"
          value={`${m.lateInCount} / ${m.earlyOutCount}`}
          suffix=" lần"
          sub={`${hmins(m.lateEarlyMins)} · Phạt -${short(m.penaltyDeduction)}`}
          icon="fa-clock"
          tone="amber"
        />
      </div>

      <div className="so-grid57">
        <Card
          title={`Lịch chấm công — ${mLabel(end)}`}
          info={INFO.emp_calendar_heatmap}
        >
          <p className="co-note mt-0">Bấm vào từng ngày để xem check-in/out</p>
          <div className="so-cal">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(w => (
              <span key={w} className="so-cal-dow">
                {w}
              </span>
            ))}
            {Array.from({ length: lead }).map((_, i) => (
              <span key={`e${i}`} aria-hidden="true"></span>
            ))}
            {days.map(x => (
              <button
                key={x.id}
                type="button"
                className={clsx('so-day', `is-${DAY_CLS[x.status][0]}`)}
                title={`${x.date}: ${x.status}${
                  x.workQty ? ` · ${cong(x.workQty)} công` : ''
                }`}
                aria-label={`Ngày ${x.date}: ${x.status}`}
                onClick={() => openDay(x)}
              >
                <b>{x.day}</b>
                <small>{DAY_CLS[x.status][1]}</small>
              </button>
            ))}
          </div>
          <div className="so-cal-legend" aria-hidden="true">
            {Object.entries(DAY_CLS).map(([k, [v]]) => (
              <span key={k}>
                <i className={`is-${v}`}></i>
                {k}
              </span>
            ))}
          </div>
        </Card>

        <Card
          title="Xu hướng 6 tháng & khối lượng theo tuần"
          info={INFO.emp_att_trend_weekly}
        >
          <Combo
            height={200}
            labels={trend.map(x => `T${x.m}`)}
            sets={[
              {
                label: 'Số công',
                data: trend.map(x => x.a.actualWorkDays),
                color: '#3b82f6'
              },
              {
                label: 'Giờ tăng ca',
                data: trend.map(x => +x.a.otHours.toFixed(1)),
                color: '#10b981'
              },
              {
                type: 'line',
                label: 'Muộn/sớm (lần)',
                data: trend.map(x => x.a.lateInCount + x.a.earlyOutCount),
                color: '#ef4444',
                yAxisID: 'y1'
              }
            ]}
            y1={{ ticks: { color: '#ef4444', precision: 0 } }}
            tip={{ title: i => mLabel(trend[i[0]?.dataIndex] || {}) }}
          />
          <div className="co-table-wrap mt-3">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Tuần ({mLabel(end)})</th>
                  <th className="r">Số công</th>
                  <th className="r">Ca DV</th>
                  <th className="r">Tăng ca</th>
                  <th className="r">Muộn/sớm</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map(w => (
                  <tr key={w.label}>
                    <td className="b">{w.label}</td>
                    <td className="r">{cong(w.workQty)}</td>
                    <td className="r accent">{w.sessions}</td>
                    <td className="r good">{hmins(w.ot)}</td>
                    <td className={clsx('r', w.late > 0 && 'fp-amber')}>
                      {w.late}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card
        title={`Chi tiết lượt chấm công (${tracks.length})`}
        info={INFO.emp_tracks_table}
        bodyClass="p-0"
        action={
          <div className="fp-tools so-tools">
            <select
              className="form-select form-select-sm"
              aria-label="Lọc loại ghi nhận"
              value={kind}
              onChange={e => {
                setKind(e.target.value)
                setLimit(15)
              }}
            >
              {TRACK_FILTERS.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Ngày</th>
                <th>Ca</th>
                <th>Vào – Ra</th>
                <th className="r">Công</th>
                <th>Ghi nhận</th>
                <th className="r">Tiền (+/−)</th>
              </Tr>
            </thead>
            <tbody>
              {tracks.slice(0, limit).map(a => {
                const marks = trackMarks(a)
                const net = a.amountAdd - a.amountSub
                return (
                  <Tr key={a.id} order={ord} {...clickRow(() => openDay(a))}>
                    <td className="b">{a.date}</td>
                    <td>
                      {a.shiftFrom} – {a.shiftTo}
                    </td>
                    <td>
                      {a.checkIn || '—'} – {a.checkOut || '—'}
                    </td>
                    <td className="r">{cong(a.workQty)}</td>
                    <td>
                      {marks.length ? (
                        <span className="so-marks">
                          {marks.map(x => (
                            <Tag
                              key={x.k}
                              tone={x.sign < 0 ? 'amber' : 'green'}
                            >
                              {x.title} {hmins(x.mins)}
                            </Tag>
                          ))}
                        </span>
                      ) : (
                        <span className="co-muted">Đúng giờ</span>
                      )}
                    </td>
                    <td
                      className={clsx(
                        'r b',
                        net > 0 && 'good',
                        net < 0 && 'co-bad'
                      )}
                    >
                      {net
                        ? `${net > 0 ? '+' : '-'}${num(Math.abs(net))}`
                        : '0'}
                    </td>
                  </Tr>
                )
              })}
              {!tracks.length && (
                <tr>
                  <td colSpan={ord ? 3 : 6} className="co-empty">
                    Không có lượt chấm công phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <More
          shown={limit}
          total={tracks.length}
          onMore={() => setLimit(l => l + 20)}
        />
      </Card>
    </div>
  )
}

function EmpServices({ m, cur, open, mobile, isLive }) {
  const [svc, setSvc] = useState('ALL')
  const [src, setSrc] = useState('ALL')
  const [rate, setRate] = useState('ALL')
  const [limit, setLimit] = useState(15)
  const daily = useMemo(() => {
    const map = {}
    cur.sessions.forEach(s => {
      map[s.date] = (map[s.date] || 0) + 1
    })
    return Object.keys(map)
      .sort((a, b) => {
        const k = x => x.split('/').reverse().join('')
        return k(a) < k(b) ? -1 : 1
      })
      .map(dt => ({ date: dt, n: map[dt] }))
  }, [cur.sessions])
  const dist = useMemo(() => {
    const rated = cur.sessions.filter(s => s.rating !== null)
    return [5, 4, 3, 2, 1].map(star => {
      const count = rated.filter(s => s.rating === star).length
      return {
        star,
        count,
        pct: rated.length ? (count / rated.length) * 100 : 0
      }
    })
  }, [cur.sessions])
  const list = useMemo(
    () =>
      cur.sessions.filter(s => {
        if (svc !== 'ALL' && s.serviceName !== svc) return false
        if (src !== 'ALL' && s.source !== src) return false
        if (rate === 'RATED' && s.rating === null) return false
        if (rate === 'UNRATED' && s.rating !== null) return false
        if (rate === 'LOW' && (s.rating === null || s.rating > 3)) return false
        return true
      }),
    [cur.sessions, svc, src, rate]
  )
  const ord = mobile ? [0, 2, 6] : null
  const STAR_TONE = ['green', 'blue', 'amber', 'rose', 'rose']
  const uniqueCustomers = isLive
    ? new Set(cur.sessions.map(s => s.customer)).size
    : m.uniqueCustomers
  // Danh sách dịch vụ cho bộ lọc: thật = các dịch vụ đã làm trong kỳ
  const svcNames = isLive
    ? [...new Set(cur.sessions.map(s => s.serviceName))].filter(Boolean).sort()
    : SERVICES.map(x => x.name)
  return (
    <div className="co-stack">
      <div className="fp-grid6">
        <Kpi
          k="total_sessions"
          title="Ca hoàn thành"
          value={m.totalSessions}
          suffix=" ca"
          sub={`Doanh số DV: ${short(m.doneSales)}`}
          icon="fa-spa"
          tone="violet"
        />
        <Kpi
          k="service_index"
          title="Tổng chỉ số"
          value={num(m.totalIndex, 1)}
          suffix=" điểm"
          sub={
            m.indexTarget > 0
              ? `Chỉ tiêu ${num(m.indexTarget, 1)} · đạt ${pct(
                  m.indexAchievementRate
                )}`
              : `TB/ca: ${dec(m.avgIndex)} điểm`
          }
          icon="fa-layer-group"
          tone="cyan"
        />
        {isLive ? (
          <Kpi
            k="session_salary"
            title="Lương tour"
            value={short(m.totalSessionSalary)}
            sub={`TB ${short(m.avgSessionSalary)}/ca`}
            icon="fa-hand-holding-dollar"
            tone="sky"
          />
        ) : (
          <Kpi
            k="session_source"
            title="Được giao / Tự chọn"
            value={`${m.assignedCount} / ${m.selfPickedCount}`}
            sub={`Tự chọn: ${pct(m.selfPickedRatio)}`}
            icon="fa-user-check"
            tone="sky"
          />
        )}
        <Kpi
          k="emp_unique_customers"
          title="Khách phục vụ"
          value={uniqueCustomers}
          suffix=" khách"
          sub={`TB ${dec(m.sessionsPerWorkDay, 1)} ca/ngày công`}
          icon="fa-users"
          tone="blue"
        />
        <Kpi
          k="customer_rating"
          title="Đánh giá TB"
          value={m.avgRating ? dec(m.avgRating) : '—'}
          suffix=" ★"
          sub={`${m.ratingCount} lượt (${pct(m.ratedRate)})`}
          icon="fa-star"
          tone="orange"
        />
        <Kpi
          k="emp_star_ratio"
          title="5 sao / 1–2 sao"
          value={pct(m.fiveStarRate)}
          sub={`1–2 sao: ${pct(m.lowStarRate)}`}
          icon="fa-face-smile"
          tone="green"
        />
      </div>

      <div className="so-grid75">
        <Card title="Số ca dịch vụ theo ngày" info={INFO.emp_daily_sessions}>
          <div className="co-chart" style={{ height: 230 }}>
            <Bar
              plugins={[finiteTicks]}
              data={{
                labels: daily.map(x => x.date.slice(0, 5)),
                datasets: [
                  {
                    label: 'Số ca',
                    data: daily.map(x => x.n),
                    backgroundColor: '#6366f1',
                    borderRadius: 4,
                    maxBarThickness: 16
                  }
                ]
              }}
              options={{
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: {
                    ...xAxis,
                    ticks: { ...xAxis.ticks, autoSkip: true, maxRotation: 0 }
                  },
                  y: { ...yAxis, ticks: { ...yAxis.ticks, precision: 0 } }
                }
              }}
            />
          </div>
        </Card>
        <Card title="Phân bố sao đánh giá" info={INFO.emp_source_and_stars}>
          <p className="co-note mt-0">
            {m.totalSessions - m.ratingCount} ca chưa đánh giá — không tính là 0
            sao
          </p>
          <ul className="so-stars">
            {dist.map((x, i) => (
              <li key={x.star}>
                <span className="lbl">{x.star} sao</span>
                <span className={clsx('fp-progress', `tone-${STAR_TONE[i]}`)}>
                  <span className="bar">
                    <span style={{ width: `${x.pct}%` }}></span>
                  </span>
                </span>
                <span className="val">
                  {x.count} <small>({Math.round(x.pct)}%)</small>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title={`Chi tiết ca dịch vụ (${list.length})`}
        info={INFO.emp_sessions_table}
        bodyClass="p-0"
        action={
          <div className="fp-tools so-tools">
            <select
              className="form-select form-select-sm"
              aria-label="Lọc dịch vụ"
              value={svc}
              onChange={e => setSvc(e.target.value)}
            >
              <option value="ALL">Tất cả dịch vụ</option>
              {svcNames.map(x => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            {!isLive && (
              <select
                className="form-select form-select-sm"
                aria-label="Lọc nguồn ca"
                value={src}
                onChange={e => setSrc(e.target.value)}
              >
                <option value="ALL">Tất cả nguồn ca</option>
                <option value="Được giao">Được giao</option>
                <option value="Tự chọn">Tự chọn</option>
              </select>
            )}
            <select
              className="form-select form-select-sm"
              aria-label="Lọc đánh giá"
              value={rate}
              onChange={e => setRate(e.target.value)}
            >
              <option value="ALL">Tất cả đánh giá</option>
              <option value="RATED">Có đánh giá</option>
              <option value="UNRATED">Chưa đánh giá</option>
              <option value="LOW">≤ 3 sao</option>
            </select>
          </div>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Ngày / Giờ</th>
                <th>Khách hàng</th>
                <th>Dịch vụ</th>
                <th className="r">Chỉ số</th>
                <th className={isLive ? 'r' : undefined}>
                  {isLive ? 'DS dịch vụ' : 'Nguồn ca'}
                </th>
                <th className="r">Lương ca</th>
                <th className="c">Đánh giá</th>
              </Tr>
            </thead>
            <tbody>
              {list.slice(0, limit).map(s => (
                <Tr
                  key={s.id}
                  order={ord}
                  {...clickRow(() =>
                    open({
                      type: 'session',
                      title: `Chi tiết ca ${s.id}`,
                      subtitle: `${s.date} lúc ${s.time}`,
                      data: s
                    })
                  )}
                >
                  <td>
                    {s.date} <span className="co-muted">{s.time}</span>
                  </td>
                  <td className="b">{s.customer}</td>
                  <td>{s.serviceName}</td>
                  <td className="r accent">{dec(s.indexPoints, 1)}</td>
                  {isLive ? (
                    <td
                      className="r"
                      title={`Giá buổi + phụ phí ${money(s.sessionValue)} ÷ ${
                        s.ktv || 1
                      } KTV`}
                    >
                      {money(s.serviceValue)}
                    </td>
                  ) : (
                    <td>
                      <Tag tone={s.source === 'Tự chọn' ? 'violet' : 'blue'}>
                        {s.source}
                      </Tag>
                    </td>
                  )}
                  <td className="r good">{money(s.sessionSalary)}</td>
                  <td className="c fp-amber">
                    {s.rating !== null ? (
                      `${s.rating} ★`
                    ) : (
                      <span className="co-muted">Chưa ĐG</span>
                    )}
                  </td>
                </Tr>
              ))}
              {!list.length && (
                <tr>
                  <td colSpan={ord ? 3 : 7} className="co-empty">
                    Không có ca phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <More
          shown={limit}
          total={list.length}
          onMore={() => setLimit(l => l + 20)}
        />
      </Card>
    </div>
  )
}

// Màu nhãn loại giao dịch
const saleTone = t =>
  t === 'Sản phẩm' || t === 'NVL'
    ? 'blue'
    : t === 'Thẻ tiền'
    ? 'amber'
    : 'green'

// policy: chỉ có ở chế độ mô phỏng (thật: không hiện khung chính sách)
function EmpSales({ m, d, pv, cur, policy, open, mobile }) {
  const [limit, setLimit] = useState(30)
  const ord = mobile ? [0, 3, 5] : null
  return (
    <div className="co-stack">
      {policy && (
        <div
          className={clsx(
            'fp-note',
            policy.isLegacyLocked ? 'tone-amber' : 'tone-blue'
          )}
          role="note"
        >
          <i className="fa-regular fa-shield-check" aria-hidden="true"></i>
          <p>
            <b>
              Chính sách áp dụng: {policy.policyCode} (
              {policy.isLegacyLocked
                ? 'Kỳ lương cũ — đã chốt'
                : 'Kỳ lương mới — theo công thức'}
              )
            </b>
            <br />
            {policy.formulaDescription}
          </p>
        </div>
      )}

      <div className="co-grid5">
        <Kpi
          k="sales_kpi"
          title="Tổng doanh số bán hàng"
          value={<span title={money(m.totalSales)}>{short(m.totalSales)}</span>}
          sub={
            m.salesTarget > 0
              ? `Mục tiêu: ${short(m.salesTarget)}`
              : 'Không có chỉ tiêu doanh số'
          }
          trend={d(m.totalSales, pv?.totalSales)}
          icon="fa-arrow-trend-up"
          tone="indigo"
          className="so-hl"
        />
        {[
          ['emp_product_sales', 'SP/NVL', m.productSales, 'fa-box', 'blue'],
          ['emp_service_sales', 'DV/PP', m.serviceSales, 'fa-spa', 'green'],
          ['emp_card_sales', 'Thẻ tiền', m.cardSales, 'fa-credit-card', 'amber']
        ].map(([k, title, v, icon, tone]) => (
          <Kpi
            key={k}
            k={k}
            title={`Doanh số ${title}`}
            value={<span title={money(v)}>{short(v)}</span>}
            sub={`Tỷ trọng: ${
              m.totalSales ? pct((v / m.totalSales) * 100) : '—'
            }`}
            icon={icon}
            tone={tone}
          />
        ))}
        <Kpi
          k="emp_kpi_bonus"
          title="Đạt KPI & Thưởng"
          value={m.salesTarget > 0 ? pct(m.salesAchievementRate) : '—'}
          sub={
            <Sub
              a={`Thưởng KPI: ${money(m.kpiBonus)}`}
              b={`TB/công: ${short(m.salesPerWorkDay)}`}
            />
          }
          icon="fa-award"
          tone={kpiTone(m.salesAchievementRate)}
        />
      </div>

      <Card
        title={`Giao dịch ghi nhận doanh số (${cur.sales.length})`}
        info={INFO.emp_sales_table}
        bodyClass="p-0"
      >
        <div className="co-table-wrap so-ops-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Ngày</th>
                <th>Hóa đơn</th>
                <th>Khách hàng</th>
                <th>Sản phẩm / Dịch vụ</th>
                <th>Loại</th>
                <th className="r">DS ghi nhận</th>
              </Tr>
            </thead>
            <tbody>
              {cur.sales.slice(0, limit).map(s => (
                <Tr
                  key={s.id}
                  order={ord}
                  {...clickRow(() =>
                    open({
                      type: 'sale',
                      title: `Hóa đơn ${s.invoiceId}`,
                      subtitle: s.date,
                      data: s
                    })
                  )}
                >
                  <td>{s.date}</td>
                  <td className="accent">{s.invoiceId}</td>
                  <td className="b">{s.customer}</td>
                  <td>{s.prodTitle || '—'}</td>
                  <td>
                    <Tag tone={saleTone(s.type)}>{s.type}</Tag>
                  </td>
                  <td className="r b">{money(s.recognizedSales)}</td>
                </Tr>
              ))}
              {!cur.sales.length && (
                <tr>
                  <td colSpan={ord ? 3 : 6} className="co-empty">
                    Không có giao dịch doanh số trong kỳ
                  </td>
                </tr>
              )}
            </tbody>
            {cur.sales.length > 0 && (
              <tfoot>
                <Tr order={ord}>
                  <td>Tổng</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td className="r">
                    {money(
                      cur.sales.reduce((a, x) => a + x.recognizedSales, 0)
                    )}
                  </td>
                </Tr>
              </tfoot>
            )}
          </table>
        </div>
        <More
          shown={limit}
          total={cur.sales.length}
          onMore={() => setLimit(l => l + 50)}
        />
      </Card>
    </div>
  )
}

/* Hoa hồng bán hàng: hoa hồng theo từng giao dịch (SP/NVL · DV/PP · Thẻ tiền) */
const COMM_GROUPS = [
  ['SP/NVL', t => t === 'Sản phẩm' || t === 'NVL'],
  ['DV/PP', t => t === 'Dịch vụ' || t === 'Phụ phí' || t === 'Khác'],
  ['Thẻ tiền', t => t === 'Thẻ tiền']
]
function EmpCommission({ m, d, pv, cur, mobile }) {
  const [grp, setGrp] = useState('ALL')
  const [limit, setLimit] = useState(30)
  const rows = useMemo(
    () =>
      cur.sales.filter(s => {
        if (!s.commissionAmount) return false
        if (grp === 'ALL') return true
        const g = COMM_GROUPS.find(x => x[0] === grp)
        return g ? g[1](s.type) : true
      }),
    [cur.sales, grp]
  )
  const listTotal = rows.reduce((a, x) => a + x.commissionAmount, 0)
  const ord = mobile ? [0, 3, 6] : null
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="commission"
          title="Tổng hoa hồng"
          value={
            <span title={money(m.totalCommission)}>
              {short(m.totalCommission)}
            </span>
          }
          sub={`${pct(
            m.totalSales ? (m.totalCommission / m.totalSales) * 100 : 0
          )} doanh số · KPI ${short(m.kpiBonus)}`}
          trend={d(m.totalCommission, pv?.totalCommission)}
          icon="fa-percent"
          tone="indigo"
          className="so-hl"
        />
        {[
          ['SP/NVL', m.productCommission, m.productSales, 'fa-box', 'blue'],
          ['DV/PP', m.serviceCommission, m.serviceSales, 'fa-spa', 'green'],
          ['Thẻ tiền', m.cardCommission, m.cardSales, 'fa-credit-card', 'amber']
        ].map(([title, v, sales, icon, tone]) => (
          <Kpi
            key={title}
            k="commission"
            title={`Hoa hồng ${title}`}
            value={<span title={money(v)}>{short(v)}</span>}
            sub={`${pct(
              m.totalCommission ? (v / m.totalCommission) * 100 : 0
            )} tổng HH · DS ${short(sales)}`}
            icon={icon}
            tone={tone}
          />
        ))}
        <Kpi
          k="commission"
          title="Chiếm tổng lương"
          value={pct(
            m.totalSalary ? (m.totalCommission / m.totalSalary) * 100 : 0
          )}
          sub={`Tổng lương ${short(m.totalSalary)}`}
          icon="fa-wallet"
          tone="violet"
        />
      </div>

      <Card
        title={`Hoa hồng theo giao dịch (${rows.length})`}
        info={INFO.emp_commission_table}
        bodyClass="p-0"
        action={
          <div className="co-chips so-mini" role="group" aria-label="Nhóm">
            {['ALL', ...COMM_GROUPS.map(x => x[0])].map(g => (
              <button
                key={g}
                type="button"
                className={clsx('co-chip', grp === g && 'on')}
                aria-pressed={grp === g}
                onClick={() => setGrp(g)}
              >
                {g === 'ALL' ? 'Tất cả' : g}
              </button>
            ))}
          </div>
        }
      >
        <div className="co-table-wrap so-ops-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Ngày</th>
                <th>Hóa đơn</th>
                <th>Khách hàng</th>
                <th>Sản phẩm / Dịch vụ</th>
                <th>Loại</th>
                <th className="r">DS ghi nhận</th>
                <th className="r">Hoa hồng</th>
              </Tr>
            </thead>
            <tbody>
              {rows.slice(0, limit).map(s => (
                <Tr key={s.id} order={ord}>
                  <td>{s.date}</td>
                  <td className="accent">{s.invoiceId}</td>
                  <td className="b">{s.customer}</td>
                  <td>{s.prodTitle || '—'}</td>
                  <td>
                    <Tag tone={saleTone(s.type)}>{s.type}</Tag>
                  </td>
                  <td className="r">{money(s.recognizedSales)}</td>
                  <td className="r b good">{money(s.commissionAmount)}</td>
                </Tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={ord ? 3 : 7} className="co-empty">
                    Không có hoa hồng bán hàng trong kỳ
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <Tr order={ord}>
                  <td>Tổng</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td className="r">
                    {money(rows.reduce((a, x) => a + x.recognizedSales, 0))}
                  </td>
                  <td className="r">{money(listTotal)}</td>
                </Tr>
              </tfoot>
            )}
          </table>
        </div>
        <More
          shown={limit}
          total={rows.length}
          onMore={() => setLimit(l => l + 50)}
        />
      </Card>
    </div>
  )
}

// list: 12 tháng gần nhất (mới nhất trước) { y, m, payroll, policy }
function EmpSalary({ m, emp, list, open, mobile }) {
  // Mobile: Tháng · Thu nhập dự kiến · Phải trả
  const ord = mobile ? [0, 16, 20] : null
  const tot = f => list.reduce((a, x) => a + f(x.payroll), 0)
  // Cột như báo cáo Bảng lương: [nhóm, tiêu đề, giá trị, class]
  const COLS = [
    ['Chấm công', 'Lương chấm công', p => p.workDaySalary],
    ['Chấm công', 'Đi sớm, về muộn', p => p.otBonus, 'good'],
    ['Chấm công', 'Đi muộn, về sớm', p => -p.penaltyDeduction, 'co-bad'],
    ['Chấm công', 'Phụ cấp ngày', p => p.dailyAllowance],
    ['Chính sách', 'Lương chính sách', p => p.baseSalary, 'co-muted'],
    ['Chính sách', 'Phụ cấp', p => p.monthlyAllowance],
    ['Chính sách', 'Thưởng', p => p.otherBonus],
    ['Chính sách', 'Phạt', p => -p.otherPenalty, 'co-bad'],
    ['Tour & Hoa hồng', 'Lương tour', p => p.totalSessionSalary],
    ['Tour & Hoa hồng', 'HH SP/NVL', p => p.productCommission],
    ['Tour & Hoa hồng', 'HH DV/PP', p => p.serviceCommission],
    ['Tour & Hoa hồng', 'HH Thẻ tiền', p => p.cardCommission],
    ['Tour & Hoa hồng', 'Hoa hồng', p => p.totalCommission, 'b'],
    ['Tour & Hoa hồng', 'Doanh số', p => p.totalSales, 'co-muted'],
    ['Tour & Hoa hồng', 'KPI', p => p.kpiBonus, 'fp-amber'],
    ['Thanh toán', 'Thu nhập dự kiến', p => p.calculatedTotal, 'b'],
    ['Thanh toán', 'Giữ lương', p => p.holdAmount],
    ['Thanh toán', 'Thực trả dự kiến', p => p.expectedPay],
    ['Thanh toán', 'Tạm ứng', p => p.advance],
    ['Thanh toán', 'Phải trả nhân viên', p => p.payable, 'b'],
    ['Thanh toán', 'Đã trả', p => p.paidOnSlip, 'good'],
    ['Thanh toán', 'Tồn giữ lương', p => p.heldBalance]
  ]
  // Không cộng dòng tổng: Lương chính sách (chỉ tham chiếu)
  const NO_TOTAL = 'Lương chính sách'
  const groups = COLS.reduce((a, [g]) => {
    const last = a[a.length - 1]
    if (last && last[0] === g) last[1] += 1
    else a.push([g, 1])
    return a
  }, [])
  const cell = v => (v ? short(v) : <span className="co-muted">0</span>)
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="total_salary"
          title="Tổng lương kỳ"
          value={
            <span title={money(m.totalSalary)}>{short(m.totalSalary)}</span>
          }
          sub={`Đã trả: ${short(m.paidAmount)}`}
          icon="fa-wallet"
          tone="indigo"
          className="so-hl"
        />
        <Kpi
          k="emp_workday_salary"
          title="Lương ngày công"
          value={short(m.workDaySalary)}
          sub={`${m.actualWorkDays}/${m.standardWorkDays} công`}
          icon="fa-calendar-days"
          tone="blue"
        />
        <Kpi
          k="emp_allowance"
          title="Phụ cấp (tháng + ngày)"
          value={short(m.totalAllowance)}
          sub={`Tháng ${short(m.monthlyAllowance)} · Ngày ${short(
            m.dailyAllowance
          )}`}
          icon="fa-utensils"
          tone="cyan"
        />
        <Kpi
          k="session_salary"
          title="Tổng lương ca"
          value={short(m.totalSessionSalary)}
          sub={`${m.totalSessions} ca`}
          icon="fa-spa"
          tone="violet"
        />
        <Kpi
          k="commission"
          title="Hoa hồng & KPI"
          value={short(m.totalCommission)}
          sub={`KPI ${short(m.kpiBonus)} · Còn trả ${short(
            m.remainingPayable
          )}`}
          icon="fa-award"
          tone="green"
        />
      </div>

      <Card
        title="Bảng lương 12 tháng gần nhất"
        info={INFO.emp_payroll_table}
        bodyClass="p-0"
      >
        <div className="co-table-wrap so-ops-wrap">
          <table className="co-table fp-mtable so-paytable">
            <thead>
              {!ord && (
                <tr className="so-pay-grp">
                  <th rowSpan={2} style={{ verticalAlign: 'bottom' }}>
                    Tháng
                  </th>
                  {groups.map(([g, n]) => (
                    <th key={g} colSpan={n}>
                      {g}
                    </th>
                  ))}
                  <th rowSpan={2} style={{ verticalAlign: 'bottom' }}>
                    Trạng thái
                  </th>
                </tr>
              )}
              {ord ? (
                <Tr order={ord}>
                  <th>Tháng</th>
                  {COLS.map(([, t]) => (
                    <th key={t} className="r">
                      {t}
                    </th>
                  ))}
                  <th>Trạng thái</th>
                </Tr>
              ) : (
                <tr>
                  {COLS.map(([g, t], i) => (
                    <th
                      key={t}
                      className={clsx(
                        'r',
                        i > 0 && COLS[i - 1][0] !== g && 'so-gl'
                      )}
                    >
                      {t}
                    </th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody>
              {list.map(({ y, m: mo, payroll: p, policy }) => (
                <Tr
                  key={`${y}-${mo}`}
                  order={ord}
                  {...clickRow(() =>
                    open({
                      type: 'payslip',
                      title: `Phiếu lương tháng ${mo}/${y}`,
                      subtitle: policy
                        ? `${emp.name} (${policy.policyCode})`
                        : emp.name,
                      data: p
                    })
                  )}
                >
                  <td className="b accent">
                    {mLabel({ y, m: mo })}
                    {mobile && (
                      <span className="so-sub2">
                        <Tag tone={payTone(p.status)}>{p.status}</Tag>
                      </span>
                    )}
                  </td>
                  {COLS.map(([g, t, f, cls], i) => (
                    <td
                      key={t}
                      className={clsx(
                        'r',
                        cls,
                        i > 0 && COLS[i - 1][0] !== g && 'so-gl'
                      )}
                      title={money(f(p))}
                    >
                      {cell(f(p))}
                    </td>
                  ))}
                  <td>
                    <Tag tone={payTone(p.status)}>{p.status}</Tag>
                  </td>
                </Tr>
              ))}
            </tbody>
            <tfoot>
              <Tr order={ord}>
                <td>Tổng 12 tháng</td>
                {COLS.map(([g, t, f], i) => (
                  <td
                    key={t}
                    className={clsx(
                      'r',
                      i > 0 && COLS[i - 1][0] !== g && 'so-gl'
                    )}
                    title={t === NO_TOTAL ? undefined : money(tot(f))}
                  >
                    {t === NO_TOTAL ? '' : cell(tot(f))}
                  </td>
                ))}
                <td></td>
              </Tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ============ Drawer chi tiết ============ */
const Row = ({ label, value, cls }) =>
  value === undefined || value === null || value === '' ? null : (
    <div className="fp-dl-row">
      <span>{label}</span>
      <b className={cls}>{value}</b>
    </div>
  )

function DrawerBody({ type, data: x }) {
  if (type === 'attendance') {
    if (!x.workQty && !x.checkIn)
      return (
        <div className="fp-dl">
          <Row label="Trạng thái" value={x.status} />
          <Row label="Số công" value="0 công" />
        </div>
      )
    const net = x.amountAdd - x.amountSub
    return (
      <div className="fp-dl">
        <Row label="Trạng thái" value={x.status} />
        <Row label="Ca làm" value={`${x.shiftFrom} – ${x.shiftTo}`} />
        <Row
          label="Giờ vào / Giờ ra"
          value={`${x.checkIn || '—'} – ${x.checkOut || '—'}`}
        />
        <Row label="Số công" value={`${cong(x.workQty)} công`} />
        <Row label="Thời gian làm" value={hmins(x.actualMins)} />
        {trackMarks(x).map(t => (
          <Row
            key={t.k}
            label={`${t.title} (${t.reason}) · ${hmins(t.mins)}`}
            value={`${t.sign < 0 ? '-' : '+'}${money(t.amount)}`}
            cls={t.sign < 0 ? 'co-bad' : 'co-good'}
          />
        ))}
        <Row
          label="Tiền cộng / trừ trong ngày"
          value={net ? `${net > 0 ? '+' : '-'}${money(Math.abs(net))}` : '0đ'}
          cls={net < 0 ? 'co-bad' : 'text-primary'}
        />
      </div>
    )
  }
  if (type === 'session')
    return (
      <>
        <div className="fp-dl">
          <Row label="Khách hàng" value={x.customer} />
          <Row label="Dịch vụ" value={x.serviceName} />
          <Row label="Cơ sở" value={x.stockTitle} />
          <Row label="Nguồn ca" value={x.source} />
          <Row label="Chỉ số" value={`${dec(x.indexPoints, 1)} điểm`} />
          {x.live && (
            <Row
              label={`Giá buổi + phụ phí (${x.ktv || 1} KTV)`}
              value={money(x.sessionValue)}
            />
          )}
          {x.live && (
            <Row label="Doanh số DV của NV" value={money(x.serviceValue)} />
          )}
          <Row label="Lương ca" value={money(x.sessionSalary)} cls="co-good" />
          <Row label="Công thức" value={x.formulaText} />
          <Row
            label="Đánh giá"
            value={x.rating !== null ? `${x.rating} ★` : 'Chưa đánh giá'}
            cls="fp-amber"
          />
        </div>
        {x.reviewComment && (
          <div className="fp-note tone-amber mt-3">
            <i className="fa-regular fa-quote-left" aria-hidden="true"></i>
            <p>{x.reviewComment}</p>
          </div>
        )}
      </>
    )
  if (type === 'sale')
    return (
      <div className="fp-dl">
        <Row label="Hóa đơn" value={x.invoiceId} cls="text-primary" />
        <Row label="Khách hàng" value={x.customer} />
        <Row label="Sản phẩm / Dịch vụ" value={x.prodTitle} />
        <Row label="Loại" value={x.type} />
        <Row label="Cơ sở" value={x.stockTitle} />
        <Row label="Doanh số ghi nhận" value={money(x.recognizedSales)} />
        <Row
          label={x.commissionType || 'Hoa hồng'}
          value={money(x.commissionAmount)}
          cls="co-good"
        />
      </div>
    )
  if (type === 'payslip')
    return (
      <div className="fp-dl">
        <Row
          label={`Lương chấm công (${cong(x.workQty)} công)`}
          value={money(x.workDaySalary)}
        />
        <Row label="Phụ cấp tháng" value={money(x.monthlyAllowance)} />
        <Row
          label={`Phụ cấp ngày (${x.allowanceDays} đủ · ${x.halfAllowanceDays} ½)`}
          value={money(x.dailyAllowance)}
        />
        <Row label="Tổng lương ca" value={money(x.totalSessionSalary)} />
        <Row label="Tổng hoa hồng" value={money(x.totalCommission)} />
        <Row
          label={
            x.kpiTier ? `Thưởng KPI (bậc ${x.kpiTier.level})` : 'Thưởng KPI'
          }
          value={money(x.kpiBonus)}
          cls="fp-amber"
        />
        <Row
          label="Tăng ca (đi sớm + về muộn)"
          value={`+${money(x.otBonus)}`}
          cls="co-good"
        />
        <Row
          label="Phạt (đi muộn + về sớm)"
          value={`-${money(x.penaltyDeduction)}`}
          cls="co-bad"
        />
        <Row
          label="Thu nhập dự kiến"
          value={money(x.calculatedTotal)}
          cls="text-primary"
        />
        {x.live && x.bhxh + x.tncn > 0 && (
          <Row
            label="BHXH + Thuế TNCN"
            value={`-${money(x.bhxh + x.tncn)}`}
            cls="co-bad"
          />
        )}
        {x.live && <Row label="Giữ lương" value={money(x.holdAmount)} />}
        <Row
          label={x.paymentDate ? `Đã trả (${x.paymentDate})` : 'Đã trả'}
          value={money(x.paidAmount)}
          cls="co-good"
        />
        <Row
          label="Còn phải trả"
          value={money(x.remainingPayable)}
          cls="co-bad"
        />
      </div>
    )
  return null
}

export function StaffDrawer({ item, onHide }) {
  return (
    <Offcanvas
      show={!!item}
      onHide={onHide}
      placement="end"
      className="co-modal fp-drawer"
    >
      <Offcanvas.Header closeButton closeLabel="Đóng">
        <Offcanvas.Title>
          {item?.title}
          {item?.subtitle && <small className="so-dsub">{item.subtitle}</small>}
        </Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        {item && <DrawerBody {...item} />}
        {item && !item.data?.live && (
          <p className="co-note mt-3 mb-0">
            Dữ liệu demo — sẽ hiển thị số liệu thật khi kết nối API.
          </p>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  )
}
