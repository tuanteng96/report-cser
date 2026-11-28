import React, { useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip
} from 'chart.js'
import { Bar, Doughnut, Pie } from 'react-chartjs-2'
import { SERVICE_LINKS } from './ServiceLinks'
import { NavLink } from 'react-router-dom'
import { SUMMARY_MOCK, fmtPct, ranked, sumCount } from './summaryData'
import { saveSheet } from 'src/helpers/excelSheet'
import './ServiceSummary.css'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip)

const hasRouter = () =>
  !process.env.NODE_ENV || process.env.NODE_ENV === 'development'
    ? ''
    : '/admin/?mdl20=R23&act20=index#rp:'

const fmt = v => Number(v || 0).toLocaleString('vi-VN')

const ROUND_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.parsed)}` }
    }
  }
}

const BAR_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { precision: 0 },
      grid: { color: '#eef1f6' }
    },
    x: {
      grid: { display: false },
      ticks: {
        autoSkip: false,
        maxRotation: 45,
        minRotation: 45,
        font: { size: 10 }
      }
    }
  }
}

const LinkIcon = ({ type }) =>
  type === 'img' ? (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  ) : (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
      />
    </svg>
  )

function StatCard({ tone, title, value, children, wide }) {
  return (
    <div className={`ssv-stat ssv-${tone} ${wide ? 'is-wide' : ''}`}>
      <div className="ssv-wave" aria-hidden="true" />
      <div className="ssv-stat-in">
        <div>
          <div className="ssv-stat-title">{title}</div>
          <div className="ssv-stat-val">
            <b>{value}</b>
            <span>dịch vụ</span>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

function TopList({ items, limit = 5 }) {
  return (
    <ul className="ssv-top">
      {items.slice(0, limit).map(x => (
        <li key={`${x.label}-${x._i}`}>
          <span
            className="ssv-dot"
            style={{ background: x.color }}
            aria-hidden="true"
          />
          <span className="ssv-top-name" title={x.label}>
            {x.label}
          </span>
          <b>{fmt(x.count)}</b>
          <span className="ssv-top-pct">({fmtPct(x.pct)})</span>
        </li>
      ))}
    </ul>
  )
}

function ChartCard({
  title,
  children,
  onMore,
  moreText = 'Xem tất cả chi tiết',
  className = ''
}) {
  return (
    <section className={`ssv-card ${className}`}>
      <h3 className="ssv-card-title">{title}</h3>
      {children}
      <div className="ssv-card-foot">
        <button
          type="button"
          className="ssv-more"
          onClick={onMore}
          aria-haspopup="dialog"
        >
          {moreText}
        </button>
      </div>
    </section>
  )
}

const MODAL_CFG = {
  service: {
    title: 'Danh sách dịch vụ',
    totalLabel: 'Tổng dịch vụ',
    file: 'theo-dich-vu'
  },
  employee: {
    title: 'Danh sách nhân viên',
    totalLabel: 'Tổng ca',
    file: 'theo-nhan-vien'
  },
  time: {
    title: 'Danh sách theo khung thời gian',
    totalLabel: 'Tổng số ca',
    file: 'theo-khung-gio'
  }
}

const round2 = v => Math.round((Number(v) || 0) * 100) / 100

// Bảng Excel của từng popup: [tiêu đề cột, ...dòng], dòng cuối là Tổng
export const buildDetailTable = (type, rows) => {
  const raw = sumCount(rows)
  const pct = c => (raw ? round2((c / raw) * 100) : 0)
  // dòng TỔNG làm tròn số nguyên
  const total = Math.round(raw)
  if (type === 'service')
    return [
      ['STT', 'ID DỊCH VỤ', 'TÊN DỊCH VỤ', 'SỐ LƯỢNG', 'TỈ LỆ (%)'],
      ...rows.map((r, i) => [
        i + 1,
        r.id ?? '',
        r.label,
        round2(r.count),
        pct(r.count)
      ]),
      ['', '', 'TỔNG', total, raw ? 100 : 0]
    ]
  if (type === 'employee')
    return [
      ['STT', 'TÊN NHÂN VIÊN', 'SỐ LƯỢNG', 'TỈ LỆ (%)'],
      ...rows.map((r, i) => [i + 1, r.label, round2(r.count), pct(r.count)]),
      ['', 'TỔNG', total, raw ? 100 : 0]
    ]
  return [
    ['STT', 'THỜI GIAN', 'TỔNG SỐ CA', 'TỈ LỆ (%)'],
    ...rows.map((r, i) => [i + 1, r.label, round2(r.count), pct(r.count)]),
    ['', 'TỔNG', total, raw ? 100 : 0]
  ]
}

const slug = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()

function DetailModal({ type, onHide, services, employees, slots, exportInfo }) {
  const cfg = MODAL_CFG[type]
  const rows =
    type === 'service' ? services : type === 'employee' ? employees : slots
  // Tổng làm tròn số nguyên (nhân viên có phần lẻ 0,5 / 0,33 -> 36,99 hiện 37)
  const total = Math.round(sumCount(rows))
  const [exporting, setExporting] = useState(false)

  const onExport = async () => {
    if (exporting || !rows.length) return
    setExporting(true)
    try {
      const table = buildDetailTable(type, rows)
      const { stockName = '', from = '', to = '' } = exportInfo || {}
      const range = from && to ? (from === to ? from : `${from} - ${to}`) : ''
      await saveSheet({
        fileName: ['dich-vu-thuc-hien', cfg.file, slug(range), slug(stockName)]
          .filter(Boolean)
          .join('-'),
        title: [`Dịch vụ thực hiện - ${cfg.title}`, stockName, range]
          .filter(Boolean)
          .join(' · '),
        table,
        numberCols: table[0]
          .map((h, i) => (/SỐ LƯỢNG|TỔNG SỐ CA|TỈ LỆ/.test(h) ? i : -1))
          .filter(i => i >= 0),
        numberFormat: 'General'
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <Modal
      show={!!type}
      onHide={onHide}
      size="lg"
      centered
      scrollable
      dialogClassName="ssv-dlg"
      aria-labelledby="ssv-dlg-title"
    >
      {cfg && (
        <>
          <Modal.Header closeButton closeLabel="Đóng">
            <div className="ssv-dlg-head">
              <h3 id="ssv-dlg-title">{cfg.title}</h3>
              <div className="ssv-dlg-tools">
                <span>
                  {cfg.totalLabel} <b>{fmt(total)}</b>
                </span>
                <button
                  type="button"
                  className="ssv-export"
                  onClick={onExport}
                  disabled={exporting || !rows.length}
                  aria-busy={exporting}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3v12" />
                    <path d="M7 10l5 5 5-5" />
                    <path d="M5 21h14" />
                  </svg>
                  {exporting ? 'Đang xuất…' : 'Xuất Excel'}
                </button>
              </div>
            </div>
          </Modal.Header>
          <Modal.Body className="ssv-dlg-body">
            <table className="ssv-table">
              <thead>
                <tr>
                  {type === 'service' && <th scope="col">ID dịch vụ</th>}
                  <th scope="col">
                    {type === 'service'
                      ? 'Tên dịch vụ'
                      : type === 'employee'
                      ? 'Tên nhân viên'
                      : 'Thời gian'}
                  </th>
                  <th scope="col" className="ssv-r">
                    {type === 'time' ? 'Tổng số ca' : 'Số lượng'}
                  </th>
                  <th scope="col" className="ssv-r">
                    Tỉ lệ
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.label}-${i}`}>
                    {type === 'service' && (
                      <td className="ssv-muted">{r.id ?? '–'}</td>
                    )}
                    <td>
                      {type !== 'time' && r.color && (
                        <span
                          className="ssv-dot"
                          style={{ background: r.color }}
                          aria-hidden="true"
                        />
                      )}
                      {r.label}
                    </td>
                    <td className="ssv-r ssv-num">
                      {fmt(r.count)}
                      {type === 'time' ? ' ca' : ''}
                    </td>
                    <td className="ssv-r ssv-num">
                      {fmtPct(total ? (r.count / total) * 100 : 0, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Modal.Body>
        </>
      )}
    </Modal>
  )
}

