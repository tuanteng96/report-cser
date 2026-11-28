import React from 'react'
import { INFO } from './info'
import clsx from 'clsx'
import { Chart, Bar } from 'react-chartjs-2'
import {
  Card,
  DonutCard,
  KpiCard,
  SectionTitle,
  PALETTE,
  finiteTicks
} from './ui'
import { fmtNum, fmtMoney, fmtPct, fmtDec, trendOf, ratio } from './query'

const axisMoney = v =>
  Math.abs(v) >= 1e9
    ? `${+(v / 1e9).toFixed(1)} Tỷ`
    : Math.abs(v) >= 1e6
    ? `${+(v / 1e6).toFixed(0)} Tr`
    : v

/* ================= Tổng quan ================= */
export function TabOverview({ data, open }) {
  const o = data.overview
  const t = data.trend
  if (!o) return null
  const g = (title, key, extra) => () => open({ key, title, ...extra })
  return (
    <div className="co-stack">
      {/* Tầng 1: 4 chỉ số chính — thẻ lớn nền đậm */}
      <div>
        <SectionTitle
          title="Chỉ số chính"
          info="Quy mô khách đang hoạt động, khách mới, khả năng giữ chân và giá trị mỗi khách trong kỳ. % là thay đổi so với kỳ trước cùng số ngày."
        />
        <div className="co-grid4">
          <KpiCard
            className="co-kpi-hero"
            title="Khách hoạt động"
            value={fmtNum(o.Active)}
            trend={trendOf(o.Active, o.ActivePrev)}
            icon="fa-chart-line-up"
            tone="indigo"
            sub={`Quay lại: ${fmtNum(
              Math.max(0, o.Active - o.NewCount)
            )} khách`}
            info={INFO.active}
            onOpen={g('Khách hoạt động', 'ACTIVE')}
          />
          <KpiCard
            className="co-kpi-hero"
            title="Khách mới trong kỳ"
            value={fmtNum(o.NewCount)}
            trend={trendOf(o.NewCount, o.NewPrev)}
            icon="fa-user-plus"
            tone="green"
            sub={`Kỳ trước: ${fmtNum(o.NewPrev)}`}
            info={INFO.newCustomers}
            onOpen={g('Khách mới trong kỳ', 'NEW')}
          />
          <KpiCard
            className="co-kpi-hero"
            title="Tỷ lệ giữ chân"
            value={fmtPct(o.retention)}
            trend={o.retentionPrev ? o.retention - o.retentionPrev : undefined}
            icon="fa-repeat"
            tone="blue"
            sub={`${fmtNum(o.Retained)} / ${fmtNum(
              o.ActivePrev
            )} khách kỳ trước`}
            info={INFO.retention}
            onOpen={g('Khách kỳ trước quay lại', 'RETAINED')}
          />
          <KpiCard
            className="co-kpi-hero"
            title="Chi tiêu TB/khách (ARPU)"
            value={fmtMoney(o.arpu)}
            trend={trendOf(o.arpu, o.arpuPrev)}
            icon="fa-sack-dollar"
            tone="violet"
            sub={`${fmtNum(o.Buyers)} khách mua · ${fmtMoney(o.Revenue)}`}
            info={INFO.arpu}
            onOpen={g('Khách có đơn trong kỳ', 'BUYERS')}
          />
        </div>
      </div>

      {/* Tầng 2: 8 chỉ số phụ — thẻ gọn nền nhạt */}
      <div>
        <SectionTitle
          title="Chỉ số bổ trợ"
          info="Quy mô hồ sơ, giá trị đơn, độ phủ App, rủi ro rời bỏ, nhịp độ khách đến, dòng tiền trả trước và chuyển đổi từ App."
        />
        <div className="co-grid4 co-kpi-minis">
          <KpiCard
            className="co-kpi-mini"
            title="Khách duy nhất (lũy kế)"
            value={fmtNum(o.TotalUnique)}
            trend={trendOf(o.TotalUnique, o.TotalUniquePrev)}
            icon="fa-users"
            tone="blue"
            sub={`+${fmtNum(o.TotalUnique - o.TotalUniquePrev)} hồ sơ trong kỳ`}
            info={INFO.totalUnique}
            onOpen={g('Khách duy nhất (lũy kế)', 'TOTAL')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Giá trị đơn TB (AOV)"
            value={fmtMoney(o.aov)}
            trend={trendOf(o.aov, o.aovPrev)}
            icon="fa-receipt"
            tone="cyan"
            sub={`${fmtNum(o.OrderCount)} đơn hoàn thành`}
            info={INFO.aov}
            onOpen={g('Khách có đơn trong kỳ', 'BUYERS')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Tổng user App"
            value={fmtNum(o.AppUsers)}
            trend={trendOf(o.AppUsers, o.AppUsersPrev)}
            icon="fa-mobile-screen"
            tone="pink"
            sub={`${fmtPct(ratio(o.AppUsers, o.TotalUnique) * 100)} tổng hồ sơ`}
            info={INFO.appUsers}
            onOpen={g('Khách đã dùng App', 'APP_USERS')}
          />
          <KpiCard
            className="co-kpi-mini is-alert"
            title="Nguy cơ rời bỏ (Churn)"
            value={fmtNum(o.Churn)}
            trend={trendOf(o.Churn, o.ChurnPrev)}
            invertTrend
            icon="fa-user-clock"
            tone="rose"
            sub="60–180 ngày chưa quay lại"
            info={INFO.churn}
            onOpen={g('Khách nguy cơ rời bỏ', 'CHURN')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Tần suất đến TB"
            value={fmtDec(o.visitFreq)}
            suffix=" lần/khách"
            trend={trendOf(o.visitFreq, o.visitFreqPrev)}
            icon="fa-door-open"
            tone="sky"
            sub={`${fmtNum(o.Visits)} lượt đến trong ${o.Days} ngày`}
            info={INFO.visitFreq}
            onOpen={g('Lượt đến của khách', 'VISITS')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Khách có ví / thẻ tiền"
            value={fmtNum(o.WalletCustomers)}
            suffix=" khách"
            icon="fa-wallet"
            tone="fuchsia"
            sub={`Tổng dư: ${fmtMoney(o.WalletBalance)}`}
            info={INFO.wallet}
            onOpen={g('Khách còn ví / thẻ tiền', 'WALLET')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Khách đều đặn (Routine)"
            value={fmtNum(o.Routine)}
            suffix=" khách"
            trend={trendOf(o.Routine, o.RoutinePrev)}
            icon="fa-rotate"
            tone="teal"
            sub={`≥ ${o.RoutineMin} buổi dịch vụ trong kỳ`}
            info={INFO.routine(o)}
            onOpen={g('Khách làm dịch vụ đều đặn', 'ROUTINE')}
          />
          <KpiCard
            className="co-kpi-mini"
            title="Đơn / lịch từ App"
            value={fmtNum(o.AppConversions)}
            suffix=" lượt"
            trend={trendOf(o.AppConversions, o.AppConvPrev)}
            icon="fa-bell"
            tone="violet"
            sub="Khách tự đặt trên App"
            info={INFO.appConv}
            onOpen={g('Khách tự đặt đơn / lịch trên App', 'APP_CONV')}
          />
        </div>
      </div>

      {t && (
        <div className="co-grid3">
          <Card
            className="span2"
            title="Xu hướng khách hàng 12 tháng"
            info={INFO.trend12}
          >
            <div className="co-chart" style={{ height: 420 }}>
              <Chart
                type="bar"
                plugins={[finiteTicks]}
                data={{
                  labels: t.months.map(m => m.label),
                  datasets: [
                    {
                      type: 'line',
                      label: 'Tổng khách HĐ',
                      data: t.months.map(m => m.activeCustomers),
                      borderColor: '#4f46e5',
                      backgroundColor: 'rgba(79,70,229,.12)',
                      fill: true,
                      tension: 0.35,
                      pointRadius: 2,
                      order: 3
                    },
                    {
                      type: 'bar',
                      label: 'Khách mới',
                      data: t.months.map(m => m.newCustomers),
                      backgroundColor: '#10b981',
                      borderRadius: 4,
                      maxBarThickness: 32,
                      order: 2
                    },
                    {
                      type: 'line',
                      label: 'Khách quay lại',
                      data: t.months.map(m => m.returningCustomers),
                      borderColor: '#f59e0b',
                      backgroundColor: '#f59e0b',
                      tension: 0.35,
                      pointRadius: 3,
                      order: 1
                    }
                  ]
                }}
                options={{
                  maintainAspectRatio: false,
                  interaction: { mode: 'index', intersect: false },
                  plugins: {
                    legend: {
                      position: 'top',
                      labels: { usePointStyle: true, boxWidth: 8 }
                    },
                    tooltip: {
                      callbacks: {
                        label: c => ` ${c.dataset.label}: ${fmtNum(c.raw)}`
                      }
                    }
                  },
                  scales: {
                    x: { grid: { display: false } },
                    y: {
                      beginAtZero: true,
                      ticks: { callback: v => fmtNum(v) }
                    }
                  },
                  onClick: (_e, els) => {
                    const m = els[0] && t.months[els[0].index]
                    if (m) {
                      const ds = els[0].datasetIndex
                      const sub =
                        ds === 1 ? 'NEW' : ds === 2 ? 'RETURNING' : 'ACTIVE'
                      const name =
                        ds === 1
                          ? 'Khách mới'
                          : ds === 2
                          ? 'Khách quay lại'
                          : 'Khách hoạt động'
                      open({
                        key: 'MONTH',
                        sub: `${m.month}|${sub}`,
                        title: `${name} — ${m.label}`
                      })
                    }
                  },
                  onHover: (e, els) => {
                    if (e.native?.target)
                      e.native.target.style.cursor = els[0]
                        ? 'pointer'
                        : 'default'
                  }
                }}
              />
            </div>
          </Card>
          <DonutCard
            title="Nguồn khách (khách hoạt động)"
            info={INFO.sources}
            data={t.sources.slice(0, 7).concat(
              t.sources.length > 7
                ? [
                    {
                      name: 'Nguồn khác',
                      key: '__other',
                      value: t.sources.slice(7).reduce((s, x) => s + x.value, 0)
                    }
                  ]
                : []
            )}
            onPick={d =>
              d.key !== '__other' &&
              open({ key: 'SOURCE', sub: d.name, title: `Nguồn: ${d.name}` })
            }
            height={210}
          />
        </div>
      )}
    </div>
  )
}

/* ================= Chân dung ================= */
export function TabDemographics({ data, open }) {
  const d = data.demographics
  if (!d) return null
  const pick = (dim, label) => item =>
    open({
      key: 'DIM',
      sub: `${dim}|${item.name}`,
      title: `${label}: ${item.name}`
    })
  return (
    <div className="co-stack">
      <div className="co-grid4">
        <DonutCard
          title="Cơ cấu giới tính"
          data={d.gender}
          onPick={pick('GENDER', 'Giới tính')}
          info={INFO.gender}
        />
        <DonutCard
          title="Cơ cấu độ tuổi"
          data={d.age}
          onPick={pick('AGE', 'Độ tuổi')}
          info={INFO.age}
        />
        <DonutCard
          title="Phân hạng thành viên"
          data={d.tier}
          onPick={pick('TIER', 'Hạng')}
          info={INFO.tier}
        />
        <DonutCard
          title="Cơ cấu nghề nghiệp"
          data={d.job}
          onPick={pick('JOB', 'Nghề nghiệp')}
          info={INFO.job}
        />
      </div>
      <Card title="Chi tiết phân khúc theo hạng" info={INFO.tierTable}>
        <div className="co-table-wrap">
          <table className="co-table">
            <thead>
              <tr>
                <th>Hạng</th>
                <th className="r">Khách</th>
                <th className="r">Tỷ trọng khách</th>
                <th className="r">Doanh số</th>
                <th className="r">Tỷ trọng DS</th>
                <th className="r">AOV</th>
                <th className="r">Đơn / khách</th>
              </tr>
            </thead>
            <tbody>
              {d.tiers.map(t => (
                <tr
                  key={t.name}
                  className="is-click"
                  onClick={() =>
                    open({
                      key: 'DIM',
                      sub: `TIER|${t.name}`,
                      title: `Hạng: ${t.name}`
                    })
                  }
                >
                  <td className="b">{t.name}</td>
                  <td className="r">{fmtNum(t.customers)}</td>
                  <td className="r">
                    <span className="co-bar">
                      <span
                        style={{ width: `${Math.min(100, t.customerShare)}%` }}
                      ></span>
                    </span>
                    {fmtPct(t.customerShare)}
                  </td>
                  <td className="r">{fmtMoney(t.revenue)}</td>
                  <td className="r">{fmtPct(t.revenueShare)}</td>
                  <td className="r">{fmtMoney(t.aov)}</td>
                  <td className="r">{fmtDec(t.freq)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

/* ================= Tăng trưởng & Giữ chân ================= */
const heat = p =>
  p === null
    ? 'h0'
    : p >= 45
    ? 'h5'
    : p >= 30
    ? 'h4'
    : p >= 20
    ? 'h3'
    : p >= 10
    ? 'h2'
    : 'h1'

export function TabRetention({ data, open }) {
  const r = data.retention
  if (!r) return null
  const rate = d => r.rates[d] || { rate: 0, cohort: 0, returned: 0 }
  const c = r.cards
  return (
    <div className="co-stack">
      <div>
        <SectionTitle
          title="Tỷ lệ quay lại & Cohort"
          info="Đo khả năng khách mới quay lại sau đơn đầu tiên."
        />
        <div className="co-grid3">
          {[30, 60, 90].map((d, i) => (
            <KpiCard
              key={d}
              title={`Quay lại trong ${d} ngày`}
              value={fmtPct(rate(d).rate)}
              icon="fa-repeat"
              tone={['indigo', 'amber', 'green'][i]}
              sub={`${fmtNum(rate(d).returned)} / ${fmtNum(
                rate(d).cohort
              )} khách mới`}
              info={INFO.returnN(d)}
              onOpen={() =>
                open({
                  key: `R${d}`,
                  title: `Khách mới — quay lại trong ${d} ngày`
                })
              }
            />
          ))}
        </div>
      </div>

      <Card title="Cohort giữ chân theo tháng mua đầu" info={INFO.cohort}>
        <div className="co-table-wrap">
          <table className="co-table co-cohort">
            <thead>
              <tr>
                <th>Tháng</th>
                <th className="r">Khách mới</th>
                {[0, 1, 2, 3, 4, 5].map(k => (
                  <th key={k} className="c">
                    M{k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.cohort.map(row => (
                <tr key={row.month}>
                  <td className="b">{row.label}</td>
                  <td className="r">
                    <button
                      type="button"
                      className="co-link"
                      onClick={() =>
                        open({
                          key: 'COHORT',
                          sub: `${row.month}|-1`,
                          title: `Khách mới ${row.label}`
                        })
                      }
                    >
                      {fmtNum(row.size)}
                    </button>
                  </td>
                  {row.r.map((cell, k) => (
                    <td key={k} className="c p0">
                      {cell ? (
                        <button
                          type="button"
                          className={clsx(
                            'co-heat',
                            heat(k === 0 ? 100 : cell.pct)
                          )}
                          title={`${fmtNum(cell.n)} khách`}
                          onClick={() =>
                            open({
                              key: 'COHORT',
                              sub: `${row.month}|${k}`,
                              title: `Khách mới ${row.label} hoạt động ở M${k}`
                            })
                          }
                        >
                          {fmtPct(cell.pct, 0)}
                        </button>
                      ) : (
                        <span className="co-heat h0">–</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div>
        <SectionTitle
          title="Quản lý thẻ liệu trình & Công nợ"
          info="Số dư HIỆN TẠI (không theo kỳ): buổi dịch vụ chưa dùng còn hạn, thẻ tiền, công nợ — tại cơ sở đã chọn."
        />
        <div className="co-grid3">
          <KpiCard
            title="Khách bỏ quên thẻ (> 60 ngày)"
            value={fmtNum(c.ForgottenCards)}
            suffix=" khách"
            icon="fa-battery-quarter"
            tone="amber"
            sub={`Tổng tồn: ${fmtMoney(c.ForgottenCardsValue)}`}
            info={INFO.forgotCards}
            onOpen={() => open({ key: 'FORGOT', title: 'Khách bỏ quên thẻ' })}
          />
          <KpiCard
            title="Khách sắp hết buổi / hết hạn"
            value={fmtNum(c.ExpiringCards)}
            suffix=" khách"
            icon="fa-gift"
            tone="green"
            sub="Tệp vàng để bán thêm"
            info={INFO.expiring}
            onOpen={() =>
              open({ key: 'EXPIRING', title: 'Khách sắp hết buổi / hết hạn' })
            }
          />
          <KpiCard
            title="Khách nợ không quay lại"
            value={fmtNum(c.LockedDebtUsers)}
            suffix=" khách"
            icon="fa-lock"
            tone="rose"
            sub={`Nợ: ${fmtMoney(c.LockedDebtValue)} · Tổng nợ: ${fmtNum(
              c.DebtUsers
            )} khách / ${fmtMoney(c.DebtValue)}`}
            info={INFO.badDebt}
            onOpen={() =>
              open({ key: 'BADDEBT', title: 'Khách nợ không quay lại' })
            }
          />
        </div>
      </div>
    </div>
  )
}

/* ================= Hành vi & Chi tiêu ================= */
export function TabBehavior({ data, open }) {
  const b = data.behavior
  if (!b) return null
  return (
    <div className="co-stack">
      <div>
        <SectionTitle
          title="Chất lượng phễu khách hàng"
          info="Khách có hồ sơ nhưng chưa sinh ra giá trị thực."
        />
        <div className="co-grid4">
          <KpiCard
            title="Khách tạo mới chưa mua đơn nào"
            value={fmtNum(b.LeadZeroPurchase)}
            suffix=" khách"
            icon="fa-ghost"
            tone="slate"
            info={INFO.leadZero}
            onOpen={() =>
              open({ key: 'LEAD_ZERO', title: 'Khách tạo mới chưa mua' })
            }
          />
          <KpiCard
            title="Khách chỉ có 1 đơn 0đ"
            value={fmtNum(b.LeadFreeTrial)}
            suffix=" khách"
            icon="fa-ban"
            tone="orange"
            info={INFO.leadFree}
            onOpen={() =>
              open({ key: 'LEAD_FREE', title: 'Khách chỉ có 1 đơn 0đ' })
            }
          />
          <KpiCard
            title="Khách chỉ mua buổi lẻ"
            value={fmtNum(b.SingleSessionOnly)}
            suffix=" khách"
            icon="fa-ticket"
            tone="orange"
            sub={`${fmtPct(
              ratio(b.SingleSessionOnly, b.Buyers) * 100
            )} khách mua`}
            info={INFO.singleSession}
            onOpen={() =>
              open({ key: 'SINGLE', title: 'Khách chỉ mua buổi lẻ' })
            }
          />
          <KpiCard
            title="Chỉ dùng DV (chưa mua SP)"
            value={fmtNum(b.ServiceOnlyNoProduct)}
            suffix=" khách"
            icon="fa-bag-shopping"
            tone="pink"
            sub={`${fmtPct(
              ratio(b.ServiceOnlyNoProduct, b.Buyers) * 100
            )} khách mua`}
            info={INFO.serviceOnly}
            onOpen={() =>
              open({ key: 'SVC_ONLY', title: 'Khách chỉ dùng dịch vụ' })
            }
          />
        </div>
      </div>

      <div>
        <SectionTitle
          title="Chỉ số hành vi"
          info="Thói quen giao dịch chung của khách có đơn trong kỳ."
        />
        <div className="co-grid3">
          <KpiCard
            title="Tần suất mua TB"
            value={fmtDec(b.avgTx, 2)}
            suffix=" đơn/khách"
            trend={trendOf(b.avgTx, b.avgTxPrev)}
            icon="fa-clock"
            tone="blue"
            info={INFO.avgTx}
            onOpen={() =>
              open({ key: 'BUYERS', title: 'Khách có đơn trong kỳ' })
            }
          />
          <KpiCard
            title="Chi tiêu trọn đời TB (CLTV)"
            value={fmtMoney(b.LifetimeSpend)}
            trend={trendOf(b.LifetimeSpend, b.LifetimeSpendPrev)}
            icon="fa-star"
            tone="amber"
            info={INFO.cltv}
            onOpen={() =>
              open({ key: 'BUYERS', title: 'Khách có đơn trong kỳ' })
            }
          />
          <KpiCard
            title="Tỷ lệ mua chéo (SP & DV)"
            value={fmtPct(b.crossRate)}
            icon="fa-arrows-rotate"
            tone="teal"
            sub={`${fmtNum(b.CrossSell)} khách`}
            info={INFO.crossSell}
            onOpen={() => open({ key: 'CROSS', title: 'Khách mua cả SP & DV' })}
          />
        </div>
      </div>

      <div className="co-grid2">
        <DonutCard
          title="Hành vi khách quay lại"
          data={b.returningSplit}
          colors={['#64748b', '#06b6d4', '#8b5cf6']}
          info={INFO.returningSplit}
          onPick={d => open({ key: 'RET_SPLIT', sub: d.key, title: d.name })}
        />
        <DonutCard
          title="Dịch vụ vs Sản phẩm (trong kỳ)"
          data={b.mix}
          colors={['#3b82f6', '#f43f5e', '#10b981']}
          info={INFO.mix}
          onPick={d => open({ key: 'MIX', sub: d.key, title: d.name })}
        />
      </div>

      <Card title="Phân bổ chi tiêu khách hàng (trong kỳ)" info={INFO.spend}>
        <div className="co-chart" style={{ height: 260 }}>
          <Bar
            plugins={[finiteTicks]}
            data={{
              labels: b.spend.map(s => s.name),
              datasets: [
                {
                  label: 'Khách',
                  data: b.spend.map(s => s.value),
                  backgroundColor: '#6366f1',
                  borderRadius: 6,
                  maxBarThickness: 64
                }
              ]
            }}
            options={{
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: { label: c => ` ${fmtNum(c.raw)} khách` }
                }
              },
              scales: {
                x: { grid: { display: false } },
                y: { beginAtZero: true, ticks: { callback: v => fmtNum(v) } }
              },
              onClick: (_e, els) => {
                const s = els[0] && b.spend[els[0].index]
                if (s)
                  open({
                    key: 'SPEND',
                    sub: s.key,
                    title: `Chi tiêu ${s.name}`
                  })
              },
              onHover: (e, els) => {
                if (e.native?.target)
                  e.native.target.style.cursor = els[0] ? 'pointer' : 'default'
              }
            }}
          />
        </div>
      </Card>
    </div>
  )
}

export { axisMoney, PALETTE }
