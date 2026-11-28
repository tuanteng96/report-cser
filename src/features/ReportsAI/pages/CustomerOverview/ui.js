import React, { useEffect, useId, useRef, useState } from 'react'
import clsx from 'clsx'
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  BarController,
  LineController,
  ScatterController
} from 'chart.js'
import { Doughnut } from 'react-chartjs-2'
import { fmtNum, fmtPct } from './query'

ChartJS.register(
  ArcElement,
  BarElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
  BarController,
  LineController,
  ScatterController
)

// Chart.js 3 đôi khi sinh vạch NaN trước khi định dạng trục số
export const finiteTicks = {
  id: 'finiteTicks',
  afterBuildTicks: (_chart, { scale }) => {
    if (scale.type === 'linear')
      scale.ticks = scale.ticks.filter(t => Number.isFinite(t.value))
  }
}

export const PALETTE = [
  '#4f46e5',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#64748b',
  '#ec4899'
]

/* Nút "i": bấm để xem định nghĩa & công thức (Esc / bấm ra ngoài để đóng) */
export function InfoTip({ title, text }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onDown = e =>
      ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = e => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (!text) return null
  return (
    <span className="co-info" ref={ref}>
      <button
        type="button"
        className="co-info-btn"
        aria-label={`Công thức: ${title}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={e => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(o => !o)
        }}
      >
        <i className="fa-solid fa-info" aria-hidden="true"></i>
      </button>
      {open && (
        <span
          className="co-info-pop"
          id={id}
          role="tooltip"
          onClick={e => e.stopPropagation()}
        >
          <span className="co-info-title">{title}</span>
          {typeof text === 'string' ? (
            <span className="co-info-text">{text}</span>
          ) : (
            <>
              {[
                ['Mô tả', text.desc],
                ['Công thức', text.formula, 'is-code'],
                ['Dữ liệu lấy từ', text.source, 'is-code'],
                ['Lưu ý', text.note]
              ]
                .filter(([, v]) => v)
                .map(([label, v, cls]) => (
                  <span key={label} className="co-info-sec">
                    <span className="co-info-label">{label}</span>
                    <span className={clsx('co-info-text', cls)}>{v}</span>
                  </span>
                ))}
            </>
          )}
        </span>
      )}
    </span>
  )
}

/* Bật/tắt nút ⓘ (công thức) trên báo cáo — mặc định ẩn, nhớ lựa chọn theo trình duyệt */
const INFO_KEY = 'rp-show-info'
export function useInfoToggle() {
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(INFO_KEY) === '1'
    } catch (e) {
      return false
    }
  })
  const toggle = () =>
    setShow(v => {
      try {
        localStorage.setItem(INFO_KEY, v ? '0' : '1')
      } catch (e) {}
      return !v
    })
  return [show, toggle]
}

export const InfoToggle = ({ show, onToggle }) => (
  <button
    type="button"
    className={clsx('co-btn co-info-toggle', show && 'on')}
    onClick={onToggle}
    aria-pressed={show}
    aria-label={show ? 'Ẩn giải thích công thức' : 'Hiện giải thích công thức'}
    title={show ? 'Ẩn giải thích công thức' : 'Hiện giải thích công thức'}
  >
    <i className="fa-regular fa-circle-info" aria-hidden="true"></i>
  </button>
)

export const SectionTitle = ({ title, info }) => (
  <h3 className="co-section">
    {title} <InfoTip title={title} text={info} />
  </h3>
)

export function Card({ title, info, action, className, children, bodyClass }) {
  return (
    <section className={clsx('co-card', className)}>
      {(title || action) && (
        <header className="co-card-head">
          <h4>
            {title} <InfoTip title={title} text={info} />
          </h4>
          {action}
        </header>
      )}
      <div className={clsx('co-card-body', bodyClass)}>{children}</div>
    </section>
  )
}

export const Trend = ({ value, invert = false }) => {
  if (value === undefined || value === null || !Number.isFinite(value))
    return null
  const up = value >= 0
  const good = invert ? !up : up
  return (
    <span className={clsx('co-trend', good ? 'is-good' : 'is-bad')}>
      <i
        className={`fa-solid ${
          up ? 'fa-arrow-up-right' : 'fa-arrow-down-right'
        }`}
        aria-hidden="true"
      ></i>
      {fmtPct(Math.abs(value))}
      <span className="sr-only">{up ? ' tăng' : ' giảm'} so với kỳ trước</span>
    </span>
  )
}

/* Ô chỉ số: bấm vào mở danh sách khách (onOpen) */
export function KpiCard({
  title,
  value,
  suffix,
  sub,
  trend,
  invertTrend,
  icon,
  tone = 'indigo',
  info,
  onOpen,
  disabled,
  goText = 'Xem DS',
  goLabel,
  className
}) {
  const clickable = !!onOpen && !disabled
  return (
    <div
      className={clsx(
        'co-kpi',
        `tone-${tone}`,
        className,
        clickable && 'is-click',
        disabled && 'is-off'
      )}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? onOpen : undefined}
      onKeyDown={
        clickable
          ? e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onOpen()
              }
            }
          : undefined
      }
      aria-label={
        clickable ? goLabel || `${title}: xem danh sách khách` : undefined
      }
    >
      <div className="co-kpi-top">
        <span className="co-kpi-icon" aria-hidden="true">
          <i className={`fa-regular ${icon}`}></i>
        </span>
        <Trend value={trend} invert={invertTrend} />
      </div>
      <div className="co-kpi-title">
        <span>{title}</span>
        <InfoTip title={title} text={info} />
      </div>
      <div className="co-kpi-value">
        {value}
        {suffix && <small>{suffix}</small>}
      </div>
      {sub && <div className="co-kpi-sub">{sub}</div>}
      {clickable && (
        <span className="co-kpi-go" aria-hidden="true">
          {goText} <i className="fa-regular fa-chevron-right"></i>
        </span>
      )}
    </div>
  )
}

/* Biểu đồ tròn + chú thích dạng nút (bấm phần nào ra danh sách phần đó) */
export function DonutCard({
  title,
  info,
  data,
  onPick,
  colors = PALETTE,
  height = 200,
  unit = 'khách',
  totalText,
  action
}) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const shown = data.filter(d => d.value > 0)
  return (
    <Card title={title} info={info} action={action} className="co-donut">
      {!total ? (
        <div className="co-empty">Chưa có dữ liệu</div>
      ) : (
        <>
          <div className="co-donut-chart" style={{ height }}>
            <Doughnut
              data={{
                labels: shown.map(d => d.name),
                datasets: [
                  {
                    data: shown.map(d => d.value),
                    backgroundColor: shown.map(
                      (d, i) => colors[data.indexOf(d) % colors.length]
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
                        ` ${c.label}: ${fmtNum(c.raw)} ${unit} (${fmtPct(
                          (c.raw / total) * 100
                        )})`
                    }
                  }
                },
                onClick: (_e, els) => {
                  if (els[0] && onPick) onPick(shown[els[0].index])
                },
                onHover: (e, els) => {
                  if (e.native?.target)
                    e.native.target.style.cursor =
                      els[0] && onPick ? 'pointer' : 'default'
                }
              }}
            />
            <div className="co-donut-total" aria-hidden="true">
              <b>{totalText || fmtNum(total)}</b>
              {!totalText && <span>{unit}</span>}
            </div>
          </div>
          <ul className="co-legend">
            {data.map((d, i) => (
              <li key={d.key || d.name}>
                <button
                  type="button"
                  disabled={!onPick || !d.value}
                  onClick={() => onPick(d)}
                >
                  <span
                    className="dot"
                    style={{ background: colors[i % colors.length] }}
                    aria-hidden="true"
                  ></span>
                  <span className="name">{d.name}</span>
                  <span className="val">{fmtNum(d.value)}</span>
                  <span className="pct">{fmtPct((d.value / total) * 100)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

export const Skeleton = ({ rows = 2 }) => (
  <div className="co-skel" aria-busy="true" aria-label="Đang tải">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="co-skel-row">
        {Array.from({ length: 4 }).map((__, j) => (
          <span key={j}></span>
        ))}
      </div>
    ))}
  </div>
)
