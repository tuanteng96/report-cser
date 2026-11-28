import React, { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Offcanvas } from 'react-bootstrap'
import { Bar, Chart } from 'react-chartjs-2'
import {
  Card,
  DonutCard,
  KpiCard,
  Skeleton,
  finiteTicks
} from '../CustomerOverview/ui'
import { fetchInv, useInv } from './api'
import {
  INFO,
  KIND_LABEL,
  STATUS_TONE,
  abcOf,
  fmtDate,
  fmtDateTime,
  money,
  num,
  pct,
  short
} from './calc'

/* ===== Dùng chung ===== */
const Kpi = ({ k, ...rest }) => <KpiCard info={INFO[k]} {...rest} />
const Tag = ({ tone = 'slate', children }) => (
  <span className={clsx('fp-tag', `tone-${tone}`)}>{children}</span>
)
const Status = ({ s }) => <Tag tone={STATUS_TONE[s] || 'slate'}>{s}</Tag>
const Seg = ({ items, value, onChange, label }) => (
  <div className="co-chips iv-seg" role="group" aria-label={label}>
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
const Name = ({ a, b }) => (
  <>
    <b className="iv-name">{a}</b>
    {b && <small className="iv-sub">{b}</small>}
  </>
)
const Row = ({ label, value, cls }) =>
  value === undefined || value === null || value === '' ? null : (
    <div className="fp-dl-row">
      <span>{label}</span>
      <b className={cls}>{value}</b>
    </div>
  )
const Loading = ({ st, children }) =>
  st.error && !st.data ? (
    <div className="co-empty is-error">{st.error}</div>
  ) : !st.data ? (
    <Skeleton rows={2} />
  ) : (
    children || null
  )
const csv = (file, head, rows) => {
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const text = '﻿' + [head, ...rows].map(l => l.map(esc).join(',')).join('\n')
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/csv;charset=utf-8;' })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  URL.revokeObjectURL(url)
}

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
const trTick = v => `${num(v)} tr`
const tr = v => v / 1e6

function Combo({ labels, sets, height = 280, y, y1, tip }) {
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
                  order: 1,
                  ...d
                }
              : {
                  type: 'bar',
                  backgroundColor: color,
                  borderRadius: 4,
                  maxBarThickness: 18,
                  order: 2,
                  ...d
                }
          )
        }}
        options={{
          animation: false,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend, tooltip: tip ? { callbacks: tip } : {} },
          scales: {
            x: xAxis,
            y: { ...yAxis, ...(y || {}) },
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

function HBars({ labels, sets, height = 300 }) {
  return (
    <div className="co-chart" style={{ height }}>
      <Bar
        plugins={[finiteTicks]}
        data={{
          labels,
          datasets: sets.map(s => ({
            ...s,
            backgroundColor: s.color,
            borderRadius: 3,
            maxBarThickness: 10
          }))
        }}
        options={{
          indexAxis: 'y',
          animation: false,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend,
            tooltip: {
              callbacks: {
                label: c => ` ${c.dataset.label}: ${num(c.raw, 2)} tr`
              }
            }
          },
          scales: {
            x: { ...yAxis, ticks: { ...yAxis.ticks, callback: trTick } },
            y: {
              grid: { display: false },
              ticks: {
                color: '#334155',
                callback(v) {
                  const t = this.getLabelForValue(v)
                  return t.length > 28 ? `${t.slice(0, 28)}…` : t
                }
              }
            }
          }
        }}
      />
    </div>
  )
}

/* ============ 1. Tổng quan ============ */
const RANKS = [
  ['value', 'Giá trị tồn'],
  ['days', 'Ngày không xuất'],
  ['out', 'Lượng xuất'],
  ['qty', 'Số lượng']
]
export function TabOverview({ ctx }) {
  const { k, items, trend, fc, usage, sk, period, onTab: go } = ctx
  const [rank, setRank] = useState('value')
  const top = useMemo(() => {
    const key = {
      value: x => x.value,
      days: x => (x.daysNoOut === null ? 1e9 : x.daysNoOut),
      out: x => x.outQty,
      qty: x => x.ending
    }[rank]
    const tot = items.reduce((a, x) => a + Math.max(0, x.value), 0) || 1
    return items
      .filter(x => x.ending > 0)
      .sort((a, b) => key(b) - key(a))
      .slice(0, 8)
      .map(x => ({ ...x, share: (x.value / tot) * 100 }))
  }, [items, rank])
  const t = trend.data || []
  const fcd = fc.data
  const us = usage.data
  const transitVal = sk.transit.reduce((a, x) => a + x.value, 0)
  const shortList = fcd
    ? [...fcd.materials]
        .filter(m => m.shortage > 0)
        .sort((a, b) => b.buyVal - a.buyVal)
        .slice(0, 6)
    : []
  const alerts = [
    [
      'NVL không đủ cho DV đã bán',
      fcd ? `${fcd.totals.short} mã NVL` : '…',
      'rose',
      'forecast'
    ],
    ['Mã tồn âm', `${k.negCount} mã`, k.negCount ? 'rose' : 'green', 'alerts'],
    ['Dưới tồn tối thiểu', `${k.belowMin} mã`, 'amber', 'alerts'],
    [
      'NVL tiêu hao vượt định mức',
      us
        ? `${
            us.items.filter(x => x.std > 0 && x.act > x.std * 1.06).length
          } mã > 6%`
        : '…',
      'amber',
      'materials'
    ],
    [
      'Hàng lâu không phát sinh xuất',
      `${k.slowCount} mã (≥ ${ctx.slowDays} ngày)`,
      'violet',
      'alerts'
    ],
    [
      'Hàng đang vận chuyển',
      `${sk.transit.length} phiếu · ${short(transitVal)}`,
      'sky',
      'movements'
    ]
  ]
  return (
    <div className="co-stack">
      <section>
        <h3 className="iv-rowtitle tone-indigo">
          Giá trị tồn kho (cuối kỳ)
          <small>
            Theo giá nhập sản phẩm • {period}
            {sk.assets.items > 0 &&
              ` • Không gồm tài sản cố định: ${num(
                sk.assets.items
              )} mã (${short(sk.assets.value)})`}
          </small>
        </h3>
        <div className="co-grid4">
          <Kpi
            k="total_inv"
            className="iv-hl"
            title="Tổng giá trị tồn kho"
            value={<span title={money(k.totalVal)}>{short(k.totalVal)}</span>}
            sub={`${num(k.skuStock)} mã còn tồn`}
            icon="fa-boxes-stacked"
            onOpen={() => go('retail')}
            goText="Chi tiết"
          />
          <Kpi
            k="sp_inv"
            title="Tồn sản phẩm"
            value={short(k.spVal)}
            sub={`${num(k.spCount)} mã sản phẩm`}
            icon="fa-box"
            tone="sky"
            onOpen={() => go('retail')}
            goText="Chi tiết"
          />
          <Kpi
            k="nvl_inv"
            title="Tồn nguyên vật liệu"
            value={short(k.nvlVal)}
            sub={`${num(k.nvlCount)} mã NVL`}
            icon="fa-flask"
            tone="violet"
            onOpen={() => go('materials')}
            goText="Chi tiết"
          />
          <Kpi
            k="transit"
            title="Hàng đang vận chuyển"
            value={short(transitVal)}
            sub={`${sk.transit.length} phiếu chuyển chưa nhận`}
            icon="fa-truck"
            tone="teal"
            onOpen={() => go('movements')}
            goText="Chi tiết"
          />
        </div>
      </section>

      <section>
        <h3 className="iv-rowtitle tone-green">Phát sinh trong kỳ</h3>
        <div className="co-grid4">
          <Kpi
            k="in_val"
            title="Tổng giá trị nhập"
            value={short(k.inVal)}
            sub={`Thực tế ${short(k.inPhieuVal)} · Trả ${short(
              k.inTraVal
            )} · Cân ${short(k.inCanVal)}`}
            icon="fa-arrow-down-to-bracket"
            tone="green"
            onOpen={() => go('movements')}
            goText="Chi tiết"
          />
          <Kpi
            k="out_val"
            title="Tổng giá trị xuất"
            value={short(k.outVal)}
            sub={`Bán ${short(k.outBanVal)} · Tiêu hao ${short(
              k.outTieuHaoVal
            )}`}
            icon="fa-arrow-up-from-bracket"
            tone="sky"
            onOpen={() => go('movements')}
            goText="Chi tiết"
          />
          <Kpi
            k="use_val"
            title="Tiêu hao dịch vụ"
            value={short(k.outTieuHaoVal)}
            sub={us ? `${num(us.sessions)} buổi đã làm` : ''}
            icon="fa-flask"
            tone="amber"
            onOpen={() => go('materials')}
            goText="Chi tiết"
          />
          <Kpi
            k="other_out"
            title="Xuất khác & cân kho giảm"
            value={short(k.outKhacVal + k.outCanVal)}
            sub={`Cân giảm ${short(k.outCanVal)}`}
            icon="fa-triangle-exclamation"
            tone="rose"
            onOpen={() => go('movements')}
            goText="Chi tiết"
          />
        </div>
      </section>

      <section>
        <h3 className="iv-rowtitle tone-rose">
          Nhu cầu NVL & cảnh báo (hiện tại)
        </h3>
        <div className="co-grid4">
          <Kpi
            k="below_min"
            title="Dưới tồn tối thiểu"
            value={num(k.belowMin)}
            suffix=" mã"
            sub={`Tồn âm: ${num(k.negCount)} mã`}
            icon="fa-circle-exclamation"
            tone="rose"
            onOpen={() => go('alerts')}
            goText="Chi tiết"
          />
          <Kpi
            k="slow_stock"
            title="Mã hàng tồn lâu"
            value={num(k.slowCount)}
            suffix=" mã"
            sub={`${short(k.slowVal)} vốn · ≥ ${ctx.slowDays} ngày`}
            icon="fa-clock"
            tone="amber"
            onOpen={() => go('alerts')}
            goText="Chi tiết"
          />
          <Kpi
            k="future_demand"
            title="Nhu cầu NVL cho DV đã bán"
            value={fcd ? short(fcd.totals.demandVal) : '…'}
            sub={fcd ? `${num(fcd.sessions)} buổi chưa làm` : ''}
            icon="fa-bolt"
            tone="indigo"
            onOpen={() => go('forecast')}
            goText="Dự báo"
          />
          <Kpi
            k="purchase_need"
            className="iv-hl is-rose"
            title="NVL cần nhập bổ sung"
            value={fcd ? short(fcd.totals.buyVal) : '…'}
            sub={fcd ? `${fcd.totals.short} mã NVL thiếu` : ''}
            icon="fa-cart-shopping"
            onOpen={() => go('forecast')}
            goText="Kế hoạch nhập"
          />
        </div>
      </section>

      <div className="iv-g21">
        <Card
          title="Xu hướng Xuất – Nhập – Tồn (12 tháng)"
          info={INFO.trend_12m}
        >
          <Loading st={trend}>
            <Combo
              labels={t.map(x => x.label)}
              sets={[
                {
                  label: 'Giá trị nhập',
                  data: t.map(x => tr(x.inVal)),
                  color: '#10b981'
                },
                {
                  label: 'Giá trị xuất',
                  data: t.map(x => tr(x.outVal)),
                  color: '#f59e0b'
                },
                {
                  type: 'line',
                  label: 'Tồn cuối tháng',
                  data: t.map(x => tr(x.endVal)),
                  color: '#4f46e5',
                  yAxisID: 'y1'
                }
              ]}
              y={{ ticks: { ...yAxis.ticks, callback: trTick } }}
              y1={{ ticks: { color: '#4f46e5', callback: trTick } }}
              tip={{
                label: c => ` ${c.dataset.label}: ${num(c.raw, 1)} triệu đ`
              }}
            />
          </Loading>
        </Card>
        <DonutCard
          title="Cơ cấu giá trị tồn"
          info={INFO.inv_mix}
          unit="đ"
          colors={['#0ea5e9', '#6366f1']}
          totalText={short(k.totalVal)}
          data={[
            { name: 'Sản phẩm', value: k.spVal },
            { name: 'Nguyên vật liệu', value: k.nvlVal }
          ]}
        />
      </div>

      <section className="iv-feature">
        <div className="iv-feature-head">
          <div>
            <Tag tone="amber">
              <i className="fa-regular fa-bolt" aria-hidden="true"></i> Tính tại
              thời điểm hiện tại
            </Tag>
            <h3>Khả năng đáp ứng NVL cho dịch vụ đã bán chưa thực hiện</h3>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => go('forecast')}
          >
            Kế hoạch nhập & điều chuyển{' '}
            <i className="fa-regular fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
        <Loading st={fc}>
          {fcd && (
            <>
              <div className="iv-stats">
                {[
                  ['Buổi DV chưa làm', num(fcd.sessions), 'buổi'],
                  ['Khách còn buổi', num(fcd.customers), 'khách'],
                  ['Mã NVL cần dùng', num(fcd.totals.required), 'mã NVL'],
                  ['Mã NVL đủ', num(fcd.totals.enough), 'đủ dùng', 'green'],
                  [
                    'Mã NVL thiếu',
                    num(fcd.totals.short),
                    'cần bổ sung',
                    'rose'
                  ],
                  [
                    'Giá trị nhu cầu',
                    short(fcd.totals.demandVal),
                    'theo định mức',
                    'indigo'
                  ],
                  [
                    'Cần nhập bổ sung',
                    short(fcd.totals.buyVal),
                    'giá nhập',
                    'amber'
                  ]
                ].map(([l, v, s2, tone]) => (
                  <div
                    key={l}
                    className={clsx('iv-stat', tone && `tone-${tone}`)}
                  >
                    <span>{l}</span>
                    <b>{v}</b>
                    <small>{s2}</small>
                  </div>
                ))}
              </div>
              {fcd.noBom > 0 && (
                <p className="co-note mt-0">
                  {num(fcd.noBom)} buổi chưa có định mức NVL — không tính vào
                  nhu cầu.
                </p>
              )}
              <Card
                info={INFO.short_top}
                title="NVL thiếu nhiều nhất"
                bodyClass="p-0"
              >
                {!shortList.length ? (
                  <div className="co-empty">Không có NVL thiếu.</div>
                ) : (
                  <div className="co-table-wrap">
                    <table className="co-table">
                      <thead>
                        <tr>
                          <th>Nguyên vật liệu</th>
                          <th className="r">Nhu cầu</th>
                          <th className="r">Tồn + quy đổi</th>
                          <th className="r">Thiếu</th>
                          <th className="r">Đáp ứng</th>
                          <th className="r">Giá trị cần nhập</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shortList.map(m => (
                          <tr key={m.id}>
                            <td>
                              <Name a={m.name} b={m.code} />
                            </td>
                            <td className="r">
                              {num(m.demand, 2)} {m.unit}
                            </td>
                            <td className="r co-good">{num(m.usable, 2)}</td>
                            <td className="r co-bad b">{num(m.shortage, 2)}</td>
                            <td className="r">{pct(m.rate, 0)}</td>
                            <td className="r b">{money(m.buyVal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </Loading>
      </section>

      <div className="iv-g21">
        <Card
          title="Top hàng tồn"
          info={INFO.top_items}
          bodyClass="p-0"
          action={
            <Seg
              label="Xếp theo"
              items={RANKS}
              value={rank}
              onChange={setRank}
            />
          }
        >
          <div className="co-table-wrap">
            <table className="co-table">
              <thead>
                <tr>
                  <th>Mã / Tên hàng</th>
                  <th>Loại</th>
                  <th className="r">SL tồn</th>
                  <th className="r">Giá trị tồn</th>
                  <th className="r">Tỷ trọng</th>
                  <th className="r">Không xuất</th>
                </tr>
              </thead>
              <tbody>
                {top.map(x => (
                  <tr key={x.id} {...clickRow(() => ctx.openItem(x))}>
                    <td>
                      <Name a={x.name} b={x.code} />
                    </td>
                    <td className="co-muted">{x.isNVL ? 'NVL' : 'Sản phẩm'}</td>
                    <td className="r">
                      {num(x.ending, 2)}{' '}
                      <small className="co-muted">{x.unit}</small>
                    </td>
                    <td className="r b">{short(x.value)}</td>
                    <td className="r">{pct(x.share)}</td>
                    <td
                      className={clsx(
                        'r',
                        (x.daysNoOut === null || x.daysNoOut > 90) && 'co-bad b'
                      )}
                    >
                      {x.daysNoOut === null
                        ? 'Chưa xuất'
                        : `${x.daysNoOut} ngày`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card
          title="Tiêu hao NVL & chi phí / buổi (12 tháng)"
          info={INFO.consume_trend}
        >
          <Loading st={trend}>
            <Combo
              height={320}
              labels={t.map(x => x.label)}
              sets={[
                {
                  label: 'Tiêu hao NVL (tr)',
                  data: t.map(x => tr(x.useNVLVal)),
                  color: '#a5b4fc'
                },
                {
                  type: 'line',
                  label: 'Chi phí NVL / buổi',
                  data: t.map(x => Math.round(x.costPerSession)),
                  color: '#f59e0b',
                  yAxisID: 'y1'
                }
              ]}
              y={{ ticks: { ...yAxis.ticks, callback: trTick } }}
              y1={{
                ticks: { color: '#d97706', callback: v => `${num(v / 1000)}k` }
              }}
              tip={{
                label: c =>
                  c.dataset.yAxisID === 'y1'
                    ? ` ${c.dataset.label}: ${money(c.raw)}`
                    : ` ${c.dataset.label}: ${num(c.raw, 1)} triệu đ`
              }}
            />
          </Loading>
        </Card>
      </div>

      <Card info={INFO.quick_alerts} title="Cảnh báo nhanh">
        <div className="iv-alerts">
          {alerts.map(([title, c, tone, tab]) => (
            <button
              key={title}
              type="button"
              className={`iv-alert tone-${tone}`}
              onClick={() => go(tab)}
            >
              <span>
                <small>{title}</small>
                <b>{c}</b>
              </span>
              <i className="fa-regular fa-chevron-right" aria-hidden="true"></i>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}

/* ============ 2. Tồn kho sản phẩm ============ */
const PAGE = 15
export function TabRetail({ ctx }) {
  const { items: all, k, sk, catalog, stockName } = ctx
  const r = useMemo(() => all.filter(x => !x.isNVL), [all])
  const [q, setQ] = useState('')
  const [dir, setDir] = useState('desc')
  const [page, setPage] = useState(1)
  const [extra, setExtra] = useState(false)
  const [mode, setMode] = useState('qty')
  const rows = useMemo(
    () =>
      r
        .filter(x =>
          `${x.name} ${x.code}`.toLowerCase().includes(q.toLowerCase())
        )
        .sort((a, b) =>
          dir === 'desc' ? b.value - a.value : a.value - b.value
        ),
    [r, q, dir]
  )
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = rows.slice((page - 1) * PAGE, page * PAGE)
  const groups = useMemo(() => {
    const m = new Map()
    const tot = r.reduce((a, x) => a + Math.max(0, x.value), 0) || 1
    r.forEach(x => {
      const g = m.get(x.group) || { id: x.group, skus: 0, val: 0, cogs: 0 }
      if (x.ending > 0) g.skus += 1
      g.val += Math.max(0, x.value)
      g.cogs += x.outBan * x.price
      m.set(x.group, g)
    })
    return [...m.values()]
      .map(g => ({
        ...g,
        name: catalog.groupName[g.id] || 'Chưa phân nhóm',
        share: (g.val / tot) * 100,
        turn: g.val > 0 ? (g.cogs * 365) / sk.days / g.val : 0
      }))
      .sort((a, b) => b.val - a.val)
  }, [r, catalog, sk.days])
  // Ma trận: top 25 sản phẩm × cơ sở có tồn
  const matrix = useMemo(() => {
    const ids = new Set(r.map(x => x.id))
    const by = new Map()
    const stocks = new Set()
    sk.stockQty.forEach(s => {
      if (!ids.has(s.id)) return
      stocks.add(s.stock)
      if (!by.has(s.id)) by.set(s.id, new Map())
      by.get(s.id).set(s.stock, s.qty)
    })
    const top = [...r]
      .filter(x => by.has(x.id))
      .sort((a, b) => b.value - a.value)
      .slice(0, 25)
    return {
      stocks: [...stocks].sort((a, b) =>
        stockName(a).localeCompare(stockName(b))
      ),
      rows: top.map(x => ({ x, q: by.get(x.id) }))
    }
  }, [r, sk.stockQty, stockName])
  const slowSp = r.filter(
    x => x.ending > 0 && (x.daysNoOut === null || x.daysNoOut >= ctx.slowDays)
  )
  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="sp_inv"
          title="Giá trị tồn sản phẩm"
          value={short(k.spVal)}
          icon="fa-box"
        />
        <Kpi
          k="sp_count"
          title="Số sản phẩm còn tồn"
          value={num(k.spCount)}
          suffix=" mã"
          icon="fa-boxes-stacked"
          tone="sky"
        />
        <Kpi
          k="sp_cogs"
          title="Giá vốn hàng bán trong kỳ"
          value={short(k.outBanVal)}
          sub="SL bán × giá nhập"
          icon="fa-cart-shopping"
          tone="green"
        />
        <Kpi
          k="sp_turn"
          title="Vòng quay sản phẩm"
          value={num(k.spTurn, 1)}
          suffix=" vòng/năm"
          sub={
            k.spTurn
              ? `≈ ${num(365 / k.spTurn)} ngày bán hết tồn`
              : 'Chưa phát sinh bán'
          }
          icon="fa-rotate"
          tone="teal"
        />
        <Kpi
          k="sp_slow"
          title="Sản phẩm tồn lâu"
          value={num(slowSp.length)}
          suffix=" mã"
          sub={`${short(slowSp.reduce((a, x) => a + x.value, 0))} · ≥ ${
            ctx.slowDays
          } ngày`}
          icon="fa-clock"
          tone="amber"
        />
        <Kpi
          k="sp_below_min"
          title="Dưới tồn tối thiểu"
          value={num(r.filter(x => x.status === 'Dưới tối thiểu').length)}
          suffix=" mã"
          icon="fa-circle-exclamation"
          tone="rose"
        />
        <Kpi
          k="sp_neg"
          title="Sản phẩm tồn âm"
          value={num(r.filter(x => x.ending < 0).length)}
          suffix=" mã"
          sub="Xuất nhiều hơn nhập — cần kiểm kê"
          icon="fa-triangle-exclamation"
          tone="rose"
        />
        <Kpi
          k="sp_out"
          title="Sản phẩm hết hàng"
          value={num(r.filter(x => x.ending === 0).length)}
          suffix=" mã"
          sub="Có phát sinh nhưng tồn = 0"
          icon="fa-box-open"
          tone="slate"
        />
      </div>

      <Card
        info={INFO.sp_xnt}
        title="Xuất – Nhập – Tồn sản phẩm"
        bodyClass="p-0"
        action={
          <div className="iv-tools">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Tìm mã, tên sản phẩm…"
              aria-label="Tìm sản phẩm"
              value={q}
              onChange={e => {
                setQ(e.target.value)
                setPage(1)
              }}
            />
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setExtra(v => !v)}
            >
              {extra ? 'Thu gọn cột' : 'Hiện đủ cột'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-success"
              onClick={() =>
                csv(
                  'Ton_kho_san_pham.csv',
                  [
                    'Mã',
                    'Tên',
                    'ĐVT',
                    'Tồn đầu',
                    'Nhập (tổng)',
                    'Nhập thực tế',
                    'Nhập trả hàng',
                    'Nhập cân kho',
                    'Xuất (tổng)',
                    'Bán',
                    'Tiêu hao',
                    'Xuất thực tế',
                    'Xuất cân kho',
                    'Tồn cuối',
                    'Giá nhập',
                    'Giá trị tồn',
                    'Ngày không xuất',
                    'Trạng thái'
                  ],
                  rows.map(x => [
                    x.code,
                    x.name,
                    x.unit,
                    x.opening,
                    x.inQty,
                    x.inPhieu,
                    x.inTra,
                    x.inCan,
                    x.outQty,
                    x.outBan,
                    x.outTieuHao,
                    x.outPhieu,
                    x.outCan,
                    x.ending,
                    x.price,
                    Math.round(x.value),
                    x.daysNoOut ?? '',
                    x.status
                  ])
                )
              }
            >
              <i className="fa-regular fa-file-excel" aria-hidden="true"></i>{' '}
              Xuất Excel
            </button>
          </div>
        }
      >
        <div className="co-table-wrap iv-wrap">
          <table className="co-table iv-sticky">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th className="r">Tồn đầu</th>
                <th className="r">Nhập (tổng)</th>
                {extra && (
                  <>
                    <th className="r">Nhập thực tế</th>
                    <th className="r">Nhập trả hàng</th>
                    <th className="r">Nhập cân kho</th>
                  </>
                )}
                <th className="r">Xuất (tổng)</th>
                {extra && (
                  <>
                    <th className="r">Bán</th>
                    <th className="r">Tiêu hao</th>
                    <th className="r">Xuất thực tế</th>
                    <th className="r">Xuất cân kho</th>
                  </>
                )}
                <th className="r">Tồn cuối</th>
                <th className="r">Giá nhập</th>
                <th className="r">
                  <button
                    type="button"
                    className="co-link"
                    onClick={() => setDir(v => (v === 'desc' ? 'asc' : 'desc'))}
                  >
                    Giá trị tồn{' '}
                    <i
                      className={`fa-regular fa-arrow-${
                        dir === 'desc' ? 'down' : 'up'
                      }`}
                      aria-hidden="true"
                    ></i>
                  </button>
                </th>
                <th className="r">Không xuất</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {cur.map(x => (
                <tr key={x.id} {...clickRow(() => ctx.openItem(x))}>
                  <td>
                    <Name a={x.name} b={`${x.code} • ${x.unit}`} />
                  </td>
                  <td className="r">{num(x.opening, 2)}</td>
                  <td className="r co-good">+{num(x.inQty, 2)}</td>
                  {extra && (
                    <>
                      <td className="r">{num(x.inPhieu, 2)}</td>
                      <td className="r">{num(x.inTra, 2)}</td>
                      <td className="r">{num(x.inCan, 2)}</td>
                    </>
                  )}
                  <td className="r fp-amber">-{num(x.outQty, 2)}</td>
                  {extra && (
                    <>
                      <td className="r">{num(x.outBan, 2)}</td>
                      <td className="r">{num(x.outTieuHao, 2)}</td>
                      <td className="r">{num(x.outPhieu, 2)}</td>
                      <td className="r">{num(x.outCan, 2)}</td>
                    </>
                  )}
                  <td className={clsx('r b', x.ending < 0 && 'co-bad')}>
                    {num(x.ending, 2)}
                  </td>
                  <td className="r">{money(x.price)}</td>
                  <td className="r b">{money(x.value)}</td>
                  <td className="r">
                    {x.daysNoOut === null ? '—' : `${x.daysNoOut} ngày`}
                  </td>
                  <td>
                    <Status s={x.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="iv-pager">
          <span>{num(rows.length)} sản phẩm</span>
          <span>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              aria-label="Trang trước"
            >
              <i className="fa-regular fa-chevron-left" aria-hidden="true"></i>
            </button>
            <b>
              Trang {page} / {pages}
            </b>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              disabled={page >= pages}
              onClick={() => setPage(p => p + 1)}
              aria-label="Trang sau"
            >
              <i className="fa-regular fa-chevron-right" aria-hidden="true"></i>
            </button>
          </span>
        </div>
      </Card>

      <div className="iv-g23">
        <Card info={INFO.sp_groups} title="Tồn theo phân nhóm" bodyClass="p-0">
          <div className="co-table-wrap iv-wrap">
            <table className="co-table iv-sticky">
              <thead>
                <tr>
                  <th>Phân nhóm</th>
                  <th className="r">Mã còn tồn</th>
                  <th className="r">Giá trị tồn</th>
                  <th className="r">Vòng quay</th>
                  <th className="r">Tỷ trọng</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(g => (
                  <tr key={g.id}>
                    <td className="b">{g.name}</td>
                    <td className="r">{g.skus}</td>
                    <td className="r">{short(g.val)}</td>
                    <td className="r co-good b">{num(g.turn, 1)}x</td>
                    <td className="r">{pct(g.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="co-note m-3">
            Vòng quay = Giá vốn hàng bán (quy năm) / Giá trị tồn.
          </p>
        </Card>
        <Card
          info={INFO.sp_by_stock}
          title="Tồn theo cơ sở (top 25 sản phẩm)"
          bodyClass="p-0"
          action={
            <Seg
              label="Hiển thị"
              value={mode}
              onChange={setMode}
              items={[
                ['qty', 'Số lượng'],
                ['value', 'Giá trị']
              ]}
            />
          }
        >
          {!matrix.rows.length ? (
            <div className="co-empty">Không có dữ liệu.</div>
          ) : (
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    {matrix.stocks.map(s => (
                      <th key={s} className="r">
                        {stockName(s)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map(({ x, q: qs }) => (
                    <tr key={x.id}>
                      <td className="iv-ellipsis" title={x.name}>
                        {x.name}
                      </td>
                      {matrix.stocks.map(s => {
                        const v = qs.get(s) || 0
                        return (
                          <td key={s} className={clsx('r', v < 0 && 'co-bad')}>
                            {!v
                              ? '-'
                              : mode === 'value'
                              ? short(v * x.price)
                              : num(v, 2)}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ============ 3. Xuất nhập & biến động ============ */
const KINDS = [['', 'Tất cả loại phiếu'], ...Object.entries(KIND_LABEL)]
export function TabMovements({ ctx }) {
  const { k, sk, trend, params, stockName } = ctx
  const [kind, setKind] = useState('')
  const docs = useInv('tq-chung-tu', params ? { ...params, Kind: kind } : null)
  const t = trend.data || []
  const wf = useMemo(() => {
    const steps = [
      ['Nhập thực tế', k.inPhieuVal, 'in'],
      ['Nhập trả hàng', k.inTraVal, 'in'],
      ['Nhập cân kho', k.inCanVal, 'in'],
      ['Bán', -k.outBanVal, 'out'],
      ['Tiêu hao', -k.outTieuHaoVal, 'out'],
      ['Xuất thực tế', -k.outPhieuVal, 'out'],
      ['Xuất cân kho', -k.outCanVal, 'out']
    ].filter(x => Math.abs(x[1]) > 0)
    let run = k.openingVal
    const out = [
      { name: 'Tồn đầu kỳ', from: 0, to: run, val: run, type: 'total' }
    ]
    steps.forEach(([name, val, type]) => {
      out.push({ name, from: run, to: run + val, val, type })
      run += val
    })
    out.push({
      name: 'Tồn cuối kỳ',
      from: 0,
      to: k.endingVal,
      val: k.endingVal,
      type: 'total'
    })
    // Cột tồn đầu / cuối không vẽ từ 0 để phần biến động đủ lớn để nhìn
    const lo = Math.min(
      ...out.flatMap(x => (x.type === 'total' ? [x.to] : [x.from, x.to]))
    )
    const hi = Math.max(...out.flatMap(x => [x.from, x.to]))
    const floor = Math.max(0, lo - (hi - lo) * 0.25)
    return out.map(x => (x.type === 'total' ? { ...x, from: floor } : x))
  }, [k])
  const wfMin = Math.min(...wf.map(x => Math.min(x.from, x.to)))
  const ds = docs.data
  const list = ds ? ds[0] || [] : []
  const byKind = ds ? ds[1] || [] : []
  return (
    <div className="co-stack">
      <section>
        <h3 className="iv-rowtitle tone-indigo">Xuất – nhập – tồn trong kỳ</h3>
        <div className="co-grid4">
          <Kpi
            k="opening"
            title="Tồn đầu kỳ"
            value={short(k.openingVal)}
            icon="fa-box-archive"
          />
          <Kpi
            k="in_val"
            title="Nhập trong kỳ (tổng)"
            value={short(k.inVal)}
            icon="fa-arrow-down-to-bracket"
            tone="green"
          />
          <Kpi
            k="out_val"
            title="Xuất trong kỳ (tổng)"
            value={short(k.outVal)}
            icon="fa-arrow-up-from-bracket"
            tone="amber"
          />
          <Kpi
            title="Tồn cuối kỳ"
            info="Tồn cuối = Tồn đầu + Nhập − Xuất (giá trị theo giá nhập, gồm cả mã tồn âm)."
            value={short(k.endingVal)}
            icon="fa-boxes-stacked"
            tone="indigo"
          />
        </div>
      </section>
      <section>
        <h3 className="iv-rowtitle tone-green">Nhập trong kỳ</h3>
        <div className="co-grid4">
          <Kpi
            title="Nhập thực tế"
            info="Nhập theo phiếu nhập: nhập thường, nhận chuyển kho, quy đổi SP → NVL."
            value={short(k.inPhieuVal)}
            sub={`Thường ${short(k.inMuaVal)} · Nhận chuyển ${short(
              k.inNhanVal
            )} · Quy đổi ${short(k.inNVLVal)}`}
            icon="fa-truck-ramp-box"
            tone="green"
          />
          <Kpi
            k="in_tra"
            title="Nhập trả hàng"
            value={short(k.inTraVal)}
            sub="Khách trả lại hàng"
            icon="fa-rotate-left"
            tone="teal"
          />
          <Kpi
            k="in_can"
            title="Nhập cân kho"
            value={short(k.inCanVal)}
            sub="Phiếu CK tăng"
            icon="fa-sliders"
            tone="sky"
          />
          <Kpi
            k="transit"
            title="Hàng đang vận chuyển"
            value={short(sk.transit.reduce((a, x) => a + x.value, 0))}
            sub={`${sk.transit.length} phiếu chuyển chưa nhận`}
            icon="fa-truck"
            tone="slate"
          />
        </div>
      </section>
      <section>
        <h3 className="iv-rowtitle tone-amber">Xuất trong kỳ</h3>
        <div className="co-grid4">
          <Kpi
            k="out_ban"
            title="Bán"
            value={short(k.outBanVal)}
            sub="Theo giá nhập"
            icon="fa-cart-shopping"
            tone="sky"
          />
          <Kpi
            k="out_use"
            title="Tiêu hao"
            value={short(k.outTieuHaoVal)}
            sub="Xuất cho buổi dịch vụ"
            icon="fa-flask"
            tone="violet"
          />
          <Kpi
            title="Xuất thực tế"
            info="Xuất theo phiếu xuất: chuyển kho đi, xuất làm NVL, xuất khác (hủy, tặng, trả NCC…)."
            value={short(k.outPhieuVal)}
            sub={`Chuyển đi ${short(k.outChuyenVal)} · Làm NVL ${short(
              k.outNVLVal
            )} · Khác ${short(k.outKhacVal)}`}
            icon="fa-file-export"
            tone="amber"
          />
          <Kpi
            k="out_can"
            title="Xuất cân kho"
            value={short(k.outCanVal)}
            sub="Phiếu CK giảm"
            icon="fa-sliders"
            tone="rose"
          />
        </div>
      </section>
      <div className="co-grid2">
        <Card title="Biến động giá trị tồn (Waterfall)" info={INFO.waterfall}>
          <div className="co-chart" style={{ height: 320 }}>
            <Bar
              plugins={[finiteTicks]}
              data={{
                labels: wf.map(x => x.name),
                datasets: [
                  {
                    label: 'Giá trị',
                    data: wf.map(x => [
                      tr(Math.min(x.from, x.to)),
                      tr(Math.max(x.from, x.to))
                    ]),
                    backgroundColor: wf.map(x =>
                      x.type === 'total'
                        ? '#4f46e5'
                        : x.type === 'in'
                        ? '#10b981'
                        : '#f43f5e'
                    ),
                    borderRadius: 4,
                    borderSkipped: false,
                    maxBarThickness: 32
                  }
                ]
              }}
              options={{
                animation: false,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      label: c => {
                        const x = wf[c.dataIndex]
                        return ` ${
                          x.type !== 'total' && x.val > 0 ? '+' : ''
                        }${money(x.val)}`
                      }
                    }
                  }
                },
                scales: {
                  x: {
                    ...xAxis,
                    ticks: {
                      ...xAxis.ticks,
                      font: { size: 10 },
                      maxRotation: 50
                    }
                  },
                  y: {
                    ...yAxis,
                    min: tr(wfMin),
                    ticks: { ...yAxis.ticks, callback: trTick }
                  }
                }
              }}
            />
          </div>
        </Card>
        <Card title="Nhập – Xuất theo tháng (triệu đ)" info={INFO.trend_12m}>
          <Loading st={trend}>
            <Combo
              height={320}
              labels={t.map(x => x.label)}
              sets={[
                {
                  label: 'Giá trị nhập',
                  data: t.map(x => tr(x.inVal)),
                  color: '#10b981'
                },
                {
                  label: 'Giá trị xuất',
                  data: t.map(x => tr(x.outVal)),
                  color: '#f59e0b'
                }
              ]}
              y={{ ticks: { ...yAxis.ticks, callback: trTick } }}
              tip={{
                label: c => ` ${c.dataset.label}: ${num(c.raw, 1)} triệu đ`
              }}
            />
          </Loading>
        </Card>
      </div>

      <div className="co-grid2">
        <Card
          info={INFO.out_tags}
          title="Xuất khác theo phân loại phiếu"
          bodyClass="p-0"
        >
          {!sk.tags.length ? (
            <div className="co-empty">Không có phiếu xuất khác trong kỳ.</div>
          ) : (
            <div className="co-table-wrap">
              <table className="co-table">
                <thead>
                  <tr>
                    <th>Phân loại</th>
                    <th className="r">Số phiếu</th>
                    <th className="r">Số lượng</th>
                    <th className="r">Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {sk.tags.map(x => (
                    <tr key={x.tag}>
                      <td className="b">{x.tag}</td>
                      <td className="r">{num(x.docs)}</td>
                      <td className="r">{num(x.qty, 2)}</td>
                      <td className="r b">{money(x.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title="Hàng đang vận chuyển" info={INFO.transit} bodyClass="p-0">
          {!sk.transit.length ? (
            <div className="co-empty">Không có phiếu chuyển kho chờ nhận.</div>
          ) : (
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th>Phiếu</th>
                    <th>Từ → Đến</th>
                    <th className="r">Số lượng</th>
                    <th className="r">Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {sk.transit.map(x => (
                    <tr
                      key={x.id}
                      {...clickRow(() => ctx.openDoc(x.id, x.code))}
                    >
                      <td>
                        <Name a={x.code} b={fmtDateTime(x.date)} />
                      </td>
                      <td>
                        {stockName(x.from)} → {stockName(x.to)}
                      </td>
                      <td className="r">{num(x.qty, 2)}</td>
                      <td className="r b">{money(x.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card
        info={INFO.docs}
        title="Phiếu nhập – xuất trong kỳ"
        bodyClass="p-0"
        action={
          <select
            className="form-select form-select-sm iv-select"
            aria-label="Loại phiếu"
            value={kind}
            onChange={e => setKind(e.target.value)}
          >
            {KINDS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
        }
      >
        <Loading st={docs}>
          <div className="iv-kinds">
            {byKind.map(x => (
              <span key={`${x.Type}-${x.Kind}`}>
                {x.Type === 'N' ? 'Nhập' : 'Xuất'} ·{' '}
                {KIND_LABEL[x.Kind] || x.Kind}: <b>{num(x.Docs)}</b> phiếu ·{' '}
                {short(x.CostValue)}
              </span>
            ))}
          </div>
          {!list.length ? (
            <div className="co-empty">Không có phiếu.</div>
          ) : (
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th>Mã phiếu / Ngày</th>
                    <th>Loại</th>
                    <th>Cơ sở</th>
                    <th>Phân loại</th>
                    <th className="r">Dòng</th>
                    <th className="r">Số lượng</th>
                    <th className="r">Tổng phiếu</th>
                    <th className="r">Giá trị (giá nhập)</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(x => (
                    <tr
                      key={x.ID}
                      {...clickRow(() => ctx.openDoc(x.ID, x.Code))}
                    >
                      <td>
                        <Name a={x.Code} b={fmtDateTime(x.CreateDate)} />
                      </td>
                      <td>
                        <Tag tone={x.Type === 'N' ? 'green' : 'amber'}>
                          {x.Type === 'N' ? 'Nhập' : 'Xuất'}
                        </Tag>{' '}
                        {KIND_LABEL[x.Kind] || x.Kind}
                      </td>
                      <td>
                        {stockName(x.StockID)}
                        {x.Target > 0 && (
                          <small className="iv-sub">
                            → {stockName(x.Target)}{' '}
                            {x.TargetCreated ? '(đã nhận)' : '(chờ nhận)'}
                          </small>
                        )}
                      </td>
                      <td className="co-muted">{x.Tags || '—'}</td>
                      <td className="r">{num(x.Lines)}</td>
                      <td className="r">{num(x.Qty, 2)}</td>
                      <td className="r">{money(x.Total)}</td>
                      <td className="r b">{money(x.CostValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="co-note m-3">
            Hiển thị tối đa 1.000 phiếu mới nhất. Bấm một phiếu để xem chi tiết.
          </p>
        </Loading>
      </Card>
    </div>
  )
}

/* ============ 4. NVL & tiêu hao ============ */
const MAT_VIEWS = [
  ['stock', 'Tồn NVL'],
  ['item', 'Định mức vs thực tế theo NVL'],
  ['service', 'Theo dịch vụ'],
  ['staff', 'Theo KTV'],
  ['logs', 'Chi tiết từng buổi']
]
export function TabMaterials({ ctx }) {
  const { items, k, usage, stockName } = ctx
  const m = useMemo(() => items.filter(x => x.isNVL), [items])
  const u = usage.data
  const [view, setView] = useState('stock')
  const diff = u ? u.actVal - u.stdVal : 0
  const uItems = u ? u.items.filter(x => ctx.itemOk(x.id)) : []
  const topUse = [...uItems]
    .sort((a, b) => b.act * b.price - a.act * a.price)
    .slice(0, 10)
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <Kpi
          k="nvl_inv"
          title="Giá trị tồn NVL"
          value={short(k.nvlVal)}
          sub={`${num(k.nvlCount)} mã còn tồn`}
          icon="fa-flask"
        />
        <Kpi
          k="nvl_in"
          title="NVL nhập trong kỳ"
          value={short(m.reduce((a, x) => a + x.inQty * x.price, 0))}
          sub={`Từ SP chuyển sang: ${short(
            m.reduce((a, x) => a + x.inNVL * x.price, 0)
          )}`}
          icon="fa-arrow-down-to-bracket"
          tone="green"
        />
        <Kpi
          k="usage"
          title="Tiêu hao theo định mức"
          value={u ? short(u.stdVal) : '…'}
          sub="Buổi × định mức"
          icon="fa-file-lines"
          tone="slate"
        />
        <Kpi
          k="use_act"
          title="Tiêu hao thực tế"
          value={u ? short(u.actVal) : '…'}
          sub="Xuất cho buổi dịch vụ"
          icon="fa-chart-line"
          tone="violet"
        />
        <Kpi
          k="use_diff"
          title="Chênh lệch tiêu hao"
          value={u ? `${diff >= 0 ? '+' : ''}${short(diff)}` : '…'}
          sub={
            u && u.stdVal
              ? `${diff >= 0 ? '+' : ''}${pct(
                  (diff / u.stdVal) * 100
                )} so với định mức`
              : ''
          }
          icon="fa-triangle-exclamation"
          tone="rose"
        />
        <Kpi
          k="use_per_session"
          title="Chi phí NVL / buổi"
          value={u && u.sessions ? money(u.actVal / u.sessions) : '…'}
          sub={u ? `${num(u.sessions)} buổi đã làm` : ''}
          icon="fa-chart-column"
          tone="amber"
        />
        <Kpi
          k="use_over"
          title="Buổi vượt định mức"
          value={u ? num(u.over) : '…'}
          suffix=" buổi"
          icon="fa-shield-exclamation"
          tone="rose"
        />
        <Kpi
          k="use_nobom"
          title="Buổi chưa có định mức"
          value={u ? num(u.noBom) : '…'}
          suffix=" buổi"
          sub="Không so sánh được"
          icon="fa-circle-question"
          tone="amber"
        />
        <Kpi
          k="nvl_turn"
          title="Vòng quay NVL"
          value={num(k.nvlTurn, 1)}
          suffix=" vòng/năm"
          sub={k.nvlTurn ? `≈ ${num(365 / k.nvlTurn)} ngày dùng hết` : ''}
          icon="fa-rotate"
          tone="teal"
        />
        <Kpi
          k="nvl_neg"
          title="NVL tồn âm"
          value={num(m.filter(x => x.ending < 0).length)}
          suffix=" mã"
          sub="Cần kiểm kê"
          icon="fa-circle-exclamation"
          tone="rose"
        />
      </div>

      <Seg
        label="Phân tích NVL"
        items={MAT_VIEWS}
        value={view}
        onChange={setView}
      />

      {view === 'stock' && (
        <Card
          info={INFO.nvl_stock}
          title="Tồn kho nguyên vật liệu"
          bodyClass="p-0"
        >
          <div className="co-table-wrap iv-wrap">
            <table className="co-table iv-sticky">
              <thead>
                <tr>
                  <th>Mã / Tên NVL</th>
                  <th className="r">Tồn đầu</th>
                  <th className="r">Nhập</th>
                  <th className="r">Tiêu hao DV</th>
                  <th className="r">Xuất khác</th>
                  <th className="r">Tồn cuối</th>
                  <th className="r">Giá nhập</th>
                  <th className="r">Giá trị tồn</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {[...m]
                  .sort((a, b) => b.value - a.value)
                  .map(x => (
                    <tr key={x.id} {...clickRow(() => ctx.openItem(x))}>
                      <td>
                        <Name a={x.name} b={`${x.code} • ${x.unit}`} />
                      </td>
                      <td className="r">{num(x.opening, 2)}</td>
                      <td className="r co-good">+{num(x.inQty, 2)}</td>
                      <td className="r">{num(x.outTieuHao, 2)}</td>
                      <td className="r">{num(x.outQty - x.outTieuHao, 2)}</td>
                      <td className={clsx('r b', x.ending < 0 && 'co-bad')}>
                        {num(x.ending, 2)}
                      </td>
                      <td className="r">{money(x.price)}</td>
                      <td className="r b">{money(x.value)}</td>
                      <td>
                        <Status s={x.status} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {view !== 'stock' && (
        <Loading st={usage}>
          {u && view === 'item' && (
            <>
              <Card
                title="Định mức vs thực tế theo NVL"
                info={INFO.usage}
                bodyClass="p-0"
              >
                <div className="co-table-wrap iv-wrap">
                  <table className="co-table iv-sticky">
                    <thead>
                      <tr>
                        <th>Nguyên vật liệu</th>
                        <th className="r">Định mức</th>
                        <th className="r">Thực tế</th>
                        <th className="r">Chênh lệch</th>
                        <th className="r">Giá trị thực tế</th>
                        <th className="r">Chênh lệch (đ)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {uItems.map(x => {
                        const d = x.act - x.std
                        const p = x.std ? (d / x.std) * 100 : null
                        return (
                          <tr key={x.id}>
                            <td>
                              <Name a={x.name} b={`${x.code} • ${x.unit}`} />
                            </td>
                            <td className="r">{num(x.std, 2)}</td>
                            <td className="r">{num(x.act, 2)}</td>
                            <td
                              className={clsx(
                                'r',
                                d > 0.0001
                                  ? 'co-bad b'
                                  : d < -0.0001 && 'co-good'
                              )}
                            >
                              {d > 0 ? '+' : ''}
                              {num(d, 2)} {p !== null && `(${pct(p)})`}
                            </td>
                            <td className="r b">{money(x.act * x.price)}</td>
                            <td className={clsx('r', d > 0 && 'co-bad')}>
                              {money(d * x.price)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
              <Card
                info={INFO.use_top}
                title="Top 10 NVL tiêu hao nhiều nhất — định mức vs thực tế (triệu đ)"
              >
                <HBars
                  height={340}
                  labels={topUse.map(x => x.name)}
                  sets={[
                    {
                      label: 'Định mức',
                      data: topUse.map(x => tr(x.std * x.price)),
                      color: '#94a3b8'
                    },
                    {
                      label: 'Thực tế',
                      data: topUse.map(x => tr(x.act * x.price)),
                      color: '#6366f1'
                    }
                  ]}
                />
              </Card>
            </>
          )}
          {u && view === 'service' && (
            <Card
              info={INFO.use_service}
              title="Tiêu hao theo dịch vụ"
              bodyClass="p-0"
            >
              <div className="co-table-wrap iv-wrap">
                <table className="co-table iv-sticky">
                  <thead>
                    <tr>
                      <th>Dịch vụ</th>
                      <th className="r">Buổi</th>
                      <th className="r">Chưa định mức</th>
                      <th className="r">Định mức</th>
                      <th className="r">Thực tế</th>
                      <th className="r">Chênh lệch</th>
                      <th className="r">Thực tế / buổi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.services.map(x => {
                      const d = x.actVal - x.stdVal
                      return (
                        <tr key={x.id}>
                          <td className="b">{x.name}</td>
                          <td className="r">{num(x.sessions)}</td>
                          <td className={clsx('r', x.noBom > 0 && 'fp-amber')}>
                            {x.noBom || '-'}
                          </td>
                          <td className="r">{money(x.stdVal)}</td>
                          <td className="r b">{money(x.actVal)}</td>
                          <td
                            className={clsx(
                              'r',
                              d > 0 ? 'co-bad b' : d < 0 && 'co-good'
                            )}
                          >
                            {d > 0 ? '+' : ''}
                            {money(d)}
                          </td>
                          <td className="r">
                            {money(x.sessions ? x.actVal / x.sessions : 0)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
          {u && view === 'staff' && (
            <Card
              info={INFO.use_staff}
              title="Tiêu hao theo kỹ thuật viên"
              bodyClass="p-0"
            >
              <p className="iv-callout tone-amber m-3">
                <i className="fa-regular fa-circle-info" aria-hidden="true"></i>
                <span>
                  Buổi nhiều KTV chia đều cho từng người. Chỉ tính buổi có định
                  mức. Chênh lệch dùng để rà soát, chưa kết luận thất thoát.
                </span>
              </p>
              <div className="co-table-wrap iv-wrap">
                <table className="co-table iv-sticky">
                  <thead>
                    <tr>
                      <th>Kỹ thuật viên</th>
                      <th>Cơ sở</th>
                      <th className="r">Buổi</th>
                      <th className="r">Định mức</th>
                      <th className="r">Thực tế</th>
                      <th className="r">Chênh lệch</th>
                      <th className="r">Tỷ lệ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.staff.map(x => {
                      const d = x.actVal - x.stdVal
                      const p = x.stdVal ? (d / x.stdVal) * 100 : 0
                      return (
                        <tr key={x.id}>
                          <td className="b">{x.name}</td>
                          <td className="co-muted">{stockName(x.stock)}</td>
                          <td className="r">{num(x.sessions, 1)}</td>
                          <td className="r">{money(x.stdVal)}</td>
                          <td className="r b">{money(x.actVal)}</td>
                          <td
                            className={clsx(
                              'r',
                              d > 0 ? 'co-bad b' : d < 0 && 'co-good'
                            )}
                          >
                            {d > 0 ? '+' : ''}
                            {money(d)}
                          </td>
                          <td className="r">
                            <Tag
                              tone={p > 8 ? 'rose' : p > 3 ? 'amber' : 'green'}
                            >
                              {p > 0 ? '+' : ''}
                              {pct(p)}
                            </Tag>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
          {u && view === 'logs' && (
            <Card
              info={INFO.use_logs}
              title="Chi tiết từng buổi × NVL (500 dòng mới nhất)"
              bodyClass="p-0"
            >
              <div className="co-table-wrap iv-wrap">
                <table className="co-table iv-sticky">
                  <thead>
                    <tr>
                      <th>Buổi / Ngày</th>
                      <th>Khách hàng</th>
                      <th>Dịch vụ / KTV</th>
                      <th>Nguyên vật liệu</th>
                      <th className="r">Định mức</th>
                      <th className="r">Thực tế</th>
                      <th className="r">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.logs.map(l => (
                      <tr key={l.key}>
                        <td>
                          <Name
                            a={`#${l.osId}`}
                            b={`${fmtDateTime(l.date)} • ${stockName(l.stock)}`}
                          />
                        </td>
                        <td>{l.member || '—'}</td>
                        <td>
                          <Name a={l.service} b={l.staff} />
                        </td>
                        <td>{l.material}</td>
                        <td className="r">
                          {num(l.std, 2)} {l.unit}
                        </td>
                        <td
                          className={clsx(
                            'r b',
                            l.act > l.std
                              ? 'co-bad'
                              : l.act < l.std && 'co-good'
                          )}
                        >
                          {num(l.act, 2)} {l.unit}
                        </td>
                        <td className="r">{money(l.act * l.price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </Loading>
      )}
    </div>
  )
}

/* ============ 5. Dự báo nhu cầu NVL ============ */
const FC_SORTS = [
  ['buy', 'Giá trị cần nhập cao nhất'],
  ['short', 'Số lượng thiếu nhiều nhất'],
  ['rate', 'Tỷ lệ đáp ứng thấp nhất']
]
export function TabForecast({ ctx }) {
  const { fc, stockName } = ctx
  const f = fc.data
  const [sort, setSort] = useState('buy')
  const [picked, setPicked] = useState(null)
  const buyable = useMemo(
    () =>
      f
        ? f.materials
            .filter(m => m.shortage > 0)
            .sort((a, b) => b.buyVal - a.buyVal)
        : [],
    [f]
  )
  if (!f) return <Loading st={fc} />
  const sel = picked || buyable.map(m => m.id)
  const t = f.totals
  const rows = [...f.materials].sort((a, b) =>
    sort === 'buy'
      ? b.buyVal - a.buyVal
      : sort === 'short'
      ? b.shortage - a.shortage
      : a.rate - b.rate
  )
  const chart = [...f.materials]
    .sort((a, b) => b.demandVal - a.demandVal)
    .slice(0, 8)
  const selBudget = buyable
    .filter(m => sel.includes(m.id))
    .reduce((a, m) => a + m.buyVal, 0)
  return (
    <div className="co-stack">
      <p className="co-note mb-0">
        <i className="fa-regular fa-circle-info" aria-hidden="true"></i> Tính
        tại thời điểm hiện tại cho các buổi đã bán chưa làm (còn hạn), không phụ
        thuộc kỳ báo cáo.
      </p>
      <div className="co-grid4">
        <Kpi
          k="fc_customers"
          title="Khách còn buổi chưa làm"
          value={num(f.customers)}
          suffix=" khách"
          icon="fa-users"
        />
        <Kpi
          k="fc_sessions"
          title="Buổi cần phục vụ"
          value={num(f.sessions)}
          suffix=" buổi"
          sub={
            f.noBom
              ? `${num(f.noBom)} buổi chưa có định mức`
              : 'Đều có định mức'
          }
          icon="fa-calendar"
          tone="sky"
        />
        <Kpi
          k="fc_enough"
          title="Mã NVL đủ / thiếu"
          value={`${t.enough} / ${t.short}`}
          sub={`Tổng ${t.required} mã cần dùng`}
          icon="fa-box-check"
          tone="amber"
        />
        <Kpi
          k="future_demand"
          title="Tổng nhu cầu NVL"
          value={short(t.demandVal)}
          icon="fa-flask"
        />
        <Kpi
          k="fc_covered"
          title="Tồn hiện tại đáp ứng được"
          value={short(t.coveredVal)}
          sub={`Gồm quy đổi từ SP: ${short(t.convVal)} (${t.convCount} mã)`}
          icon="fa-circle-check"
          tone="green"
        />
        <Kpi
          k="purchase_need"
          title="Cần nhập bổ sung"
          value={short(t.buyVal)}
          sub="Sau khi điều chuyển nội bộ"
          icon="fa-cart-shopping"
          tone="rose"
        />
        <Kpi
          k="fc_branch"
          title="Nếu không điều chuyển"
          value={short(t.branchBuyVal)}
          sub="Mỗi cơ sở tự nhập phần thiếu"
          icon="fa-store"
          tone="slate"
        />
        <Kpi
          k="transfers"
          title="Tiết kiệm nhờ điều chuyển"
          value={short(t.transferVal)}
          sub={`${f.transfers.length} đề xuất chuyển`}
          icon="fa-arrow-right-arrow-left"
          tone="green"
        />
      </div>

      <Card
        title="Nhu cầu NVL & khả năng đáp ứng"
        info={INFO.forecast_table}
        bodyClass="p-0"
        action={
          <select
            className="form-select form-select-sm iv-select"
            aria-label="Sắp xếp"
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            {FC_SORTS.map(([id, l]) => (
              <option key={id} value={id}>
                Sắp xếp: {l}
              </option>
            ))}
          </select>
        }
      >
        <div className="co-table-wrap iv-wrap">
          <table className="co-table iv-sticky">
            <thead>
              <tr>
                <th>Nguyên vật liệu</th>
                <th className="r">Nhu cầu</th>
                <th className="r">Tồn NVL</th>
                <th className="r">Quy đổi từ SP</th>
                <th className="r">Thiếu</th>
                <th className="r">Giá trị cần nhập</th>
                <th>Tỷ lệ đáp ứng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => (
                <tr key={m.id}>
                  <td>
                    <Name
                      a={m.name}
                      b={`${m.code || ''} • ${m.services} dịch vụ dùng${
                        m.sources.length
                          ? ` • Quy đổi từ: ${m.sources
                              .map(
                                c =>
                                  `${c.title} (1 ${c.unit} = ${num(c.qty)} ${
                                    m.unit
                                  })`
                              )
                              .join('; ')}`
                          : ''
                      }`}
                    />
                  </td>
                  <td className="r b">
                    {num(m.demand, 2)} {m.unit}
                  </td>
                  <td className={clsx('r', m.stock < 0 ? 'co-bad' : 'co-good')}>
                    {num(m.stock, 2)}
                  </td>
                  <td className="r">
                    {m.conv > 0 ? (
                      <>
                        {num(m.conv, 2)}
                        {m.needConv > 0 && (
                          <small className="iv-sub">
                            Cần dùng {num(m.needConv, 2)}
                          </small>
                        )}
                      </>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="r co-bad b">
                    {m.shortage > 0 ? num(m.shortage, 2) : '-'}
                  </td>
                  <td className="r b">
                    {m.buyVal > 0 ? money(m.buyVal) : '-'}
                  </td>
                  <td>
                    <div className="iv-meter">
                      <b>{pct(Math.min(m.rate, 999), 0)}</b>
                      <span className="iv-track">
                        <span
                          className={`tone-${
                            m.rate >= 100
                              ? 'green'
                              : m.rate >= 65
                              ? 'amber'
                              : 'rose'
                          }`}
                          style={{ width: `${Math.min(100, m.rate)}%` }}
                        ></span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <Status s={m.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="co-grid2">
        <Card info={INFO.fc_chart} title="Nhu cầu vs đáp ứng (triệu đ, top 8)">
          <HBars
            height={330}
            labels={chart.map(m => m.name)}
            sets={[
              {
                label: 'Nhu cầu',
                data: chart.map(m => tr(m.demandVal)),
                color: '#6366f1'
              },
              {
                label: 'Tồn đáp ứng',
                data: chart.map(m => tr(m.coveredVal)),
                color: '#10b981'
              },
              {
                label: 'Cần nhập',
                data: chart.map(m => tr(m.buyVal)),
                color: '#f43f5e'
              }
            ]}
          />
        </Card>
        <Card
          info={INFO.fc_services}
          title="Buổi chưa làm theo dịch vụ"
          bodyClass="p-0"
        >
          <div className="co-table-wrap iv-wrap">
            <table className="co-table iv-sticky">
              <thead>
                <tr>
                  <th>Dịch vụ (định mức áp dụng)</th>
                  <th className="r">Buổi</th>
                  <th className="r">Khách</th>
                  <th className="r">NVL / buổi</th>
                  <th className="r">Tổng NVL</th>
                </tr>
              </thead>
              <tbody>
                {f.services.map(s => (
                  <tr
                    key={s.id}
                    {...clickRow(() =>
                      ctx.open({
                        type: 'svc',
                        title: s.name,
                        subtitle: `${num(s.sessions)} buổi chưa làm · ${num(
                          s.customers
                        )} khách`,
                        data: s
                      })
                    )}
                  >
                    <td>
                      <Name a={s.name} b={s.hasBom ? '' : 'Chưa có định mức'} />
                    </td>
                    <td className="r b">{num(s.sessions)}</td>
                    <td className="r">{num(s.customers)}</td>
                    <td className="r">{s.hasBom ? money(s.cost) : '—'}</td>
                    <td className="r b">{s.hasBom ? short(s.total) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card
        title="Đề xuất điều chuyển giữa các cơ sở"
        info={INFO.transfers}
        bodyClass="p-0"
        action={<Tag tone="green">Tiết kiệm: {money(t.transferVal)}</Tag>}
      >
        {!f.transfers.length ? (
          <div className="co-empty">
            Không có cơ sở dư để điều chuyển cho cơ sở thiếu.
          </div>
        ) : (
          <div className="co-table-wrap iv-wrap">
            <table className="co-table iv-sticky">
              <thead>
                <tr>
                  <th>Nguyên vật liệu</th>
                  <th>Từ cơ sở (dư)</th>
                  <th>Đến cơ sở (thiếu)</th>
                  <th className="r">Đề xuất chuyển</th>
                  <th className="r">Giá trị</th>
                </tr>
              </thead>
              <tbody>
                {[...f.transfers]
                  .sort((a, b) => b.value - a.value)
                  .map(x => (
                    <tr key={x.key}>
                      <td className="b">{x.name}</td>
                      <td className="co-good">{stockName(x.from)}</td>
                      <td className="co-bad">{stockName(x.to)}</td>
                      <td className="r b">
                        {num(x.qty, 2)} {x.unit}
                      </td>
                      <td className="r">{money(x.value)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        info={INFO.fc_buy}
        title="Đề xuất mua NVL"
        bodyClass="p-0"
        action={
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={!sel.length}
            onClick={() =>
              csv(
                'De_xuat_mua_NVL.csv',
                [
                  'Mã',
                  'Tên NVL',
                  'ĐVT',
                  'SL cần mua',
                  'Giá nhập',
                  'Thành tiền'
                ],
                buyable
                  .filter(m => sel.includes(m.id))
                  .map(m => [
                    m.code,
                    m.name,
                    m.unit,
                    m.shortage,
                    m.price,
                    Math.round(m.buyVal)
                  ])
              )
            }
          >
            <i className="fa-regular fa-file-excel" aria-hidden="true"></i> Xuất
            danh sách
          </button>
        }
      >
        {!buyable.length ? (
          <div className="co-empty">Không có NVL cần mua thêm.</div>
        ) : (
          <>
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th className="c">
                      <input
                        type="checkbox"
                        aria-label="Chọn tất cả"
                        checked={buyable.every(m => sel.includes(m.id))}
                        onChange={e =>
                          setPicked(
                            e.target.checked ? buyable.map(m => m.id) : []
                          )
                        }
                      />
                    </th>
                    <th>Nguyên vật liệu</th>
                    <th className="r">SL cần mua</th>
                    <th className="r">Giá nhập</th>
                    <th className="r">Thành tiền</th>
                    <th>Ưu tiên</th>
                  </tr>
                </thead>
                <tbody>
                  {buyable.map(m => (
                    <tr key={m.id}>
                      <td className="c">
                        <input
                          type="checkbox"
                          aria-label={`Chọn ${m.name}`}
                          checked={sel.includes(m.id)}
                          onChange={() =>
                            setPicked(
                              sel.includes(m.id)
                                ? sel.filter(x => x !== m.id)
                                : [...sel, m.id]
                            )
                          }
                        />
                      </td>
                      <td className="b">{m.name}</td>
                      <td className="r b">
                        {num(m.shortage, 2)} {m.unit}
                      </td>
                      <td className="r">{money(m.price)}</td>
                      <td className="r b">{money(m.buyVal)}</td>
                      <td>
                        <Status s={m.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="iv-pager">
              <span>
                Đã chọn{' '}
                <b>{sel.filter(id => buyable.some(m => m.id === id)).length}</b>{' '}
                mã NVL
              </span>
              <b className="text-primary">Tổng: {money(selBudget)}</b>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

/* ============ 6. Cảnh báo & hiệu quả ============ */
const AGES = [
  ['0–30 ngày', 0, 30, '#10b981'],
  ['31–60 ngày', 31, 60, '#0ea5e9'],
  ['61–90 ngày', 61, 90, '#f59e0b'],
  ['91–180 ngày', 91, 180, '#f97316'],
  ['> 180 ngày', 181, 1e9, '#e11d48']
]
export function TabAlerts({ ctx }) {
  const { items, k } = ctx
  const [metric, setMetric] = useState('consumption')
  const [cutA, setCutA] = useState(80)
  const abc = useMemo(
    () => abcOf(items, metric, cutA, 95),
    [items, metric, cutA]
  )
  const pos = items.filter(x => x.ending > 0)
  const aging = [
    ...AGES.map(([l, a, b, c]) => [
      l,
      pos
        .filter(
          x => x.daysNoOut !== null && x.daysNoOut >= a && x.daysNoOut <= b
        )
        .reduce((s, x) => s + x.value, 0),
      c
    ]),
    [
      'Chưa từng xuất',
      pos.filter(x => x.daysNoOut === null).reduce((s, x) => s + x.value, 0),
      '#64748b'
    ]
  ]
  const slow = pos
    .filter(x => x.daysNoOut === null || x.daysNoOut >= ctx.slowDays)
    .sort((a, b) => b.value - a.value)
  const neg = items.filter(x => x.ending < 0).sort((a, b) => a.value - b.value)
  const below = items.filter(x => x.status === 'Dưới tối thiểu')
  return (
    <div className="co-stack">
      <div className="co-grid4">
        <Kpi
          k="neg"
          title="Mã tồn âm"
          value={num(k.negCount)}
          suffix=" mã"
          sub={`${short(k.negVal)} — cần kiểm kê`}
          icon="fa-triangle-exclamation"
          tone="rose"
        />
        <Kpi
          k="below_min"
          title="Dưới tồn tối thiểu"
          value={num(k.belowMin)}
          suffix=" mã"
          sub="Theo tồn tối thiểu của sản phẩm"
          icon="fa-circle-exclamation"
          tone="amber"
        />
        <Kpi
          k="slow_stock"
          title="Mã hàng tồn lâu"
          value={num(k.slowCount)}
          suffix=" mã"
          sub={`Không xuất ≥ ${ctx.slowDays} ngày`}
          icon="fa-clock"
          tone="violet"
        />
        <Kpi
          k="slow_val"
          title="Giá trị hàng tồn lâu"
          value={short(k.slowVal)}
          sub={`${pct(
            k.totalVal ? (k.slowVal / k.totalVal) * 100 : 0
          )} tổng tồn`}
          icon="fa-sack-dollar"
          tone="indigo"
        />
      </div>

      <div className="co-grid2">
        <Card title="Giá trị tồn theo số ngày không xuất" info={INFO.aging}>
          <div className="co-chart" style={{ height: 280 }}>
            <Bar
              plugins={[finiteTicks]}
              data={{
                labels: aging.map(x => x[0]),
                datasets: [
                  {
                    label: 'Giá trị tồn',
                    data: aging.map(x => tr(x[1])),
                    backgroundColor: aging.map(x => x[2]),
                    borderRadius: 6,
                    maxBarThickness: 42
                  }
                ]
              }}
              options={{
                animation: false,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: { label: c => ` ${num(c.raw, 1)} triệu đ` }
                  }
                },
                scales: {
                  x: xAxis,
                  y: { ...yAxis, ticks: { ...yAxis.ticks, callback: trTick } }
                }
              }}
            />
          </div>
        </Card>
        <Card info={INFO.turnover} title="Vòng quay tồn kho (theo giá nhập)">
          <div className="iv-turn tone-sky">
            <span>Sản phẩm</span>
            <b>{num(k.spTurn, 1)} vòng/năm</b>
            <small>
              = Giá vốn hàng bán (quy năm) / Tồn sản phẩm • Số ngày tồn ≈{' '}
              <b>{k.spTurn ? num(365 / k.spTurn) : '—'} ngày</b>
            </small>
          </div>
          <div className="iv-turn tone-indigo">
            <span>Nguyên vật liệu</span>
            <b>{num(k.nvlTurn, 1)} vòng/năm</b>
            <small>
              = Giá trị tiêu hao (quy năm) / Tồn NVL • Số ngày tồn ≈{' '}
              <b>{k.nvlTurn ? num(365 / k.nvlTurn) : '—'} ngày</b>
            </small>
          </div>
        </Card>
      </div>

      <Card
        info={INFO.slow_list}
        title="Hàng chậm luân chuyển"
        bodyClass="p-0"
        action={
          <label className="iv-inline">
            Không phát sinh xuất từ
            <select
              className="form-select form-select-sm iv-select"
              value={ctx.slowDays}
              onChange={e => ctx.setSlowDays(Number(e.target.value))}
            >
              {[30, 45, 60, 90, 180].map(v => (
                <option key={v} value={v}>
                  ≥ {v} ngày
                </option>
              ))}
            </select>
          </label>
        }
      >
        {!slow.length ? (
          <div className="co-empty">Không có mã nào vượt ngưỡng đang chọn.</div>
        ) : (
          <div className="co-table-wrap iv-wrap">
            <table className="co-table iv-sticky">
              <thead>
                <tr>
                  <th>Mã / Tên hàng</th>
                  <th className="r">Tồn</th>
                  <th className="r">Giá trị tồn</th>
                  <th className="r">Lần xuất gần nhất</th>
                  <th className="r">Không xuất</th>
                </tr>
              </thead>
              <tbody>
                {slow.map(x => (
                  <tr key={x.id} {...clickRow(() => ctx.openItem(x))}>
                    <td>
                      <Name
                        a={x.name}
                        b={`${x.code} • ${x.isNVL ? 'NVL' : 'Sản phẩm'}`}
                      />
                    </td>
                    <td className="r">
                      {num(x.ending, 2)} {x.unit}
                    </td>
                    <td className="r b">{money(x.value)}</td>
                    <td className="r">
                      {x.lastOut ? fmtDate(x.lastOut) : '—'}
                    </td>
                    <td className="r co-bad b">
                      {x.daysNoOut === null
                        ? 'Chưa từng xuất'
                        : `${x.daysNoOut} ngày`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="co-grid2">
        <Card info={INFO.neg_list} title="Mã tồn âm" bodyClass="p-0">
          {!neg.length ? (
            <div className="co-empty">Không có mã tồn âm.</div>
          ) : (
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th>Mã / Tên hàng</th>
                    <th className="r">Tồn</th>
                    <th className="r">Giá trị</th>
                  </tr>
                </thead>
                <tbody>
                  {neg.map(x => (
                    <tr key={x.id} {...clickRow(() => ctx.openItem(x))}>
                      <td>
                        <Name a={x.name} b={x.code} />
                      </td>
                      <td className="r co-bad b">
                        {num(x.ending, 2)} {x.unit}
                      </td>
                      <td className="r">{money(x.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card info={INFO.below_list} title="Dưới tồn tối thiểu" bodyClass="p-0">
          {!below.length ? (
            <div className="co-empty">
              Không có mã dưới tồn tối thiểu (hoặc chưa cài tồn tối thiểu).
            </div>
          ) : (
            <div className="co-table-wrap iv-wrap">
              <table className="co-table iv-sticky">
                <thead>
                  <tr>
                    <th>Mã / Tên hàng</th>
                    <th className="r">Tồn</th>
                    <th className="r">Tối thiểu</th>
                  </tr>
                </thead>
                <tbody>
                  {below.map(x => (
                    <tr key={x.id}>
                      <td>
                        <Name a={x.name} b={x.code} />
                      </td>
                      <td className="r b">{num(x.ending, 2)}</td>
                      <td className="r">{num(x.minQty, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card
        title={`Phân tích ABC (${cutA}% / ${95 - cutA}% / 5%)`}
        info={INFO.abc}
        bodyClass="p-0"
        action={
          <div className="iv-tools">
            <select
              className="form-select form-select-sm iv-select"
              aria-label="Ngưỡng nhóm A"
              value={cutA}
              onChange={e => setCutA(Number(e.target.value))}
            >
              {[70, 80, 85].map(v => (
                <option key={v} value={v}>
                  Nhóm A: {v}%
                </option>
              ))}
            </select>
            <Seg
              label="Tiêu chí ABC"
              value={metric}
              onChange={setMetric}
              items={[
                ['consumption', 'Giá trị xuất dùng'],
                ['stockValue', 'Giá trị tồn']
              ]}
            />
          </div>
        }
      >
        <div className="co-table-wrap iv-wrap">
          <table className="co-table iv-sticky">
            <thead>
              <tr>
                <th>Hàng hóa / NVL</th>
                <th>Loại</th>
                <th className="r">Giá trị</th>
                <th className="r">Tích lũy</th>
                <th className="c">Nhóm</th>
              </tr>
            </thead>
            <tbody>
              {abc.map(a => (
                <tr key={a.id}>
                  <td className="b">{a.name}</td>
                  <td className="co-muted">{a.cat}</td>
                  <td className="r b">{short(a.v)}</td>
                  <td className="r">{pct(a.cumPct)}</td>
                  <td className="c">
                    <Tag
                      tone={
                        a.grade === 'A'
                          ? 'indigo'
                          : a.grade === 'B'
                          ? 'sky'
                          : 'slate'
                      }
                    >
                      Nhóm {a.grade}
                    </Tag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ============ Drawer chi tiết ============ */
function DocBody({ id, stockName }) {
  const [st, setSt] = useState({ data: null, error: '' })
  useEffect(() => {
    let off = false
    fetchInv('tq-chung-tu-ct', { ID: id })
      .then(data => !off && setSt({ data, error: '' }))
      .catch(e => !off && setSt({ data: null, error: e.message }))
    return () => {
      off = true
    }
  }, [id])
  if (st.error) return <div className="co-empty is-error">{st.error}</div>
  if (!st.data) return <Skeleton rows={2} />
  const h = (st.data[0] || [])[0] || {}
  const lines = st.data[1] || []
  return (
    <>
      <div className="fp-dl">
        <Row
          label="Loại"
          value={h.Type === 'N' ? 'Phiếu nhập' : 'Phiếu xuất'}
        />
        <Row label="Ngày" value={fmtDateTime(h.CreateDate)} />
        <Row label="Cơ sở" value={stockName(h.StockID)} />
        {h.Target > 0 && (
          <Row
            label="Chuyển đến"
            value={`${stockName(h.Target)} ${
              h.TargetCreated ? '(đã nhận)' : '(chờ nhận)'
            }`}
          />
        )}
        {h.RelatedID && (
          <Row
            label={h.Type === 'N' ? 'Phiếu xuất gốc' : 'Phiếu nhận'}
            value={`${h.RelatedCode} · ${stockName(h.RelatedStockID)}`}
          />
        )}
        <Row label="Phân loại" value={h.Tags || '—'} />
        <Row label="Tổng phiếu" value={money(h.Total)} cls="text-primary" />
        {h.Discount > 0 && (
          <Row
            label="Giảm giá cả đơn"
            value={
              h.Discount <= 100 ? `${num(h.Discount)}%` : money(h.Discount)
            }
          />
        )}
      </div>
      <h5 className="iv-dh">Dòng hàng ({lines.length})</h5>
      <div className="co-table-wrap">
        <table className="co-table">
          <thead>
            <tr>
              <th>Hàng hóa</th>
              <th className="r">SL</th>
              <th className="r">Giá phiếu</th>
              <th className="r">Giá nhập</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td>
                  <Name a={l.Title} b={`${l.Code} • ${l.Unit || ''}`} />
                </td>
                <td className={clsx('r b', l.Qty < 0 ? 'co-bad' : 'co-good')}>
                  {num(l.Qty, 2)}
                </td>
                <td className="r">{money(l.ImportPrice)}</td>
                <td className="r">{money(l.PriceBase)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function DrawerBody({ item, ctx }) {
  const { type, data: x } = item
  if (type === 'doc') return <DocBody id={x.id} stockName={ctx.stockName} />
  if (type === 'item') {
    const byStock = ctx.sk.stockQty
      .filter(s => s.id === x.id)
      .sort((a, b) => b.qty - a.qty)
    return (
      <>
        <div className="iv-mini">
          <div>
            <span>Tồn cuối kỳ</span>
            <b>
              {num(x.ending, 2)} {x.unit}
            </b>
          </div>
          <div className="tone-indigo">
            <span>Giá trị tồn</span>
            <b>{money(x.value)}</b>
          </div>
          <div>
            <span>Giá nhập</span>
            <b>{money(x.price)}</b>
          </div>
          <div>
            <span>Lần xuất gần nhất</span>
            <b>{x.lastOut ? fmtDate(x.lastOut) : 'Chưa xuất'}</b>
          </div>
        </div>
        <h5 className="iv-dh">Xuất nhập trong kỳ</h5>
        <div className="fp-dl">
          <Row label="Tồn đầu kỳ" value={num(x.opening, 2)} />
          <Row
            label="+ Nhập trong kỳ (tổng)"
            value={num(x.inQty, 2)}
            cls="co-good"
          />
          <Row label="· Nhập thực tế (theo phiếu)" value={num(x.inPhieu, 2)} />
          <Row label="· Nhập trả hàng" value={num(x.inTra, 2)} />
          <Row label="· Nhập cân kho" value={num(x.inCan, 2)} />
          <Row
            label="− Xuất trong kỳ (tổng)"
            value={num(x.outQty, 2)}
            cls="co-bad"
          />
          <Row label="· Bán" value={num(x.outBan, 2)} />
          <Row label="· Tiêu hao" value={num(x.outTieuHao, 2)} />
          <Row label="· Xuất thực tế (theo phiếu)" value={num(x.outPhieu, 2)} />
          <Row label="· Xuất cân kho" value={num(x.outCan, 2)} />
          <Row
            label="Tồn cuối kỳ"
            value={num(x.ending, 2)}
            cls="text-primary"
          />
        </div>
        <h5 className="iv-dh">Tồn theo cơ sở</h5>
        <div className="fp-dl">
          {!byStock.length ? (
            <Row label="Không có cơ sở nào còn tồn" value="—" />
          ) : (
            byStock.map(s => (
              <Row
                key={s.stock}
                label={ctx.stockName(s.stock)}
                value={`${num(s.qty, 2)} ${x.unit} (${short(s.qty * x.price)})`}
                cls={s.qty < 0 ? 'co-bad' : undefined}
              />
            ))
          )}
        </div>
      </>
    )
  }
  if (type === 'svc') {
    const f = ctx.fc.data
    const lines = f?.bom.get(x.id) || []
    return (
      <>
        <div className="fp-dl">
          <Row label="Buổi chưa làm" value={num(x.sessions)} />
          <Row label="Khách" value={num(x.customers)} />
          <Row
            label="Chi phí NVL / buổi"
            value={x.hasBom ? money(x.cost) : 'Chưa có định mức'}
          />
          <Row
            label="Tổng giá trị NVL"
            value={x.hasBom ? money(x.total) : '—'}
            cls="text-primary"
          />
        </div>
        <h5 className="iv-dh">Định mức / buổi</h5>
        <div className="fp-dl">
          {!lines.length ? (
            <Row label="Chưa có định mức" value="—" />
          ) : (
            lines.map(l => {
              const it = f.info.get(l.itemId)
              return (
                <Row
                  key={l.itemId}
                  label={it?.name || `#${l.itemId}`}
                  value={`${num(l.qty, 2)} ${l.unit || it?.unit || ''} × ${num(
                    x.sessions
                  )} = ${num(l.qty * x.sessions, 2)}`}
                />
              )
            })
          )}
        </div>
      </>
    )
  }
  return null
}

export function InvDrawer({ item, onHide, ctx }) {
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
          {item?.subtitle && <small className="iv-dsub">{item.subtitle}</small>}
        </Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        {item && ctx && <DrawerBody item={item} ctx={ctx} />}
      </Offcanvas.Body>
    </Offcanvas>
  )
}
