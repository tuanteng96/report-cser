import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import moment from 'moment'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import FilterListAdvanced from 'src/components/Filter/FilterListAdvanced'
import reportsApi from 'src/api/reports.api'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { rangeOfPreset } from 'src/helpers/DatePresets'
import { buildParams, sets } from '../CustomerOverview/query'
import { InfoToggle, Skeleton, useInfoToggle } from '../CustomerOverview/ui'
import { BOOKING_API, CATALOG_API, parseBooking, parseCatalog } from './booking'
import {
  SESSIONS_API,
  DETAIL_MAX_DAYS,
  bookingOverlay,
  metricsFromKpi,
  parseSessions
} from './live'
import {
  ServiceDrawer,
  TabAI,
  TabCross,
  TabOverview,
  TabSchedule,
  TabServices,
  TabBooking
} from './Tabs'
import '../CustomerOverview/CustomerOverview.css'
import '../FinanceProfit/FinanceProfit.css'
import './ServiceOverview.css'

const TABS = [
  {
    id: 'overview',
    name: 'Tổng quan',
    icon: 'fa-gauge-high',
    Comp: TabOverview
  },
  {
    id: 'services',
    name: 'Phân tích dịch vụ',
    icon: 'fa-spa',
    Comp: TabServices
  },
  {
    id: 'booking',
    name: 'Phân tích đặt lịch',
    icon: 'fa-calendar-check',
    Comp: TabBooking
  },
  {
    id: 'schedule',
    name: 'Lịch thực hiện & Phụ phí',
    icon: 'fa-clock',
    Comp: TabSchedule
  },
  {
    id: 'cross',
    name: 'Liên chi nhánh & Đối soát',
    icon: 'fa-arrow-right-arrow-left',
    Comp: TabCross
  },
  { id: 'ai', name: 'AI tư vấn', icon: 'fa-sparkles', Comp: TabAI }
]

// Kỳ báo cáo của trang (bộ lọc gửi API: From, To, PrevFrom, PrevTo, GroupID, ServiceID)
const PRESETS = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'YESTERDAY', label: 'Hôm qua' },
  { value: 'THIS_WEEK', label: 'Tuần này' },
  { value: 'THIS_MONTH', label: 'Tháng này' },
  { value: 'LAST_MONTH', label: 'Tháng trước' },
  { value: 'THIS_QUARTER', label: 'Quý này' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
  { value: 'CUSTOM', label: 'Theo thời gian' }
]
// Kỳ so sánh: lùi đúng 1 đơn vị lịch; các kỳ khác lùi bằng số ngày của kỳ
const PREV_UNIT = {
  THIS_WEEK: 'week',
  THIS_MONTH: 'month',
  LAST_MONTH: 'month',
  THIS_QUARTER: 'quarter',
  THIS_YEAR: 'year'
}
const EMPTY_OPTIONS = { groups: [], services: [] }

const initFilters = StockID => {
  const [DateStart, DateEnd] = rangeOfPreset('THIS_MONTH')
  return {
    StockID: StockID || '',
    DatePreset: 'THIS_MONTH',
    DateStart,
    DateEnd,
    ServiceGroupID: '',
    ServiceID: ''
  }
}

const D = 'YYYY-MM-DD'

// Khoảng ngày + số ngày đã qua (tính đến hôm nay)
function makeRange(start, end) {
  const s = moment(start).startOf('day')
  const e = moment(end).startOf('day')
  const last = moment.min(e, moment().startOf('day'))
  return {
    from: s.format(D),
    to: e.format(D),
    days: Math.max(0, last.diff(s, 'day') + 1),
    label: s.isSame(e, 'day')
      ? s.format('DD/MM/YYYY')
      : `${s.format(s.isSame(e, 'year') ? 'DD/MM' : 'DD/MM/YYYY')} – ${e.format(
          'DD/MM/YYYY'
        )}`
  }
}

