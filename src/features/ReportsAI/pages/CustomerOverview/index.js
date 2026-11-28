import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import _ from 'lodash'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import FilterListAdvanced from 'src/components/Filter/FilterListAdvanced'
import reportsApi from 'src/api/reports.api'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { rangeOfPreset, presetLabel } from 'src/helpers/DatePresets'
import {
  API,
  apiErrorText,
  sets,
  TAB_APIS,
  buildParams,
  parseOverview,
  parseTrend,
  parseDemographics,
  parseRetention,
  parseBehavior,
  parseComparison,
  parseRfm,
  parseApp,
  vnDate
} from './query'
import { InfoToggle, Skeleton, useInfoToggle } from './ui'
import {
  TabOverview,
  TabDemographics,
  TabRetention,
  TabBehavior
} from './TabsA'
import { TabComparison, TabRfm, TabApp, TabInsights } from './TabsB'
import CustomerListModal from './CustomerListModal'
import './CustomerOverview.css'

const TABS = [
  {
    id: 'overview',
    name: 'Tổng quan',
    icon: 'fa-gauge-high',
    Comp: TabOverview
  },
  {
    id: 'demographics',
    name: 'Chân dung',
    icon: 'fa-chart-pie',
    Comp: TabDemographics
  },
  {
    id: 'retention',
    name: 'Tăng trưởng & Giữ chân',
    icon: 'fa-bullseye-arrow',
    Comp: TabRetention
  },
  {
    id: 'behavior',
    name: 'Hành vi & Chi tiêu',
    icon: 'fa-credit-card',
    Comp: TabBehavior
  },
  {
    id: 'comparison',
    name: 'So sánh cơ sở',
    icon: 'fa-code-compare',
    Comp: TabComparison
  },
  {
    id: 'rfm',
    name: 'Phân khúc RFM',
    icon: 'fa-users',
    Comp: TabRfm
  },
  { id: 'app', name: 'App & Loyalty', icon: 'fa-mobile-screen', Comp: TabApp },
  {
    id: 'insights',
    name: 'Gợi ý hành động',
    icon: 'fa-lightbulb',
    Comp: TabInsights
  }
]

const PARSERS = {
  overview: parseOverview,
  trend: parseTrend,
  demographics: parseDemographics,
  retention: parseRetention,
  behavior: parseBehavior,
  rfm: parseRfm,
  app: parseApp
}

