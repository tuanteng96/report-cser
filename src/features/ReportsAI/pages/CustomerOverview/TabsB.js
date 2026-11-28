import React, { useEffect, useMemo, useState } from 'react'
import { INFO } from './info'
import clsx from 'clsx'
import { Bar, Scatter } from 'react-chartjs-2'
import { Card, KpiCard, PALETTE, finiteTicks } from './ui'
import {
  fmtNum,
  fmtMoney,
  fmtPct,
  fmtDec,
  trendOf,
  ratio,
  buildInsights
} from './query'

/* ================= So sánh cơ sở ================= */
export function TabComparison({ data, open }) {
  const list = useMemo(() => data.comparison || [], [data.comparison])
  const [picked, setPicked] = useState([])
  // Mặc định: 3 cơ sở doanh số cao nhất
  useEffect(() => {
    setPicked(list.slice(0, Math.min(3, list.length)).map(s => s.id))
  }, [list])
  if (!data.comparison) return null
  if (list.length < 2)
    return (
      <Card>
        <div className="co-empty">
          Cần ít nhất 2 cơ sở có dữ liệu để so sánh. Hãy chọn "Tất cả cơ sở"
          trong bộ lọc.
        </div>
      </Card>
    )
  const toggle = id =>
    setPicked(p =>
      p.includes(id)
        ? p.length > 2
          ? p.filter(x => x !== id)
          : p
        : p.length < 5
        ? [...p, id]
        : p
    )
  const rows = list.filter(s => picked.includes(s.id))
  const metrics = [
    { label: 'Khách hoạt động', get: s => fmtNum(s.active), sub: 'ACTIVE' },
    { label: 'Khách mới', get: s => fmtNum(s.newCount), sub: 'NEW' },
    {
      label: 'Khách quay lại',
      get: s => fmtNum(s.returning),
      sub: 'RETURNING'
    },
    {
      label: 'Tỷ lệ giữ chân',
      get: s => fmtPct(s.retention),
      sub: 'RETAINED',
      cls: 'good'
    },
    { label: 'Doanh số', get: s => fmtMoney(s.revenue), sub: 'ACTIVE' },
    { label: 'AOV', get: s => fmtMoney(s.aov) },
    { label: 'Hồ sơ khách (lũy kế)', get: s => fmtNum(s.totalUnique) },
    { label: 'Tỷ lệ cài App', get: s => fmtPct(s.appRate), cls: 'accent' }
  ]
  return (
    <div className="co-stack">
      <Card title="Chọn cơ sở so sánh (2–5 cơ sở)" info={INFO.pickStocks}>
        <div className="co-chips" role="group" aria-label="Chọn cơ sở">
          {list.map(s => {
            const on = picked.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                className={clsx('co-chip', on && 'on')}
                aria-pressed={on}
                onClick={() => toggle(s.id)}
              >
                {on && <i className="fa-solid fa-check" aria-hidden="true"></i>}
                {s.name}
              </button>
            )
          })}
        </div>
      </Card>
      <div className="co-grid2">
        <Card title="Khách mới & khách quay lại" info={INFO.stockNewRet}>
          <div className="co-chart" style={{ height: 300 }}>
            <Bar
              plugins={[finiteTicks]}
              data={{
                labels: rows.map(s => s.name),
                datasets: [
                  {
                    label: 'Khách mới',
                    data: rows.map(s => s.newCount),
                    backgroundColor: '#10b981',
                    borderRadius: 4
                  },
                  {
                    label: 'Khách quay lại',
                    data: rows.map(s => s.returning),
                    backgroundColor: '#4f46e5',
                    borderRadius: 4
                  }
                ]
              }}
              options={{
                maintainAspectRatio: false,
                plugins: {
                  legend: { labels: { usePointStyle: true, boxWidth: 8 } }
                },
                scales: {
                  x: { grid: { display: false } },
                  y: { beginAtZero: true }
                },
                onClick: (_e, els) => {
                  const s = els[0] && rows[els[0].index]
                  if (s) {
                    const sub = els[0].datasetIndex === 0 ? 'NEW' : 'RETURNING'
                    open({
                      key: 'STOCK',
                      sub: `${s.id}|${sub}`,
                      title: `${
                        sub === 'NEW' ? 'Khách mới' : 'Khách quay lại'
                      } — ${s.name}`
                    })
                  }
                }
              }}
            />
          </div>
        </Card>
        <Card title="Giữ chân & doanh số" info={INFO.stockScatter}>
          <div className="co-chart" style={{ height: 300 }}>
            <Scatter
              plugins={[finiteTicks]}
              data={{
                datasets: rows.map((s, i) => ({
                  label: s.name,
                  data: [{ x: +s.retention.toFixed(1), y: s.revenue }],
                  backgroundColor: PALETTE[i % PALETTE.length],
                  pointRadius: 9,
                  pointHoverRadius: 11
                }))
              }}
              options={{
                maintainAspectRatio: false,
                plugins: {
                  legend: { labels: { usePointStyle: true, boxWidth: 8 } },
                  tooltip: {
                    callbacks: {
                      label: c =>
                        ` ${c.dataset.label}: giữ chân ${fmtPct(
                          c.raw.x
                        )}, ${fmtMoney(c.raw.y)}`
                    }
                  }
                },
                scales: {
                  x: { title: { display: true, text: 'Giữ chân (%)' } },
                  y: {
                    title: { display: true, text: 'Doanh số' },
                    ticks: { callback: v => fmtMoney(v) }
                  }
                }
              }}
            />
          </div>
        </Card>
      </div>
      <Card title="Bảng xếp hạng cơ sở" info={INFO.stockTable}>
        <div className="co-table-wrap">
          <table className="co-table">
            <thead>
              <tr>
                <th>Chỉ tiêu</th>
                {rows.map(s => (
                  <th key={s.id} className="c">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metrics.map(m => (
                <tr key={m.label}>
                  <td className="b">{m.label}</td>
                  {rows.map(s => (
                    <td key={s.id} className={clsx('c', m.cls)}>
                      {m.sub ? (
                        <button
                          type="button"
                          className="co-link"
                          onClick={() =>
                            open({
                              key: 'STOCK',
                              sub: `${s.id}|${m.sub}`,
                              title: `${m.label} — ${s.name}`
                            })
                          }
                        >
                          {m.get(s)}
                        </button>
                      ) : (
                        m.get(s)
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ================= RFM ================= */
export function TabRfm({ data, open }) {
  const rfm = data.rfm
  if (!rfm) return null
  const go = s => open({ key: 'RFM', sub: s.key, title: `RFM: ${s.name}` })
  return (
    <div className="co-stack">
      <Card title="Phân khúc RFM & hành động gợi ý" info={INFO.rfm}>
        <div className="co-grid3 mb">
          {rfm.slice(0, 3).map(s => (
            <button
              key={s.key}
              type="button"
              className={clsx('co-seg', `tone-${s.tone}`)}
              onClick={() => go(s)}
            >
              <span className="co-seg-head">
                <b>{s.name}</b>
                <span className="co-seg-pct">{fmtPct(s.pct)}</span>
              </span>
              <span>
                Số lượng: <b>{fmtNum(s.count)}</b>
              </span>
              <span>
                Chi tiêu TB: <b>{fmtMoney(s.spend)}</b>
              </span>
              <span className="co-seg-act">{s.action} →</span>
            </button>
          ))}
        </div>
        <div className="co-table-wrap">
          <table className="co-table">
            <thead>
              <tr>
                <th>Phân khúc</th>
                <th className="r">Số lượng</th>
                <th>Tỷ trọng</th>
                <th className="r">Chi tiêu TB</th>
                <th className="r">Đơn TB</th>
                <th className="r">Lần mua cuối TB</th>
                <th>Gợi ý hành động</th>
              </tr>
            </thead>
            <tbody>
              {rfm.map(s => (
                <tr key={s.key} className="is-click" onClick={() => go(s)}>
                  <td className="b">{s.name}</td>
                  <td className="r">{fmtNum(s.count)}</td>
                  <td>
                    <span className="co-bar">
                      <span
                        style={{ width: `${Math.min(100, s.pct)}%` }}
                      ></span>
                    </span>
                    {fmtPct(s.pct)}
                  </td>
                  <td className="r">{fmtMoney(s.spend)}</td>
                  <td className="r">{fmtDec(s.freq)}</td>
                  <td className="r">{fmtNum(s.recency)} ngày</td>
                  <td className="accent">{s.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ================= App & Loyalty ================= */
export function TabApp({ data, open }) {
  const a = data.app
  if (!a) return null
  const funnel = [
    { name: 'Tổng hồ sơ khách', value: a.TotalUnique, key: 'TOTAL' },
    { name: 'Đã dùng App', value: a.AppUsers, key: 'APP_USERS' },
    { name: 'Đang đăng nhập', value: a.LoggedIn, key: 'APP_LOGGED' },
    { name: 'Mở App 30 ngày', value: a.Mau, key: 'MAU' },
    { name: 'Tự đặt lịch (kỳ)', value: a.AppBookers, key: 'APP_BOOK' }
  ]
  const ups = a.tiers.filter(t => t.dir === 'UP')
  const down = a.tiers.find(t => t.dir === 'DOWN')
  return (
    <div className="co-stack">
      <div className="co-grid5">
        <KpiCard
          title="Tỷ lệ cài App"
          value={fmtPct(a.installRate)}
          trend={
            a.installRatePrev ? a.installRate - a.installRatePrev : undefined
          }
          icon="fa-mobile-screen"
          tone="indigo"
          sub={`${fmtNum(a.AppUsers)} / ${fmtNum(a.TotalUnique)} khách`}
          info={INFO.installRate}
          onOpen={() => open({ key: 'APP_USERS', title: 'Khách đã dùng App' })}
        />
        <KpiCard
          title="Mở App 30 ngày (MAU)"
          value={fmtNum(a.Mau)}
          trend={trendOf(a.Mau, a.MauPrev)}
          icon="fa-chart-line-up"
          tone="green"
          info={INFO.mau}
          onOpen={() => open({ key: 'MAU', title: 'Khách mở App 30 ngày' })}
        />
        <KpiCard
          title="Lịch tự đặt qua App"
          value={fmtNum(a.AppBookings)}
          trend={trendOf(a.AppBookings, a.AppBookingsPrev)}
          icon="fa-calendar-check"
          tone="blue"
          sub={`${fmtNum(a.AppBookers)} khách`}
          info={INFO.appBookings}
          onOpen={() => open({ key: 'APP_BOOK', title: 'Khách tự đặt lịch' })}
        />
        <KpiCard
          title="Khách đổi điểm"
          value={fmtNum(a.RewardCustomers)}
          trend={trendOf(a.RewardCustomers, a.RewardPrev)}
          icon="fa-gift"
          tone="fuchsia"
          sub={`${fmtNum(a.RewardCount)} lượt đổi`}
          info={INFO.rewards}
          onOpen={() =>
            open({ key: 'REWARD', title: 'Khách đổi điểm' })
          }
        />
        <KpiCard
          title="Tham gia Minigame"
          value={fmtNum(a.GameCustomers)}
          trend={trendOf(a.GameCustomers, a.GamePrev)}
          icon="fa-gamepad"
          tone="violet"
          sub={`${fmtNum(a.GamePrizes)} giải · đã dùng ${fmtNum(a.GameUsed)}`}
          info={INFO.minigame}
          onOpen={() =>
            open({ key: 'MINIGAME', title: 'Khách tham gia Minigame' })
          }
        />
      </div>
      <div className="co-grid2">
        <Card title="Phễu chuyển đổi App" info={INFO.funnel}>
          <div className="co-funnel">
            {funnel.map((f, i) => (
              <button
                key={f.key}
                type="button"
                className="co-funnel-row"
                onClick={() => open({ key: f.key, title: f.name })}
              >
                <span className="lbl">{f.name}</span>
                <span className="bar">
                  <span
                    style={{
                      width: `${Math.max(
                        2,
                        ratio(f.value, funnel[0].value) * 100
                      )}%`,
                      opacity: 1 - i * 0.14
                    }}
                  ></span>
                </span>
                <span className="val">
                  {fmtNum(f.value)}
                  {i === 1 && (
                    <small>
                      {fmtPct(ratio(f.value, funnel[0].value) * 100)} hồ sơ
                    </small>
                  )}
                  {i > 1 && (
                    <small>
                      {fmtPct(ratio(f.value, funnel[1].value) * 100)} user App
                    </small>
                  )}
                </span>
              </button>
            ))}
          </div>
        </Card>
        <Card
          title="Lên / xuống hạng thành viên (kỳ này)"
          info={INFO.tierMoves}
        >
          <ul className="co-tiers">
            {ups.map(t => (
              <li key={t.title}>
                <button
                  type="button"
                  onClick={() =>
                    open({
                      key: 'TIER_UP',
                      sub: t.title,
                      title: `Lên hạng ${t.title}`
                    })
                  }
                >
                  <span className="up">
                    <i
                      className="fa-solid fa-arrow-up-right"
                      aria-hidden="true"
                    ></i>
                  </span>
                  <span className="name">Lên {t.title}</span>
                  <b>{fmtNum(t.cur)}</b>
                  <TrendTxt cur={t.cur} prev={t.prev} />
                </button>
              </li>
            ))}
            {down && (
              <li>
                <button
                  type="button"
                  onClick={() => open({ key: 'TIER_DOWN', title: 'Hạ hạng' })}
                >
                  <span className="down">
                    <i
                      className="fa-solid fa-arrow-down-right"
                      aria-hidden="true"
                    ></i>
                  </span>
                  <span className="name">Hạ hạng</span>
                  <b>{fmtNum(down.cur)}</b>
                  <TrendTxt cur={down.cur} prev={down.prev} invert />
                </button>
              </li>
            )}
            {!a.tiers.length && (
              <li className="co-empty">Không có thay đổi hạng trong kỳ</li>
            )}
          </ul>
        </Card>
      </div>
    </div>
  )
}

const TrendTxt = ({ cur, prev, invert }) => {
  const t = trendOf(cur, prev)
  if (t === undefined) return <span className="co-muted">—</span>
  const good = invert ? t < 0 : t >= 0
  return (
    <span className={good ? 'co-good' : 'co-bad'}>
      {t >= 0 ? '+' : ''}
      {fmtPct(t, 0)}
    </span>
  )
}

/* ================= Customer Insights ================= */
export function TabInsights({ data, open }) {
  const items = buildInsights(data)
  if (!items.length)
    return (
      <Card>
        <div className="co-empty">Chưa đủ dữ liệu để đưa ra gợi ý.</div>
      </Card>
    )
  return (
    <div className="co-stack">
      {items.map((it, i) => (
        <article key={i} className={clsx('co-insight', `tone-${it.tone}`)}>
          <span className="co-insight-icon" aria-hidden="true">
            <i className={`fa-regular ${it.icon}`}></i>
          </span>
          <div className="co-insight-main">
            <h4>{it.title}</h4>
            {it.desc && <p>{it.desc}</p>}
            <div className="co-insight-act">
              <i className="fa-regular fa-lightbulb" aria-hidden="true"></i>
              <span>
                <b>Đề xuất: </b>
                {it.action}
              </span>
            </div>
          </div>
          {it.list && (
            <button
              type="button"
              className="co-btn co-insight-btn"
              onClick={() => open(it.list)}
            >
              Xem khách
            </button>
          )}
        </article>
      ))}
      <p className="co-note">
        Gợi ý được tạo tự động từ số liệu của kỳ đang xem.
      </p>
    </div>
  )
}