function makePeriod(f) {
  const def = rangeOfPreset('THIS_MONTH')
  const fixed = f.DatePreset !== 'CUSTOM' && rangeOfPreset(f.DatePreset)
  let [start, end] = fixed || [f.DateStart || def[0], f.DateEnd || def[1]]
  if (moment(end).isBefore(start)) [start, end] = [end, start]
  const cur = makeRange(start, end)
  const unit = PREV_UNIT[f.DatePreset]
  const len = moment(end).diff(moment(start), 'day') + 1
  const prev = unit
    ? makeRange(moment(start).subtract(1, unit), moment(end).subtract(1, unit))
    : makeRange(
        moment(start).subtract(len, 'day'),
        moment(start).subtract(1, 'day')
      )
  const preset = PRESETS.find(p => p.value === f.DatePreset)
  return {
    cur,
    prev,
    label:
      preset && preset.value !== 'CUSTOM'
        ? `${preset.label} (${cur.label})`
        : cur.label
  }
}

const numId = v => (/^\d+$/.test(String(v ?? '')) ? String(v) : '')
const errText = (error, name) => {
  const s = typeof error === 'string' ? error : error?.message || ''
  if (/khong_ton_tai/i.test(s))
    return `Chưa có API /api/v3/r23/dich-vu/${name} trên server.`
  return s || 'Không tải được dữ liệu'
}
// Gọi API /dich-vu/<name>, trả kết quả đã parse
function fetchService(name, params, parse) {
  return reportsApi.getServiceOverview(name, params).then(({ data: res }) => {
    if (res?.isRight) {
      PermissionHelpers.ErrorAccess(res.error)
      throw new Error('Bạn không có quyền xem báo cáo này.')
    }
    if (res?.error) throw new Error(errText(res.error, name))
    if (!sets(res).length)
      throw new Error(
        `API /dich-vu/${name} chưa trả dữ liệu (result = null) — kiểm tra xử lý API trên server.`
      )
    PermissionHelpers.HideErrorAccess()
    return parse(res)
  })
}

// Nạp 1 API theo khoá tham số `want` (giữ dữ liệu cũ khi đang tải lại)
function useServiceApi(name, parse, params, want) {
  const [st, setSt] = useState({ key: '', data: null, error: '' })
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!params || st.key === want) return undefined
    let off = false
    setLoading(true)
    fetchService(name, params, res => parse(res, params))
      .then(data => !off && setSt({ key: want, data, error: '' }))
      .catch(err => {
        console.log(err)
        if (!off)
          setSt(s => ({
            ...s,
            key: want,
            error: errText(err?.response?.data?.error || err, name)
          }))
      })
      .finally(() => !off && setLoading(false))
    return () => {
      off = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want])
  return [st, loading]
}