/**
 * Khối tổng quan Dịch vụ thực hiện.
 * data: xem cấu trúc trong summaryData.js — bỏ trống = dữ liệu mẫu (chưa có API).
 */
export default function ServiceSummary({ data, loading, exportInfo }) {
  const d = data || SUMMARY_MOCK
  const [modal, setModal] = useState(null)

  const services = useMemo(() => ranked(d.services), [d.services])
  const employees = useMemo(() => ranked(d.employees), [d.employees])
  const slots = useMemo(
    () => (d.slots || []).map(s => ({ ...s, count: Number(s.count) || 0 })),
    [d.slots]
  )

  const pie = list => ({
    labels: list.map(x => x.label),
    datasets: [
      {
        data: list.map(x => x.count),
        backgroundColor: list.map(x => x.color),
        borderColor: '#fff',
        borderWidth: 1
      }
    ]
  })
  const bar = {
    labels: slots.map(s => s.label),
    datasets: [
      {
        label: 'Số dịch vụ',
        data: slots.map(s => s.count),
        backgroundColor: '#8b5cf6',
        borderRadius: 4,
        barThickness: 12
      }
    ]
  }

  return (
    <div className={`ssv ${loading ? 'is-loading' : ''}`} aria-busy={!!loading}>
      {!data && !loading && (
        <div className="ssv-mock" role="note">
          Dữ liệu mẫu — API chưa trả Summary
        </div>
      )}

      <div className="ssv-grid">
        <StatCard
          tone="pink"
          title="Tổng dịch vụ"
          value={`+${fmt(d.total)}`}
          wide
        >
          <nav className="ssv-links" aria-label="Báo cáo liên quan">
            {SERVICE_LINKS.map((l, i) => (
              <NavLink
                key={l.path}
                to={hasRouter() + l.path}
                className="ssv-link"
              >
                <LinkIcon type={i === 1 ? 'img' : 'swap'} />
                <span>{i === 0 ? `${l.title} (Mua A dùng B)` : l.title}</span>
              </NavLink>
            ))}
          </nav>
        </StatCard>
        <StatCard
          tone="yellow"
          title="Dịch vụ đang thực hiện"
          value={fmt(d.doing)}
        />
        <StatCard tone="green" title="Dịch vụ hoàn thành" value={fmt(d.done)} />
      </div>

      <div className="ssv-grid">
        <ChartCard title="Tỉ lệ dịch vụ" onMore={() => setModal('service')}>
          <div className="ssv-chart">
            {services.length ? (
              <Pie data={pie(services)} options={ROUND_OPTS} />
            ) : (
              <div className="ssv-empty">Chưa có dữ liệu</div>
            )}
          </div>
          <TopList items={services} />
        </ChartCard>
        <ChartCard title="Theo nhân viên" onMore={() => setModal('employee')}>
          <div className="ssv-chart">
            {employees.length ? (
              <Doughnut data={pie(employees)} options={ROUND_OPTS} />
            ) : (
              <div className="ssv-empty">Chưa có dữ liệu</div>
            )}
          </div>
          <TopList items={employees} />
        </ChartCard>
        <ChartCard
          title={`Dịch vụ theo khung thời gian (${slots.length} khung giờ)`}
          onMore={() => setModal('time')}
          moreText="Xem chi tiết bảng"
          className="is-wide"
        >
          <div className="ssv-chart ssv-chart-bar">
            <Bar data={bar} options={BAR_OPTS} />
          </div>
        </ChartCard>
      </div>

      <DetailModal
        type={modal}
        onHide={() => setModal(null)}
        services={services}
        employees={employees}
        slots={slots}
        exportInfo={exportInfo}
      />
    </div>
  )
}
