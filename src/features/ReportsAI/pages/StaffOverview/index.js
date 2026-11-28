import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import FilterListAdvanced from 'src/components/Filter/FilterListAdvanced'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { InfoToggle, Skeleton, useInfoToggle } from '../CustomerOverview/ui'
import {
  EMPLOYEES,
  aggregateBranch,
  dec,
  lastMonths,
  periodLabel,
  periodMonths,
  prevLabel,
  prevMonths
} from './mock'
import {
  aggregateLive,
  fetchAll,
  fetchAtt,
  monKey,
  staffFromUsers,
  usersOf
} from './live'
import {
  EmployeeView,
  EMP_TABS,
  StaffDrawer,
  TabMatrix,
  TabOps,
  TabOverview,
  TabPayroll,
  TabTasks
} from './Tabs'
import '../CustomerOverview/CustomerOverview.css'
import '../FinanceProfit/FinanceProfit.css'
import './StaffOverview.css'

// live: tab đã nối API /nhan-vien/tong-quan-1; còn lại đang chạy dữ liệu demo
const TABS = [
  {
    id: 'overview',
    name: 'Tổng quan cơ sở',
    icon: 'fa-gauge-high',
    Comp: TabOverview,
    live: true
  },
  {
    id: 'matrix',
    name: 'Hiệu suất nhân sự',
    icon: 'fa-users',
    Comp: TabMatrix,
    live: true
  },
  {
    id: 'ops',
    name: 'Chấm công',
    icon: 'fa-clock',
    Comp: TabOps,
    live: true,
    att: true // + danh sách lượt chấm công (/nhan-vien/cham-cong-1)
  },
  {
    id: 'tasks',
    name: 'Giao việc',
    icon: 'fa-list-check',
    Comp: TabTasks,
    live: true
  },
  {
    id: 'payroll',
    name: 'Quỹ lương',
    icon: 'fa-wallet',
    Comp: TabPayroll,
    live: true
  }
]

const initFilters = StockID => {
  const now = new Date()
  return {
    StockID: StockID || '',
    PeriodType: 'MONTH',
    PeriodDate: now,
    MonthFrom: new Date(now.getFullYear(), 0, 1),
    MonthTo: now
  }
}