// Đặt lịch & Dịch vụ / Tổng quan dịch vụ và đặt lịch
//   tq-ds-luot: buổi dịch vụ (Tổng quan, Phân tích DV, Lịch & phụ phí, Liên chi nhánh, AI)
//   tq-nhan-vien-khach: phân tích đặt lịch · tq-danh-muc: nhóm / dịch vụ cho bộ lọc
function ServiceOverview() {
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
  const [detail, setDetail] = useState(null)
  const [catalog, setCatalog] = useState(null)
  const [reloadTick, setReloadTick] = useState(0)

  const stockName = useCallback(
    id =>
      Stocks.find(s => Number(s.ID) === Number(id))?.Title ||
      (id ? `Cơ sở #${id}` : '—'),
    [Stocks]
  )
  const selectedStock = useMemo(() => {
    const id = Number(filters.StockID)
    if (!id || (visibleStockIds && !visibleStockIds.includes(id))) return ''
    return id
  }, [filters.StockID, visibleStockIds])
  const StockName = selectedStock ? stockName(selectedStock) : 'Tất cả cơ sở'

  const period = useMemo(() => makePeriod(filters), [filters])
  const days = period.cur.days

  // Tham số chung — chờ có danh sách cơ sở được xem mới gọi API
  const params = useMemo(
    () =>
      visibleStockIds && (visibleStockIds.length || allStocks)
        ? {
            ...buildParams(
              {
                StockID: selectedStock,
                DateStart: period.cur.from,
                DateEnd: period.cur.to
              },
              visibleStockIds,
              allStocks
            ),
            PrevFrom: period.prev.from,
            PrevTo: period.prev.to,
            ServiceID: numId(filters.ServiceID),
            GroupID: numId(filters.ServiceGroupID)
          }
        : null,
    [
      visibleStockIds,
      allStocks,
      selectedStock,
      period,
      filters.ServiceID,
      filters.ServiceGroupID
    ]
  )
  const want = params ? `${JSON.stringify(params)}#${reloadTick}` : ''

  const catKey = params ? params.StockIDs : null
  useEffect(() => {
    if (catKey === null) return undefined
    let off = false
    fetchService(CATALOG_API, { StockIDs: catKey }, parseCatalog)
      .then(c => !off && c && setCatalog(c))
      .catch(err => console.log(err))
    return () => {
      off = true
    }
  }, [catKey])

  const [sv, svLoading] = useServiceApi(
    SESSIONS_API,
    parseSessions,
    params,
    want
  )
  const [bk, bkLoading] = useServiceApi(BOOKING_API, parseBooking, params, want)
  const reload = () => setReloadTick(x => x + 1)

  const bkData = bk.data
  const data = useMemo(() => {
    const a = sv.data
    if (!a) return null
    const pk = a.prevKpi
    return {
      agg: a,
      detail: a.detail,
      // Danh sách từng buổi: chỉ có khi kỳ ≤ 31 ngày (null nếu kỳ dài)
      sessions: a.sessions ? a.sessions.filter(s => s.inServe) : null,
      allSessions: a.sessions,
      expiry: a.expiry,
      metrics: {
        ...metricsFromKpi(a.kpi, days),
        ...bookingOverlay(bkData?.m)
      },
      prev:
        pk && Number(pk.Sessions)
          ? {
              ...metricsFromKpi(pk, period.prev.days),
              ...bookingOverlay(bkData?.prev)
            }
          : null
    }
  }, [sv.data, bkData, days, period.prev.days])

  // Cơ sở xuất hiện trong dữ liệu (cơ sở làm + cơ sở bán)
  const branches = useMemo(() => {
    const ids = new Set()
    ;(data?.agg.stocks || []).forEach(s => ids.add(s.id))
    ;(data?.agg.crossPairs || []).forEach(p => {
      ids.add(p.sell)
      ids.add(p.serve)
    })
    return [...ids]
      .filter(Boolean)
      .map(id => ({ id, name: stockName(id) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [data, stockName])

  const onStocksListChange = list => {
    setAllStocks((list || []).some(item => item.value === ''))
    setVisibleStockIds(
      (list || [])
        .map(item => Number(item.value))
        .filter(id => Number.isInteger(id) && id > 0)
    )
  }
  const onFilter = values => {
    if (JSON.stringify(values) === JSON.stringify(filters)) reload()
    else setFilters(values)
    setIsFilter(false)
  }
  // Click từ biểu đồ trong tab (vd. chọn dịch vụ) → cập nhật bộ lọc chính
  const setOne = (k, v) =>
    setFilters(f =>
      k === 'GroupID'
        ? { ...f, ServiceGroupID: String(v), ServiceID: '' }
        : k === 'ServiceID'
        ? { ...f, ServiceID: String(v) }
        : f
    )
  const clearService = () =>
    setFilters(f => ({ ...f, ServiceGroupID: '', ServiceID: '' }))

  const serviceOptions = catalog || EMPTY_OPTIONS
  const svcName = filters.ServiceID
    ? serviceOptions.services.find(
        s => String(s.value) === String(filters.ServiceID)
      )?.label || `Dịch vụ #${filters.ServiceID}`
    : filters.ServiceGroupID
    ? serviceOptions.groups.find(
        g => String(g.value) === String(filters.ServiceGroupID)
      )?.label || `Nhóm #${filters.ServiceGroupID}`
    : ''

  const current = TABS.find(t => t.id === tab)
  const Comp = current.Comp
  const noStock = visibleStockIds && !visibleStockIds.length && !allStocks
  const isBooking = tab === 'booking'
  // Tab đặt lịch cần API đặt lịch; các tab khác cần API buổi dịch vụ
  const st = isBooking ? bk : sv
  const loading = isBooking ? bkLoading : svLoading
  const ready = isBooking ? !!bk.data : !!data
  const fresh = st.key === want && !st.error
  const ctx = {
    ...(data || {}),
    bk: bk.data,
    branches,
    selectedStock,
    stockName,
    days,
    serviceCount: serviceOptions.services.length,
    detailMax: DETAIL_MAX_DAYS,
    period: period.label,
    onTab: id => {
      setTab(id)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    open: setDetail,
    setFilter: setOne
  }

  return (
    <div className="py-main">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">
            Tổng quan dịch vụ và đặt lịch
          </span>
          <span className="ps-0 ps-lg-3 text-muted d-block d-lg-inline-block">
            {StockName} · {period.label}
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
        onRefresh={reload}
        loading={svLoading || bkLoading}
        onStocksListChange={onStocksListChange}
        showDebtStatus={false}
        datePresets={PRESETS}
        serviceOptions={serviceOptions}
      />

      <div className={clsx('co-view fp sv', !showInfo && 'co-noinfo')}>
        <nav className="co-side" aria-label="Phân tích dịch vụ">
          <div className="co-side-title">Phân tích dịch vụ</div>
          {TABS.map(t => (
            <button
              key={t.id}
              type="button"
              className={clsx('co-tab', tab === t.id && 'on')}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setTab(t.id)}
            >
              <i className={`fa-regular ${t.icon}`} aria-hidden="true"></i>
              {t.name}
            </button>
          ))}
        </nav>

        <main className="co-main">
          <div className="co-head">
            <div>
              <h2>{current.name}</h2>
              <p>
                <i
                  className="fa-regular fa-location-dot"
                  aria-hidden="true"
                ></i>{' '}
                {StockName}
                <span className="sep">•</span>
                <i
                  className="fa-regular fa-calendar"
                  aria-hidden="true"
                ></i>{' '}
                {period.label}
                <span className="sep">•</span>
                <span className="sv-prev">So với: {period.prev.label}</span>
                {svcName && (
                  <>
                    <span className="sep">•</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-light py-0 px-2"
                      onClick={clearService}
                      title="Bỏ lọc dịch vụ"
                    >
                      <i className="fa-regular fa-tag" aria-hidden="true"></i>{' '}
                      {svcName}{' '}
                      <i className="fa-regular fa-xmark" aria-hidden="true"></i>
                    </button>
                  </>
                )}
              </p>
            </div>
            <div className="co-head-tools">
              <button
                type="button"
                className="co-btn co-refresh"
                onClick={reload}
                disabled={loading}
                aria-label="Làm mới"
                title="Làm mới"
              >
                <i
                  className={clsx(
                    'fa-regular fa-arrows-rotate',
                    loading && 'fa-spin'
                  )}
                  aria-hidden="true"
                ></i>
              </button>
              <InfoToggle show={showInfo} onToggle={toggleInfo} />
            </div>
          </div>

          {noStock ? (
            <div className="co-empty">
              Bạn chưa được cấp quyền xem cơ sở nào cho báo cáo này.
            </div>
          ) : st.error && st.key === want ? (
            <div className="co-empty is-error">
              {st.error}
              <button
                type="button"
                className="btn btn-sm btn-primary ms-2"
                onClick={reload}
              >
                Thử lại
              </button>
            </div>
          ) : !ready ? (
            <Skeleton rows={3} />
          ) : !isBooking &&
            !data.metrics.completedCount &&
            !data.agg.crossTotal.total &&
            fresh ? (
            <div className="co-empty sv-none">
              <p>Không có buổi dịch vụ nào phù hợp với bộ lọc hiện tại.</p>
              {svcName && (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={clearService}
                >
                  Bỏ lọc dịch vụ
                </button>
              )}
            </div>
          ) : (
            <div className={clsx(!fresh && 'is-dim')}>
              <Comp key={tab} ctx={ctx} />
            </div>
          )}
        </main>
      </div>

      <ServiceDrawer
        item={detail}
        onHide={() => setDetail(null)}
        open={setDetail}
        stockName={stockName}
      />
    </div>
  )
}

export default ServiceOverview
