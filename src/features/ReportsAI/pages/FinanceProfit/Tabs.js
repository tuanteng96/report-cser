import React, { useEffect, useState } from 'react'
import clsx from 'clsx'
import { Bar, Chart, Line } from 'react-chartjs-2'
import {
  Card,
  DonutCard,
  InfoTip,
  KpiCard,
  SectionTitle,
  Trend,
  finiteTicks
} from '../CustomerOverview/ui'
import { INFO, money, num, short, axisM, ADJ_TYPES } from './mock'
import { change, finance } from './query'

const pct = v => `${(v || 0).toFixed(1).replace('.', ',')}%`

// full: số đầy đủ (đồng) — rê chuột vào giá trị rút gọn để xem
const Kpi = ({ k, full, value, ...rest }) => (
  <KpiCard
    info={INFO[k]}
    icon="fa-coins"
    tone="slate"
    value={
      typeof full === 'number' ? (
        <span title={money(full)}>{value}</span>
      ) : (
        value
      )
    }
    {...rest}
  />
)

const Note = ({ tone = 'blue', children }) => (
  <div className={clsx('fp-note', `tone-${tone}`)} role="note">
    <i className="fa-regular fa-circle-info" aria-hidden="true"></i>
    <p>{children}</p>
  </div>
)

const Progress = ({ value, tone = 'indigo' }) => (
  <span className={clsx('fp-progress', `tone-${tone}`)}>
    <span className="bar">
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }}></span>
    </span>
    <b>{pct(value)}</b>
  </span>
)

const rowKey = fn => e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    fn()
  }
}
const clickRow = fn => ({
  className: 'is-click',
  tabIndex: 0,
  onClick: fn,
  onKeyDown: rowKey(fn)
})

// Mobile: đổi thứ tự cột bảng (cột quan trọng lên màn đầu, cột khác vuốt sang phải)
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
// order (mobile): chỉ hiện các cột này theo thứ tự; cột khác ẩn, bấm dòng xem chi tiết
const Tr = ({ order, children, ...rest }) => {
  const a = React.Children.toArray(children)
  const cells = order ? order.map(i => a[i]).filter(Boolean) : a
  return <tr {...rest}>{cells}</tr>
}

const legend = {
  position: 'bottom',
  labels: { usePointStyle: true, boxWidth: 8, padding: 14, font: { size: 12 } }
}
const moneyTip = {
  callbacks: { label: c => ` ${c.dataset.label}: ${money(Math.abs(c.raw))}` }
}
const xAxis = { grid: { display: false }, ticks: { color: '#64748b' } }
const yMoney = {
  ticks: { callback: axisM, color: '#64748b' },
  grid: { color: '#f1f5f9' }
}

/* ============ 1. Tổng quan ============ */
// Ghép số liệu các tab qua finance(); khoản chưa tải xong -> ---
const sv = v => (typeof v === 'number' ? short(v) : '---')
const fv = v => (typeof v === 'number' ? v : undefined)
const LOADING_NAMES = {
  products: 'Lợi nhuận sản phẩm',
  services: 'Lợi nhuận dịch vụ',
  adjustments: 'Điều chỉnh',
  costs: 'Chi phí',
  cashflow: 'Dòng tiền',
  liabilities: 'Tài sản & công nợ'
}

export function TabOverview({ all, range }) {
  const m = finance(all, range)
  const waiting = Object.keys(m.ready).filter(k => !m.ready[k])
  const ebitChange = change(m.ebit, m.ebitPrev)
  const steps = [
    { k: 'revenue', label: 'Tổng DT (ghi nhận)', v: m.revenue, tone: 'slate' },
    { op: 'fa-minus' },
    { k: 'cogs', label: 'Giá vốn trực tiếp', v: m.cogs, tone: 'rose' },
    { op: 'fa-equals' },
    {
      k: 'gross_before',
      label: 'LN gộp (trước ĐC)',
      v: m.grossBefore,
      tone: 'blue'
    },
    { op: 'fa-minus' },
    {
      k: 'total_adj_decrease',
      label: 'ĐC giảm',
      v: m.dec,
      tone: 'amber',
      dash: true
    },
    { op: 'fa-plus' },
    {
      k: 'total_adj_increase',
      label: 'ĐC tăng',
      v: m.inc,
      tone: 'green',
      dash: true
    },
    { op: 'fa-equals' },
    {
      k: 'gross_after',
      label: 'LN gộp (sau ĐC)',
      v: m.grossAfter,
      tone: 'sky'
    },
    { op: 'fa-minus' },
    { k: 'opex', label: 'Chi phí vận hành', v: m.opex, tone: 'slate' },
    { op: 'fa-arrow-right' },
    { k: 'ebit', label: 'EBIT', v: m.ebit, tone: 'indigo', solid: true }
  ]
  const cmp = [
    ['Doanh thu', m.revenue, m.revenuePrev],
    ['Giá vốn', m.cogs, m.cogsPrev],
    ['LN gộp trước ĐC', m.grossBefore, m.grossBeforePrev],
    ['ĐC giảm', m.dec, m.decPrev],
    ['ĐC tăng', m.inc, m.incPrev],
    ['Chi phí VH', m.opex, m.opexPrev],
    ['EBIT', m.ebit, m.ebitPrev]
  ]
  const l = m.l
  return (
    <div className="co-stack">
      {waiting.length > 0 && (
        <Note tone="blue">
          Đang tải số liệu: {waiting.map(k => LOADING_NAMES[k]).join(', ')}… Các
          chỉ tiêu liên quan tạm hiển thị <b>---</b>.
        </Note>
      )}
      <section className="fp-hero">
        <div className="fp-hero-main">
          <div className="fp-hero-title">
            Lợi nhuận vận hành (EBIT) sau điều chỉnh
            <InfoTip title="EBIT quản trị" text={INFO.ebit} />
          </div>
          <div className="fp-hero-value">
            {typeof m.ebit === 'number' ? money(m.ebit) : '---'}
          </div>
          <div className="fp-hero-sub">
            Biên LN vận hành:{' '}
            <b>{m.ebitMargin === null ? '---' : pct(m.ebitMargin)}</b>
            {ebitChange !== undefined && typeof m.ebit === 'number' && (
              <span
                className={clsx(
                  'fp-pill',
                  ebitChange >= 0 ? 'is-good' : 'is-bad'
                )}
              >
                <i
                  className={clsx(
                    'fa-solid',
                    ebitChange >= 0
                      ? 'fa-arrow-up-right'
                      : 'fa-arrow-down-right'
                  )}
                  aria-hidden="true"
                ></i>
                {pct(Math.abs(ebitChange))} so với kỳ trước
              </span>
            )}
          </div>
        </div>
        <span className="fp-hero-icon" aria-hidden="true">
          <i className="fa-regular fa-chart-line-up"></i>
        </span>
      </section>

      <Card title="Phân rã lợi nhuận (Waterfall)" info={INFO.gross_after}>
        <div className="fp-fall" role="list">
          {steps.map((s, i) =>
            s.op ? (
              <span key={i} className="fp-fall-op" aria-hidden="true">
                <i className={`fa-solid ${s.op}`}></i>
              </span>
            ) : (
              <div
                key={s.k}
                role="listitem"
                className={clsx(
                  'fp-fall-step',
                  `tone-${s.tone}`,
                  s.dash && 'is-dash',
                  s.solid && 'is-solid'
                )}
              >
                <span className="lbl">
                  {s.label}
                  <InfoTip title={s.label} text={INFO[s.k]} />
                </span>
                <b title={typeof s.v === 'number' ? money(s.v) : undefined}>
                  {sv(s.v)}
                </b>
              </div>
            )
          )}
        </div>
      </Card>

      <Card
        title="So sánh kỳ này và kỳ trước"
        info="Kỳ trước = cùng số ngày, liền trước kỳ đang xem. Cột đậm: kỳ này, cột nhạt: kỳ trước."
      >
        <div className="co-chart" style={{ height: 300 }}>
          <Bar
            plugins={[finiteTicks]}
            data={{
              labels: cmp.map(x => x[0]),
              datasets: [
                {
                  label: 'Kỳ này',
                  data: cmp.map(x => (typeof x[1] === 'number' ? x[1] : null)),
                  backgroundColor: '#4f46e5',
                  borderRadius: 4,
                  maxBarThickness: 28
                },
                {
                  label: 'Kỳ trước',
                  data: cmp.map(x => (typeof x[2] === 'number' ? x[2] : null)),
                  backgroundColor: '#c7d2fe',
                  borderRadius: 4,
                  maxBarThickness: 28
                }
              ]
            }}
            options={{
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend,
                tooltip: {
                  callbacks: {
                    label: c => ` ${c.dataset.label}: ${money(c.raw)}`,
                    afterBody: items => {
                      const r = cmp[items[0]?.dataIndex]
                      const ch = r ? change(r[1], r[2]) : undefined
                      return ch === undefined
                        ? ''
                        : `Biến động: ${ch >= 0 ? '+' : ''}${pct(ch)}`
                    }
                  }
                }
              },
              scales: { x: xAxis, y: yMoney }
            }}
          />
        </div>
      </Card>

      <div>
        <SectionTitle title="Bức tranh tài chính tổng thể (không cộng vào lợi nhuận)" />
        <div className="fp-grid6">
          <Kpi
            k="cashflow_net"
            title="Dòng tiền thuần"
            value={sv(m.cashNet)}
            full={fv(m.cashNet)}
            trend={change(m.cashNet, m.cashNetPrev)}
            sub={
              m.f ? `Thu ${short(m.f.inflow)} · Chi ${short(m.f.outflow)}` : ''
            }
            icon="fa-money-bill-wave"
            tone="green"
          />
          <Kpi
            k="cash_balance"
            title="Số dư tiền mặt/NH"
            value={sv(m.cashEnd)}
            full={fv(m.cashEnd)}
            sub={m.f ? `Đầu kỳ ${short(m.f.start)}` : ''}
            icon="fa-university"
            tone="teal"
          />
          <Kpi
            k="ov_inventory"
            title="Giá trị tồn kho"
            value={sv(m.inventory)}
            full={fv(m.inventory)}
            sub={
              l
                ? `SP ${short(l.productStock)} · NVL ${short(l.materialStock)}`
                : ''
            }
            icon="fa-boxes-stacked"
            tone="indigo"
          />
          <Kpi
            k="receivables"
            title="Nợ phải thu"
            value={sv(m.receivables)}
            full={fv(m.receivables)}
            sub={
              l
                ? `Khách ${short(l.customerDebt)} · Đại lý ${short(
                    l.agencyDebt
                  )}`
                : ''
            }
            icon="fa-hand-holding-dollar"
            tone="sky"
          />
          <Kpi
            k="payables"
            title="Nợ phải trả (NCC)"
            value={sv(m.payables)}
            full={fv(m.payables)}
            sub="Hàng nhập chưa thanh toán"
            icon="fa-file-invoice-dollar"
            tone="rose"
          />
          <Kpi
            k="ov_obligations"
            title="Nghĩa vụ thẻ/gói"
            value={sv(m.obligations)}
            full={fv(m.obligations)}
            sub={
              l
                ? `Thẻ ${short(l.cardBalance)} · LT ${short(
                    l.packageBalance
                  )} · Ví ${short(l.walletBalance)}`
                : ''
            }
            icon="fa-credit-card"
            tone="amber"
          />
        </div>
      </div>
    </div>
  )
}

/* ============ 2. Lợi nhuận sản phẩm ============ */
const hBar = (rows, key, color, fmt) => ({
  data: {
    labels: rows.map(r => r.name),
    datasets: [
      {
        label: key === 'margin' ? 'Biên LN' : 'Lợi nhuận',
        data: rows.map(r => r[key]),
        backgroundColor: rows.map(color),
        borderRadius: 4,
        maxBarThickness: 22
      }
    ]
  },
  options: {
    indexAxis: 'y',
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: c => ` ${c.dataset.label}: ${fmt(c.raw)}` }
      }
    },
    scales: {
      x: {
        display: false,
        ...(key === 'margin' ? { suggestedMin: 0, suggestedMax: 100 } : {})
      },
      y: {
        grid: { display: false },
        ticks: {
          color: '#475569',
          // tên dài: cắt bớt ở cuối (tên đầy đủ xem trong tooltip)
          callback(v) {
            const s = String(this.getLabelForValue(v) || '')
            const max = this.chart.width < 420 ? 16 : 30
            return s.length > max ? `${s.slice(0, max - 1)}…` : s
          }
        }
      }
    }
  }
})

const PAGE = 20
const marginTone = m =>
  m === null ? 'slate' : m > 65 ? 'green' : m > 50 ? 'amber' : 'rose'