// Nhân viên / Tổng quan nhân viên — giao diện chạy dữ liệu demo (chưa nối API)
function StaffOverview() {
  const { CrStockID, Stocks } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID || '',
    Stocks: auth?.Info?.Stocks || []
  }))
  const [filters, setFilters] = useState(() => initFilters(CrStockID))
  const [visibleStockIds, setVisibleStockIds] = useState(null)
  const [allStocks, setAllStocks] = useState(false)
  const [showInfo, toggleInfo] = useInfoToggle()
  const [isFilter, setIsFilter] = useState(false)
  const [tab, setTab] = useState('overview')
  const [emp, setEmp] = useState(null) // { id, tab }
  const [detail, setDetail] = useState(null)

  const stockName = useCallback(
    id =>
      Stocks.find(s => Number(s.ID) === Number(id))?.Title ||
      (id ? `Cơ sở #${id}` : ''),
    [Stocks]
  )
  const selectedStock = useMemo(() => {
    const id = Number(filters.StockID)
    if (!id || (visibleStockIds && !visibleStockIds.includes(id))) return ''
    return id
  }, [filters.StockID, visibleStockIds])
  const StockName = selectedStock ? stockName(selectedStock) : 'Tất cả cơ sở'
  const compare = !selectedStock

  const months = useMemo(() => periodMonths(filters), [filters])
  const prev = useMemo(() => prevMonths(months), [months])
  const period = periodLabel(filters, months)
  const last12 = useMemo(
    () => lastMonths(months[months.length - 1], 12),
    [months]
  )

  /* ===== Dữ liệu thật (tab Tổng quan + Hiệu suất): API theo từng tháng ===== */
  // Cơ sở gửi lên API: 1 cơ sở / '' (được xem tất cả) / từng cơ sở được xem
  const fetchStocks = useMemo(() => {
    if (selectedStock) return [selectedStock]
    if (allStocks || !visibleStockIds) return ['']
    return visibleStockIds
  }, [selectedStock, allStocks, visibleStockIds])
  // 12 tháng của năm (năm của tháng cuối kỳ) — bảng quỹ lương theo tháng; tháng tương lai không gọi API
  const yearMonths = useMemo(() => {
    const y = months[months.length - 1].y
    const now = new Date()
    return Array.from({ length: 12 }, (_, i) => ({
      y,
      m: i + 1,
      future:
        y > now.getFullYear() ||
        (y === now.getFullYear() && i + 1 > now.getMonth() + 1)
    }))
  }, [months])
  const needMonths = useMemo(() => {
    const seen = new Map()
    ;[
      ...months,
      ...prev,
      ...last12,
      ...yearMonths.filter(x => !x.future).map(({ y, m }) => ({ y, m }))
    ].forEach(x => seen.set(monKey(x), x))
    return [...seen.values()]
  }, [months, prev, last12, yearMonths])
  const [live, setLive] = useState({ status: 'loading' })
  const [reload, setReload] = useState(0)
  useEffect(() => {
    if (!fetchStocks.length) return undefined
    let alive = true
    setLive(x => ({ ...x, status: 'loading', error: '' }))
    fetchAll(fetchStocks, needMonths)
      .then(byMon => {
        if (!alive) return
        PermissionHelpers.HideErrorAccess()
        setLive({ status: 'ok', byMon })
      })
      .catch(err => {
        if (!alive) return
        console.log(err)
        if (err?.isRight) PermissionHelpers.ErrorAccess(err.raw)
        setLive({
          status: 'error',
          error:
            err?.message ||
            err?.response?.data?.error ||
            'Không tải được dữ liệu'
        })
      })
    return () => {
      alive = false
    }
  }, [fetchStocks, needMonths, reload])
  const liveOk = live.status === 'ok'

  const liveStaff = useMemo(
    () => (liveOk ? staffFromUsers(usersOf(live.byMon, needMonths)) : null),
    [liveOk, live.byMon, needMonths]
  )

  // Demo (tab chưa nối API): chọn 1 cơ sở -> 12 nhân sự thuộc cơ sở đó; tất cả -> chia đều các cơ sở được xem.
  // Khi đã có dữ liệu thật: dùng đúng danh sách nhân viên thật (số liệu các tab demo vẫn là mô phỏng).
  const staff = useMemo(() => {
    if (liveStaff && liveStaff.length) return liveStaff
    if (selectedStock)
      return EMPLOYEES.map(e => ({
        ...e,
        stockId: selectedStock,
        stockName: stockName(selectedStock)
      }))
    const ids =
      visibleStockIds && visibleStockIds.length
        ? visibleStockIds
        : Stocks.map(s => Number(s.ID)).filter(Boolean)
    return EMPLOYEES.map((e, i) => {
      const id = ids.length ? ids[i % ids.length] : 0
      return { ...e, stockId: id, stockName: id ? stockName(id) : '' }
    })
  }, [liveStaff, selectedStock, visibleStockIds, Stocks, stockName])

  // Gói dữ liệu cho các tab: agg(list tháng) -> { rows, summary }
  const build = useCallback(
    agg => {
      const cur = agg(months)
      const p = agg(prev).summary
      const trend = last12.map(x => {
        const b = agg([x])
        const a = b.summary
        return {
          ...x,
          a, // tổng hợp đầy đủ của tháng (biểu đồ công việc 12 tháng)
          sales: a.totalSales,
          // Quỹ lương = công ty trả (thu nhập dự kiến + BHXH công ty đóng)
          payroll: a.fundTotal,
          ratio: a.payrollToSalesRatio,
          done: a.doneSales,
          ratioDone: a.doneSales ? (a.fundTotal / a.doneSales) * 100 : 0,
          byEmp: Object.fromEntries(
            b.rows.map(r => [r.emp.id, r.m.fundTotal ?? r.m.totalSalary])
          )
        }
      })
      // Thu nhập từng NV theo tháng: các tháng của kỳ (tối thiểu 6 tháng gần nhất)
      // Quỹ lương (công ty trả) từng NV × 12 tháng của năm
      const fundOfRow = r => r.m.fundTotal ?? r.m.totalSalary ?? 0
      const ym = yearMonths.map(x => {
        if (x.future) return { ...x, total: 0, byEmp: {} }
        const b = agg([x])
        return {
          ...x,
          total: b.summary.fundTotal ?? b.summary.totalSalary ?? 0,
          byEmp: Object.fromEntries(b.rows.map(r => [r.emp.id, fundOfRow(r)]))
        }
      })
      const past = yearMonths.filter(x => !x.future)
      const year = {
        y: yearMonths[0].y,
        months: ym,
        emps: past.length ? agg(past).rows.map(r => r.emp) : []
      }
      return { rows: cur.rows, s: cur.summary, p, trend, year }
    },
    [months, prev, last12, yearMonths]
  )

  // Demo cho các tab chưa nối API
  const demoData = useMemo(
    () => build(list => aggregateBranch(staff, list)),
    [build, staff]
  )
  const current = TABS.find(t => t.id === tab)

  // Lượt chấm công của kỳ (chỉ tải khi mở tab cần: Chấm công)
  const [att, setAtt] = useState({ status: 'idle' })
  const needAtt = !!current.att && liveOk
  useEffect(() => {
    if (!needAtt || !fetchStocks.length) return undefined
    let alive = true
    setAtt(x => ({ ...x, status: 'loading', error: '' }))
    fetchAtt(fetchStocks, months)
      .then(byUser => alive && setAtt({ status: 'ok', byUser }))
      .catch(err => {
        if (!alive) return
        console.log(err)
        setAtt({
          status: 'error',
          error: err?.message || 'Không tải được danh sách lượt chấm công'
        })
      })
    return () => {
      alive = false
    }
  }, [needAtt, fetchStocks, months, reload])

  // Thật: Tổng quan cơ sở + Hiệu suất nhân sự + Chấm công
  const liveData = useMemo(() => {
    if (!liveOk) return null
    const byId = new Map(staff.map(e => [e.id, e]))
    const attByUser = att.status === 'ok' ? att.byUser : null
    return build(list => aggregateLive(live.byMon, list, byId, attByUser))
  }, [liveOk, live.byMon, staff, build, att])

  const data = current.live && liveData ? liveData : demoData

  const onStocksListChange = list => {
    setAllStocks((list || []).some(item => item.value === ''))
    setVisibleStockIds(
      (list || [])
        .map(item => Number(item.value))
        .filter(id => Number.isInteger(id) && id > 0)
    )
  }

  const onFilter = values => {
    setFilters(values)
    setIsFilter(false)
  }

  const openEmp = (e, t = 'overview') => {
    setEmp({ id: e.id, tab: t })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const pickTab = id => {
    setTab(id)
    setEmp(null)
  }

  const exportCsv = () => {
    const head = [
      'Mã NV',
      'Họ tên',
      'Chức danh',
      'Cơ sở',
      'Kỳ',
      'Ngày công',
      'Việc được giao',
      'Việc hoàn thành',
      'Việc quá hạn',
      'Số ca',
      'Chỉ số DV',
      'Đánh giá',
      'Doanh số',
      'Đạt KPI (%)'
    ]
    const q = v => `"${String(v).replace(/"/g, '""')}"`
    const lines = data.rows.map(({ emp: e, m }) =>
      [
        e.code,
        q(e.name),
        q(e.role),
        q(e.stockName || StockName),
        q(period),
        m.actualWorkDays,
        m.taskAssigned,
        m.taskDone,
        m.taskOverdue,
        m.totalSessions,
        m.totalIndex.toFixed(1),
        m.avgRating ? m.avgRating.toFixed(2) : '',
        m.totalSales,
        m.salesAchievementRate.toFixed(1)
      ].join(',')
    )
    const csv = '﻿' + [head.join(','), ...lines].join('\n')
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = `Hieu_suat_nhan_su_${StockName}_${period}.csv`.replace(
      /[\\/:*?"<>|\s]+/g,
      '_'
    )
    a.click()
    URL.revokeObjectURL(url)
  }

  const Comp = current.Comp
  const empObj = emp ? staff.find(e => e.id === emp.id) : null
  const noStock = visibleStockIds && !visibleStockIds.length && !allStocks

  return (
    <div className="py-main">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">
            Tổng quan nhân viên
          </span>
          <span className="ps-0 ps-lg-3 text-muted d-block d-lg-inline-block">
            {StockName} · {period}
          </span>
        </div>
        <div className="w-85px d-flex justify-content-end">
          <button
            type="button"
            className="p-0 btn btn-primary w-40px h-35px"
            onClick={() => setIsFilter(true)}
            aria-label="Bộ lọc"
            title="Bộ lọc"
          >
            <i
              className="fa-regular fa-filters font-size-lg mt-5px"
              aria-hidden="true"
            ></i>
          </button>
          <IconMenuMobile />
        </div>
      </div>
      <FilterListAdvanced
        show={isFilter}
        filters={filters}
        onHide={() => setIsFilter(false)}
        onSubmit={onFilter}
        onRefresh={() => setIsFilter(false)}
        loading={false}
        onStocksListChange={onStocksListChange}
        showDebtStatus={false}
      />

      <div className={clsx('co-view fp so', !showInfo && 'co-noinfo')}>
        <nav className="co-side" aria-label="Phân tích nhân viên">
          <div className="co-side-title">Phân tích nhân viên</div>
          {TABS.map(t => (
            <button
              key={t.id}
              type="button"
              className={clsx('co-tab', !empObj && tab === t.id && 'on')}
              aria-current={!empObj && tab === t.id ? 'page' : undefined}
              onClick={() => pickTab(t.id)}
            >
              <i className={`fa-regular ${t.icon}`} aria-hidden="true"></i>
              {t.name}
            </button>
          ))}
        </nav>

        <main className="co-main">
          <div className="co-head">
            <div>
              <h2>
                {empObj
                  ? `Chi tiết nhân viên — ${
                      EMP_TABS.find(t => t.id === emp.tab)?.name || ''
                    }`
                  : current.name}
              </h2>
              <p>
                <i
                  className="fa-regular fa-location-dot"
                  aria-hidden="true"
                ></i>{' '}
                {empObj?.stockName || StockName}
                <span className="sep">•</span>
                <i
                  className="fa-regular fa-calendar"
                  aria-hidden="true"
                ></i>{' '}
                {period}
                <span className="sep">•</span>
                <span className="so-prev">So với: {prevLabel(prev)}</span>
                {!empObj && (
                  <>
                    <span className="sep">•</span>
                    <i
                      className="fa-regular fa-users"
                      aria-hidden="true"
                    ></i>{' '}
                    {data.s.totalStaff} nhân sự
                  </>
                )}
              </p>
            </div>
            <div className="co-head-tools">
              <InfoToggle show={showInfo} onToggle={toggleInfo} />
            </div>
          </div>

          {noStock ? (
            <div className="co-empty">
              Bạn chưa được cấp quyền xem cơ sở nào cho báo cáo này.
            </div>
          ) : empObj ? (
            <>
              {!(liveOk && empObj.live) && (
                <p className="co-note so-demo" role="note">
                  <i className="fa-regular fa-flask" aria-hidden="true"></i> Chi
                  tiết nhân viên đang hiển thị số liệu mô phỏng (chưa nối API).
                </p>
              )}
              <EmployeeView
                key={empObj.id}
                emp={empObj}
                tab={emp.tab}
                setTab={t => setEmp(x => ({ ...x, tab: t }))}
                months={months}
                prev={prev}
                staff={staff}
                compare={compare}
                onSwitch={id => setEmp(x => ({ ...x, id }))}
                onBack={() => setEmp(null)}
                open={setDetail}
                liveByMon={liveOk && empObj.live ? live.byMon : null}
              />
            </>
          ) : current.live && live.status === 'error' ? (
            <div className="co-empty">
              <p className="mb-2">{live.error}</p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setReload(x => x + 1)}
              >
                Tải lại
              </button>
            </div>
          ) : current.live && !liveData ? (
            <Skeleton rows={6} />
          ) : (
            <>
              {!current.live && (
                <p className="co-note so-demo" role="note">
                  <i className="fa-regular fa-flask" aria-hidden="true"></i> Tab
                  này đang hiển thị số liệu mô phỏng (chưa nối API).
                </p>
              )}
              {current.att && att.status === 'loading' && (
                <p className="co-note mb-2" role="status">
                  Đang tải chi tiết từng lượt chấm công…
                </p>
              )}
              {current.att && att.status === 'error' && (
                <p className="co-note so-demo" role="alert">
                  {att.error}{' '}
                  <button
                    type="button"
                    className="btn btn-sm btn-link p-0"
                    onClick={() => setReload(x => x + 1)}
                  >
                    Tải lại
                  </button>
                </p>
              )}
              <Comp
                data={data}
                compare={compare}
                onEmp={openEmp}
                onExport={exportCsv}
                open={setDetail}
                live={!!(current.live && liveData)}
              />
            </>
          )}
          {!noStock && !empObj && (
            <p className="co-note so-foot">
              Quỹ lương / doanh số kỳ: {dec(data.s.payrollToSalesRatio, 1)}% ·
              Bấm vào nhân viên để xem phân tích chi tiết 360°.
            </p>
          )}
        </main>
      </div>

      <StaffDrawer item={detail} onHide={() => setDetail(null)} />
    </div>
  )
}

export default StaffOverview