// Khách hàng / Tổng quan khách hàng. Cơ sở được xem lấy theo quyền của "Danh sách khách hàng".
function CustomerOverview() {
  const { CrStockID, Stocks } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID || '',
    Stocks: auth?.Info?.Stocks || []
  }))
  const [filters, setFilters] = useState(() => {
    const [DateStart, DateEnd] = rangeOfPreset('THIS_MONTH')
    return {
      StockID: CrStockID || '',
      DatePreset: 'THIS_MONTH',
      DateStart,
      DateEnd
    }
  })
  const [visibleStockIds, setVisibleStockIds] = useState(null)
  const [allStocks, setAllStocks] = useState(false)
  const [showInfo, toggleInfo] = useInfoToggle()
  const [isFilter, setIsFilter] = useState(false)
  const [tab, setTab] = useState('overview')
  const [store, setStore] = useState({}) // { [paramsKey]: { [api]: data } }
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState({})
  const [listDef, setListDef] = useState(null)
  const inflight = useRef({})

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

  const params = useMemo(
    () =>
      visibleStockIds && visibleStockIds.length
        ? buildParams(
            { ...filters, StockID: selectedStock },
            visibleStockIds,
            allStocks
          )
        : null,
    [filters, selectedStock, visibleStockIds, allStocks]
  )
  const pkey = params ? JSON.stringify(params) : ''
  const data = store[pkey] || {}

  const load = useCallback(
    (api, force = false) => {
      if (!params) return
      const id = `${pkey}#${api}`
      if (inflight.current[id] || (!force && store[pkey]?.[api])) return
      inflight.current[id] = true
      setPending(p => ({ ...p, [id]: true }))
      setErrors(e => ({ ...e, [id]: '' }))
      reportsApi
        .getCustomerOverview(API[api], params)
        .then(({ data: res }) => {
          if (res?.isRight) {
            PermissionHelpers.ErrorAccess(res.error)
            return
          }
          if (res?.error) throw new Error(apiErrorText(res.error, API[api]))
          if (!sets(res).length)
            throw new Error(
              `API /khach-hang/${API[api]} chưa trả dữ liệu (result = null) — kiểm tra xử lý API trên server.`
            )
          const parsed =
            api === 'comparison'
              ? parseComparison(res, stockName)
              : PARSERS[api](res)
          setStore(s => ({
            ...s,
            [pkey]: { ...(s[pkey] || {}), [api]: parsed }
          }))
          PermissionHelpers.HideErrorAccess()
        })
        .catch(err => {
          console.log(err)
          setErrors(e => ({
            ...e,
            [id]: apiErrorText(err?.response?.data?.error || err, API[api])
          }))
        })
        .finally(() => {
          delete inflight.current[id]
          setPending(p => {
            const n = { ...p }
            delete n[id]
            return n
          })
        })
    },
    [params, pkey, store, stockName]
  )

  // Tải API của tab đang xem (mỗi API một lần cho mỗi bộ tham số)
  useEffect(() => {
    TAB_APIS[tab].forEach(api => load(api))
  }, [tab, load])

  const onStocksListChange = list => {
    // Có lựa chọn "Tất cả cơ sở" (value '') = được xem mọi cơ sở
    setAllStocks((list || []).some(item => item.value === ''))
    setVisibleStockIds(
      (list || [])
        .map(item => Number(item.value))
        .filter(id => Number.isInteger(id) && id > 0)
    )
  }

  const onFilter = values => {
    if (_.isEqual(values, filters)) onRefresh()
    else setFilters(values)
    setIsFilter(false)
  }
  const onRefresh = () => {
    setStore(s => {
      const n = { ...s }
      delete n[pkey]
      return n
    })
  }

  const apis = TAB_APIS[tab]
  const tabLoading = apis.some(a => pending[`${pkey}#${a}`])
  const tabError = apis.map(a => errors[`${pkey}#${a}`]).find(Boolean)
  const ready = apis.every(a => data[a])
  const current = TABS.find(t => t.id === tab)
  const Comp = current.Comp
  const period =
    filters.DatePreset && filters.DatePreset !== 'CUSTOM'
      ? `${presetLabel(filters.DatePreset)} (${vnDate(params?.From)} – ${vnDate(
          params?.To
        )})`
      : `${vnDate(params?.From)} – ${vnDate(params?.To)}`

  return (
    <div className="py-main">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">
            Tổng quan khách hàng
          </span>
          <span className="ps-0 ps-lg-3 text-muted d-block d-lg-inline-block">
            {StockName}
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
        onRefresh={onRefresh}
        loading={tabLoading}
        onStocksListChange={onStocksListChange}
        showDebtStatus={false}
      />

      <div className={clsx('co-view', !showInfo && 'co-noinfo')}>
        <nav className="co-side" aria-label="Phân tích khách hàng">
          <div className="co-side-title">Phân tích insight</div>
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
                {period}
              </p>
            </div>
            <div className="co-head-tools">
              <button
                type="button"
                className="co-btn co-refresh"
                onClick={onRefresh}
                disabled={tabLoading}
                aria-label="Làm mới"
              >
                <i
                  className={clsx(
                    'fa-regular fa-arrows-rotate',
                    tabLoading && 'fa-spin'
                  )}
                  aria-hidden="true"
                ></i>
              </button>
              <InfoToggle show={showInfo} onToggle={toggleInfo} />
            </div>
          </div>

          {visibleStockIds && !visibleStockIds.length ? (
            <div className="co-empty">
              Bạn chưa được cấp quyền xem cơ sở nào cho báo cáo này.
            </div>
          ) : tabError ? (
            <div className="co-empty is-error">
              {tabError}
              <button
                type="button"
                className="btn btn-sm btn-primary ms-2"
                onClick={() => apis.forEach(a => load(a, true))}
              >
                Thử lại
              </button>
            </div>
          ) : !ready ? (
            <Skeleton rows={3} />
          ) : (
            <div className={clsx(tabLoading && 'is-dim')}>
              <Comp data={data} open={setListDef} />
            </div>
          )}
        </main>
      </div>

      <CustomerListModal
        show={!!listDef}
        def={listDef}
        params={params}
        stockName={stockName}
        onHide={() => setListDef(null)}
      />
    </div>
  )
}

export default CustomerOverview