/* So sánh giữa các cơ sở (chỉ hiện khi chọn Tất cả cơ sở) */
const STOCK_SORT = {
  revenue: ['Doanh thu', (a, b) => b.revenue - a.revenue],
  profit: ['Lợi nhuận gộp', (a, b) => b.profit - a.profit],
  margin: ['Biên LN', (a, b) => (b.margin ?? -1e9) - (a.margin ?? -1e9)],
  growth: [
    'Tăng trưởng DT',
    (a, b) =>
      (change(b.revenue, b.revenuePrev) ?? -1e9) -
      (change(a.revenue, a.revenuePrev) ?? -1e9)
  ]
}

function StockCompare({
  stocks,
  stockName,
  onPick,
  qtyLabel = 'SL bán',
  info = INFO.product_stocks
}) {
  const [sort, setSort] = useState('revenue')
  const [all, setAll] = useState(false)
  const rows = stocks
    .map(s => ({ ...s, name: stockName(s.id) }))
    .sort(STOCK_SORT[sort][1])
  const chartRows = all ? rows : rows.slice(0, 10)
  const maxShare = Math.max(...rows.map(r => r.share), 1)
  return (
    <Card
      title={`So sánh giữa các cơ sở (${num(rows.length)})`}
      info={info}
      bodyClass="p-0"
      action={
        <select
          className="form-select form-select-sm fp-select"
          value={sort}
          onChange={e => setSort(e.target.value)}
          aria-label="Sắp xếp cơ sở theo"
        >
          {Object.entries(STOCK_SORT).map(([k, [label]]) => (
            <option key={k} value={k}>
              Xếp theo: {label}
            </option>
          ))}
        </select>
      }
    >
      <div className="co-card-body">
        <div
          className="co-chart"
          style={{ height: Math.max(220, chartRows.length * 44 + 60) }}
        >
          <Bar
            plugins={[finiteTicks]}
            data={{
              labels: chartRows.map(r => r.name),
              datasets: [
                {
                  label: 'Doanh thu',
                  data: chartRows.map(r => r.revenue),
                  backgroundColor: '#3b82f6',
                  borderRadius: 3,
                  maxBarThickness: 14
                },
                {
                  label: 'Giá vốn',
                  data: chartRows.map(r => r.cogs),
                  backgroundColor: '#fca5a5',
                  borderRadius: 3,
                  maxBarThickness: 14
                },
                {
                  label: 'Lợi nhuận gộp',
                  data: chartRows.map(r => r.profit),
                  backgroundColor: '#10b981',
                  borderRadius: 3,
                  maxBarThickness: 14
                }
              ]
            }}
            options={{
              indexAxis: 'y',
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { ...legend, position: 'top' },
                tooltip: moneyTip
              },
              scales: {
                x: {
                  ticks: { callback: axisM, color: '#64748b' },
                  grid: { color: '#f1f5f9' }
                },
                y: {
                  grid: { display: false },
                  ticks: {
                    color: '#475569',
                    callback(v) {
                      const s = String(this.getLabelForValue(v) || '')
                      const max = this.chart.width < 420 ? 14 : 26
                      return s.length > max ? `${s.slice(0, max - 1)}…` : s
                    }
                  }
                }
              },
              onClick: (_e, els) => {
                if (els[0]) onPick(chartRows[els[0].index].id)
              },
              onHover: (e, els) => {
                if (e.native?.target)
                  e.native.target.style.cursor = els[0] ? 'pointer' : 'default'
              }
            }}
          />
        </div>
        {rows.length > 10 && (
          <div className="text-center mt-2">
            <button
              type="button"
              className="co-btn"
              onClick={() => setAll(a => !a)}
            >
              {all
                ? 'Biểu đồ: chỉ hiện 10 cơ sở đầu'
                : `Biểu đồ: hiện đủ ${num(rows.length)} cơ sở`}
            </button>
          </div>
        )}
      </div>
      <div className="co-table-wrap fp-scroll">
        <table className="co-table">
          <thead>
            <tr>
              <th className="c">#</th>
              <th>Cơ sở</th>
              <th className="r">{qtyLabel}</th>
              <th className="r">Doanh thu</th>
              <th style={{ width: 150 }}>Tỷ trọng DT</th>
              <th className="r">Giá vốn</th>
              <th className="r">Lợi nhuận gộp</th>
              <th className="r">Biên LN</th>
              <th className="r">DT so kỳ trước</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.id}
                {...clickRow(() => onPick(r.id))}
                title="Bấm để xem riêng cơ sở này"
              >
                <td className="c co-muted">{i + 1}</td>
                <td className="b">{r.name}</td>
                <td className="r">{num(r.qty)}</td>
                <td className="r b">{money(r.revenue)}</td>
                <td>
                  <span className="fp-progress tone-blue">
                    <span className="bar">
                      <span
                        style={{ width: `${(r.share / maxShare) * 100}%` }}
                      ></span>
                    </span>
                    <b>{pct(r.share)}</b>
                  </span>
                </td>
                <td className="r co-bad">{money(r.cogs)}</td>
                <td className={clsx('r', r.profit >= 0 ? 'good' : 'co-bad')}>
                  {money(r.profit)}
                </td>
                <td className="r">
                  {r.margin === null ? (
                    <span className="co-muted">—</span>
                  ) : (
                    <span
                      className={clsx('fp-tag', `tone-${marginTone(r.margin)}`)}
                    >
                      {pct(r.margin)}
                    </span>
                  )}
                </td>
                <td className="r">
                  {r.revenuePrev ? (
                    <Trend value={change(r.revenue, r.revenuePrev)} />
                  ) : (
                    <span className="co-muted">Mới</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

export function TabProducts({ open, data, compare, stockName, onPickStock }) {
  const { total: t, rows } = data
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [limit, setLimit] = useState(PAGE)
  // Mobile: chỉ Sản phẩm, SL bán, Lợi nhuận (bấm dòng xem chi tiết)
  const ord = useMobile() ? [0, 1, 5] : null
  const top = rows.filter(r => r.profit > 0).slice(0, 5)
  const low = rows
    .filter(r => r.margin !== null)
    .sort((a, b) => a.margin - b.margin)
    .slice(0, 5)
  const key = q.trim().toLowerCase()
  const list = rows.filter(
    r =>
      (!type || (type === 'NOCOST' ? r.priceBase <= 0 : r.category === type)) &&
      (!key ||
        r.name.toLowerCase().includes(key) ||
        r.code.toLowerCase().includes(key))
  )
  const shown = list.slice(0, limit)
  const onType = v => {
    setType(v)
    setLimit(PAGE)
  }
  return (
    <div className="co-stack">
      {t.noCost > 0 && (
        <Note tone="amber">
          Có <b>{num(t.noCost)} sản phẩm</b> bán trong kỳ chưa khai báo giá vốn
          (PriceBase = 0) nên giá vốn đang tính bằng 0, lợi nhuận của các sản
          phẩm này cao hơn thực tế.{' '}
          <button
            type="button"
            className="co-link"
            onClick={() => {
              onType('NOCOST')
              setQ('')
              setTimeout(() =>
                document
                  .getElementById('fp-prod-table')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              )
            }}
          >
            Xem danh sách
          </button>
        </Note>
      )}
      <div className="co-grid5">
        <Kpi
          k="product_revenue"
          title="Doanh thu sản phẩm"
          value={short(t.revenue)}
          full={t.revenue}
          trend={change(t.revenue, t.revenuePrev)}
          icon="fa-box"
          tone="blue"
        />
        <Kpi
          k="product_qty"
          title="Số lượng bán"
          value={num(t.qty)}
          sub={`${num(t.products)} sản phẩm`}
          trend={change(t.qty, t.qtyPrev)}
          icon="fa-cart-shopping"
          tone="cyan"
        />
        <Kpi
          k="product_cogs"
          title="Tổng giá vốn (COGS)"
          value={short(t.cogs)}
          full={t.cogs}
          trend={change(t.cogs, t.cogsPrev)}
          invertTrend
          icon="fa-receipt"
          tone="rose"
        />
        <Kpi
          k="product_profit"
          title="Lợi nhuận gộp SP"
          value={short(t.profit)}
          full={t.profit}
          trend={change(t.profit, t.profitPrev)}
          icon="fa-sack-dollar"
          tone="green"
        />
        <Kpi
          k="product_margin"
          title="Biên lợi nhuận gộp"
          value={t.margin === null ? '—' : pct(t.margin)}
          sub={t.marginPrev === null ? '' : `Kỳ trước: ${pct(t.marginPrev)}`}
          trend={
            t.margin === null || t.marginPrev === null
              ? undefined
              : t.margin - t.marginPrev
          }
          icon="fa-percent"
          tone="violet"
        />
      </div>

      <div className="co-grid2">
        <Card
          title="Top 5 sản phẩm tạo lợi nhuận cao nhất"
          info={INFO.product_profit}
        >
          {top.length ? (
            <div className="co-chart" style={{ height: 250 }}>
              <Bar
                {...hBar(
                  top,
                  'profit',
                  (_r, i) => (i ? '#10b981' : '#059669'),
                  money
                )}
              />
            </div>
          ) : (
            <div className="co-empty">Chưa có dữ liệu</div>
          )}
        </Card>
        <Card
          title="Top 5 sản phẩm có biên lợi nhuận thấp"
          info={INFO.product_margin}
        >
          {low.length ? (
            <div className="co-chart" style={{ height: 250 }}>
              <Bar
                {...hBar(
                  low,
                  'margin',
                  r => (r.margin < 50 ? '#ef4444' : '#f59e0b'),
                  pct
                )}
              />
            </div>
          ) : (
            <div className="co-empty">Chưa có dữ liệu</div>
          )}
        </Card>
      </div>

      {compare && data.stocks?.length > 1 && (
        <StockCompare
          stocks={data.stocks}
          stockName={stockName}
          onPick={onPickStock}
        />
      )}

      <span id="fp-prod-table" className="fp-anchor" aria-hidden="true"></span>
      <Card
        title="Chi tiết hiệu quả sản phẩm"
        info={INFO.product_table}
        bodyClass="p-0"
        action={
          <div className="fp-tools">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Tìm tên / mã sản phẩm"
              aria-label="Tìm sản phẩm"
              value={q}
              onChange={e => {
                setQ(e.target.value)
                setLimit(PAGE)
              }}
            />
            <select
              className="form-select form-select-sm fp-select"
              value={type}
              onChange={e => onType(e.target.value)}
              aria-label="Lọc loại"
            >
              <option value="">Tất cả</option>
              <option value="Sản phẩm">Sản phẩm</option>
              <option value="Nguyên vật liệu">Nguyên vật liệu</option>
              <option value="NOCOST">Chưa có giá vốn</option>
            </select>
          </div>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Sản phẩm</th>
                <th className="r">SL bán</th>
                <th className="r">Doanh thu</th>
                <th className="r">Giá vốn/ĐV</th>
                <th className="r">Giá vốn</th>
                <th className="r">Lợi nhuận</th>
                <th style={{ width: 180 }}>Biên LN</th>
              </Tr>
            </thead>
            <tbody>
              {shown.map(x => (
                <Tr
                  key={x.id}
                  order={ord}
                  {...clickRow(() =>
                    open({ type: 'item', data: x, live: true })
                  )}
                >
                  <td>
                    <div className="fp-cell">
                      <span
                        className={clsx(
                          'fp-ava',
                          x.category === 'Sản phẩm' ? 'tone-blue' : 'tone-teal'
                        )}
                        aria-hidden="true"
                      >
                        <i
                          className={`fa-regular ${
                            x.category === 'Sản phẩm' ? 'fa-box' : 'fa-flask'
                          }`}
                        ></i>
                      </span>
                      <div>
                        <div className="b">{x.name}</div>
                        <small className="co-muted">
                          {x.code ? `${x.code} · ` : ''}
                          {x.category}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td className="r">{num(x.sales)}</td>
                  <td className="r b">{money(x.revenue)}</td>
                  <td className="r">
                    {x.priceBase > 0 ? (
                      money(x.priceBase)
                    ) : (
                      <span className="fp-tag tone-amber">Chưa có</span>
                    )}
                  </td>
                  <td className="r co-bad">{money(x.cogs)}</td>
                  <td className={clsx('r', x.profit >= 0 ? 'good' : 'co-bad')}>
                    {money(x.profit)}
                  </td>
                  <td>
                    {x.margin === null ? (
                      <span className="co-muted">—</span>
                    ) : (
                      <Progress value={x.margin} tone={marginTone(x.margin)} />
                    )}
                  </td>
                </Tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={7} className="co-empty">
                    Không có sản phẩm phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {list.length > 0 && (
          <div className="fp-more">
            <span className="co-muted">
              Hiển thị {num(shown.length)}/{num(list.length)} sản phẩm
            </span>
            {list.length > shown.length && (
              <button
                type="button"
                className="co-btn"
                onClick={() => setLimit(l => l + PAGE * 2)}
              >
                Xem thêm
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

/* ============ 3. Lợi nhuận dịch vụ ============ */
const KIND_TONE = { course: 'violet', single: 'cyan', fee: 'amber' }
const KIND_ICON = {
  course: 'fa-layer-group',
  single: 'fa-scissors',
  fee: 'fa-circle-plus'
}

export function TabServices({ open, data, compare, stockName, onPickStock }) {
  const { total: t, rows } = data
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [limit, setLimit] = useState(PAGE)
  // Mobile: chỉ Dịch vụ, Lượt làm, Lợi nhuận (bấm dòng xem chi tiết)
  const ord = useMobile() ? [0, 1, 4] : null
  const top = rows.filter(r => r.profit > 0).slice(0, 5)
  const mix = [
    { key: 'course', name: 'Liệu trình', value: t.courseRevenue },
    { key: 'single', name: 'Dịch vụ lẻ', value: t.singleRevenue },
    { key: 'fee', name: 'Phụ phí', value: t.feeRevenue }
  ]
  const key = q.trim().toLowerCase()
  const list = rows.filter(
    r =>
      (!kind || r.kind === kind) && (!key || r.name.toLowerCase().includes(key))
  )
  const shown = list.slice(0, limit)
  return (
    <div className="co-stack">
      <Note>
        <b>Lưu ý quản trị:</b> Lợi nhuận dịch vụ tại đây là{' '}
        <b>lợi nhuận trước điều chỉnh</b>, tính ngay khi buổi hoàn thành, không
        phụ thuộc khách đã thanh toán hay chưa. Phụ phí đi kèm buổi được cộng
        vào doanh thu và giá vốn theo ngày, cơ sở của buổi chính.
      </Note>
      <div className="co-grid5">
        <Kpi
          k="service_revenue"
          title="Doanh thu DV (trước ĐC)"
          value={short(t.revenue)}
          full={t.revenue}
          sub={t.feeRevenue ? `Gồm phụ phí ${short(t.feeRevenue)}` : ''}
          trend={change(t.revenue, t.revenuePrev)}
          icon="fa-spa"
          tone="violet"
        />
        <Kpi
          k="service_sessions"
          title="Lượt thực hiện"
          value={num(t.sessions)}
          sub={`${num(t.services)} dịch vụ`}
          trend={change(t.sessions, t.sessionsPrev)}
          icon="fa-calendar-check"
          tone="cyan"
        />
        <Kpi
          k="service_cogs"
          title="Giá vốn vật tư"
          value={short(t.cogs)}
          full={t.cogs}
          trend={change(t.cogs, t.cogsPrev)}
          invertTrend
          icon="fa-flask"
          tone="rose"
        />
        <Kpi
          k="service_profit"
          title="LN dịch vụ (trước ĐC)"
          value={short(t.profit)}
          full={t.profit}
          trend={change(t.profit, t.profitPrev)}
          icon="fa-sack-dollar"
          tone="green"
        />
        <Kpi
          k="service_margin"
          title="Biên LN bình quân"
          value={t.margin === null ? '—' : pct(t.margin)}
          sub={t.marginPrev === null ? '' : `Kỳ trước: ${pct(t.marginPrev)}`}
          trend={
            t.margin === null || t.marginPrev === null
              ? undefined
              : t.margin - t.marginPrev
          }
          icon="fa-percent"
          tone="indigo"
        />
      </div>

      <div className="co-grid3">
        <DonutCard
          title="Cơ cấu doanh thu"
          info={INFO.service_mix}
          data={mix}
          colors={['#8b5cf6', '#06b6d4', '#f59e0b']}
          unit="đ"
          totalText={short(t.revenue)}
          onPick={d => {
            setKind(d.key)
            setLimit(PAGE)
          }}
        />
        <Card
          title="Top 5 dịch vụ tạo lợi nhuận cao nhất"
          className="span2"
          info={INFO.service_profit}
        >
          {top.length ? (
            <div className="co-chart" style={{ height: 260 }}>
              <Bar
                {...hBar(
                  top,
                  'profit',
                  (_r, i) => (i ? '#a78bfa' : '#7c3aed'),
                  money
                )}
              />
            </div>
          ) : (
            <div className="co-empty">Chưa có dịch vụ có lãi trong kỳ</div>
          )}
        </Card>
      </div>

      {compare && data.stocks?.length > 1 && (
        <StockCompare
          stocks={data.stocks}
          stockName={stockName}
          onPick={onPickStock}
          qtyLabel="Lượt làm"
          info={INFO.service_stocks}
        />
      )}

      <Card
        title="Chi tiết hiệu quả dịch vụ"
        info={INFO.service_table}
        bodyClass="p-0"
        action={
          <div className="fp-tools">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Tìm tên dịch vụ"
              aria-label="Tìm dịch vụ"
              value={q}
              onChange={e => {
                setQ(e.target.value)
                setLimit(PAGE)
              }}
            />
            <select
              className="form-select form-select-sm fp-select"
              value={kind}
              onChange={e => {
                setKind(e.target.value)
                setLimit(PAGE)
              }}
              aria-label="Lọc loại dịch vụ"
            >
              <option value="">Tất cả loại</option>
              <option value="course">Liệu trình</option>
              <option value="single">Dịch vụ lẻ</option>
              <option value="fee">Phụ phí</option>
            </select>
          </div>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Tên dịch vụ</th>
                <th className="r">Lượt làm</th>
                <th className="r">Doanh thu</th>
                <th className="r">Giá vốn VT</th>
                <th className="r">LN (trước ĐC)</th>
                <th className="c">Biên LN</th>
                <th className="r">LN bình quân/buổi</th>
              </Tr>
            </thead>
            <tbody>
              {shown.map(x => (
                <Tr
                  key={x.id}
                  order={ord}
                  {...clickRow(() =>
                    open({ type: 'item', data: x, live: true })
                  )}
                >
                  <td>
                    <div className="fp-cell">
                      <span
                        className={clsx(
                          'fp-ava',
                          `tone-${KIND_TONE[x.kind] || 'slate'}`
                        )}
                        aria-hidden="true"
                      >
                        <i
                          className={`fa-regular ${
                            KIND_ICON[x.kind] || 'fa-scissors'
                          }`}
                        ></i>
                      </span>
                      <div>
                        <div className="b">{x.name}</div>
                        <small className="co-muted">{x.category}</small>
                      </div>
                    </div>
                  </td>
                  <td className="r">{num(x.sessions)}</td>
                  <td className="r b">{money(x.revenue)}</td>
                  <td className="r co-bad">{money(x.cogs)}</td>
                  <td className={clsx('r', x.profit >= 0 ? 'good' : 'co-bad')}>
                    {money(x.profit)}
                  </td>
                  <td className="c">
                    {x.margin === null ? (
                      <span className="co-muted">—</span>
                    ) : (
                      <span
                        className={clsx(
                          'fp-tag',
                          `tone-${marginTone(x.margin)}`
                        )}
                      >
                        {pct(x.margin)}
                      </span>
                    )}
                  </td>
                  <td
                    className={clsx(
                      'r b',
                      x.perSession >= 0 ? 'accent' : 'co-bad'
                    )}
                  >
                    {money(x.perSession)}
                  </td>
                </Tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={7} className="co-empty">
                    Không có dịch vụ phù hợp
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {list.length > 0 && (
          <div className="fp-more">
            <span className="co-muted">
              Hiển thị {num(shown.length)}/{num(list.length)} dòng
            </span>
            {list.length > shown.length && (
              <button
                type="button"
                className="co-btn"
                onClick={() => setLimit(l => l + PAGE * 2)}
              >
                Xem thêm
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

/* ============ 4. Điều chỉnh lợi nhuận ============ */
const vnDt = v => {
  if (!v) return ''
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v).slice(0, 10)
  const p = x => String(x).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}

/* 7 khoản điều chỉnh. name: tên đầy đủ, key: trường ở total/stocks, trend: trường ở xu hướng,
   kind: loại giao dịch trong danh sách, k: mục INFO (mô tả + công thức), sign: +1 tăng / −1 giảm */
const ADJ_SERIES = [
  {
    key: 'expired',
    trend: 'expired',
    kind: 'card_expired',
    k: 'total_adj_increase',
    sign: 1,
    name: 'Thẻ tiền hết hạn',
    short: 'Thẻ hết hạn',
    color: '#10b981'
  },
  {
    key: 'walletRecover',
    trend: 'walletRecover',
    kind: 'wallet_recover',
    k: 'wallet_recover',
    sign: 1,
    name: 'Thu hồi tặng tiền vào ví',
    short: 'Thu hồi ví',
    color: '#14b8a6'
  },
  {
    key: 'promo',
    trend: 'promo',
    kind: 'promo',
    k: 'card_promo',
    sign: -1,
    name: 'Tặng tiền khi mua thẻ tiền',
    short: 'Tặng khi mua thẻ',
    color: '#f59e0b'
  },
  {
    key: 'walletGift',
    trend: 'walletGift',
    kind: 'wallet_gift',
    k: 'wallet_gift',
    sign: -1,
    name: 'Tặng tiền vào ví',
    short: 'Tặng ví',
    color: '#eab308'
  },
  {
    key: 'debtLock',
    trend: 'lock',
    kind: 'lock',
    k: 'debt_lock',
    sign: -1,
    name: 'Khóa nợ, tặng đơn',
    short: 'Khóa nợ, tặng đơn',
    color: '#f97316'
  },
  {
    key: 'badDebt',
    trend: 'debt',
    kind: 'debt',
    k: 'bad_debt',
    sign: -1,
    name: 'Xóa thẻ không thu được nợ',
    short: 'Xóa thẻ nợ',
    color: '#ef4444'
  },
  {
    key: 'returned',
    trend: 'returned',
    kind: 'return',
    k: 'product_return',
    sign: -1,
    name: 'Trả hàng sản phẩm',
    short: 'Trả hàng SP',
    color: '#be123c'
  }
].map(s => ({ ...s, label: `${s.name} (${s.sign > 0 ? 'tăng' : 'giảm'})` }))
const ADJ_TREND = ADJ_SERIES

/* So sánh điều chỉnh giữa các cơ sở (chỉ khi chọn Tất cả cơ sở) */
const ADJ_SORT = {
  net: ['Điều chỉnh ròng (âm nhiều nhất)', (a, b) => a.net - b.net],
  dec: ['Tổng ĐC giảm', (a, b) => b.dec - a.dec],
  inc: ['Tổng ĐC tăng', (a, b) => b.inc - a.inc]
}

function AdjStockCompare({ stocks, stockName, onPick }) {
  const [sort, setSort] = useState('net')
  const [all, setAll] = useState(false)
  const rows = stocks
    .filter(r => r.inc || r.dec)
    .map(r => ({ ...r, name: stockName(r.id) }))
    .sort(ADJ_SORT[sort][1])
  const chartRows = all ? rows : rows.slice(0, 10)
  if (!rows.length) return null
  return (
    <Card
      title={`So sánh giữa các cơ sở (${num(rows.length)})`}
      info={INFO.adj_stocks}
      bodyClass="p-0"
      action={
        <select
          className="form-select form-select-sm fp-select"
          value={sort}
          onChange={e => setSort(e.target.value)}
          aria-label="Sắp xếp cơ sở theo"
        >
          {Object.entries(ADJ_SORT).map(([k, [label]]) => (
            <option key={k} value={k}>
              Xếp theo: {label}
            </option>
          ))}
        </select>
      }
    >
      <div className="co-card-body">
        <div
          className="co-chart"
          style={{ height: Math.max(220, chartRows.length * 40 + 60) }}
        >
          <Bar
            plugins={[finiteTicks]}
            data={{
              labels: chartRows.map(r => r.name),
              datasets: ADJ_SERIES.map(s => ({
                label: s.label,
                data: chartRows.map(r => s.sign * r[s.key]),
                backgroundColor: s.color,
                stack: s.sign > 0 ? 'inc' : 'dec',
                maxBarThickness: 14
              }))
            }}
            options={{
              indexAxis: 'y',
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { ...legend, position: 'top' },
                tooltip: moneyTip
              },
              scales: {
                x: {
                  stacked: true,
                  ticks: { callback: axisM, color: '#64748b' },
                  grid: { color: '#f1f5f9' }
                },
                y: {
                  stacked: true,
                  grid: { display: false },
                  ticks: {
                    color: '#475569',
                    callback(v) {
                      const s = String(this.getLabelForValue(v) || '')
                      const max = this.chart.width < 420 ? 14 : 26
                      return s.length > max ? `${s.slice(0, max - 1)}…` : s
                    }
                  }
                }
              },
              onClick: (_e, els) => {
                if (els[0]) onPick(chartRows[els[0].index].id)
              },
              onHover: (e, els) => {
                if (e.native?.target)
                  e.native.target.style.cursor = els[0] ? 'pointer' : 'default'
              }
            }}
          />
        </div>
        {rows.length > 10 && (
          <div className="text-center mt-2">
            <button
              type="button"
              className="co-btn"
              onClick={() => setAll(a => !a)}
            >
              {all
                ? 'Biểu đồ: chỉ hiện 10 cơ sở đầu'
                : `Biểu đồ: hiện đủ ${num(rows.length)} cơ sở`}
            </button>
          </div>
        )}
      </div>
      <div className="co-table-wrap fp-scroll">
        <table className="co-table">
          <thead>
            <tr>
              <th className="c">#</th>
              <th>Cơ sở</th>
              {ADJ_SERIES.filter(s => s.sign > 0).map(s => (
                <th key={s.key} className="r">
                  {s.short}
                </th>
              ))}
              <th className="r">Tổng tăng</th>
              {ADJ_SERIES.filter(s => s.sign < 0).map(s => (
                <th key={s.key} className="r">
                  {s.short}
                </th>
              ))}
              <th className="r">Tổng giảm</th>
              <th className="r">Ròng</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.id}
                {...clickRow(() => onPick(r.id))}
                title="Bấm để xem riêng cơ sở này"
              >
                <td className="c co-muted">{i + 1}</td>
                <td className="b">{r.name}</td>
                {ADJ_SERIES.filter(s => s.sign > 0).map(s => (
                  <td key={s.key} className="r">
                    {r[s.key] ? `+${money(r[s.key])}` : '0đ'}
                  </td>
                ))}
                <td className={clsx('r', r.inc && 'co-good')}>
                  {r.inc ? `+${money(r.inc)}` : '0đ'}
                </td>
                {ADJ_SERIES.filter(s => s.sign < 0).map(s => (
                  <td key={s.key} className="r">
                    {r[s.key] ? money(-r[s.key]) : '0đ'}
                  </td>
                ))}
                <td className={clsx('r', r.dec && 'co-bad')}>
                  {r.dec ? `-${money(r.dec)}` : '0đ'}
                </td>
                <td className={clsx('r b', r.net >= 0 ? 'co-good' : 'co-bad')}>
                  {r.net > 0 ? '+' : ''}
                  {money(r.net)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/* Dòng công thức: LN thô + ĐC tăng − ĐC giảm = LN sau điều chỉnh.
   v = số liệu (null -> "—": khoản chưa có dữ liệu, tính như 0) */
const isNum = v => typeof v === 'number'
function AdjFormula({ t, prod, svc, pending, onPick }) {
  const wait = pending ? 'Đang tính…' : '—'
  const sum = arr => arr.reduce((a, l) => a + (isNum(l.v) ? l.v : 0), 0)
  const rawLines = [
    {
      label: 'Lợi nhuận sản phẩm',
      color: '#3b82f6',
      v: prod?.profit,
      k: 'product_profit'
    },
    {
      label: 'Lợi nhuận dịch vụ',
      color: '#8b5cf6',
      v: svc?.profit,
      k: 'service_profit'
    }
  ]
  const line = s => ({
    label: s.name,
    color: s.color,
    v: t[s.key],
    kind: s.kind,
    k: s.k
  })
  const incLines = ADJ_SERIES.filter(s => s.sign > 0).map(line)
  const decLines = ADJ_SERIES.filter(s => s.sign < 0).map(line)
  const raw = isNum(prod?.profit) && isNum(svc?.profit) ? sum(rawLines) : null
  const inc = sum(incLines)
  const dec = sum(decLines)
  const cols = [
    {
      key: 'raw',
      title: 'Lợi nhuận thô',
      tone: 'is-raw',
      info: 'raw_profit',
      v: raw,
      lines: rawLines
    },
    {
      key: 'inc',
      title: 'Điều chỉnh tăng',
      tone: 'is-inc',
      info: 'adj_inc_total',
      v: inc,
      lines: incLines
    },
    {
      key: 'dec',
      title: 'Điều chỉnh giảm',
      tone: 'is-dec',
      info: 'adj_dec_total',
      v: dec,
      lines: decLines
    },
    {
      key: 'after',
      title: 'Lợi nhuận sau điều chỉnh',
      tone: 'is-after',
      info: 'gross_after',
      v: raw === null ? null : raw + inc - dec,
      note: 'LN thô + ĐC tăng − ĐC giảm',
      lines: []
    }
  ]
  const show = v => (isNum(v) ? short(v) : wait)
  return (
    <section
      className="co-card fp-fx"
      aria-label="Công thức lợi nhuận sau điều chỉnh"
    >
      <header className="fp-fx-top">
        <h3>Lợi nhuận sau điều chỉnh</h3>
        <span className="co-muted fp-fx-hint">
          Bấm tên khoản điều chỉnh để xem giao dịch
        </span>
      </header>
      <div className="fp-fx-grid">
        {cols.map(c => (
          <div key={c.key} className={clsx('fp-fx-col', c.tone)}>
            <div className="fp-fx-head">
              <span>
                {c.title}
                <InfoTip title={c.title} text={INFO[c.info]} />
              </span>
              <b title={isNum(c.v) ? money(c.v) : undefined}>{show(c.v)}</b>
              {c.note && <small>{c.note}</small>}
            </div>
            {c.lines.length > 0 && (
              <ul>
                {c.lines.map(l => (
                  <li key={l.label}>
                    <span
                      className="dot"
                      style={{ background: l.color }}
                      aria-hidden="true"
                    ></span>
                    <span className="name">
                      {l.kind ? (
                        <button
                          type="button"
                          className="fp-fx-link"
                          onClick={() => onPick(l.kind)}
                          title="Xem danh sách giao dịch"
                        >
                          {l.label}
                        </button>
                      ) : (
                        l.label
                      )}
                      {l.k && <InfoTip title={l.label} text={INFO[l.k]} />}
                    </span>
                    <b title={isNum(l.v) ? money(l.v) : undefined}>
                      {isNum(l.v) ? (l.v ? short(l.v) : '0đ') : wait}
                    </b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

export function TabAdjustments({
  open,
  data,
  all,
  pending,
  compare,
  stockName,
  onPickStock
}) {
  const { total: t, trend: months, tx } = data
  const mobile = useMobile()
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const key = q.trim().toLowerCase()
  const rows = tx.filter(
    x =>
      (!type || x.kind === type) &&
      (!key ||
        x.customer.toLowerCase().includes(key) ||
        x.phone.includes(key) ||
        x.title.toLowerCase().includes(key))
  )
  const shown = rows.slice(0, limit)
  const openTx = x =>
    open({
      type: x.kind,
      live: true,
      data: {
        customer: [x.customer, x.phone].filter(Boolean).join(' · '),
        branch: stockName(x.stockId),
        ref: `${x.title}${x.refId ? ` (#${x.refId})` : ''}`,
        amount: x.amount,
        detail:
          x.kind === 'card_expired'
            ? {
                nominal: x.nominal,
                used: x.used,
                remain: x.remain,
                expired: vnDt(x.endDate)
              }
            : x.kind === 'promo'
            ? { paid: x.paid, nominal: x.nominal, promo: -x.amount }
            : x.kind === 'wallet_gift' || x.kind === 'wallet_recover'
            ? { value: x.nominal, reason: x.title, date: vnDt(x.date) }
            : x.kind === 'lock'
            ? { lock: -x.amount, reason: x.title, date: vnDt(x.date) }
            : x.kind === 'return'
            ? {
                origin: x.refId,
                qty: x.used,
                revenue: x.nominal,
                cogs: x.paid,
                profit: -x.amount,
                date: vnDt(x.date)
              }
            : {
                toPayAdj: x.nominal,
                cash: x.paid,
                writeOff: -x.amount,
                reason: x.title,
                date: vnDt(x.date)
              }
      }
    })
  const prod = all?.products?.total
  const svc = all?.services?.total
  const pickType = kind => {
    setType(kind)
    setQ('')
    setLimit(PAGE)
    setTimeout(() =>
      document
        .getElementById('fp-adj-tx')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    )
  }
  return (
    <div className="co-stack">
      <AdjFormula
        t={t}
        prod={prod}
        svc={svc}
        pending={pending}
        onPick={pickType}
      />

      <Card title="Xu hướng điều chỉnh 6 tháng" info={INFO.adj_trend}>
        <div className="co-chart" style={{ height: 300 }}>
          <Chart
            type="bar"
            plugins={[finiteTicks]}
            data={{
              labels: months.map(x => x.name),
              datasets: [
                ...ADJ_TREND.map(s => ({
                  type: 'bar',
                  label: s.label,
                  data: months.map(x => x[s.trend] || 0),
                  backgroundColor: s.color,
                  stack: s.sign > 0 ? 'inc' : 'dec',
                  maxBarThickness: 28,
                  order: 2
                })),
                {
                  type: 'line',
                  label: 'Điều chỉnh ròng',
                  data: months.map(x =>
                    ADJ_SERIES.reduce((a, s) => a + (x[s.trend] || 0), 0)
                  ),
                  borderColor: '#4f46e5',
                  backgroundColor: '#4f46e5',
                  borderWidth: 2,
                  pointRadius: 3,
                  tension: 0.3,
                  stack: 'net',
                  order: 1
                }
              ]
            }}
            options={{
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: { legend, tooltip: moneyTip },
              scales: {
                x: { ...xAxis, stacked: true },
                y: { ...yMoney, stacked: true }
              }
            }}
          />
        </div>
      </Card>

      {compare && data.stocks?.length > 1 && (
        <AdjStockCompare
          stocks={data.stocks}
          stockName={stockName}
          onPick={onPickStock}
        />
      )}

      <span id="fp-adj-tx" className="fp-anchor" aria-hidden="true"></span>
      <Card
        title="Danh sách giao dịch điều chỉnh"
        info={INFO.adj_tx}
        bodyClass="p-0"
        action={
          <div className="fp-tools">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Tìm khách, SĐT, tên thẻ"
              aria-label="Tìm giao dịch"
              value={q}
              onChange={e => {
                setQ(e.target.value)
                setLimit(PAGE)
              }}
            />
            <select
              className="form-select form-select-sm fp-select"
              value={type}
              onChange={e => {
                setType(e.target.value)
                setLimit(PAGE)
              }}
              aria-label="Lọc loại điều chỉnh"
            >
              <option value="">Tất cả loại</option>
              {ADJ_SERIES.map(s => (
                <option key={s.kind} value={s.kind}>
                  {s.short}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-adj-table">
            <thead>
              {mobile ? (
                <tr>
                  <th>Ngày / Loại</th>
                  <th className="r">Giá trị ĐC</th>
                  <th>Thẻ / Nội dung</th>
                </tr>
              ) : (
                <tr>
                  <th>Ngày</th>
                  <th>Thẻ / Nội dung</th>
                  <th>Loại</th>
                  <th>Khách hàng</th>
                  {compare && <th>Cơ sở</th>}
                  <th className="r">Giá trị ĐC</th>
                </tr>
              )}
            </thead>
            <tbody>
              {mobile &&
                shown.map(x => (
                  <tr key={x.id} {...clickRow(() => openTx(x))}>
                    <td>
                      {vnDt(x.date)}
                      <span
                        className={clsx(
                          'fp-tag d-table mt-1',
                          `tone-${ADJ_TYPES[x.kind]?.tone || 'slate'}`
                        )}
                      >
                        {ADJ_TYPES[x.kind]?.label || x.kind}
                      </span>
                    </td>
                    <td
                      className={clsx(
                        'r b',
                        x.amount > 0 ? 'co-good' : 'co-bad'
                      )}
                    >
                      {x.amount > 0 ? '+' : ''}
                      {money(x.amount)}
                    </td>
                    <td>
                      <div className="b fp-clip">{x.title || '—'}</div>
                      {x.customer && (
                        <small className="co-muted">{x.customer}</small>
                      )}
                    </td>
                  </tr>
                ))}
              {!mobile &&
                shown.map(x => (
                  <tr key={x.id} {...clickRow(() => openTx(x))}>
                    <td>{vnDt(x.date)}</td>
                    <td>
                      <div className="b fp-clip">{x.title || '—'}</div>
                      {x.refId ? (
                        <small className="co-muted">#{x.refId}</small>
                      ) : null}
                    </td>
                    <td>
                      <span
                        className={clsx(
                          'fp-tag',
                          `tone-${ADJ_TYPES[x.kind]?.tone || 'slate'}`
                        )}
                      >
                        {ADJ_TYPES[x.kind]?.label || x.kind}
                      </span>
                    </td>
                    <td>
                      <div>{x.customer}</div>
                      {x.phone && <small className="co-muted">{x.phone}</small>}
                    </td>
                    {compare && (
                      <td className="co-muted">{stockName(x.stockId)}</td>
                    )}
                    <td
                      className={clsx(
                        'r b',
                        x.amount > 0 ? 'co-good' : 'co-bad'
                      )}
                    >
                      {x.amount > 0 ? '+' : ''}
                      {money(x.amount)}
                    </td>
                  </tr>
                ))}
              {!shown.length && (
                <tr>
                  <td
                    colSpan={mobile ? 3 : compare ? 6 : 5}
                    className="co-empty"
                  >
                    Không có giao dịch điều chỉnh trong kỳ
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > 0 && (
          <div className="fp-more">
            <span className="co-muted">
              Hiển thị {num(shown.length)}/{num(rows.length)} giao dịch
            </span>
            {rows.length > shown.length && (
              <button
                type="button"
                className="co-btn"
                onClick={() => setLimit(l => l + PAGE * 2)}
              >
                Xem thêm
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

/* ============ 5. Phân tích chi phí ============ */
const COST_COLORS = [
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#10b981',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#64748b'
]

export function TabCosts({ data, compare, stockName, open }) {
  const mobile = useMobile()
  // Mobile: chỉ Khoản mục, Giá trị, Tỷ trọng (bấm dòng xem chi tiết)
  const ord = mobile ? [0, 2, 3] : null
  const t = data?.t || {}
  const groups = data?.groups || []
  const months = data?.months || []
  const stocks = data?.stocks || []
  const total = t.total || 0
  // Bảng khoản mục: nhân sự + từng nhóm chi phí khác
  const items = [
    {
      id: 'hr',
      name: 'Chi phí nhân sự',
      group: 'Nhân sự',
      value: t.hr || 0,
      prev: t.hrPrev || 0
    },
    ...groups.map(g => ({
      id: `g-${g.name}`,
      name: g.name,
      group: 'Chi phí khác',
      value: g.value,
      prev: g.prev
    }))
  ]
  const monthLabel = k => {
    const [y, m] = String(k || '').split('-')
    return `Th ${Number(m)}/${String(y).slice(2)}`
  }
  return (
    <div className="co-stack">
      <Note tone="amber">
        <b>Lưu ý:</b> Chi phí vận hành = <b>chi phí nhân sự + chi phí khác</b>,
        theo phiếu chi trong kỳ. <b>Không bao gồm</b> ưu đãi thẻ tiền, nợ không
        thu hồi và <b>tiền nhập hàng hóa/vật tư</b> (vào giá vốn khi bán/tiêu
        hao, phần chưa dùng là tài sản tồn kho).
      </Note>
      <div className="co-grid4">
        <Kpi
          k="opex"
          title="Tổng chi phí vận hành"
          value={short(total)}
          full={total}
          trend={change(total, t.totalPrev)}
          invertTrend
          icon="fa-wallet"
          tone="slate"
        />
        <Kpi
          k="cost_hr"
          title="Chi phí nhân sự"
          value={short(t.hr)}
          full={t.hr}
          trend={change(t.hr, t.hrPrev)}
          invertTrend
          icon="fa-user-tie"
          tone="blue"
        />
        <Kpi
          k="cost_other"
          title="Chi phí khác"
          value={short(t.other)}
          full={t.other}
          trend={change(t.other, t.otherPrev)}
          invertTrend
          icon="fa-receipt"
          tone="amber"
        />
        <Kpi
          k="cost_ratio"
          title="Tỷ lệ chi phí / doanh thu"
          value={t.ratio === null ? '---' : pct(t.ratio)}
          sub={
            t.ratioPrev === null
              ? 'Càng thấp càng tốt'
              : `Kỳ trước ${pct(t.ratioPrev)} · càng thấp càng tốt`
          }
          icon="fa-percent"
          tone="green"
        />
      </div>

      <div className="co-grid3">
        <DonutCard
          title="Cơ cấu chi phí khác theo nhóm"
          info={INFO.cost_groups}
          data={groups}
          colors={COST_COLORS}
          unit="đ"
          totalText={short(t.other)}
        />
        <Card
          title="Xu hướng chi phí 6 tháng"
          className="span2"
          info={INFO.cost_trend}
        >
          <div className="co-chart" style={{ height: 280 }}>
            <Bar
              plugins={[finiteTicks]}
              data={{
                labels: months.map(x => monthLabel(x.key)),
                datasets: [
                  {
                    label: 'Nhân sự',
                    data: months.map(x => x.hr),
                    backgroundColor: '#3b82f6',
                    maxBarThickness: 34
                  },
                  {
                    label: 'Chi phí khác',
                    data: months.map(x => x.other),
                    backgroundColor: '#f59e0b',
                    maxBarThickness: 34
                  }
                ]
              }}
              options={{
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: { legend, tooltip: moneyTip },
                scales: {
                  x: { ...xAxis, stacked: true },
                  y: { ...yMoney, stacked: true }
                }
              }}
            />
          </div>
        </Card>
      </div>

      <Card title="Chi tiết khoản mục chi phí" bodyClass="p-0">
        <div className="co-table-wrap">
          <table className="co-table fp-mtable fp-cost-table">
            <thead>
              <Tr order={ord}>
                <th>Khoản mục</th>
                <th>Nhóm</th>
                <th className="r">Giá trị</th>
                <th className="fp-col-share">Tỷ trọng</th>
                <th className="r">Kỳ trước</th>
                <th className="r">Biến động</th>
              </Tr>
            </thead>
            <tbody>
              {items.map((x, i) => {
                const c = change(x.value, x.prev)
                return (
                  <Tr
                    key={x.id}
                    order={ord}
                    {...(mobile
                      ? clickRow(() =>
                          open({
                            type: 'cost',
                            live: true,
                            data: {
                              ...x,
                              share: total ? (x.value / total) * 100 : 0,
                              change: c
                            }
                          })
                        )
                      : {})}
                  >
                    <td className="b">
                      <span
                        className="fp-dot"
                        style={{
                          background:
                            x.id === 'hr'
                              ? '#3b82f6'
                              : COST_COLORS[(i - 1) % COST_COLORS.length]
                        }}
                        aria-hidden="true"
                      ></span>
                      {x.name}
                    </td>
                    <td className="co-muted">{x.group}</td>
                    <td className="r b">{money(x.value)}</td>
                    <td className="fp-col-share">
                      <Progress
                        value={total ? (x.value / total) * 100 : 0}
                        tone="slate"
                      />
                    </td>
                    <td className="r co-muted">{money(x.prev)}</td>
                    <td className="r">
                      {c === undefined ? (
                        <span className="co-muted">—</span>
                      ) : (
                        <Trend value={c} invert />
                      )}
                    </td>
                  </Tr>
                )
              })}
            </tbody>
            <tfoot>
              <Tr order={ord ? [0, 1, 2] : null}>
                <td className="b" colSpan={ord ? 1 : 2}>
                  Tổng chi phí vận hành
                </td>
                <td className="r b">{money(total)}</td>
                <td></td>
                <td className="r co-muted">{money(t.totalPrev)}</td>
                <td className="r">
                  {change(total, t.totalPrev) === undefined ? (
                    <span className="co-muted">—</span>
                  ) : (
                    <Trend value={change(total, t.totalPrev)} invert />
                  )}
                </td>
              </Tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {compare && stocks.length > 1 && (
        <Card title="Chi phí theo cơ sở" bodyClass="p-0" info={INFO.cost_ratio}>
          <div className="co-table-wrap">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Cơ sở</th>
                  <th className="r">Nhân sự</th>
                  <th className="r">Chi phí khác</th>
                  <th className="r">Tổng</th>
                  <th className="r">Doanh thu thực thu</th>
                  <th className="r">Tỷ lệ CP/DT</th>
                </tr>
              </thead>
              <tbody>
                {[...stocks]
                  .sort((a, b) => b.hr + b.other - (a.hr + a.other))
                  .map(s => {
                    const sum = s.hr + s.other
                    return (
                      <tr key={s.id}>
                        <td className="b">{stockName(s.id)}</td>
                        <td className="r">{money(s.hr)}</td>
                        <td className="r">{money(s.other)}</td>
                        <td className="r b">{money(sum)}</td>
                        <td className="r co-muted">{money(s.revenue)}</td>
                        <td className="r">
                          {s.revenue > 0 ? pct((sum / s.revenue) * 100) : '---'}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}

/* ============ 6. Dòng tiền ============ */
const vnDtTime = v => {
  if (!v) return ''
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v)
  const p = x => String(x).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())} ${vnDt(v)}`
}
const CASH_IN_COLORS = [
  '#10b981',
  '#3b82f6',
  '#06b6d4',
  '#f59e0b',
  '#8b5cf6',
  '#14b8a6'
]
const CASH_OUT_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#8b5cf6',
  '#64748b',
  '#ec4899'
]

export function TabCashflow({ open, data, compare, stockName }) {
  const mobile = useMobile()
  // Mobile: chỉ Ngày, Phân loại, Số tiền (cột cuối) — bấm dòng xem chi tiết
  const ord = mobile ? [1, 2, compare ? 5 : 4] : null
  const [type, setType] = useState('')
  const [limit, setLimit] = useState(PAGE * 2)
  const t = data?.t || {}
  const cashIn = data?.cashIn || []
  const cashOut = data?.cashOut || []
  const trendData = data?.trend || []
  const stocks = data?.stocks || []
  const rows = (data?.tx || []).filter(x => !type || x.type === type)
  const shown = rows.slice(0, limit)
  return (
    <div className="co-stack">
      <Note tone="green">
        <b>Nguyên tắc dòng tiền:</b> chỉ ghi nhận tiền mặt/chuyển khoản{' '}
        <b>thực thu</b> hoặc <b>thực chi</b> (bỏ phiếu IsAbstract). Ưu đãi thẻ
        tiền, nợ không thu hồi, nhập hàng chưa trả tiền hoặc thẻ tiền hết hạn
        đều <b>không</b> phát sinh dòng tiền.
      </Note>
      <div className="co-grid5">
        <Kpi
          k="cash_start"
          title="Số dư đầu kỳ"
          value={short(t.start)}
          full={t.start}
          icon="fa-vault"
          tone="slate"
        />
        <Kpi
          k="cash_in"
          title="Tổng tiền thực thu"
          value={short(t.inflow)}
          full={t.inflow}
          trend={change(t.inflow, t.inflowPrev)}
          icon="fa-arrow-down-to-bracket"
          tone="green"
        />
        <Kpi
          k="cash_out"
          title="Tổng tiền thực chi"
          value={short(t.outflow)}
          full={t.outflow}
          trend={change(t.outflow, t.outflowPrev)}
          invertTrend
          icon="fa-arrow-up-from-bracket"
          tone="rose"
        />
        <Kpi
          k="cashflow_net"
          title="Dòng tiền thuần"
          value={short(t.net)}
          full={t.net}
          trend={change(t.net, t.netPrev)}
          icon="fa-money-bill-wave"
          tone="teal"
        />
        <Kpi
          k="cash_end"
          title="Số dư cuối kỳ"
          value={short(t.end)}
          full={t.end}
          icon="fa-university"
          tone="indigo"
        />
      </div>

      <Card title="Lưu chuyển tiền tệ 6 tháng" info={INFO.cashflow_trend}>
        <div className="co-chart" style={{ height: 300 }}>
          <Line
            plugins={[finiteTicks]}
            data={{
              labels: trendData.map(x => x.name),
              datasets: [
                {
                  label: 'Tiền thu',
                  data: trendData.map(x => x.inflow),
                  borderColor: '#10b981',
                  backgroundColor: 'rgba(16,185,129,.15)',
                  fill: true,
                  tension: 0.35,
                  pointRadius: 3
                },
                {
                  label: 'Tiền chi',
                  data: trendData.map(x => x.outflow),
                  borderColor: '#ef4444',
                  backgroundColor: 'rgba(239,68,68,.12)',
                  fill: true,
                  tension: 0.35,
                  pointRadius: 3
                }
              ]
            }}
            options={{
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: { legend, tooltip: moneyTip },
              scales: { x: xAxis, y: yMoney }
            }}
          />
        </div>
      </Card>

      <div className="co-grid2">
        <DonutCard
          title="Cơ cấu tiền thu"
          info={INFO.cash_in_mix}
          data={cashIn}
          colors={CASH_IN_COLORS}
          unit="đ"
          height={180}
          totalText={short(t.inflow)}
        />
        <DonutCard
          title="Cơ cấu tiền chi"
          info={INFO.cash_out_mix}
          data={cashOut}
          colors={CASH_OUT_COLORS}
          unit="đ"
          height={180}
          totalText={short(t.outflow)}
        />
      </div>

      {compare && stocks.length > 1 && (
        <Card
          title="Dòng tiền theo cơ sở"
          bodyClass="p-0"
          info={INFO.cash_balance}
        >
          <div className="co-table-wrap">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Cơ sở</th>
                  <th className="r">Đầu kỳ</th>
                  <th className="r">Thực thu</th>
                  <th className="r">Thực chi</th>
                  <th className="r">Thuần</th>
                  <th className="r">Cuối kỳ</th>
                </tr>
              </thead>
              <tbody>
                {[...stocks]
                  .sort((a, b) => b.end - a.end)
                  .map(s => (
                    <tr key={s.id}>
                      <td className="b">{stockName(s.id)}</td>
                      <td className="r co-muted">{money(s.start)}</td>
                      <td className="r co-good">{money(s.inflow)}</td>
                      <td className="r co-bad">{money(s.outflow)}</td>
                      <td
                        className={clsx(
                          'r b',
                          s.net >= 0 ? 'co-good' : 'co-bad'
                        )}
                      >
                        {money(s.net)}
                      </td>
                      <td className="r b">{money(s.end)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card
        title="Chi tiết giao dịch tiền mặt / ngân hàng"
        bodyClass="p-0"
        action={
          <select
            className="form-select form-select-sm fp-select"
            value={type}
            onChange={e => {
              setType(e.target.value)
              setLimit(PAGE * 2)
            }}
            aria-label="Lọc loại giao dịch"
          >
            <option value="">Tất cả giao dịch</option>
            <option value="in">Tiền thu</option>
            <option value="out">Tiền chi</option>
          </select>
        }
      >
        <div className="co-table-wrap">
          <table className="co-table fp-tx-table">
            <thead>
              <Tr order={ord}>
                <th>Mã GD</th>
                <th>Ngày</th>
                <th>Phân loại</th>
                {compare && <th>Cơ sở</th>}
                <th>Diễn giải</th>
                <th className="r">Số tiền</th>
              </Tr>
            </thead>
            <tbody>
              {shown.map(x => (
                <Tr
                  key={x.id}
                  order={ord}
                  {...clickRow(() =>
                    open({
                      type: 'cash',
                      live: true,
                      data: {
                        ...x,
                        date: vnDtTime(x.date),
                        branch: compare ? stockName(x.stockId) : ''
                      }
                    })
                  )}
                >
                  <td className="b">#{x.id}</td>
                  <td>
                    {mobile ? (
                      <>
                        {vnDt(x.date)}
                        <small className="d-block co-muted">
                          {vnDtTime(x.date).slice(0, 5)}
                        </small>
                      </>
                    ) : (
                      vnDtTime(x.date)
                    )}
                  </td>
                  <td>
                    <span
                      className={clsx(
                        'fp-tag',
                        x.type === 'in' ? 'tone-green' : 'tone-rose'
                      )}
                    >
                      {x.category}
                    </span>
                    {x.refId > 0 && (
                      <span className="fp-ref accent" title={x.ref}>
                        #{x.refId}
                      </span>
                    )}
                  </td>
                  {compare && (
                    <td className="co-muted">{stockName(x.stockId)}</td>
                  )}
                  <td>{x.desc}</td>
                  <td
                    className={clsx(
                      'r b',
                      x.type === 'in' ? 'co-good' : 'co-bad'
                    )}
                  >
                    {x.type === 'in' ? '+' : '-'}
                    {money(x.amount)}
                  </td>
                </Tr>
              ))}
              {!shown.length && (
                <tr>
                  <td colSpan={compare ? 6 : 5} className="co-empty">
                    Không có giao dịch trong kỳ
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > 0 && (
          <div className="fp-more">
            <span className="co-muted">
              Hiển thị {num(shown.length)}/{num(rows.length)} giao dịch
              {t.tx > rows.length && !type
                ? ` (tải ${num(rows.length)} giao dịch mới nhất trên tổng ${num(
                    t.tx
                  )})`
                : ''}
            </span>
            {rows.length > shown.length && (
              <button
                type="button"
                className="co-btn"
                onClick={() => setLimit(l => l + PAGE * 2)}
              >
                Xem thêm
              </button>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}

/* ============ 7. Tài sản & công nợ ============ */
// value null/undefined = chưa có số liệu -> hiển thị ---
const NA = '---'
const has = v => typeof v === 'number' && !Number.isNaN(v)
const Line2 = ({ label, value, tone, k }) => (
  <div className="fp-line">
    <span className="d-inline-flex align-items-center gap-1">
      {label}
      {k && <InfoTip title={label} text={INFO[k]} />}
    </span>
    {has(value) ? (
      <b className={tone} title={money(value)}>
        {short(value)}
      </b>
    ) : (
      <b className="co-muted" title="Chưa có số liệu">
        {NA}
      </b>
    )}
  </div>
)

export function TabLiabilities({ data, open }) {
  // Mobile: chỉ Tên SP, Tồn cuối, Giá trị tồn (bấm dòng xem chi tiết)
  const ord = useMobile() ? [0, 6, 8] : null
  const t = data?.t || {}
  const inv = data?.inventory || []
  // Số lượng có thể lẻ (đơn vị NVL) -> làm tròn 2 số
  const q = v => num(Math.round(v * 100) / 100)
  // Các khoản chưa có API (null) -> ---; tổng chỉ tính khi đủ mọi khoản
  const assets = [
    t.cash,
    t.fixedAssets,
    t.productStock,
    t.materialStock,
    t.customerDebt,
    t.agencyDebt,
    t.staffAdvance
  ]
  const liabs = [
    t.cardBalance,
    t.packageBalance,
    t.walletBalance,
    t.salaryHeld,
    t.supplierDebt
  ]
  const sumAll = a => (a.every(has) ? a.reduce((s, v) => s + v, 0) : null)
  const totalAssets = sumAll(assets)
  const totalLiab = sumAll(liabs)
  const netAssets =
    has(totalAssets) && has(totalLiab) ? totalAssets - totalLiab : null
  const kv = v => (has(v) ? short(v) : NA)
  return (
    <div className="co-stack">
      <div className="co-grid3 fp-kpi-inline">
        <Kpi
          k="total_assets"
          title="Tổng tài sản"
          value={kv(totalAssets)}
          full={has(totalAssets) ? totalAssets : undefined}
          icon="fa-landmark"
          tone="blue"
        />
        <Kpi
          k="total_liabilities"
          title="Tổng nợ & nghĩa vụ"
          value={kv(totalLiab)}
          full={has(totalLiab) ? totalLiab : undefined}
          icon="fa-file-invoice-dollar"
          tone="rose"
        />
        <Kpi
          k="net_assets"
          title="Tài sản thuần"
          value={kv(netAssets)}
          full={has(netAssets) ? netAssets : undefined}
          icon="fa-scale-balanced"
          tone="indigo"
        />
      </div>

      <div className="fp-liab-grid">
        <Card
          title="Nhóm tài sản"
          className="fp-top tone-green"
          info={INFO.total_assets}
        >
          <div className="fp-liab-assets">
            <Line2 k="liab_cash" label="Tiền mặt & ngân hàng" value={t.cash} />
            <Line2 k="liab_fixed" label="Tài sản" value={t.fixedAssets} />
            <Line2
              k="liab_product"
              label="Tồn kho sản phẩm"
              value={t.productStock}
            />
            <Line2
              k="liab_material"
              label="Tồn kho nguyên vật liệu"
              value={t.materialStock}
            />
            <Line2
              k="liab_customer"
              label="Thu công nợ khách hàng"
              value={t.customerDebt}
            />
            <Line2
              k="liab_agency"
              label="Thu công nợ đại lý"
              value={t.agencyDebt}
            />
            <Line2
              k="liab_advance"
              label="Thu NV tạm ứng"
              value={t.staffAdvance}
            />
          </div>
        </Card>
        <Card
          title="Nghĩa vụ Spa với khách hàng"
          className="fp-top tone-amber"
          info={INFO.obligations}
        >
          <Line2
            k="liab_card"
            label="Tồn thẻ tiền (quyền lợi chưa dùng)"
            value={t.cardBalance}
            tone="fp-amber"
          />
          <Line2
            k="liab_package"
            label="Tồn liệu trình (chưa thực hiện)"
            value={t.packageBalance}
            tone="fp-amber"
          />
          <Line2
            k="liab_wallet"
            label="Tồn ví (số dư ví khách)"
            value={t.walletBalance}
            tone="fp-amber"
          />
          <p className="co-note mb-0 mt-2">
            Phần nghĩa vụ dịch vụ chưa cung cấp cho khách. Tránh cộng trùng nếu
            mua gói bằng thẻ.
          </p>
        </Card>
        <Card
          title="Nghĩa vụ với nhân viên, NCC"
          className="fp-top tone-rose"
          info={INFO.staff_obligations}
        >
          <Line2
            k="liab_salary"
            label="Tiền giữ lương nhân viên"
            value={t.salaryHeld}
            tone="co-bad"
          />
          <Line2
            k="liab_supplier"
            label="Hàng nhập chưa thanh toán NCC"
            value={t.supplierDebt}
            tone="co-bad"
          />
          <p className="co-note mb-0 mt-2">
            Khoản Spa đang giữ của nhân viên và tiền hàng còn nợ nhà cung cấp.
          </p>
        </Card>
      </div>

      <Card
        title="Phân tích tồn kho (theo giá vốn)"
        bodyClass="p-0"
        info={INFO.inventory_value}
      >
        <div className="co-table-wrap fp-inv-wrap">
          <table className="co-table fp-mtable">
            <thead>
              <Tr order={ord}>
                <th>Mã / Tên SP</th>
                <th className="r">Tồn đầu</th>
                <th className="r">Nhập</th>
                <th className="r">Xuất bán</th>
                <th className="r">Xuất dùng</th>
                <th className="r">Xuất kho</th>
                <th className="r">Tồn cuối</th>
                <th className="r">Giá vốn</th>
                <th className="r">Giá trị tồn</th>
              </Tr>
            </thead>
            <tbody>
              {inv.length ? (
                inv.map(x => (
                  <Tr
                    key={x.code}
                    order={ord}
                    {...clickRow(() =>
                      open({ type: 'inv', live: true, data: x })
                    )}
                  >
                    <td>
                      <div className="b">
                        {ord ? x.name : `${x.code} - ${x.name}`}
                      </div>
                      <small className="co-muted">
                        {ord ? `${x.code} · ${x.type}` : x.type}
                      </small>
                    </td>
                    <td className="r">{q(x.start)}</td>
                    <td className="r co-good">{x.in ? `+${q(x.in)}` : 0}</td>
                    <td className="r">{x.sell ? `-${q(x.sell)}` : 0}</td>
                    <td className="r">{x.use ? `-${q(x.use)}` : 0}</td>
                    <td className="r">{x.out ? `-${q(x.out)}` : 0}</td>
                    <td className={clsx('r b', x.end < 0 && 'co-bad')}>
                      {q(x.end)}
                    </td>
                    <td className="r">
                      {x.cost > 0 ? (
                        money(x.cost)
                      ) : (
                        <span className="fp-amber">Chưa khai báo</span>
                      )}
                    </td>
                    <td className="r b">{money(x.value)}</td>
                  </Tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="text-center co-muted">
                    Không có sản phẩm / NVL phát sinh tồn kho
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ============ 8. AI Advisor ============ */
// Phân tích tự động theo quy tắc trên số liệu các tab (không tự sinh số liệu)
const sgn = v => `${v >= 0 ? '+' : '−'}${pct(Math.abs(v))}`
const lvl = (v, good, warn, higherBetter = true) => {
  if (v === null || v === undefined || Number.isNaN(v)) return null
  if (higherBetter) return v >= good ? 'good' : v >= warn ? 'warn' : 'bad'
  return v <= good ? 'good' : v <= warn ? 'warn' : 'bad'
}
const LVL = {
  good: { tone: 'green', text: 'Tốt' },
  warn: { tone: 'amber', text: 'Cần chú ý' },
  bad: { tone: 'rose', text: 'Rủi ro' }
}
const TAG = {
  rose: 'Rủi ro',
  amber: 'Cảnh báo',
  green: 'Tích cực',
  blue: 'Thông tin'
}
const ORDER = { rose: 0, amber: 1, green: 2, blue: 3 }
const TAB_NAME = {
  overview: 'Tổng quan',
  products: 'Lợi nhuận sản phẩm',
  services: 'Lợi nhuận dịch vụ',
  adjustments: 'Điều chỉnh lợi nhuận',
  costs: 'Phân tích chi phí',
  cashflow: 'Dòng tiền',
  liabilities: 'Tài sản & công nợ'
}
const days1 = v => `${num(Math.round(v))} ngày`

function advise(m, all, { compare, stockName }) {
  const isN = v => typeof v === 'number' && !Number.isNaN(v)
  /* --- Chỉ số chuyên sâu --- */
  const metrics = [
    {
      k: 'gross',
      label: 'Biên lợi nhuận gộp',
      value: m.grossMargin,
      text: isN(m.grossMargin) ? pct(m.grossMargin) : '---',
      level: lvl(m.grossMargin, 50, 30),
      bench: 'Tốt ≥ 50% · Chú ý 30–50%',
      formula: '(Doanh thu − Giá vốn) / Doanh thu'
    },
    {
      k: 'ebit',
      label: 'Biên EBIT',
      value: m.ebitMargin,
      text: isN(m.ebitMargin) ? pct(m.ebitMargin) : '---',
      level: lvl(m.ebitMargin, 15, 5),
      bench: 'Tốt ≥ 15% · Chú ý 5–15%',
      formula: 'EBIT / Doanh thu ghi nhận'
    },
    {
      k: 'dec',
      label: 'Điều chỉnh giảm / LN gộp',
      value: m.decRate,
      text: isN(m.decRate) ? pct(m.decRate) : '---',
      level: lvl(m.decRate, 5, 10, false),
      bench: 'Tốt ≤ 5% · Chú ý 5–10%',
      formula: 'Tổng ĐC giảm / LN gộp trước ĐC'
    },
    {
      k: 'cost',
      label: 'Chi phí vận hành / Doanh thu',
      value: m.costRate,
      text: isN(m.costRate) ? pct(m.costRate) : '---',
      level: lvl(m.costRate, 40, 60, false),
      bench: 'Tốt ≤ 40% · Chú ý 40–60%',
      formula: '(Nhân sự + Chi phí khác) / Doanh thu ghi nhận'
    },
    {
      k: 'runway',
      label: 'Tiền mặt đủ chi',
      value: m.runway,
      text: isN(m.runway)
        ? `${m.runway.toFixed(1).replace('.', ',')} tháng`
        : '---',
      level: lvl(m.runway, 3, 1),
      bench: 'Tốt ≥ 3 tháng · Chú ý 1–3 tháng',
      formula:
        'Số dư tiền cuối kỳ / Chi trung bình tháng (các tháng đủ gần nhất)'
    },
    {
      k: 'cashObl',
      label: 'Tiền mặt / Nghĩa vụ thẻ-gói-ví',
      value: m.cashToObl,
      text: isN(m.cashToObl) ? pct(m.cashToObl) : '---',
      level: lvl(m.cashToObl, 100, 50),
      bench: 'Tốt ≥ 100% · Chú ý 50–100%',
      formula: 'Tiền mặt & NH / (Tồn thẻ tiền + Tồn liệu trình + Tồn ví)'
    },
    {
      k: 'coverage',
      label: 'Khả năng thanh toán nghĩa vụ',
      value: m.coverage,
      text: isN(m.coverage)
        ? `${m.coverage.toFixed(2).replace('.', ',')} lần`
        : '---',
      level: lvl(m.coverage, 1.5, 1),
      bench: 'Tốt ≥ 1,5 lần · Chú ý 1–1,5 lần',
      formula:
        '(Tiền mặt + Nợ phải thu) / (Nghĩa vụ thẻ-gói-ví + Nợ NCC + Giữ lương)'
    },
    {
      k: 'inv',
      label: 'Số ngày tồn kho',
      value: m.invDays,
      text: isN(m.invDays) ? days1(m.invDays) : '---',
      level: lvl(m.invDays, 60, 120, false),
      bench: 'Tốt ≤ 60 ngày · Chú ý 60–120 ngày',
      formula: 'Giá trị tồn kho (SP + NVL) / Giá vốn bình quân 1 ngày trong kỳ'
    },
    {
      k: 'dso',
      label: 'Số ngày thu nợ khách',
      value: m.dso,
      text: isN(m.dso) ? days1(m.dso) : '---',
      level: lvl(m.dso, 7, 30, false),
      bench: 'Tốt ≤ 7 ngày · Chú ý 7–30 ngày',
      formula: 'Công nợ khách hàng / Doanh thu bình quân 1 ngày trong kỳ'
    }
  ]
  const rated = metrics.filter(x => x.level)
  const score = rated.length
    ? Math.round(
        (rated.reduce(
          (s, x) => s + (x.level === 'good' ? 1 : x.level === 'warn' ? 0.5 : 0),
          0
        ) /
          rated.length) *
          100
      )
    : null

  /* --- Phát hiện --- */
  const F = []
  const add = x => F.push(x)
  const ebitCh = change(m.ebit, m.ebitPrev)
  const revCh = change(m.revenue, m.revenuePrev)

  if (isN(m.ebit)) {
    if (m.ebit < 0)
      add({
        tone: 'rose',
        topic: 'Lợi nhuận',
        title: 'Kinh doanh đang lỗ vận hành',
        text: `EBIT kỳ này âm ${short(
          Math.abs(m.ebit)
        )}: LN gộp sau điều chỉnh ${short(
          m.grossAfter
        )} không đủ bù chi phí vận hành ${short(m.opex)}.`,
        action:
          'Rà soát các khoản chi lớn nhất và các dịch vụ/sản phẩm biên thấp; đặt trần chi phí theo % doanh thu.',
        value: short(m.ebit),
        unit: 'EBIT',
        tab: 'overview'
      })
    else if (ebitCh !== undefined && ebitCh <= -10)
      add({
        tone: 'amber',
        topic: 'Lợi nhuận',
        title: `EBIT giảm ${pct(Math.abs(ebitCh))} so với kỳ trước`,
        text: `EBIT còn ${short(m.ebit)} (kỳ trước ${short(
          m.ebitPrev
        )}). Doanh thu ${
          revCh === undefined ? 'không so sánh được' : sgn(revCh)
        }, chi phí vận hành ${
          change(m.opex, m.opexPrev) === undefined
            ? 'không so sánh được'
            : sgn(change(m.opex, m.opexPrev))
        }.`,
        action:
          'Xem phần So sánh kỳ này – kỳ trước ở tab Tổng quan để xác định khoản kéo giảm lợi nhuận.',
        value: sgn(ebitCh),
        unit: 'EBIT',
        tab: 'overview'
      })
    else if (ebitCh !== undefined && ebitCh >= 10)
      add({
        tone: 'green',
        topic: 'Lợi nhuận',
        title: `EBIT tăng ${pct(ebitCh)} so với kỳ trước`,
        text: `EBIT đạt ${short(m.ebit)}, biên ${pct(
          m.ebitMargin || 0
        )}. Doanh thu ${
          revCh === undefined ? '' : sgn(revCh)
        } so với kỳ trước.`,
        action:
          'Duy trì cơ cấu chi phí hiện tại; nhân rộng nhóm dịch vụ/sản phẩm đang tăng trưởng.',
        value: sgn(ebitCh),
        unit: 'EBIT',
        tab: 'overview'
      })
  }

  // Cơ cấu lợi nhuận gộp: SP vs DV
  if (m.p && m.s && m.revenue > 0) {
    const gp = m.p.revenue - m.p.cogs
    const gs = m.s.revenue - m.s.cogs
    const share = ((m.s.revenue / m.revenue) * 100) | 0
    add({
      tone: 'blue',
      topic: 'Cơ cấu doanh thu',
      title: `Dịch vụ chiếm ${share}% doanh thu ghi nhận`,
      text: `Sản phẩm: DT ${short(m.p.revenue)}, LN gộp ${short(gp)} (biên ${
        m.p.margin === null ? '---' : pct(m.p.margin)
      }). Dịch vụ: DT ${short(m.s.revenue)}, LN gộp ${short(gs)} (biên ${
        m.s.margin === null ? '---' : pct(m.s.margin)
      }).`,
      action:
        (m.p.margin || 0) > (m.s.margin || 0)
          ? 'Sản phẩm có biên cao hơn dịch vụ: đẩy bán kèm sản phẩm sau buổi dịch vụ.'
          : 'Dịch vụ có biên cao hơn sản phẩm: ưu tiên bán liệu trình, xem lại giá vốn sản phẩm.',
      value: `${share}%`,
      unit: 'DT dịch vụ',
      tab: 'services'
    })
  }

  // Sản phẩm chưa khai báo giá vốn
  if (m.p && m.p.noCost > 0)
    add({
      tone: 'amber',
      topic: 'Dữ liệu giá vốn',
      title: `${num(m.p.noCost)} sản phẩm bán ra chưa khai báo giá vốn`,
      text: 'Giá vốn = 0 khiến lợi nhuận sản phẩm và biên lợi nhuận bị thổi phồng.',
      action:
        'Cập nhật giá vốn (PriceBase) cho các sản phẩm này để số lợi nhuận chính xác.',
      value: num(m.p.noCost),
      unit: 'sản phẩm',
      tab: 'products'
    })

  // Sản phẩm doanh thu lớn nhưng biên thấp
  const lowProd = (all.products?.rows || [])
    .slice()
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 15)
    .filter(x => x.margin !== null && x.margin < 20 && x.revenue > 0)
  if (lowProd.length)
    add({
      tone: 'amber',
      topic: 'Sản phẩm',
      title: `${lowProd.length} sản phẩm bán chạy có biên < 20%`,
      text: `${lowProd
        .slice(0, 3)
        .map(x => `${x.name} (${pct(x.margin)})`)
        .join(', ')}${lowProd.length > 3 ? '…' : ''}.`,
      action: 'Xem lại giá bán hoặc chính sách chiết khấu cho các mã này.',
      value: short(lowProd.reduce((s, x) => s + x.revenue, 0)),
      unit: 'DT liên quan',
      tab: 'products'
    })

  // Dịch vụ lỗ
  const lossSv = (all.services?.rows || []).filter(x => x.profit < 0)
  if (lossSv.length)
    add({
      tone: 'rose',
      topic: 'Dịch vụ',
      title: `${lossSv.length} dịch vụ có lợi nhuận âm`,
      text: `${lossSv
        .slice()
        .sort((a, b) => a.profit - b.profit)
        .slice(0, 3)
        .map(x => `${x.name} (${short(x.profit)})`)
        .join(', ')}${
        lossSv.length > 3 ? '…' : ''
      }: chi phí buổi (lương KTV, NVL) cao hơn giá trị ghi nhận.`,
      action:
        'Kiểm tra định mức NVL, cost KTV và giá trị buổi của các dịch vụ này.',
      value: short(lossSv.reduce((s, x) => s + x.profit, 0)),
      unit: 'LN',
      tab: 'services'
    })

  // Điều chỉnh giảm
  if (m.a && m.dec > 0) {
    const parts = [
      ['Ưu đãi thẻ tiền', m.a.promo],
      ['Tặng ví', m.a.walletGift],
      ['Nợ không thu hồi', m.a.badDebt],
      ['Khóa nợ / tặng', m.a.debtLock],
      ['Trả hàng', m.a.returned]
    ].sort((x, y) => y[1] - x[1])
    const top = parts[0]
    const lv = lvl(m.decRate, 5, 10, false)
    add({
      tone: lv === 'bad' ? 'rose' : lv === 'warn' ? 'amber' : 'blue',
      topic: 'Điều chỉnh lợi nhuận',
      title: `Điều chỉnh giảm chiếm ${
        m.decRate === null ? '---' : pct(m.decRate)
      } LN gộp`,
      text: `Tổng ĐC giảm ${short(m.dec)}, lớn nhất là ${top[0]} ${short(
        top[1]
      )} (${pct((top[1] / m.dec) * 100)}).`,
      action:
        top[0] === 'Ưu đãi thẻ tiền' || top[0] === 'Tặng ví'
          ? 'Xem lại mức tặng của các gói thẻ/ví, đặt trần ưu đãi theo % LN gộp.'
          : 'Thắt chặt quy trình thanh toán trước khi làm dịch vụ, theo dõi nợ khóa/xóa theo nhân viên.',
      value: short(m.dec),
      unit: 'ĐC giảm',
      tab: 'adjustments'
    })
  }

  // Chi phí tăng nhanh hơn doanh thu + nhóm chi lớn nhất
  if (m.c) {
    const cCh = change(m.opex, m.opexPrev)
    const groups = (all.costs?.groups || []).filter(g => g.value > 0)
    const topG = groups.slice().sort((a, b) => b.value - a.value)[0]
    if (cCh !== undefined && revCh !== undefined && cCh - revCh >= 10)
      add({
        tone: 'amber',
        topic: 'Chi phí',
        title: 'Chi phí tăng nhanh hơn doanh thu',
        text: `Chi phí vận hành ${sgn(cCh)} trong khi doanh thu ${sgn(
          revCh
        )}. Nhân sự ${short(m.c.hr)}, chi phí khác ${short(m.c.other)}${
          topG ? `; nhóm chi lớn nhất: ${topG.name} ${short(topG.value)}` : ''
        }.`,
        action:
          'Đặt ngân sách chi theo tháng cho từng nhóm chi, duyệt trước các khoản chi lớn.',
        value: sgn(cCh),
        unit: 'Chi phí',
        tab: 'costs'
      })
    else if (topG && m.c.other > 0)
      add({
        tone: 'blue',
        topic: 'Chi phí',
        title: `Nhóm chi lớn nhất: ${topG.name}`,
        text: `${topG.name} ${short(topG.value)}, chiếm ${pct(
          (topG.value / m.c.other) * 100
        )} chi phí khác. Tổng chi phí vận hành ${short(m.opex)} (${
          m.costRate === null ? '---' : pct(m.costRate)
        } doanh thu).`,
        action: 'Theo dõi nhóm chi này hằng tháng để phát hiện sớm biến động.',
        value: short(topG.value),
        unit: 'Chi',
        tab: 'costs'
      })
  }

  // Dòng tiền
  if (m.f) {
    if (m.f.net < 0)
      add({
        tone: isN(m.runway) && m.runway < 1 ? 'rose' : 'amber',
        topic: 'Dòng tiền',
        title: 'Dòng tiền thuần âm trong kỳ',
        text: `Thực chi ${short(m.f.outflow)} vượt thực thu ${short(
          m.f.inflow
        )}. Số dư cuối kỳ ${short(m.f.end)}${
          isN(m.runway)
            ? `, đủ chi khoảng ${m.runway.toFixed(1).replace('.', ',')} tháng`
            : ''
        }.`,
        action:
          'Đẩy thu nợ khách/đại lý, giãn lịch thanh toán NCC chưa đến hạn.',
        value: short(m.f.net),
        unit: 'Dòng tiền',
        tab: 'cashflow'
      })
    else if (isN(m.ebit) && m.ebit > 0 && m.f.net < m.ebit * 0.5)
      add({
        tone: 'amber',
        topic: 'Dòng tiền',
        title: 'Lợi nhuận chưa chuyển thành tiền',
        text: `EBIT ${short(m.ebit)} nhưng dòng tiền thuần chỉ ${short(
          m.f.net
        )}. Có thể do bán nợ, bán qua thẻ/ví hoặc chi nhập hàng tồn kho.`,
        action: 'Kiểm tra công nợ khách và giá trị nhập kho trong kỳ.',
        value: short(m.f.net),
        unit: 'Dòng tiền',
        tab: 'cashflow'
      })
  }

  // Nghĩa vụ thẻ/gói/ví so với tiền mặt
  if (m.l && m.obligations > 0) {
    const lv = lvl(m.cashToObl, 100, 50)
    add({
      tone: lv === 'bad' ? 'rose' : lv === 'warn' ? 'amber' : 'green',
      topic: 'Nghĩa vụ với khách',
      title:
        lv === 'good'
          ? 'Tiền mặt đủ bảo chứng nghĩa vụ thẻ/gói'
          : `Tiền mặt chỉ đủ ${pct(m.cashToObl)} nghĩa vụ thẻ/gói`,
      text: `Khách còn quyền lợi chưa dùng ${short(m.obligations)} (thẻ ${short(
        m.l.cardBalance
      )}, liệu trình ${short(m.l.packageBalance)}, ví ${short(
        m.l.walletBalance
      )}) so với tiền mặt & NH ${short(m.l.cash)}.`,
      action:
        lv === 'good'
          ? 'Giữ mức dự phòng tiền tương ứng phần nghĩa vụ chưa thực hiện.'
          : 'Hạn chế bán thẻ/gói ưu đãi sâu; giữ quỹ dự phòng cho phần dịch vụ khách đã trả trước.',
      value: isN(m.cashToObl) ? pct(m.cashToObl) : '---',
      unit: 'Tiền / Nghĩa vụ',
      tab: 'liabilities'
    })
  }

  // Tồn kho
  if (isN(m.invDays) && m.invDays > 120) {
    const topInv = (all.liabilities?.inventory || [])
      .slice()
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
    add({
      tone: 'amber',
      topic: 'Tồn kho',
      title: `Tồn kho đủ dùng ${days1(m.invDays)}`,
      text: `Giá trị tồn ${short(
        m.inventory
      )} so với giá vốn tiêu thụ trong kỳ.${
        topInv.length
          ? ` Tồn lớn nhất: ${topInv
              .map(x => `${x.name} (${short(x.value)})`)
              .join(', ')}.`
          : ''
      }`,
      action:
        'Giảm nhập các mã tồn lâu, đẩy bán/khuyến mại mã tồn lớn để giải phóng tiền.',
      value: short(m.inventory),
      unit: 'Tồn kho',
      tab: 'liabilities'
    })
  }

  // Công nợ khách
  if (m.l && m.l.customerDebt > 0 && isN(m.dso) && m.dso > 7)
    add({
      tone: m.dso > 30 ? 'rose' : 'amber',
      topic: 'Công nợ',
      title: `Công nợ khách tương đương ${days1(m.dso)} doanh thu`,
      text: `Khách còn nợ ${short(m.l.customerDebt)}${
        m.l.agencyDebt > 0 ? `, đại lý còn nợ ${short(m.l.agencyDebt)}` : ''
      }.`,
      action:
        'Lập danh sách nợ theo tuổi nợ và giao chỉ tiêu thu hồi cho từng cơ sở.',
      value: short(m.receivables),
      unit: 'Phải thu',
      tab: 'liabilities'
    })

  // Theo cơ sở
  if (compare && m.stocks.length >= 2) {
    const list = m.stocks.filter(x => x.revenue > 0)
    const loss = list.filter(x => x.ebit < 0)
    const best = list.slice().sort((a, b) => b.ebit - a.ebit)[0]
    if (loss.length)
      add({
        tone: 'rose',
        topic: 'Cơ sở',
        title: `${loss.length} cơ sở có EBIT âm`,
        text: `${loss
          .sort((a, b) => a.ebit - b.ebit)
          .slice(0, 3)
          .map(x => `${stockName(x.id)} (${short(x.ebit)})`)
          .join(', ')}${loss.length > 3 ? '…' : ''}.`,
        action:
          'Rà soát chi phí nhân sự và chi khác của các cơ sở này so với doanh thu.',
        value: num(loss.length),
        unit: 'cơ sở',
        tab: 'costs'
      })
    if (best && best.ebit > 0)
      add({
        tone: 'green',
        topic: 'Cơ sở',
        title: `Cơ sở hiệu quả nhất: ${stockName(best.id)}`,
        text: `EBIT ${short(best.ebit)}${
          best.margin === null ? '' : `, biên ${pct(best.margin)}`
        } trên doanh thu ${short(best.revenue)}.`,
        action:
          'Chuẩn hóa cách vận hành của cơ sở này để áp dụng cho các cơ sở khác.',
        value: short(best.ebit),
        unit: 'EBIT',
        tab: 'overview'
      })
  }

  F.sort((a, b) => ORDER[a.tone] - ORDER[b.tone])

  /* --- Tóm tắt --- */
  const risks = F.filter(x => x.tone === 'rose' || x.tone === 'amber')
  const summary = []
  if (isN(m.revenue))
    summary.push(
      <React.Fragment key="rev">
        Doanh thu ghi nhận <b>{short(m.revenue)}</b>
        {revCh !== undefined && <> ({sgn(revCh)} so với kỳ trước)</>}
        {isN(m.ebit) && (
          <>
            , EBIT{' '}
            <b className={m.ebit >= 0 ? 'ok' : 'warn'}>{short(m.ebit)}</b>
            {isN(m.ebitMargin) && <> (biên {pct(m.ebitMargin)})</>}
          </>
        )}
        .{' '}
      </React.Fragment>
    )
  if (m.f)
    summary.push(
      <React.Fragment key="cash">
        Dòng tiền thuần{' '}
        <b className={m.f.net >= 0 ? 'ok' : 'warn'}>{short(m.f.net)}</b>, tiền
        mặt cuối kỳ <b>{short(m.f.end)}</b>
        {isN(m.runway) && (
          <> (đủ chi ~{m.runway.toFixed(1).replace('.', ',')} tháng)</>
        )}
        .{' '}
      </React.Fragment>
    )
  if (risks.length)
    summary.push(
      <React.Fragment key="risk">
        Cần chú ý:{' '}
        <b className="warn">
          {risks
            .slice(0, 2)
            .map(x => x.title.charAt(0).toLowerCase() + x.title.slice(1))
            .join('; ')}
        </b>
        .
      </React.Fragment>
    )
  else if (summary.length)
    summary.push(
      <React.Fragment key="ok">
        <b className="ok">Chưa phát hiện rủi ro đáng kể</b> trong kỳ.
      </React.Fragment>
    )

  return { metrics, score, findings: F, actions: risks.slice(0, 5), summary }
}

export function TabAI({ all, range, compare, stockName, goTab }) {
  const m = finance(all, range)
  const waiting = Object.keys(m.ready).filter(k => !m.ready[k])
  const r = advise(m, all, { compare, stockName })
  const label =
    r.score === null
      ? '---'
      : r.score >= 75
      ? 'Tốt'
      : r.score >= 55
      ? 'Ổn định'
      : r.score >= 40
      ? 'Cần chú ý'
      : 'Rủi ro'
  return (
    <div className="co-stack">
      {waiting.length > 0 && (
        <Note tone="blue">
          Đang tải số liệu: {waiting.map(k => LOADING_NAMES[k]).join(', ')}…
          Phân tích sẽ đầy đủ khi tải xong.
        </Note>
      )}
      <section className="fp-ai">
        <div className="fp-ai-main">
          <h3>
            <i className="fa-regular fa-brain" aria-hidden="true"></i> Tóm tắt
            tài chính
            <InfoTip title="Cố vấn AI" text={INFO.ai_insight} />
          </h3>
          <p className="fp-ai-sub">
            Tự động tổng hợp từ 6 nhóm số liệu: lợi nhuận SP, DV, điều chỉnh,
            chi phí, dòng tiền, tài sản & công nợ
          </p>
          <p className="fp-ai-text">
            {r.summary.length ? r.summary : 'Đang tổng hợp số liệu…'}
          </p>
        </div>
        <div className="fp-ai-score">
          <span>Sức khỏe tài chính</span>
          <b>
            {r.score === null ? '---' : r.score}
            <small>/100</small>
          </b>
          <em>{label}</em>
        </div>
      </section>

      <div>
        <SectionTitle title="Chỉ số tài chính chuyên sâu" />
        <div className="fp-metrics">
          {r.metrics.map(x => (
            <div
              key={x.k}
              className={clsx(
                'fp-metric',
                x.level && `tone-${LVL[x.level].tone}`
              )}
            >
              <div className="fp-metric-top">
                <span>
                  {x.label}
                  <InfoTip
                    title={x.label}
                    text={{ formula: x.formula, note: x.bench }}
                  />
                </span>
                {x.level && (
                  <span className={clsx('fp-tag', `tone-${LVL[x.level].tone}`)}>
                    {LVL[x.level].text}
                  </span>
                )}
              </div>
              <b>{x.text}</b>
              <small>{x.bench}</small>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionTitle title="Phát hiện quan trọng" />
        {r.findings.length ? (
          <div className="co-grid3">
            {r.findings.map(f => (
              <article
                key={f.title}
                className={clsx('fp-find', `tone-${f.tone}`)}
              >
                <div className="fp-find-tags">
                  <span className={clsx('fp-tag', `tone-${f.tone}`)}>
                    {TAG[f.tone]}
                  </span>
                  <span className="co-muted">{f.topic}</span>
                </div>
                <h4>{f.title}</h4>
                <p>{f.text}</p>
                <div className="fp-find-val">
                  {f.value} <small>{f.unit}</small>
                </div>
                {f.tab && goTab && (
                  <button
                    type="button"
                    className="fp-find-go"
                    onClick={() => goTab(f.tab)}
                  >
                    Xem {TAB_NAME[f.tab]}{' '}
                    <i
                      className="fa-regular fa-arrow-right"
                      aria-hidden="true"
                    ></i>
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="co-empty">Chưa đủ số liệu để phân tích</div>
        )}
      </div>

      {r.actions.length > 0 && (
        <Card title="Khuyến nghị ưu tiên">
          <ol className="fp-actions">
            {r.actions.map(f => (
              <li key={f.title}>
                <span className={clsx('fp-tag', `tone-${f.tone}`)}>
                  {f.topic}
                </span>
                <div>
                  <b>{f.title}</b>
                  <p>{f.action}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  )
}
