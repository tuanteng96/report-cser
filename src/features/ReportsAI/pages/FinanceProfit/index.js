import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import FilterListAdvanced from 'src/components/Filter/FilterListAdvanced'
import reportsApi from 'src/api/reports.api'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { rangeOfPreset, presetLabel } from 'src/helpers/DatePresets'
import {
  apiErrorText,
  buildParams,
  sets,
  vnDate
} from '../CustomerOverview/query'
import { InfoToggle, Skeleton, useInfoToggle } from '../CustomerOverview/ui'
import { API, PARSERS, TAB_APIS } from './query'
import {
  TabOverview,
  TabProducts,
  TabServices,
  TabAdjustments,
  TabCosts,
  TabCashflow,
  TabLiabilities,
  TabAI
} from './Tabs'
import DetailDrawer from './DetailDrawer'
import '../CustomerOverview/CustomerOverview.css'
import './FinanceProfit.css'

const TABS = [
  {
    id: 'overview',
    name: 'Tổng quan',
    icon: 'fa-gauge-high',
    Comp: TabOverview
  },
  {
    id: 'products',
    name: 'Lợi nhuận sản phẩm',
    icon: 'fa-box',
    Comp: TabProducts
  },
  {
    id: 'services',
    name: 'Lợi nhuận dịch vụ',
    icon: 'fa-scissors',
    Comp: TabServices
  },
  {
    id: 'adjustments',
    name: 'Điều chỉnh lợi nhuận',
    icon: 'fa-scale-balanced',
    Comp: TabAdjustments
  },
  { id: 'costs', name: 'Phân tích chi phí', icon: 'fa-wallet', Comp: TabCosts },
  {
    id: 'cashflow',
    name: 'Dòng tiền',
    icon: 'fa-money-bill-wave',
    Comp: TabCashflow
  },
  {
    id: 'liabilities',
    name: 'Tài sản & công nợ',
    icon: 'fa-university',
    Comp: TabLiabilities
  },
  { id: 'ai', name: 'AI Advisor', icon: 'fa-brain', Comp: TabAI }
]

// Tài chính & Lợi nhuận / Tổng quan tài chính — mỗi tab gọi API riêng; Tổng quan + AI ghép số liệu các tab
function FinanceProfit() {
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
  const [detail, setDetail] = useState(null)
  const [store, setStore] = useState({}) // { [paramsKey]: { [tab]: data } }
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState({})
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

  // Tham số gửi API: { StockIDs, From, To } — chờ có danh sách cơ sở được xem
  const params = useMemo(
    () =>
      visibleStockIds && (visibleStockIds.length || allStocks)
        ? buildParams(
            { ...filters, StockID: selectedStock },
            visibleStockIds,
            allStocks
          )
        : null,
    [filters, selectedStock, visibleStockIds, allStocks]
  )
  const pkey = params ? JSON.stringify(params) : ''

  const load = useCallback(
    (t, force = false) => {
      const name = API[t]
      if (!name || !params) return
      const id = `${pkey}#${t}`
      if (inflight.current[id] || (!force && store[pkey]?.[t])) return
      inflight.current[id] = true
      setPending(p => ({ ...p, [id]: true }))
      setErrors(e => ({ ...e, [id]: '' }))
      reportsApi
        .getFinanceOverview(name, params)
        .then(({ data: res }) => {
          if (res?.isRight) {
            PermissionHelpers.ErrorAccess(res.error)
            return
          }
          if (res?.error) throw new Error(apiErrorText(res.error, name))
          if (!sets(res).length)
            throw new Error(
              `API /tai-chinh/${name} chưa trả dữ liệu (result = null) — kiểm tra xử lý API trên server.`
            )
          const parsed = PARSERS[t](res)
          setStore(s => ({ ...s, [pkey]: { ...(s[pkey] || {}), [t]: parsed } }))
          PermissionHelpers.HideErrorAccess()
        })
        .catch(err => {
          console.log(err)
          setErrors(e => ({
            ...e,
            [id]: apiErrorText(err?.response?.data?.error || err, name)
          }))
        })
        .finally(() => {
          delete inflight.current[id]
          setPending(p => {
            const x = { ...p }
            delete x[id]
            return x
          })
        })
    },
    [params, pkey, store]
  )

  // Mỗi tab có thể cần nhiều API (API đầu tiên là chính của tab)
  const tabApis = TAB_APIS[tab] || []
  useEffect(() => {
    tabApis.forEach(a => load(a))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, load])

  const onRefresh = () => {
    setStore(s => {
      const x = { ...s }
      delete x[pkey]
      return x
    })
  }

  const onStocksListChange = list => {
    setAllStocks((list || []).some(item => item.value === ''))
    setVisibleStockIds(
      (list || [])
        .map(item => Number(item.value))
        .filter(id => Number.isInteger(id) && id > 0)
    )
  }

  const onFilter = values => {
    if (JSON.stringify(values) === JSON.stringify(filters)) onRefresh()
    else setFilters(values)
    setIsFilter(false)
  }

  const current = TABS.find(t => t.id === tab)
  const Comp = current.Comp
  const live = tabApis.length > 0
  const mainApi = tabApis[0]
  const tabLoading = tabApis.some(a => pending[`${pkey}#${a}`])
  const tabError = errors[`${pkey}#${mainApi}`]
  const tabData = store[pkey]?.[mainApi]
  const allData = store[pkey] || {}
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
            Tổng quan tài chính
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

      <div className={clsx('co-view fp', !showInfo && 'co-noinfo')}>
        <nav className="co-side" aria-label="Phân tích tài chính">
          <div className="co-side-title">Phân tích tài chính</div>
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
              {live ? (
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
              ) : (
                <span className="fp-demo">
                  <i className="fa-regular fa-flask" aria-hidden="true"></i> Dữ
                  liệu demo
                </span>
              )}
              <InfoToggle show={showInfo} onToggle={toggleInfo} />
            </div>
          </div>

          {visibleStockIds && !visibleStockIds.length && !allStocks ? (
            <div className="co-empty">
              Bạn chưa được cấp quyền xem cơ sở nào cho báo cáo này.
            </div>
          ) : !live ? (
            <Comp open={setDetail} />
          ) : tabError ? (
            <div className="co-empty is-error">
              {tabError}
              <button
                type="button"
                className="btn btn-sm btn-primary ms-2"
                onClick={() => tabApis.forEach(a => load(a, true))}
              >
                Thử lại
              </button>
            </div>
          ) : !tabData ? (
            <Skeleton rows={3} />
          ) : (
            <div className={clsx(tabLoading && 'is-dim')}>
              <Comp
                open={setDetail}
                data={tabData}
                all={allData}
                range={params}
                goTab={setTab}
                pending={tabApis.slice(1).some(a => pending[`${pkey}#${a}`])}
                compare={!selectedStock}
                stockName={stockName}
                onPickStock={id => setFilters(f => ({ ...f, StockID: id }))}
              />
            </div>
          )}
        </main>
      </div>

      <DetailDrawer item={detail} onHide={() => setDetail(null)} />
    </div>
  )
}

export default FinanceProfit
