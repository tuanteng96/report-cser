import React, { useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { Offcanvas } from 'react-bootstrap'
import { Bar, Chart, Doughnut } from 'react-chartjs-2'
import { Card, KpiCard, PALETTE, finiteTicks } from '../CustomerOverview/ui'
import moment from 'moment'
import { INFO_BK } from './booking'
import { INFO, KINDS } from './live'
import {
  DOW,
  TIME_SLOTS,
  axisM,
  dec,
  delta,
  mins,
  money,
  num,
  pct,
  short,
  stars
} from './mock'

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

function Combo({ labels, sets, height = 260, y, y1, tip, stacked }) {
  return (
    <div className="co-chart" style={{ height, '--h': `${height}px` }}>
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
          plugins: {
            legend: sets.length > 1 ? legend : { display: false },
            tooltip: tip ? { callbacks: tip } : {}
          },
          scales: {
            x: { ...xAxis, stacked: !!stacked },
            y: { ...yAxis, stacked: !!stacked, ...(y || {}) },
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

// Cột ngang (Top N) — bấm cột gọi onPick(index)
function HBar({ labels, data, color = '#4f46e5', fmt, height = 300, onPick }) {
  return (
    <div className="co-chart" style={{ height, '--h': `${height}px` }}>
      <Bar
        plugins={[finiteTicks]}
        data={{
          labels,
          datasets: [
            {
              data,
              backgroundColor: color,
              borderRadius: 4,
              maxBarThickness: 16
            }
          ]
        }}
        options={{
          indexAxis: 'y',
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: c => ` ${fmt ? fmt(c.raw) : num(c.raw)}` }
            }
          },
          scales: {
            x: { ...yAxis, ticks: { ...yAxis.ticks, callback: fmt } },
            y: {
              grid: { display: false },
              ticks: {
                color: '#334155',
                callback(v) {
                  const s = this.getLabelForValue(v) || ''
                  return s.length > 26 ? `${s.slice(0, 26)}…` : s
                }
              }
            }
          },
          onClick: (_e, els) => els[0] && onPick && onPick(els[0].index),
          onHover: (e, els) => {
            if (e.native?.target)
              e.native.target.style.cursor =
                els[0] && onPick ? 'pointer' : 'default'
          }
        }}
      />
    </div>
  )
}

const Kpi = ({ k, ...rest }) => (
  <KpiCard info={k ? INFO[k] : undefined} goText="Xem" {...rest} />
)
const Mini = props => <Kpi className="co-kpi-mini" {...props} />

const Sub = ({ a, b }) => (
  <>
    {a}
    {b && <span className="sv-sub2">{b}</span>}
  </>
)
const Tag = ({ tone = 'slate', children }) => (
  <span className={clsx('fp-tag', `tone-${tone}`)}>{children}</span>
)
const Seg = ({ items, value, onChange, label }) => (
  <div className="co-chips sv-seg" role="group" aria-label={label}>
    {items.map(([id, name]) => (
      <button
        key={id}
        type="button"
        className={clsx('co-chip', value === id && 'on')}
        aria-pressed={value === id}
        onClick={() => onChange(id)}
      >
        {name}
      </button>
    ))}
  </div>
)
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
const validSur = s => s.surcharges.reduce((a, x) => a + x.amount, 0)

// Gom dữ liệu theo ngày (SET 2) thành ngày / tuần / tháng
function groupByTime(byDay, gran) {
  const map = {}
  byDay.forEach(x => {
    const t = moment(x.iso)
    let key = t.format('YYYY-MM')
    let label = t.format('[T]M/YY')
    if (gran === 'day') {
      key = x.iso
      label = t.format('DD/MM')
    } else if (gran === 'week') {
      key = t.format('GGGG-WW')
      label = `Tuần ${t.isoWeek()}/${t.format('YY')}`
    }
    if (!map[key]) map[key] = { key, label, n: 0, rev: 0 }
    map[key].n += x.n
    map[key].rev += x.rev
  })
  return Object.values(map).sort((a, b) => a.key.localeCompare(b.key))
}

// Gom số liệu dịch vụ (SET 3) theo nhóm
function groupServices(services) {
  const map = {}
  services.forEach(s => {
    const o = (map[s.groupId] = map[s.groupId] || {
      id: s.groupId,
      name: s.groupName,
      items: [],
      count: 0,
      revenue: 0,
      cost: 0,
      st: 0,
      rt: 0
    })
    o.items.push(s)
    o.count += s.count
    o.revenue += s.revenue
    o.cost += s.cost
    o.st += s.st
    o.rt += s.rt
  })
  return Object.values(map)
}

// Ghi chú khi kỳ dài không có danh sách từng buổi
const NoDetail = ({ max }) => (
  <div className="co-empty">
    Kỳ đang chọn dài hơn {max} ngày nên không hiện danh sách từng buổi. Chọn kỳ
    ≤ {max} ngày để xem chi tiết.
  </div>
)

/* ============ 1. Tổng quan ============ */
export function TabOverview({ ctx }) {
  const {
    agg,
    sessions,
    metrics: m,
    prev,
    branches,
    onTab,
    open,
    setFilter,
    expiry
  } = ctx
  const [gran, setGran] = useState('month')
  const [top, setTop] = useState('count')
  const [donut, setDonut] = useState('revenue')
  const d = (a, b) => (prev ? delta(a, b) : undefined)
  const ok = sessions
  const listOpen = (title, label) =>
    ok
      ? {
          onOpen: () => open({ type: 'list', title, list: ok }),
          goLabel: label
        }
      : {}

  const trend = useMemo(
    () => groupByTime(agg.byDay, gran).slice(gran === 'day' ? -31 : -16),
    [agg.byDay, gran]
  )

  const services = useMemo(
    () =>
      agg.services.map(o => ({
        ...o,
        avgRating: o.rt ? +(o.st / o.rt).toFixed(2) : 0
      })),
    [agg.services]
  )
  const top10 = useMemo(
    () => [...services].sort((a, b) => b[top] - a[top]).slice(0, 10),
    [services, top]
  )

  const groups = useMemo(
    () =>
      groupServices(agg.services)
        .map(o => ({
          name: o.name,
          value: donut === 'revenue' ? o.revenue : o.count
        }))
        .sort((a, b) => b.value - a.value),
    [agg.services, donut]
  )
  const gTotal = groups.reduce((a, x) => a + x.value, 0)

  const branchRows = useMemo(
    () =>
      agg.stocks
        .map(b => ({
          ...b,
          name: (branches.find(x => x.id === b.id) || {}).name || `#${b.id}`,
          avgStar: b.rt ? b.st / b.rt : null
        }))
        .sort((a, b) => b.revenue - a.revenue),
    [agg.stocks, branches]
  )

  const alerts = []
  if (expiry && expiry.expiringCount > 0)
    alerts.push({
      tone: 'amber',
      icon: 'fa-hourglass-end',
      title: 'Buổi dịch vụ sắp hết hạn',
      desc: `${num(
        expiry.expiringCount
      )} buổi khách chưa dùng sẽ hết hạn trong 30 ngày tới (giá niêm yết ${money(
        expiry.expiringValue
      )}). Nhắc khách đặt lịch để không mất buổi.`,
      cta: 'Mở phân tích đặt lịch',
      tab: 'booking'
    })
  if (expiry && expiry.expiredCount > 0)
    alerts.push({
      tone: 'rose',
      icon: 'fa-calendar-xmark',
      title: 'Buổi đã hết hạn chưa dùng',
      desc: `${num(
        expiry.expiredCount
      )} buổi hết hạn trong kỳ mà khách chưa dùng (giá niêm yết ${money(
        expiry.expiredValue
      )}).`,
      cta: 'Xem phân tích dịch vụ',
      tab: 'services'
    })
  if (m.lowStarRate > 5)
    alerts.push({
      tone: 'rose',
      icon: 'fa-star-half-stroke',
      title: 'Đánh giá thấp tăng',
      desc: `${pct(
        m.lowStarRate
      )} lượt đánh giá ở mức 1–2 sao. Liên hệ lại khách để tìm nguyên nhân.`,
      cta: 'Xem đánh giá theo dịch vụ',
      tab: 'services'
    })
  if (m.hasBooking)
    alerts.push({
      tone:
        m.forgotCount > 0 || m.noShowRate + m.cancelOnlyRate > 10
          ? 'rose'
          : 'green',
      icon: 'fa-calendar-check',
      title: 'Tình trạng đặt lịch',
      desc: `${num(m.bookedCount)} lịch đặt, khách đến ${pct(
        m.showUpRate
      )}. Hủy ${pct(m.cancelOnlyRate)}, không đến ${pct(m.noShowRate)}.${
        m.forgotCount ? ` ${num(m.forgotCount)} lịch online quên xác nhận.` : ''
      }`,
      cta: 'Phân tích đặt lịch',
      tab: 'booking'
    })

  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="completed_sessions"
          title="Lượt dịch vụ hoàn thành"
          value={num(m.completedCount)}
          suffix=" lượt"
          sub={
            <Sub
              a={`Khách mới: ${num(m.newCustomers)} khách`}
              b={
                m.hasBooking
                  ? `Đến không đặt lịch: ${pct(m.walkInRate)}`
                  : undefined
              }
            />
          }
          trend={d(m.completedCount, prev?.completedCount)}
          icon="fa-spa"
          tone="blue"
          className="sv-hl"
          {...listOpen(
            'Lượt dịch vụ hoàn thành',
            'Xem danh sách lượt hoàn thành'
          )}
        />
        <Kpi
          k="recognized_revenue"
          title="Doanh thu dịch vụ ghi nhận"
          value={<span title={money(m.revenue)}>{short(m.revenue)}</span>}
          sub={
            <Sub
              a="Chưa gồm tiền nạp thẻ chưa dùng"
              b={`Biên lợi nhuận gộp: ${pct(m.grossMargin)}`}
            />
          }
          trend={d(m.revenue, prev?.revenue)}
          icon="fa-sack-dollar"
          tone="green"
          className="sv-hl"
          {...listOpen(
            'Doanh thu dịch vụ ghi nhận',
            'Xem các lượt cấu thành doanh thu'
          )}
        />
        <Kpi
          k="gross_profit"
          title="Lợi nhuận gộp dịch vụ"
          value={
            <span title={money(m.grossProfit)}>{short(m.grossProfit)}</span>
          }
          sub={
            <Sub
              a={`Biên LN gộp: ${pct(m.grossMargin)}`}
              b={`Cost trực tiếp: ${short(m.directCost)}`}
            />
          }
          trend={d(m.grossProfit, prev?.grossProfit)}
          icon="fa-chart-line"
          tone="indigo"
          className="sv-hl"
        />
        <Kpi
          k="avg_rating"
          title="Điểm đánh giá trung bình"
          value={m.avgRating ? dec(m.avgRating) : 'Chưa có'}
          suffix={m.avgRating ? ' / 5 ★' : ''}
          sub={
            <Sub
              a={`${num(m.ratingCount)} lượt đánh giá (${pct(m.ratedRate)} ca)`}
              b={`5 sao ${pct(m.fiveStarRate)} · 1–2 sao ${pct(m.lowStarRate)}`}
            />
          }
          trend={
            prev?.avgRating && m.avgRating
              ? d(m.avgRating, prev.avgRating)
              : undefined
          }
          icon="fa-star"
          tone="orange"
          className="sv-hl"
          onOpen={() => onTab('services')}
          goLabel="Xem đánh giá theo dịch vụ"
        />
      </div>

      <div className="co-grid4 co-kpi-minis">
        <Mini
          k="unique_customers"
          title="Khách hàng phục vụ"
          value={num(m.uniqueCustomers)}
          suffix=" khách"
          sub={`${
            m.uniqueCustomers
              ? dec(m.completedCount / m.uniqueCustomers, 1)
              : '—'
          } lượt/khách`}
          trend={d(m.uniqueCustomers, prev?.uniqueCustomers)}
          icon="fa-users"
          tone="sky"
        />
        <Mini
          k="total_duration"
          title="Tổng thời lượng (chuẩn)"
          value={num(m.totalActualHours)}
          suffix=" giờ"
          sub={`TB ${mins(m.avgDurationMins)}/lượt`}
          trend={d(m.totalActualHours, prev?.totalActualHours)}
          icon="fa-clock"
          tone="cyan"
        />
        <Mini
          k="avg_sessions_day"
          title="Lượt TB / ngày"
          value={dec(m.avgSessionsPerDay, 1)}
          suffix=" lượt"
          sub={`Trong ${num(ctx.days)} ngày`}
          trend={d(m.avgSessionsPerDay, prev?.avgSessionsPerDay)}
          icon="fa-calendar-day"
          tone="violet"
        />
        <Mini
          k="net_surcharges"
          title="Phụ phí ròng"
          value={short(m.validSurcharge)}
          sub={`${num(m.sessionsWithSurcharge)} lượt (${pct(m.surchargeRate)})`}
          trend={d(m.validSurcharge, prev?.validSurcharge)}
          icon="fa-receipt"
          tone="amber"
          onOpen={() => onTab('schedule')}
        />
        <Mini
          k="avg_rev_session"
          title="DT bình quân / lượt"
          value={short(m.avgRevPerSession)}
          sub={`Phụ phí TB: ${short(m.avgSurchargePerHit)}`}
          trend={d(m.avgRevPerSession, prev?.avgRevPerSession)}
          icon="fa-coins"
          tone="teal"
        />
        <Mini
          k="show_up_rate"
          title="Tỷ lệ khách đến lịch"
          value={m.hasBooking ? pct(m.showUpRate) : '—'}
          sub={m.hasBooking ? `${num(m.bookedCount)} lịch đặt` : 'Đang tải'}
          trend={d(m.showUpRate, prev?.showUpRate)}
          icon="fa-calendar-check"
          tone="fuchsia"
          onOpen={() => onTab('booking')}
        />
        <Mini
          k="cross_branch_count"
          title="Lượt liên chi nhánh"
          value={num(m.crossCount)}
          suffix=" lượt"
          sub={`Tỷ lệ: ${pct(m.crossRate)}`}
          trend={d(m.crossCount, prev?.crossCount)}
          icon="fa-arrow-right-arrow-left"
          tone="indigo"
          onOpen={() => onTab('cross')}
        />
        <Mini
          k="cross_branch_settlement"
          title="Đối soát liên chi nhánh"
          value={short(m.totalSettle)}
          sub="Giá trị buổi mua ở cơ sở khác"
          trend={d(m.totalSettle, prev?.totalSettle)}
          icon="fa-scale-balanced"
          tone="rose"
          onOpen={() => onTab('cross')}
        />
      </div>

      <div className="sv-g84">
        <Card
          title="Xu hướng lượt dịch vụ & doanh thu"
          info={INFO.chart_trend}
          action={
            <Seg
              label="Gom theo"
              value={gran}
              onChange={setGran}
              items={[
                ['day', 'Ngày'],
                ['week', 'Tuần'],
                ['month', 'Tháng']
              ]}
            />
          }
        >
          {!trend.length ? (
            <div className="co-empty">Chưa có lượt hoàn thành trong kỳ</div>
          ) : (
            <Combo
              height={290}
              labels={trend.map(x => x.label)}
              sets={[
                {
                  label: 'Lượt hoàn thành',
                  data: trend.map(x => x.n),
                  color: '#3b82f6'
                },
                {
                  type: 'line',
                  label: 'Doanh thu dịch vụ',
                  data: trend.map(x => x.rev),
                  color: '#10b981',
                  yAxisID: 'y1'
                }
              ]}
              y1={{ ticks: { color: '#10b981', callback: axisM } }}
              tip={{
                label: c =>
                  c.dataset.yAxisID === 'y1'
                    ? ` ${c.dataset.label}: ${money(c.raw)}`
                    : ` ${c.dataset.label}: ${num(c.raw)} lượt`
              }}
            />
          )}
        </Card>

        <Card
          title="Cơ cấu theo nhóm dịch vụ"
          info={INFO.chart_group}
          className="co-donut"
          action={
            <Seg
              label="Tiêu chí"
              value={donut}
              onChange={setDonut}
              items={[
                ['revenue', 'Doanh thu'],
                ['count', 'Số lượt']
              ]}
            />
          }
        >
          {!gTotal ? (
            <div className="co-empty">Chưa có dữ liệu</div>
          ) : (
            <>
              <div className="co-donut-chart" style={{ height: 190 }}>
                <Doughnut
                  data={{
                    labels: groups.map(g => g.name),
                    datasets: [
                      {
                        data: groups.map(g => g.value),
                        backgroundColor: groups.map(
                          (_, i) => PALETTE[i % PALETTE.length]
                        ),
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
                            ` ${c.label}: ${
                              donut === 'revenue'
                                ? money(c.raw)
                                : `${num(c.raw)} lượt`
                            } (${pct((c.raw / gTotal) * 100)})`
                        }
                      }
                    }
                  }}
                />
                <div className="co-donut-total" aria-hidden="true">
                  <b>{donut === 'revenue' ? short(gTotal) : num(gTotal)}</b>
                  {donut === 'count' && <span>lượt</span>}
                </div>
              </div>
              <ul className="co-legend">
                {groups.map((g, i) => (
                  <li key={g.name}>
                    <button type="button" disabled>
                      <span
                        className="dot"
                        style={{ background: PALETTE[i % PALETTE.length] }}
                        aria-hidden="true"
                      ></span>
                      <span className="name">{g.name}</span>
                      <span className="val">
                        {donut === 'revenue' ? short(g.value) : num(g.value)}
                      </span>
                      <span className="pct">
                        {pct((g.value / gTotal) * 100)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <div className="sv-g75">
        <Card
          title="Top 10 dịch vụ nổi bật"
          info={INFO.chart_top}
          action={
            <Seg
              label="Xếp theo"
              value={top}
              onChange={setTop}
              items={[
                ['count', 'Số lượt'],
                ['revenue', 'Doanh thu'],
                ['avgRating', 'Đánh giá']
              ]}
            />
          }
        >
          <p className="co-note mt-0">
            Bấm vào cột để lọc toàn bộ báo cáo theo dịch vụ đó.
          </p>
          {!top10.length ? (
            <div className="co-empty">Chưa có dữ liệu</div>
          ) : (
            <HBar
              height={320}
              labels={top10.map(x => x.name)}
              data={top10.map(x => x[top])}
              fmt={v =>
                top === 'revenue'
                  ? short(v)
                  : top === 'avgRating'
                  ? `${dec(v)} ★`
                  : num(v)
              }
              onPick={i => setFilter('ServiceID', top10[i].id)}
            />
          )}
        </Card>

        <Card title="Cảnh báo & tín hiệu vận hành">
          <ul className="sv-alerts">
            {alerts.map(a => (
              <li key={a.title} className={`tone-${a.tone}`}>
                <i className={`fa-regular ${a.icon}`} aria-hidden="true"></i>
                <div>
                  <b>{a.title}</b>
                  <p>{a.desc}</p>
                  <button
                    type="button"
                    className="co-link"
                    onClick={() => onTab(a.tab)}
                  >
                    {a.cta}{' '}
                    <i
                      className="fa-regular fa-chevron-right"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title="Hiệu suất phục vụ theo cơ sở thực hiện"
        info={INFO.branch_table}
        bodyClass="p-0"
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <tr>
                <th>Cơ sở thực hiện</th>
                <th className="r">Lượt</th>
                <th className="r">Khách</th>
                <th className="r">Doanh thu</th>
                <th className="r">Phụ phí ròng</th>
                <th className="r">Đánh giá</th>
                <th className="r">Liên chi nhánh</th>
              </tr>
            </thead>
            <tbody>
              {branchRows.map(b => (
                <tr key={b.id}>
                  <td className="b">{b.name}</td>
                  <td className="r b accent">{num(b.count)}</td>
                  <td className="r">{num(b.customers)}</td>
                  <td className="r b co-good" title={money(b.revenue)}>
                    {short(b.revenue)}
                  </td>
                  <td className="r fp-amber">{short(b.surcharge)}</td>
                  <td className="r">{stars(b.avgStar)}</td>
                  <td className="r">{num(b.cross)} lượt</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ============ 2. Phân tích dịch vụ ============ */
export function TabServices({ ctx }) {
  const {
    agg,
    sessions,
    metrics: m,
    open,
    stockName,
    serviceCount,
    detailMax
  } = ctx
  const [openGroup, setOpenGroup] = useState(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('revenue')
  const [limit, setLimit] = useState(20)
  const mobile = useMobile()

  const svcStats = useMemo(
    () =>
      agg.services.map(o => ({
        ...o,
        avgDur: o.std,
        profit: o.revenue - o.cost,
        margin: o.revenue ? ((o.revenue - o.cost) / o.revenue) * 100 : 0,
        avgRating: o.rt ? o.st / o.rt : null
      })),
    [agg.services]
  )

  const groupStats = useMemo(
    () =>
      groupServices(svcStats)
        .map(g => ({
          ...g,
          items: [...g.items].sort((a, b) => b.revenue - a.revenue),
          profit: g.revenue - g.cost,
          margin: g.revenue ? ((g.revenue - g.cost) / g.revenue) * 100 : 0,
          avgRating: g.rt ? g.st / g.rt : null
        }))
        .filter(g => g.count)
        .sort((a, b) => b.revenue - a.revenue),
    [svcStats]
  )

  const total = m.completedCount
  const sources = KINDS.map(name => {
    const k = agg.kinds.find(x => x.name === name) || { count: 0, revenue: 0 }
    return {
      name,
      count: k.count,
      pct: total ? (k.count / total) * 100 : 0,
      revenue: k.revenue
    }
  }).sort((a, b) => b.count - a.count)

  const buckets = useMemo(() => {
    const b = [
      ['Chưa cài', -1, 1],
      ['< 30 phút', 1, 30],
      ['30–60 phút', 30, 60],
      ['60–90 phút', 60, 90],
      ['90–120 phút', 90, 120],
      ['> 120 phút', 120, 99999]
    ].map(([label, min, max]) => ({ label, min, max, n: 0 }))
    agg.services.forEach(s => {
      const x = b.find(k => s.std >= k.min && s.std < k.max) || b[b.length - 1]
      x.n += s.count
    })
    return b.filter(x => x.n || x.min >= 1)
  }, [agg.services])

  const svcList = useMemo(() => {
    const t = q.trim().toLowerCase()
    return svcStats
      .filter(
        s => !t || s.name.toLowerCase().includes(t) || String(s.id).includes(t)
      )
      .sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1))
  }, [svcStats, q, sort])

  const ordS = mobile ? [0, 2, 5] : null
  const ordL = mobile ? [0, 2, 7] : null

  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="services_used"
          title="Dịch vụ phát sinh"
          value={
            serviceCount
              ? `${svcStats.length}/${serviceCount}`
              : num(svcStats.length)
          }
          suffix=" DV"
          sub={`Trên ${groupStats.length} nhóm dịch vụ`}
          icon="fa-list-check"
          tone="slate"
        />
        <Kpi
          k="completed_sessions"
          title="Lượt hoàn thành"
          value={num(m.completedCount)}
          suffix=" lượt"
          sub={
            <Sub
              a={`${num(m.uniqueCustomers)} khách · ${dec(
                m.uniqueCustomers ? m.completedCount / m.uniqueCustomers : 0,
                1
              )} lượt/khách`}
              b={`Khách mới ${num(m.newCustomers)}`}
            />
          }
          icon="fa-circle-check"
          tone="blue"
        />
        <Kpi
          k="total_duration"
          title="Thời lượng chuẩn TB"
          value={mins(m.avgDurationMins)}
          sub={`Tổng ${num(m.totalActualHours)} giờ phục vụ`}
          icon="fa-hourglass-half"
          tone="cyan"
        />
        <Kpi
          k="recognized_revenue"
          title="Doanh thu dịch vụ"
          value={<span title={money(m.revenue)}>{short(m.revenue)}</span>}
          sub={
            <Sub
              a={`TB/lượt ${short(m.avgRevPerSession)}`}
              b={`Phụ phí ${short(m.validSurcharge)}`}
            />
          }
          icon="fa-sack-dollar"
          tone="green"
        />
        <Kpi
          k="gross_profit"
          title="Lợi nhuận gộp"
          value={
            <span title={money(m.grossProfit)}>{short(m.grossProfit)}</span>
          }
          sub={
            <Sub
              a={`Biên ${pct(m.grossMargin)}`}
              b={`Cost ${short(m.directCost)}`}
            />
          }
          icon="fa-chart-line"
          tone="indigo"
        />
      </div>

      <Card
        title="Phân tích theo nhóm dịch vụ"
        info={INFO.group_table}
        bodyClass="p-0"
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable sv-tree">
            <thead>
              <tr>
                <th>Nhóm / dịch vụ</th>
                <th className="r">Lượt</th>
                <th className="r">Doanh thu</th>
                <th className="r">Cost</th>
                <th className="r">LN gộp</th>
                <th className="r">Biên</th>
                <th className="r">Đánh giá</th>
              </tr>
            </thead>
            <tbody>
              {groupStats.map(g => {
                const isOpen = openGroup === g.id
                return (
                  <React.Fragment key={g.id}>
                    <tr
                      {...clickRow(() => setOpenGroup(isOpen ? null : g.id))}
                      aria-expanded={isOpen}
                      className="is-click sv-grp"
                    >
                      <td className="b">
                        <i
                          className={`fa-regular ${
                            isOpen ? 'fa-chevron-down' : 'fa-chevron-right'
                          }`}
                          aria-hidden="true"
                        ></i>{' '}
                        {g.name}{' '}
                        <span className="co-muted">({g.items.length} DV)</span>
                      </td>
                      <td className="r b accent">{num(g.count)}</td>
                      <td className="r b" title={money(g.revenue)}>
                        {short(g.revenue)}
                      </td>
                      <td className="r co-bad">{short(g.cost)}</td>
                      <td className="r b co-good">{short(g.profit)}</td>
                      <td className="r">{pct(g.margin)}</td>
                      <td className="r">{stars(g.avgRating)}</td>
                    </tr>
                    {isOpen &&
                      g.items.map(it => (
                        <tr key={it.id} className="sv-child">
                          <td>
                            {it.id} — {it.name}
                          </td>
                          <td className="r">{num(it.count)}</td>
                          <td className="r">{short(it.revenue)}</td>
                          <td className="r co-bad">{short(it.cost)}</td>
                          <td className="r co-good">{short(it.profit)}</td>
                          <td className="r">{pct(it.margin)}</td>
                          <td className="r">{stars(it.avgRating)}</td>
                        </tr>
                      ))}
                  </React.Fragment>
                )
              })}
              {!groupStats.length && (
                <tr>
                  <td colSpan={7} className="co-empty">
                    Chưa có lượt hoàn thành
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="co-grid2">
        <Card title="Loại buổi dịch vụ" info={INFO.source_use}>
          <p className="co-note mt-0">
            Buổi khách dùng đến từ thẻ nhiều buổi, mua lẻ, được tặng, nhận
            chuyển nhượng hay bảo hành.
          </p>
          <ul className="sv-bars">
            {sources.map((s, i) => (
              <li key={s.name}>
                <div className="sv-bars-top">
                  <b>{s.name}</b>
                  <span>
                    <b>{num(s.count)} lượt</b> ({pct(s.pct)}) ·{' '}
                    {short(s.revenue)}
                  </span>
                </div>
                <div className="sv-track">
                  <span
                    style={{
                      width: `${s.pct}%`,
                      background: PALETTE[i % PALETTE.length]
                    }}
                  ></span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Phân bố theo thời lượng chuẩn" info={INFO.duration_dist}>
          <Combo
            height={240}
            labels={buckets.map(b => b.label)}
            sets={[
              {
                label: 'Số lượt',
                data: buckets.map(b => b.n),
                color: '#06b6d4',
                maxBarThickness: 36
              }
            ]}
            tip={{ label: c => ` ${num(c.raw)} lượt` }}
          />
        </Card>
      </div>

      <Card
        title={`Hiệu quả từng dịch vụ (${svcList.length})`}
        bodyClass="p-0"
        action={
          <div className="fp-tools sv-tools">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Tìm mã, tên dịch vụ"
              aria-label="Tìm dịch vụ"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
            <select
              className="form-select form-select-sm"
              aria-label="Sắp xếp"
              value={sort}
              onChange={e => setSort(e.target.value)}
            >
              <option value="revenue">Sắp xếp: Doanh thu</option>
              <option value="count">Sắp xếp: Số lượt</option>
              <option value="profit">Sắp xếp: LN gộp</option>
              <option value="avgRating">Sắp xếp: Đánh giá</option>
            </select>
          </div>
        }
      >
        <div className="co-table-wrap sv-scroll">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ordS}>
                <th>Dịch vụ</th>
                <th>Nhóm</th>
                <th className="r">Lượt</th>
                <th className="r">Khách</th>
                <th className="r">TL chuẩn</th>
                <th className="r">Doanh thu</th>
                <th className="r">LN gộp</th>
                <th className="r">Đánh giá</th>
              </Tr>
            </thead>
            <tbody>
              {svcList.map(s => (
                <Tr key={s.id} order={ordS}>
                  <td className="b">{s.name}</td>
                  <td className="co-muted">{s.groupName}</td>
                  <td className="r b accent">{num(s.count)}</td>
                  <td className="r">{num(s.customers)}</td>
                  <td className="r">{mins(s.avgDur)}</td>
                  <td className="r b" title={money(s.revenue)}>
                    {short(s.revenue)}
                  </td>
                  <td className="r b co-good">{short(s.profit)}</td>
                  <td className="r">{stars(s.avgRating)}</td>
                </Tr>
              ))}
              {!svcList.length && (
                <tr>
                  <td colSpan={ordS ? 3 : 8} className="co-empty">
                    Không có dịch vụ phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card
        title={`Chi tiết từng lượt dịch vụ${
          sessions ? ` (${num(sessions.length)})` : ''
        }`}
        bodyClass="p-0"
      >
        {!sessions ? (
          <NoDetail max={detailMax} />
        ) : (
          <>
            <p className="co-note sv-pad">Bấm vào dòng để xem chi tiết lượt.</p>
            <div className="co-table-wrap">
              <table className="co-table fp-mtable">
                <thead>
                  <Tr order={ordL}>
                    <th>Mã lượt / Ngày</th>
                    <th>Khách hàng</th>
                    <th>Dịch vụ</th>
                    <th>Cơ sở làm</th>
                    <th className="r">TL chuẩn</th>
                    <th>Loại buổi</th>
                    <th className="r">Phụ phí</th>
                    <th className="r">ĐG</th>
                  </Tr>
                </thead>
                <tbody>
                  {sessions.slice(0, limit).map(s => {
                    const sur = validSur(s)
                    return (
                      <Tr
                        key={s.id}
                        order={ordL}
                        {...clickRow(() => open({ type: 'session', item: s }))}
                      >
                        <td>
                          <b className="accent">{s.id}</b>
                          <small className="sv-cell-sub">
                            {s.date} {s.start}
                          </small>
                        </td>
                        <td className="b">{s.customerName}</td>
                        <td className="sv-clip">{s.serviceName}</td>
                        <td className="co-muted">
                          {stockName(s.serveStockId)}
                        </td>
                        <td className="r">{s.expectedDuration}p</td>
                        <td>
                          <Tag>{s.sourceType}</Tag>
                        </td>
                        <td className="r fp-amber">{sur ? short(sur) : '—'}</td>
                        <td className="r">
                          {s.rating !== null ? `${s.rating}★` : '—'}
                        </td>
                      </Tr>
                    )
                  })}
                  {!sessions.length && (
                    <tr>
                      <td colSpan={ordL ? 3 : 8} className="co-empty">
                        Không có lượt phù hợp
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <More
              shown={limit}
              total={sessions.length}
              onMore={() => setLimit(l => l + 30)}
            />
          </>
        )}
      </Card>
    </div>
  )
}

/* ============ 3. Đặt lịch ============ */
const rateOf = (a, b) => (b ? (a / b) * 100 : 0)
const BK = props => <KpiCard goText="Xem" {...props} />
const SVC_SORT = [
  ['booked', 'Xếp: Số lịch'],
  ['lossRate', 'Xếp: Tỷ lệ hủy + không đến'],
  ['comeRate', 'Xếp: Tỷ lệ khách đến'],
  ['lead', 'Xếp: Đặt trước lâu nhất'],
  ['noBookRate', 'Xếp: Tỷ lệ không đặt lịch']
]

// Dữ liệu thật: ctx.bk = kết quả API tq-nhan-vien-khach (đã parse ở booking.js)
export function TabBooking({ ctx }) {
  const { bk, setFilter } = ctx
  const { m, prev, trend, tags, lead, services } = bk
  const mobile = useMobile()
  const [gran, setGran] = useState('day')
  const [svcSort, setSvcSort] = useState('booked')
  const [svcShown, setSvcShown] = useState(12)
  const d = (a, b) => (prev ? delta(a, b) : undefined)

  // Xu hướng lịch theo ngày / tuần / tháng
  const series = useMemo(() => {
    const map = {}
    trend.forEach(x => {
      const t = moment(x.date)
      let key = x.date
      let label = t.format('DD/MM')
      if (gran === 'week') {
        key = t.format('GGGG-WW')
        label = `Tuần ${t.isoWeek()}/${t.format('YY')}`
      } else if (gran === 'month') {
        key = t.format('YYYY-MM')
        label = t.format('[T]M/YY')
      }
      const o = (map[key] = map[key] || {
        key,
        label,
        came: 0,
        cancel: 0,
        noShow: 0,
        open: 0
      })
      o.came += x.came
      o.cancel += x.cancel
      o.noShow += x.noShow
      o.open += x.open
    })
    return Object.values(map).sort((a, b) => a.key.localeCompare(b.key))
  }, [trend, gran])

  const svcRows = useMemo(
    () =>
      services
        .map(s => ({
          ...s,
          comeRate: rateOf(s.came, s.booked),
          lossRate: rateOf(s.cancel + s.noShow, s.booked),
          noBookRate: rateOf(s.noBook, s.sessions)
        }))
        .sort((a, b) => b[svcSort] - a[svcSort] || b.booked - a.booked),
    [services, svcSort]
  )

  const funnel = [
    {
      name: 'Lịch đặt',
      v: m.booked,
      note: `${pct(m.onlineRate)} khách tự đặt online · ${dec(
        m.guestsPerBook,
        1
      )} khách/lịch`
    },
    {
      name: 'Đã tới giờ hẹn',
      v: m.due,
      note: `Còn ${num(m.pending + m.confirmed)} lịch chưa tới giờ`
    },
    {
      name: 'Khách đến',
      v: m.came,
      note: `Không đến ${num(m.noShow)} · hủy ${num(
        m.cancelAll
      )} · chưa cập nhật ${num(m.openPast + m.forgot)}`
    },
    {
      name: 'Buổi dịch vụ gắn với lịch',
      v: m.linked,
      note: `Doanh thu ${short(m.linkedRevenue)}`
    },
    {
      name: 'Buổi dịch vụ đến không đặt lịch',
      v: m.noBook,
      note: `${pct(m.noBookRate)} tổng buổi đã làm`
    }
  ]
  const fMax = Math.max(1, ...funnel.map(f => f.v))
  const ordTag = mobile ? [0, 1, 2] : null
  const ordSv = mobile ? [0, 1, 3] : null

  return (
    <div className="co-stack">
      <div className="fp-grid6">
        <BK
          info={INFO_BK.booked}
          title="Lịch đặt"
          value={num(m.booked)}
          suffix=" lịch"
          sub={`Đến không đặt lịch: ${num(m.noBook)} buổi`}
          trend={d(m.booked, prev?.booked)}
          icon="fa-calendar-check"
          tone="blue"
        />
        <BK
          info={INFO_BK.show_up}
          title="Tỷ lệ khách đến"
          value={pct(m.showUpRate)}
          sub={`${num(m.came)} / ${num(m.due)} lịch đã tới giờ`}
          trend={d(m.showUpRate, prev?.showUpRate)}
          icon="fa-door-open"
          tone="green"
        />
        <BK
          info={INFO_BK.no_show}
          title="Không đến"
          value={pct(m.noShowRate)}
          sub={`${num(m.noShow)} lịch`}
          trend={d(m.noShowRate, prev?.noShowRate)}
          invertTrend
          icon="fa-user-slash"
          tone="rose"
        />
        <BK
          info={INFO_BK.cancel}
          title="Hủy lịch"
          value={pct(m.cancelRate)}
          sub={`Qua app ${num(m.appCancel)} · sát giờ ${num(m.lateCancel)}`}
          trend={d(m.cancelRate, prev?.cancelRate)}
          invertTrend
          icon="fa-calendar-xmark"
          tone="amber"
        />
        <BK
          info={INFO_BK.lead}
          title="Đặt trước TB"
          value={dec(m.avgLead, 1)}
          suffix=" ngày"
          sub={`Đặt trong ngày ${pct(m.sameDayRate)}`}
          trend={d(m.avgLead, prev?.avgLead)}
          icon="fa-hourglass-start"
          tone="violet"
        />
        <BK
          info={INFO_BK.online}
          title="Khách tự đặt online"
          value={pct(m.onlineRate)}
          sub={`Quên xác nhận: ${num(m.forgot)} lịch`}
          trend={d(m.onlineRate, prev?.onlineRate)}
          icon="fa-mobile-screen"
          tone="orange"
        />
      </div>

      <div className="sv-g84">
        <Card
          title="Lịch hẹn theo thời gian"
          info={INFO_BK.trend}
          action={
            <Seg
              label="Gom theo"
              value={gran}
              onChange={setGran}
              items={[
                ['day', 'Ngày'],
                ['week', 'Tuần'],
                ['month', 'Tháng']
              ]}
            />
          }
        >
          {!series.length ? (
            <div className="co-empty">Chưa có lịch trong kỳ</div>
          ) : (
            <Combo
              height={290}
              stacked
              labels={series.map(x => x.label)}
              sets={[
                {
                  label: 'Khách đến',
                  data: series.map(x => x.came),
                  color: '#10b981',
                  stack: 's'
                },
                {
                  label: 'Hủy',
                  data: series.map(x => x.cancel),
                  color: '#f59e0b',
                  stack: 's'
                },
                {
                  label: 'Không đến',
                  data: series.map(x => x.noShow),
                  color: '#e11d48',
                  stack: 's'
                },
                {
                  label: 'Chưa cập nhật',
                  data: series.map(x => x.open),
                  color: '#94a3b8',
                  stack: 's'
                },
                {
                  type: 'line',
                  label: 'Tỷ lệ đến',
                  data: series.map(
                    x =>
                      +rateOf(
                        x.came,
                        x.came + x.cancel + x.noShow + x.open
                      ).toFixed(1)
                  ),
                  color: '#3b82f6',
                  yAxisID: 'y1'
                }
              ]}
              y1={{
                min: 0,
                max: 100,
                ticks: { color: '#3b82f6', callback: v => `${v}%` }
              }}
              tip={{
                label: c =>
                  c.dataset.yAxisID === 'y1'
                    ? ` ${c.dataset.label}: ${pct(c.raw)}`
                    : ` ${c.dataset.label}: ${num(c.raw)} lịch`
              }}
            />
          )}
        </Card>

        <Card title="Phễu đặt lịch" info={INFO_BK.funnel}>
          <ul className="sv-bars">
            {funnel.map((f, i) => (
              <li key={f.name}>
                <div className="sv-bars-top">
                  <span>{f.name}</span>
                  <b>{num(f.v)}</b>
                </div>
                <span className="sv-track">
                  <span
                    className={`tone-${
                      i === funnel.length - 1 ? 'slate' : 'blue'
                    }`}
                    style={{ width: `${(f.v / fMax) * 100}%` }}
                  ></span>
                </span>
                <small className="sv-cell-sub">{f.note}</small>
              </li>
            ))}
          </ul>
          {(m.forgot > 0 || m.openPast > 0) && (
            <p className="co-note mb-0">
              {m.forgot > 0 && (
                <>
                  <b className="co-bad">{num(m.forgot)}</b> lịch online quên xác
                  nhận.{' '}
                </>
              )}
              {m.openPast > 0 && (
                <>
                  <b>{num(m.openPast)}</b> lịch đã qua giờ chưa cập nhật kết
                  quả.
                </>
              )}
            </p>
          )}
        </Card>
      </div>

      <div className="sv-g75">
        <Card
          title="Hiệu quả theo tag đặt lịch"
          info={INFO_BK.tag}
          bodyClass="p-0"
        >
          <div className="co-table-wrap">
            <table className="co-table fp-mtable">
              <thead>
                <Tr order={ordTag}>
                  <th>Tag</th>
                  <th className="r">Lịch</th>
                  <th className="r">Đến</th>
                  <th className="r">Hủy</th>
                  <th className="r">Không đến</th>
                  <th className="r">Đặt trước TB</th>
                  <th className="r">Doanh thu</th>
                </Tr>
              </thead>
              <tbody>
                {tags.map(t => {
                  const noShow = rateOf(t.noShow, t.booked)
                  return (
                    <Tr key={t.name || '_'} order={ordTag}>
                      <td>
                        <b className={clsx(!t.name && 'co-muted')}>
                          {t.name || 'Không gắn tag'}
                        </b>
                      </td>
                      <td className="r b accent">{num(t.booked)}</td>
                      <td className="r">{pct(rateOf(t.came, t.booked))}</td>
                      <td className="r">{pct(rateOf(t.cancel, t.booked))}</td>
                      <td className={clsx('r', noShow > 5 && 'co-bad')}>
                        {pct(noShow)}
                      </td>
                      <td className="r">{dec(t.lead, 1)} ngày</td>
                      <td className="r co-good">{short(t.revenue)}</td>
                    </Tr>
                  )
                })}
                {!tags.length && (
                  <tr>
                    <td colSpan={ordTag ? 3 : 7} className="co-empty">
                      Chưa có lịch trong kỳ
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Khách đặt trước bao lâu" info={INFO_BK.lead_chart}>
          {!lead.length ? (
            <div className="co-empty">Chưa có lịch trong kỳ</div>
          ) : (
            <Combo
              height={260}
              labels={lead.map(x => x.label)}
              sets={[
                {
                  label: 'Số lịch',
                  data: lead.map(x => x.booked),
                  color: '#6366f1'
                },
                {
                  type: 'line',
                  label: 'Tỷ lệ không đến',
                  data: lead.map(x => +rateOf(x.noShow, x.booked).toFixed(1)),
                  color: '#e11d48',
                  yAxisID: 'y1'
                }
              ]}
              y1={{
                min: 0,
                ticks: { color: '#e11d48', callback: v => `${v}%` }
              }}
              tip={{
                label: c =>
                  c.dataset.yAxisID === 'y1'
                    ? ` ${c.dataset.label}: ${pct(c.raw)}`
                    : ` ${c.dataset.label}: ${num(c.raw)}`
              }}
            />
          )}
        </Card>
      </div>

      <Card
        title="Dịch vụ theo tình trạng đặt lịch"
        info={INFO_BK.service}
        bodyClass="p-0"
        action={
          <select
            className="form-select form-select-sm sv-sel"
            aria-label="Sắp xếp dịch vụ"
            value={svcSort}
            onChange={e => setSvcSort(e.target.value)}
          >
            {SVC_SORT.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ordSv}>
                <th>Dịch vụ</th>
                <th className="r">Lịch</th>
                <th className="r">Đến</th>
                <th className="r">Hủy + không đến</th>
                <th className="r">Đặt trước TB</th>
                <th className="r">Buổi đã làm</th>
                <th className="r">Không đặt lịch</th>
              </Tr>
            </thead>
            <tbody>
              {svcRows.slice(0, svcShown).map(s => (
                <Tr
                  key={s.id}
                  order={ordSv}
                  {...clickRow(() => setFilter('ServiceID', String(s.id)))}
                  title="Lọc báo cáo theo dịch vụ này"
                >
                  <td>
                    <b>{s.name}</b>
                    <small className="sv-cell-sub">{s.group}</small>
                  </td>
                  <td className="r b accent">{num(s.booked)}</td>
                  <td className="r">{pct(s.comeRate)}</td>
                  <td className={clsx('r', s.lossRate > 12 && 'co-bad')}>
                    {pct(s.lossRate)}{' '}
                    <small className="co-muted">
                      ({num(s.cancel)} / {num(s.noShow)})
                    </small>
                  </td>
                  <td className="r">{dec(s.lead, 1)} ngày</td>
                  <td className="r">{num(s.sessions)}</td>
                  <td className="r">{pct(s.noBookRate)}</td>
                </Tr>
              ))}
              {!svcRows.length && (
                <tr>
                  <td colSpan={ordSv ? 3 : 7} className="co-empty">
                    Chưa có dữ liệu
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <More
          shown={svcShown}
          total={svcRows.length}
          onMore={() => setSvcShown(x => x + 12)}
        />
      </Card>
    </div>
  )
}

/* ============ 4. Lịch thực hiện & Phụ phí ============ */
export function TabSchedule({ ctx }) {
  const { agg, sessions, metrics: m, stockName, detailMax } = ctx
  const [limit, setLimit] = useState(15)
  const mobile = useMobile()

  const { grid, max, slotRows, dowRows } = useMemo(() => {
    const g = DOW.map(() => TIME_SLOTS.map(() => ({ n: 0, mins: 0 })))
    const sr = TIME_SLOTS.map(s => ({ name: s.label, n: 0, h: 0 }))
    const dr = DOW.map(d => ({ name: d, n: 0 }))
    agg.dowSlot.forEach(c => {
      const i = TIME_SLOTS.findIndex(x => x.id === c.slotId)
      if (i < 0 || !g[c.dow]) return
      g[c.dow][i].n += c.n
      g[c.dow][i].mins += c.mins
      sr[i].n += c.n
      sr[i].h += c.mins / 60
      dr[c.dow].n += c.n
    })
    let mx = 1
    g.forEach(r => r.forEach(c => (mx = Math.max(mx, c.n))))
    return { grid: g, max: mx, slotRows: sr, dowRows: dr }
  }, [agg.dowSlot])
  const peak = [...slotRows].sort((a, b) => b.n - a.n)[0]
  const quiet = [...slotRows].sort((a, b) => a.n - b.n)[0]

  const byType = agg.feeTypes
  const feeCount = byType.reduce((a, x) => a + x.count, 0)
  // Danh sách từng khoản phụ phí: chỉ có khi kỳ ≤ 31 ngày
  const rows = useMemo(() => {
    if (!sessions) return null
    const r = []
    sessions.forEach(s => s.surcharges.forEach(x => r.push({ ...x, s })))
    return r.sort((a, b) => b.s.iso.localeCompare(a.s.iso))
  }, [sessions])

  const surTotal = byType.reduce((a, x) => a + x.value, 0)
  const heat = n => {
    if (!n) return 'h0'
    const r = n / max
    return r < 0.2
      ? 'h1'
      : r < 0.4
      ? 'h2'
      : r < 0.6
      ? 'h3'
      : r < 0.8
      ? 'h4'
      : 'h5'
  }
  const ordP = mobile ? [0, 4, 5] : null

  return (
    <div className="co-stack">
      <div className="fp-grid6">
        <Kpi
          title="Khung giờ đông nhất"
          value={peak?.n ? peak.name : '—'}
          sub={`${num(peak?.n || 0)} lượt hoàn thành`}
          icon="fa-fire"
          tone="rose"
        />
        <Kpi
          title="Khung giờ thấp điểm"
          value={quiet ? quiet.name : '—'}
          sub={`${num(quiet?.n || 0)} lượt hoàn thành`}
          icon="fa-moon"
          tone="slate"
        />
        <Kpi
          k="total_duration"
          title="Giờ phục vụ (chuẩn)"
          value={num(m.totalActualHours)}
          suffix=" giờ"
          sub={`TB ${mins(m.avgDurationMins)}/lượt`}
          icon="fa-door-open"
          tone="cyan"
        />
        <Kpi
          k="net_surcharges"
          title="Doanh thu phụ phí"
          value={short(m.validSurcharge)}
          sub={`${num(feeCount)} khoản phụ phí`}
          icon="fa-receipt"
          tone="indigo"
          className="sv-hl"
        />
        <Kpi
          title="Lượt có phụ phí"
          value={num(m.sessionsWithSurcharge)}
          suffix=" lượt"
          sub={
            <Sub
              a={`Tỷ lệ ${pct(m.surchargeRate)}`}
              b={`TB ${short(m.avgSurchargePerHit)}/lượt`}
            />
          }
          icon="fa-tags"
          tone="amber"
        />
        <Kpi
          k="surcharge_share"
          title="Phụ phí / doanh thu DV"
          value={pct(m.revenue ? (m.validSurcharge / m.revenue) * 100 : 0)}
          sub="Đã gồm trong doanh thu dịch vụ"
          icon="fa-percent"
          tone="rose"
        />
      </div>

      <Card
        title="Mật độ lượt dịch vụ theo thứ & khung giờ"
        info={INFO.heatmap}
      >
        <p className="co-note mt-0">
          Theo giờ làm thực tế của buổi. Màu càng đậm lịch càng dày — hỗ trợ bố
          trí ca kíp.
        </p>
        <div className="co-table-wrap">
          <table className="sv-heat">
            <thead>
              <tr>
                <th scope="col">Thứ</th>
                {TIME_SLOTS.map(s => (
                  <th key={s.id} scope="col">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map((row, di) => (
                <tr key={DOW[di]}>
                  <th scope="row">{DOW[di]}</th>
                  {row.map((c, si) => (
                    <td key={si}>
                      <span
                        className={clsx('co-heat', heat(c.n))}
                        title={`${DOW[di]} ${TIME_SLOTS[si].label}: ${
                          c.n
                        } lượt · ${dec(c.mins / 60, 1)}h`}
                      >
                        {c.n}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="sv-g534">
        <Card title="Lượt & giờ phục vụ theo khung giờ">
          <Combo
            height={250}
            labels={slotRows.map(x => x.name)}
            sets={[
              {
                label: 'Số lượt',
                data: slotRows.map(x => x.n),
                color: '#3b82f6'
              },
              {
                type: 'line',
                label: 'Giờ phục vụ',
                data: slotRows.map(x => +x.h.toFixed(1)),
                color: '#10b981',
                yAxisID: 'y1'
              }
            ]}
            y1={{ ticks: { color: '#10b981' } }}
          />
        </Card>
        <Card title="Lượt theo thứ trong tuần">
          <Combo
            height={250}
            labels={dowRows.map(x => x.name)}
            sets={[
              {
                label: 'Số lượt',
                data: dowRows.map(x => x.n),
                color: '#6366f1'
              }
            ]}
            tip={{ label: c => ` ${num(c.raw)} lượt` }}
          />
        </Card>
        <Card title="Cơ cấu phụ phí" className="co-donut">
          {!surTotal ? (
            <div className="co-empty">Chưa có phụ phí</div>
          ) : (
            <>
              <div className="co-donut-chart" style={{ height: 170 }}>
                <Doughnut
                  data={{
                    labels: byType.map(x => x.name),
                    datasets: [
                      {
                        data: byType.map(x => x.value),
                        backgroundColor: byType.map(
                          (_, i) => PALETTE[i % PALETTE.length]
                        ),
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
                          label: c => ` ${c.label}: ${money(c.raw)}`
                        }
                      }
                    }
                  }}
                />
                <div className="co-donut-total" aria-hidden="true">
                  <b>{short(surTotal)}</b>
                </div>
              </div>
              <ul className="co-legend">
                {byType.map((x, i) => (
                  <li key={x.name}>
                    <button type="button" disabled>
                      <span
                        className="dot"
                        style={{ background: PALETTE[i % PALETTE.length] }}
                        aria-hidden="true"
                      ></span>
                      <span className="name">{x.name}</span>
                      <span className="val">{short(x.value)}</span>
                      <span className="pct">
                        {pct((x.value / surTotal) * 100)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <Card
        title={`Chi tiết phụ phí phát sinh${
          rows ? ` (${num(rows.length)})` : ''
        }`}
        info={INFO.surcharge_table}
        bodyClass="p-0"
      >
        {!rows ? (
          <NoDetail max={detailMax} />
        ) : (
          <>
            <div className="co-table-wrap">
              <table className="co-table fp-mtable">
                <thead>
                  <Tr order={ordP}>
                    <th>Ngày / Mã lượt</th>
                    <th>Khách hàng</th>
                    <th>Dịch vụ</th>
                    <th>Cơ sở làm</th>
                    <th>Loại phụ phí</th>
                    <th className="r">Số tiền</th>
                  </Tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map(x => (
                    <Tr key={x.id} order={ordP}>
                      <td>
                        <b className="accent">{x.s.id}</b>
                        <small className="sv-cell-sub">{x.s.date}</small>
                      </td>
                      <td className="b">{x.s.customerName}</td>
                      <td className="sv-clip">{x.s.serviceName}</td>
                      <td className="co-muted">
                        {stockName(x.s.serveStockId)}
                      </td>
                      <td className="b">{x.typeName}</td>
                      <td className="r b fp-amber">{money(x.amount)}</td>
                    </Tr>
                  ))}
                  {!rows.length && (
                    <tr>
                      <td colSpan={ordP ? 3 : 6} className="co-empty">
                        Chưa có phụ phí
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <More
              shown={limit}
              total={rows.length}
              onMore={() => setLimit(l => l + 30)}
            />
          </>
        )}
      </Card>
    </div>
  )
}

/* ============ 5. Liên chi nhánh & Đối soát ============ */
// Buổi liên chi nhánh = cơ sở bán (Orders.StockID) ≠ cơ sở làm (OrderService.StockID).
// Giá trị đối soát = doanh thu buổi (Cost theo CostMerthod) — cơ sở bán đã thu tiền, cơ sở làm phục vụ.
export function TabCross({ ctx }) {
  const { agg, allSessions, branches, stockName, open, detailMax } = ctx
  const [mode, setMode] = useState('settle')
  const [pair, setPair] = useState(null)
  const [limit, setLimit] = useState(15)
  const mobile = useMobile()
  const listRef = useRef(null)

  const pairs = agg.crossPairs
  const crossN = agg.crossTotal.cross
  const crossValue = pairs.reduce((a, p) => a + p.settle, 0)
  const crossCost = pairs.reduce((a, p) => a + p.cost, 0)
  // Danh sách buổi liên chi nhánh: chỉ có khi kỳ ≤ 31 ngày
  const cross = useMemo(
    () => (allSessions ? allSessions.filter(s => s.cross) : null),
    [allSessions]
  )

  const matrix = useMemo(() => {
    const mx = {}
    branches.forEach(a => {
      mx[a.id] = {}
      branches.forEach(b => (mx[a.id][b.id] = { n: 0, settle: 0 }))
    })
    pairs.forEach(p => {
      const c = mx[p.sell]?.[p.serve]
      if (!c) return
      c.n += p.n
      c.settle += p.settle
    })
    return mx
  }, [pairs, branches])

  const key = mode === 'count' ? 'n' : 'settle'
  const flows = []
  branches.forEach(a =>
    branches.forEach(b => {
      if (a.id === b.id) return
      const c = matrix[a.id][b.id]
      if (c.n) flows.push({ sell: a, serve: b, ...c })
    })
  )
  flows.sort((x, y) => y[key] - x[key])
  const maxFlow = flows[0]?.[key] || 1

  const netRows = branches
    .map(b => {
      const served = pairs.filter(p => p.serve === b.id)
      const sold = pairs.filter(p => p.sell === b.id)
      const recv = served.reduce((a, p) => a + p.settle, 0)
      const pay = sold.reduce((a, p) => a + p.settle, 0)
      return {
        ...b,
        servedN: served.reduce((a, p) => a + p.n, 0),
        soldN: sold.reduce((a, p) => a + p.n, 0),
        servedCost: served.reduce((a, p) => a + p.cost, 0),
        recv,
        pay,
        net: recv - pay
      }
    })
    .filter(b => b.servedN || b.soldN)

  const monthly = agg.crossMonths

  const shown =
    cross && pair
      ? cross.filter(
          s => s.sellStockId === pair.sell && s.serveStockId === pair.serve
        )
      : cross
  const pick = p => {
    setPair(p)
    setLimit(15)
    if (p && listRef.current)
      listRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const ordX = mobile ? [1, 3, 5] : null
  const fmtCell = c => (mode === 'count' ? `${num(c.n)} lượt` : short(c.settle))

  return (
    <div className="co-stack">
      <div className="fp-note tone-indigo sv-policy">
        <i className="fa-regular fa-shield-check" aria-hidden="true"></i>
        <div className="flex-1">
          <p>
            <b>Quy tắc:</b> khách mua thẻ / dịch vụ ở cơ sở A nhưng làm ở cơ sở
            B. Cơ sở bán đã thu tiền, cơ sở làm phục vụ và chịu giá vốn. Giá trị
            đối soát = doanh thu của buổi. Đối soát nội bộ <b>không phải</b>{' '}
            doanh thu mới của toàn chuỗi.
          </p>
        </div>
      </div>

      <div className="fp-grid6">
        <Kpi
          k="cross_branch_count"
          title="Lượt liên chi nhánh"
          value={num(crossN)}
          suffix=" lượt"
          sub={`Chiếm ${pct(
            agg.crossTotal.total ? (crossN / agg.crossTotal.total) * 100 : 0
          )} tổng lượt`}
          icon="fa-arrow-right-arrow-left"
          tone="blue"
        />
        <Kpi
          k="cross_branch_settlement"
          title="Tổng giá trị đối soát"
          value={<span title={money(crossValue)}>{short(crossValue)}</span>}
          sub="Phải thu = Phải trả (toàn chuỗi)"
          icon="fa-scale-balanced"
          tone="indigo"
          className="sv-hl"
        />
        <Kpi
          k="cross_cost"
          title="Giá vốn cơ sở làm chịu"
          value={short(crossCost)}
          sub={`Lợi nhuận gộp ${short(crossValue - crossCost)}`}
          icon="fa-box-open"
          tone="amber"
        />
        <Kpi
          title="Cặp cơ sở phát sinh"
          value={num(flows.length)}
          sub="Cơ sở bán → cơ sở làm"
          icon="fa-route"
          tone="teal"
        />
        <Kpi
          title="Khách dùng liên chi nhánh"
          value={num(agg.crossTotal.customers)}
          suffix=" khách"
          icon="fa-users"
          tone="green"
        />
        <Kpi
          title="Số dư hợp nhất chuỗi"
          value="0đ"
          sub="Bù trừ nội bộ cân bằng"
          icon="fa-equals"
          tone="slate"
        />
      </div>

      {branches.length < 2 ? (
        <div className="co-empty">
          Cần ít nhất 2 cơ sở có phát sinh để phân tích liên chi nhánh.
        </div>
      ) : (
        <>
          <div className="sv-g75">
            <Card
              title="Ma trận liên chi nhánh (Bán → Thực hiện)"
              info={INFO.cross_matrix}
              action={
                <Seg
                  label="Hiển thị"
                  value={mode}
                  onChange={setMode}
                  items={[
                    ['settle', 'Giá trị đối soát'],
                    ['count', 'Số lượt']
                  ]}
                />
              }
            >
              <div className="co-table-wrap">
                <table className="sv-matrix">
                  <thead>
                    <tr>
                      <th scope="col">Bán \ Làm</th>
                      {branches.map(b => (
                        <th key={b.id} scope="col">
                          {b.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {branches.map(a => (
                      <tr key={a.id}>
                        <th scope="row">{a.name}</th>
                        {branches.map(b => {
                          const c = matrix[a.id][b.id]
                          const self = a.id === b.id
                          const on =
                            pair && pair.sell === a.id && pair.serve === b.id
                          return (
                            <td key={b.id}>
                              {self ? (
                                <span className="sv-cell self">
                                  {mode === 'settle' ? 'Nội bộ' : fmtCell(c)}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className={clsx('sv-cell', on && 'on')}
                                  aria-pressed={!!on}
                                  onClick={() =>
                                    pick(
                                      on ? null : { sell: a.id, serve: b.id }
                                    )
                                  }
                                >
                                  <b>{fmtCell(c)}</b>
                                  <small>{num(c.n)} lượt</small>
                                </button>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="Luồng dịch vụ giữa các cơ sở">
              <p className="co-note mt-0">
                Cơ sở bán → Cơ sở thực hiện. Bấm để lọc chi tiết.
              </p>
              <ul className="sv-flows">
                {flows.slice(0, 8).map(f => (
                  <li key={`${f.sell.id}-${f.serve.id}`}>
                    <button
                      type="button"
                      onClick={() =>
                        pick({ sell: f.sell.id, serve: f.serve.id })
                      }
                    >
                      <span className="sv-flow-top">
                        <b>
                          {f.sell.name}{' '}
                          <i
                            className="fa-regular fa-arrow-right"
                            aria-hidden="true"
                          ></i>{' '}
                          {f.serve.name}
                        </b>
                        <span>
                          <b>{fmtCell(f)}</b> <small>({num(f.n)} lượt)</small>
                        </span>
                      </span>
                      <span className="sv-track">
                        <span
                          style={{ width: `${(f[key] / maxFlow) * 100}%` }}
                        ></span>
                      </span>
                    </button>
                  </li>
                ))}
                {!flows.length && (
                  <li className="co-muted">Chưa có lượt liên chi nhánh</li>
                )}
              </ul>
            </Card>
          </div>

          <div className="sv-g84">
            <Card
              title="Đối soát & bù trừ theo cơ sở"
              info={INFO.cross_net}
              bodyClass="p-0"
            >
              <div className="co-table-wrap">
                <table className="co-table fp-mtable">
                  <thead>
                    <tr>
                      <th>Cơ sở</th>
                      <th className="r">Làm cho CS khác</th>
                      <th className="r">Giá vốn phục vụ</th>
                      <th className="r">Phải thu</th>
                      <th className="r">Phải trả</th>
                      <th className="r">Số dư ròng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {netRows.map(b => (
                      <tr key={b.id}>
                        <td className="b">{b.name}</td>
                        <td className="r">{num(b.servedN)} lượt</td>
                        <td className="r co-muted">{short(b.servedCost)}</td>
                        <td className="r co-good">+{short(b.recv)}</td>
                        <td className="r co-bad">-{short(b.pay)}</td>
                        <td
                          className={clsx(
                            'r b',
                            b.net >= 0 ? 'co-good' : 'co-bad'
                          )}
                        >
                          {b.net >= 0 ? '+' : ''}
                          {money(b.net)}
                        </td>
                      </tr>
                    ))}
                    {!netRows.length && (
                      <tr>
                        <td colSpan={6} className="co-empty">
                          Chưa có lượt liên chi nhánh
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card title="Giá trị liên chi nhánh theo tháng">
              {!monthly.length ? (
                <div className="co-empty">Chưa có dữ liệu</div>
              ) : (
                <Combo
                  height={250}
                  labels={monthly.map(x => x.label)}
                  sets={[
                    {
                      label: 'Giá trị đối soát',
                      data: monthly.map(x => x.v),
                      color: '#6366f1'
                    },
                    {
                      type: 'line',
                      label: 'Số lượt',
                      data: monthly.map(x => x.n),
                      color: '#f59e0b',
                      yAxisID: 'y1'
                    }
                  ]}
                  y={{ ticks: { ...yAxis.ticks, callback: axisM } }}
                  y1={{ ticks: { color: '#f59e0b' } }}
                  tip={{
                    label: c =>
                      c.dataset.yAxisID === 'y1'
                        ? ` ${c.dataset.label}: ${num(c.raw)}`
                        : ` ${c.dataset.label}: ${money(c.raw)}`
                  }}
                />
              )}
            </Card>
          </div>
        </>
      )}

      <div ref={listRef}>
        <Card
          title={`Chi tiết lượt liên chi nhánh${
            shown ? ` (${num(shown.length)})` : ''
          }`}
          bodyClass="p-0"
          action={
            shown &&
            pair && (
              <button
                type="button"
                className="btn btn-sm btn-light"
                onClick={() => pick(null)}
              >
                <i className="fa-regular fa-xmark" aria-hidden="true"></i> Bỏ
                lọc {stockName(pair.sell)} → {stockName(pair.serve)}
              </button>
            )
          }
        >
          {!shown ? (
            <NoDetail max={detailMax} />
          ) : (
            <>
              <div className="co-table-wrap">
                <table className="co-table fp-mtable">
                  <thead>
                    <Tr order={ordX}>
                      <th>Ngày</th>
                      <th>Khách hàng</th>
                      <th>Dịch vụ</th>
                      <th>Cơ sở bán</th>
                      <th>Cơ sở làm</th>
                      <th className="r">Giá trị đối soát</th>
                      <th className="r">Giá vốn</th>
                    </Tr>
                  </thead>
                  <tbody>
                    {shown.slice(0, limit).map(s => (
                      <Tr
                        key={s.id}
                        order={ordX}
                        {...clickRow(() => open({ type: 'settle', item: s }))}
                      >
                        <td className="co-muted">{s.date}</td>
                        <td className="b">{s.customerName}</td>
                        <td className="sv-clip">{s.serviceName}</td>
                        <td className="co-bad">{stockName(s.sellStockId)}</td>
                        <td className="co-good">{stockName(s.serveStockId)}</td>
                        <td className="r b accent">{money(s.settle)}</td>
                        <td className="r co-muted">{short(s.cost)}</td>
                      </Tr>
                    ))}
                    {!shown.length && (
                      <tr>
                        <td colSpan={ordX ? 3 : 7} className="co-empty">
                          Chưa có lượt liên chi nhánh
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <More
                shown={limit}
                total={shown.length}
                onMore={() => setLimit(l => l + 30)}
              />
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ============ 6. AI tư vấn ============ */
// Bảng tiêu chí đánh giá. th = [mức Tốt, mức Đạt] — ngưỡng tham khảo ngành spa,
// chỉnh theo thực tế chuỗi. dir 'up' = càng cao càng tốt, 'down' = càng thấp càng tốt.
const RATE = {
  good: { label: 'Tốt', tone: 'green', score: 100 },
  warn: { label: 'Theo dõi', tone: 'amber', score: 60 },
  bad: { label: 'Cần cải thiện', tone: 'rose', score: 20 }
}
const judge = (v, dir, th) => {
  if (!th || v === null || v === undefined || !Number.isFinite(v)) return null
  const [g, w] = th
  if (dir === 'up') return v >= g ? 'good' : v >= w ? 'warn' : 'bad'
  return v <= g ? 'good' : v <= w ? 'warn' : 'bad'
}
const P = v => pct(v)
const CGROUPS = [
  {
    id: 'money',
    name: 'Doanh thu & lợi nhuận dịch vụ',
    icon: 'fa-sack-dollar'
  },
  { id: 'booking', name: 'Đặt lịch', icon: 'fa-calendar-check' },
  { id: 'cust', name: 'Khách hàng & giữ chân', icon: 'fa-user-group' },
  { id: 'quality', name: 'Chất lượng dịch vụ', icon: 'fa-star' },
  { id: 'ops', name: 'Thực hiện & công suất', icon: 'fa-gears' },
  { id: 'sur', name: 'Phụ phí', icon: 'fa-receipt' },
  { id: 'cross', name: 'Liên chi nhánh', icon: 'fa-arrow-right-arrow-left' }
]
const div0 = (a, b) => (b > 0 ? a / b : null)
// get(m, x): m = chỉ số kỳ; x = số liệu bổ sung (chỉ có ở kỳ này, kỳ trước = null)
const CRITERIA = [
  // Doanh thu & lợi nhuận dịch vụ
  {
    g: 'money',
    name: 'Biên lợi nhuận gộp',
    desc: '(Doanh thu − cost trực tiếp) / doanh thu',
    get: m => m.grossMargin,
    f: P,
    dir: 'up',
    th: [70, 55],
    tab: 'services',
    tip: 'Rà soát định mức vật tư và giá các dịch vụ biên thấp.'
  },
  {
    g: 'money',
    name: 'Doanh thu / lượt',
    desc: 'Giá trị trung bình mỗi lượt hoàn thành',
    get: m => m.avgRevPerSession,
    f: money,
    tab: 'services'
  },
  {
    g: 'money',
    name: 'Doanh thu / giờ phục vụ',
    desc: 'Doanh thu / tổng giờ phục vụ theo thời lượng chuẩn của dịch vụ',
    get: m => div0(m.revenue, m.totalActualHours),
    f: money,
    tab: 'schedule'
  },
  {
    g: 'money',
    name: 'Phụ thuộc Top 3 dịch vụ',
    desc: 'Tỷ trọng doanh thu của 3 dịch vụ lớn nhất',
    get: (m, x) => x && x.top3Share,
    f: P,
    dir: 'down',
    th: [45, 60],
    tab: 'services',
    tip: 'Doanh thu tập trung vào ít dịch vụ — rủi ro khi nhu cầu thay đổi, nên đẩy thêm dịch vụ khác.'
  },
  {
    g: 'money',
    name: 'Dịch vụ ít được dùng',
    desc: 'Dịch vụ có dưới 1% số lượt / số dịch vụ phát sinh',
    get: (m, x) => x && x.tailRate,
    f: P,
    dir: 'down',
    th: [20, 35],
    tab: 'services',
    tip: 'Nhiều dịch vụ gần như không ai dùng — cân nhắc gộp, bỏ bớt hoặc làm lại chương trình.'
  },
  // Đặt lịch
  {
    g: 'booking',
    name: 'Tỷ lệ khách đến lịch',
    desc: 'Lịch khách đến / lịch đã tới giờ hẹn',
    get: m => (m.hasBooking ? m.showUpRate : null),
    f: P,
    dir: 'up',
    th: [95, 90],
    tab: 'booking',
    tip: 'Nhiều khách bỏ lịch — nhắc lịch 2 lần (trước 1 ngày và 2 tiếng).'
  },
  {
    g: 'booking',
    name: 'Lịch online quên xác nhận',
    desc: 'Lịch khách đặt online vẫn "Chưa xác nhận" khi đã qua giờ hẹn',
    get: m => (m.hasBooking ? m.forgotCount : null),
    f: v => `${num(v)} lịch`,
    dir: 'down',
    th: [0, 3],
    tab: 'booking',
    tip: 'Lễ tân bỏ sót lịch khách tự đặt — bật thông báo lịch mới và kiểm tra cuối ngày.'
  },
  {
    g: 'booking',
    name: 'Tỷ lệ khách không đến',
    desc: 'Lịch "Khách không đến" / lịch đã tới giờ hẹn',
    get: m => m.noShowRate,
    f: P,
    dir: 'down',
    th: [3, 6],
    tab: 'booking',
    tip: 'Gửi tin nhắc lịch và xác nhận lại với khách hay vắng.'
  },
  {
    g: 'booking',
    name: 'Tỷ lệ hủy lịch',
    desc: '(Hủy với lễ tân + hủy trên app) / lịch đặt',
    get: m => m.cancelOnlyRate,
    f: P,
    dir: 'down',
    th: [6, 10],
    tab: 'booking',
    tip: 'Xem lý do hủy (giờ, giá, chờ lâu) để giảm lịch bị hủy.'
  },
  {
    g: 'booking',
    name: 'Hủy sát giờ (< 2 tiếng)',
    desc: 'Lịch khách hủy trên app trước giờ hẹn dưới 2 tiếng / lịch hủy trên app',
    get: m => m.lateCancelRate ?? null,
    f: P,
    dir: 'down',
    th: [25, 40],
    tab: 'booking',
    tip: 'Hủy sát giờ khó lấp chỗ — áp dụng chính sách hủy / đặt cọc.'
  },
  {
    g: 'booking',
    name: 'Khách tự đặt online',
    desc: 'Lịch khách tự đặt trên app / web (không qua nhân viên) / lịch đặt trước',
    get: m => m.onlineRate,
    f: P,
    dir: 'up',
    th: [45, 30],
    tab: 'booking',
    tip: 'Khách còn phụ thuộc gọi điện — đẩy kênh đặt online để giảm tải lễ tân.'
  },
  {
    g: 'booking',
    name: 'Đặt trong ngày',
    desc: 'Lịch đặt cùng ngày hẹn / lịch đặt trước',
    get: m => m.sameDayRate,
    f: P,
    dir: 'down',
    th: [25, 40],
    tab: 'booking',
    tip: 'Khách đặt sát giờ — khó chuẩn bị phòng; khuyến khích đặt trước bằng ưu đãi.'
  },
  {
    g: 'booking',
    name: 'Đến không đặt lịch',
    desc: 'Buổi dịch vụ không gắn với lịch hẹn nào / buổi dịch vụ đã làm',
    get: m => (m.hasBooking ? m.walkInRate : null),
    f: P,
    tab: 'booking'
  },
  {
    g: 'booking',
    name: 'Lịch có gắn tag',
    desc: 'Lịch đặt trước được gắn tag / lịch đặt trước',
    get: m => m.taggedRate,
    f: P,
    dir: 'up',
    th: [60, 40],
    tab: 'booking',
    tip: 'Lễ tân ít gắn tag — khó phân nhóm khách (VIP, tiềm năng) để chăm sóc.'
  },
  // Khách hàng
  {
    g: 'cust',
    name: 'Tần suất quay lại',
    desc: 'Lượt hoàn thành / khách duy nhất',
    get: m => div0(m.completedCount, m.uniqueCustomers),
    f: v => `${dec(v, 2)} lượt/khách`,
    dir: 'up',
    th: [1.8, 1.3],
    tab: 'services',
    tip: 'Khách ít quay lại — nhắc lịch liệu trình, chăm sóc sau dịch vụ.'
  },
  {
    g: 'cust',
    name: 'Khách quay lại ≥ 2 lần',
    desc: 'Khách có từ 2 lượt hoàn thành trong kỳ / tổng khách',
    get: (m, x) => x && x.repeatRate,
    f: P,
    dir: 'up',
    th: [40, 25],
    tab: 'services',
    tip: 'Tỷ lệ khách trung thành thấp — xem lại chất lượng và chương trình liệu trình.'
  },
  {
    g: 'cust',
    name: 'Khách mới',
    desc: 'Khách có lượt đầu tiên trong kỳ / tổng khách',
    get: (m, x) => x && x.newRate,
    f: P,
    dir: 'up',
    th: [20, 10],
    tab: 'services',
    tip: 'Ít khách mới — cần đẩy marketing / giới thiệu để bù khách rời đi.'
  },
  {
    g: 'cust',
    name: 'Lượt dùng thẻ nhiều buổi',
    desc: 'Buổi từ thẻ nhiều buổi / tổng lượt',
    get: (m, x) => x && x.prepaidRate,
    f: P,
    dir: 'up',
    th: [60, 40],
    tab: 'services',
    tip: 'Khách chủ yếu mua lẻ — tư vấn chuyển sang gói để giữ chân và ổn định dòng tiền.'
  },
  // Chất lượng
  {
    g: 'quality',
    name: 'Điểm đánh giá trung bình',
    desc: 'Trung bình số sao của các lượt có đánh giá',
    get: m => m.avgRating,
    f: stars,
    dir: 'up',
    th: [4.6, 4.2],
    tab: 'services',
    tip: 'Đọc các đánh giá thấp, xử lý theo dịch vụ.'
  },
  {
    g: 'quality',
    name: 'Tỷ lệ 5 sao',
    desc: 'Lượt 5 sao / lượt có đánh giá',
    get: m => (m.ratingCount ? m.fiveStarRate : null),
    f: P,
    dir: 'up',
    th: [75, 60],
    tab: 'services',
    tip: 'Trải nghiệm chưa xuất sắc — chuẩn hoá quy trình dịch vụ.'
  },
  {
    g: 'quality',
    name: 'Tỷ lệ 1–2 sao',
    desc: 'Lượt 1–2 sao / lượt có đánh giá',
    get: m => (m.ratingCount ? m.lowStarRate : null),
    f: P,
    dir: 'down',
    th: [3, 6],
    tab: 'services',
    tip: 'Liên hệ lại khách đánh giá thấp trong 24h, tìm nguyên nhân gốc.'
  },
  {
    g: 'quality',
    name: 'Độ phủ đánh giá',
    desc: 'Lượt có đánh giá / lượt hoàn thành',
    get: m => m.ratedRate,
    f: P,
    dir: 'up',
    th: [60, 40],
    tab: 'services',
    tip: 'Ít khách đánh giá — số sao kém tin cậy, nên nhắc khách đánh giá sau dịch vụ.'
  },
  // Thực hiện & công suất
  {
    g: 'ops',
    name: 'Tập trung giờ cao điểm',
    desc: 'Tỷ trọng lượt của khung giờ đông nhất',
    get: (m, x) => x && x.peakShare,
    f: P,
    dir: 'down',
    th: [25, 35],
    tab: 'schedule',
    tip: 'Khách dồn vào một khung giờ — giãn lịch bằng giá / ưu đãi khung khác.'
  },
  // Phụ phí
  {
    g: 'sur',
    name: 'Lượt có phụ phí',
    desc: 'Lượt có phụ phí hợp lệ / lượt hoàn thành',
    get: m => m.surchargeRate,
    f: P,
    tab: 'schedule'
  },
  // Liên chi nhánh
  {
    g: 'cross',
    name: 'Lượt liên chi nhánh',
    desc: 'Lượt cơ sở bán ≠ cơ sở thực hiện / lượt hoàn thành',
    get: m => m.crossRate,
    f: P,
    tab: 'cross'
  }
]
const fmtTh = c =>
  c.th
    ? `${c.dir === 'up' ? '≥' : '≤'} ${c.f(c.th[0])} · đạt ${
        c.dir === 'up' ? '≥' : '≤'
      } ${c.f(c.th[1])}`
    : 'Tham khảo'
const scoreTone = s => (s >= 80 ? 'green' : s >= 60 ? 'amber' : 'rose')

export function TabAI({ ctx }) {
  const { agg, metrics: m, prev, onTab } = ctx
  const mobile = useMobile()
  const [view, setView] = useState('all')

  // Số liệu bổ sung tính từ số đã gom (chỉ có ở kỳ này)
  const x = useMemo(() => {
    const n = m.completedCount
    const pc = v => (n ? (v / n) * 100 : null)
    const cu = m.uniqueCustomers
    const slot = {}
    agg.dowSlot.forEach(c => (slot[c.slotId] = (slot[c.slotId] || 0) + c.n))
    const top3 = agg.services
      .map(s => s.revenue)
      .sort((a, b) => b - a)
      .slice(0, 3)
      .reduce((a, v) => a + v, 0)
    const cnts = agg.services.map(s => s.count)
    return {
      top3Share: m.revenue ? (top3 / m.revenue) * 100 : null,
      repeatRate: cu ? (m.repeatCustomers / cu) * 100 : null,
      newRate: cu ? (m.newCustomers / cu) * 100 : null,
      prepaidRate: pc(m.cardCount),
      peakShare: pc(Math.max(0, ...Object.values(slot))),
      tailRate: cnts.length
        ? (cnts.filter(c => c < n * 0.01).length / cnts.length) * 100
        : null
    }
  }, [agg, m])

  const rows = useMemo(
    () =>
      CRITERIA.map(c => {
        const v = c.get(m, x)
        const pv = prev ? c.get(prev, null) : null
        return { ...c, v, pv, rate: judge(v, c.dir, c.th) }
      }),
    [m, x, prev]
  )
  const avgScore = list => {
    const r = list.filter(c => c.rate)
    return r.length
      ? Math.round(r.reduce((a, c) => a + RATE[c.rate].score, 0) / r.length)
      : null
  }
  const total = avgScore(rows)
  const groups = CGROUPS.map(g => {
    const list = rows.filter(c => c.g === g.id)
    return { ...g, list, score: avgScore(list) }
  })
  const count = k => rows.filter(c => c.rate === k).length
  const issues = rows
    .filter(c => c.rate === 'bad' || c.rate === 'warn')
    .sort((a, b) => RATE[a.rate].score - RATE[b.rate].score)
    .slice(0, 6)

  const trend = c => {
    if (c.pv === null || c.pv === undefined || !Number.isFinite(c.pv))
      return <span className="text-muted">—</span>
    const up = c.v > c.pv
    const same = Math.abs(c.v - c.pv) < 1e-9
    const better = c.dir ? (c.dir === 'up' ? up : !up) : null
    return (
      <span
        className={clsx(
          !same && better === true && 'co-good',
          !same && better === false && 'co-bad'
        )}
      >
        {c.f(c.pv)}{' '}
        {!same && (
          <i
            className={`fa-solid fa-arrow-${up ? 'up' : 'down'}`}
            aria-hidden="true"
          ></i>
        )}
      </span>
    )
  }

  return (
    <div className="co-stack">
      <div className="sv-g84">
        <Card title="Điểm sức khỏe vận hành">
          <div className="sv-health">
            <div
              className={`sv-ring tone-${scoreTone(total || 0)}`}
              style={{ '--p': total || 0 }}
              role="img"
              aria-label={`Điểm tổng ${total ?? '—'} trên 100`}
            >
              <b>{total ?? '—'}</b>
              <span>/100</span>
            </div>
            <div className="sv-health-sum">
              <p className="co-note mt-0">
                Chấm {rows.filter(c => c.rate).length} tiêu chí theo ngưỡng tham
                khảo ngành spa: Tốt = 100, Theo dõi = 60, Cần cải thiện = 20.
              </p>
              <div className="sv-health-tags">
                <Tag tone="green">{count('good')} Tốt</Tag>
                <Tag tone="amber">{count('warn')} Theo dõi</Tag>
                <Tag tone="rose">{count('bad')} Cần cải thiện</Tag>
              </div>
            </div>
          </div>
          <ul className="sv-bars mt-3">
            {groups.map(g => (
              <li key={g.id}>
                <div className="sv-bars-top">
                  <span>
                    <i
                      className={`fa-regular ${g.icon}`}
                      aria-hidden="true"
                    ></i>{' '}
                    {g.name}
                  </span>
                  <b>{g.score ?? '—'}</b>
                </div>
                <span className="sv-track">
                  <span
                    className={`tone-${scoreTone(g.score || 0)}`}
                    style={{ width: `${g.score || 0}%` }}
                  ></span>
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Ưu tiên cải thiện">
          {!issues.length ? (
            <div className="co-empty">
              Tất cả tiêu chí đều đạt mức Tốt trong kỳ này.
            </div>
          ) : (
            <ul className="sv-alerts">
              {issues.map(c => (
                <li
                  key={c.name}
                  className={`tone-${c.rate === 'bad' ? 'rose' : 'amber'}`}
                >
                  <i
                    className={`fa-regular ${
                      c.rate === 'bad' ? 'fa-circle-exclamation' : 'fa-eye'
                    }`}
                    aria-hidden="true"
                  ></i>
                  <div>
                    <b>
                      {c.name}: {c.f(c.v)}
                    </b>
                    <p>{c.tip}</p>
                    <button
                      type="button"
                      className="co-link"
                      onClick={() => onTab(c.tab)}
                    >
                      Xem chi tiết{' '}
                      <i
                        className="fa-regular fa-chevron-right"
                        aria-hidden="true"
                      ></i>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Bảng tiêu chí đánh giá"
        bodyClass="p-0"
        action={
          <Seg
            label="Hiển thị"
            value={view}
            onChange={setView}
            items={[
              ['all', 'Tất cả'],
              ['issue', 'Cần chú ý']
            ]}
          />
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable sv-crit">
            <thead>
              <Tr order={mobile ? [0, 1, 4] : null}>
                <th>Tiêu chí</th>
                <th className="r">Kỳ này</th>
                <th className="r">Kỳ trước</th>
                <th className="r">Ngưỡng tốt</th>
                <th className="c">Đánh giá</th>
              </Tr>
            </thead>
            <tbody>
              {groups.map(g => {
                const list =
                  view === 'issue'
                    ? g.list.filter(c => c.rate === 'bad' || c.rate === 'warn')
                    : g.list
                if (!list.length) return null
                return (
                  <React.Fragment key={g.id}>
                    <tr className="sv-crit-grp">
                      <td colSpan={5}>
                        <i
                          className={`fa-regular ${g.icon}`}
                          aria-hidden="true"
                        ></i>{' '}
                        {g.name}
                        {g.score !== null && (
                          <span
                            className={`sv-crit-score tone-${scoreTone(
                              g.score
                            )}`}
                          >
                            {g.score}/100
                          </span>
                        )}
                      </td>
                    </tr>
                    {list.map(c => (
                      <Tr
                        key={c.name}
                        order={mobile ? [0, 1, 4] : null}
                        {...clickRow(() => onTab(c.tab))}
                      >
                        <td>
                          <b>{c.name}</b>
                          <small className="d-block text-muted">{c.desc}</small>
                        </td>
                        <td className="r fw-600">
                          {c.v === null || c.v === undefined ? '—' : c.f(c.v)}
                        </td>
                        <td className="r">{trend(c)}</td>
                        <td className="r text-muted">{fmtTh(c)}</td>
                        <td className="c">
                          {c.rate ? (
                            <Tag tone={RATE[c.rate].tone}>
                              {RATE[c.rate].label}
                            </Tag>
                          ) : (
                            <Tag>Tham khảo</Tag>
                          )}
                        </td>
                      </Tr>
                    ))}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="co-note m-3">
          Ngưỡng là mức tham khảo chung của ngành spa — có thể điều chỉnh theo
          mô hình từng chuỗi. Bấm một dòng để mở tab phân tích chi tiết.
        </p>
      </Card>
    </div>
  )
}

/* ============ Drawer chi tiết ============ */
const Row = ({ label, value, cls }) => (
  <div className="fp-dl-row">
    <span>{label}</span>
    <b className={cls}>{value}</b>
  </div>
)

function DrawerBody({ type, item, list, open, stockName }) {
  if (type === 'session') {
    const s = item
    return (
      <>
        <div className="fp-dl">
          <Row
            label="Khách hàng"
            value={`${s.customerName} (${s.customerId})`}
          />
          <Row label="Dịch vụ" value={s.serviceName} />
          <Row
            label="Cơ sở bán → làm"
            value={`${stockName(s.sellStockId)} → ${stockName(s.serveStockId)}`}
          />
          <Row label="Giờ làm" value={`${s.date} ${s.start}`} />
          <Row
            label="Thời lượng chuẩn"
            value={s.expectedDuration ? `${s.expectedDuration} phút` : '—'}
          />
          <Row label="Loại buổi" value={s.sourceType} cls="text-primary" />
          <Row
            label="Doanh thu ghi nhận"
            value={money(s.revenue)}
            cls="co-good"
          />
          <Row label="Giá vốn" value={money(s.cost)} cls="co-bad" />
          <Row label="Lợi nhuận gộp" value={money(s.revenue - s.cost)} />
          {s.surcharges.map(x => (
            <Row
              key={x.id}
              label={x.typeName}
              value={money(x.amount)}
              cls="fp-amber"
            />
          ))}
          <Row
            label="Đánh giá"
            value={s.rating !== null ? `${s.rating} ★` : 'Chưa đánh giá'}
            cls="fp-amber"
          />
        </div>
      </>
    )
  }
  if (type === 'settle') {
    const s = item
    return (
      <>
        <div className="fp-note tone-indigo mb-3">
          <i className="fa-regular fa-scale-balanced" aria-hidden="true"></i>
          <p>
            Khách mua ở <b>{stockName(s.sellStockId)}</b>, làm ở{' '}
            <b>{stockName(s.serveStockId)}</b>. Giá trị đối soát = doanh thu của
            buổi.
          </p>
        </div>
        <div className="fp-dl">
          <Row label="Mã buổi / ngày" value={`${s.id} · ${s.date}`} />
          <Row
            label="Khách hàng"
            value={`${s.customerName} (${s.sourceType})`}
          />
          <Row
            label="Cơ sở bán (giữ tiền)"
            value={stockName(s.sellStockId)}
            cls="co-bad"
          />
          <Row
            label="Cơ sở làm (phục vụ)"
            value={stockName(s.serveStockId)}
            cls="co-good"
          />
          <Row label="Giá vốn cơ sở làm chịu" value={money(s.cost)} />
          <Row
            label="Giá trị đối soát"
            value={money(s.settle)}
            cls="text-primary"
          />
        </div>
      </>
    )
  }
  if (type === 'list')
    return (
      <ul className="sv-dlist">
        {list.slice(0, 50).map(s => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => open({ type: 'session', item: s })}
            >
              <span>
                <b>
                  {s.id} · {s.customerName}
                </b>
                <small>
                  {s.serviceName} ({s.date})
                </small>
              </span>
              <b className="co-good">{short(s.revenue)}</b>
            </button>
          </li>
        ))}
        {list.length > 50 && (
          <li className="co-muted">… và {num(list.length - 50)} lượt khác</li>
        )}
      </ul>
    )
  return null
}

export function ServiceDrawer({ item, onHide, open, stockName }) {
  const title =
    item?.type === 'session'
      ? `Chi tiết lượt ${item.item.id}`
      : item?.type === 'settle'
      ? `Đối soát liên chi nhánh — ${item.item.id}`
      : item?.title
  const sub =
    item?.type === 'session'
      ? `${item.item.date} · ${item.item.serviceName}`
      : item?.type === 'settle'
      ? `${stockName(item.item.sellStockId)} → ${stockName(
          item.item.serveStockId
        )}`
      : item?.list
      ? `${num(item.list.length)} lượt cấu thành chỉ số`
      : ''
  return (
    <Offcanvas
      show={!!item}
      onHide={onHide}
      placement="end"
      className="co-modal fp-drawer"
    >
      <Offcanvas.Header closeButton closeLabel="Đóng">
        <Offcanvas.Title>
          {title}
          {sub && <small className="sv-dsub">{sub}</small>}
        </Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        {item && <DrawerBody {...item} open={open} stockName={stockName} />}
        <p className="co-note mt-3 mb-0">
          Dữ liệu demo — sẽ hiển thị số liệu thật khi kết nối API.
        </p>
      </Offcanvas.Body>
    </Offcanvas>
  )
}
