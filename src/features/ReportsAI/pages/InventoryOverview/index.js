import React, { useCallback, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import clsx from 'clsx'
import moment from 'moment'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import FilterListAdvanced from 'src/components/Filter/FilterListAdvanced'
import { rangeOfPreset } from 'src/helpers/DatePresets'
import { buildParams } from '../CustomerOverview/query'
import { InfoToggle, Skeleton, useInfoToggle } from '../CustomerOverview/ui'
import { useInv } from './api'
import {
  groupTree,
  kpisOf,
  makeMatch,
  parseCatalog,
  parseForecast,
  parseStock,
  parseTrend,
  parseUsage
} from './calc'
import {
  InvDrawer,
  TabAlerts,
  TabForecast,
  TabMaterials,
  TabMovements,
  TabOverview,
  TabRetail
} from './Tabs'
import '../CustomerOverview/CustomerOverview.css'
import '../FinanceProfit/FinanceProfit.css'
import './InventoryOverview.css'

const TABS = [
  {
    id: 'overview',
    name: 'Tổng quan',
    icon: 'fa-gauge-high',
    Comp: TabOverview
  },
  { id: 'retail', name: 'Tồn kho sản phẩm', icon: 'fa-box', Comp: TabRetail },
  {
    id: 'movements',
    name: 'Xuất nhập & Biến động',
    icon: 'fa-arrow-right-arrow-left',
    Comp: TabMovements
  },
  {
    id: 'materials',
    name: 'NVL & Tiêu hao',
    icon: 'fa-flask',
    Comp: TabMaterials
  },
  {
    id: 'forecast',
    name: 'Dự báo nhu cầu NVL',
    icon: 'fa-bolt',
    Comp: TabForecast
  },
  {
    id: 'alerts',
    name: 'Cảnh báo & Hiệu quả',
    icon: 'fa-shield-exclamation',
    Comp: TabAlerts
  }
]

// Kỳ báo cáo (bộ lọc chung FilterListAdvanced)
const PRESETS = [
  { value: 'THIS_MONTH', label: 'Tháng này' },
  { value: 'LAST_MONTH', label: 'Tháng trước' },
  { value: 'LAST_3_MONTHS', label: '3 tháng trước' },
  { value: 'LAST_6_MONTHS', label: '6 tháng trước' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
  { value: 'CUSTOM', label: 'Theo thời gian' }
]

const initFilters = StockID => {
  const [DateStart, DateEnd] = rangeOfPreset('THIS_MONTH')
  return {
    StockID: StockID || '',
    DatePreset: 'THIS_MONTH',
    DateStart,
    DateEnd,
    CategoriesTK: null, // Loại: null = tất cả · 0 = Sản phẩm · 1 = Nguyên vật liệu
    CategoriesId: null, // Phân nhóm (Products.Type)
    BrandId: null // Nhà cung cấp (Products.Manu)
  }
}
const fmtD = d => moment(d).format('DD/MM/YYYY')
const EMPTY_CAT = { groups: [], groupName: {}, manuName: {}, tags: [] }

// Kho & Hàng tồn / Tổng quan kho — API /ton-kho/tq-* (sql/kho-tong-quan/KHO_TQ_*.sql)
function InventoryOverview() {
  const { CrStockID, Stocks } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID || '',
    Stocks: auth?.Info?.Stocks || []
  }))
  const [showInfo, toggleInfo] = useInfoToggle()
  const [tab, setTab] = useState('overview')
  const [detail, setDetail] = useState(null)
  const [isFilter, setIsFilter] = useState(false)
  const [filters, setFilters] = useState(() => initFilters(CrStockID))
  const [visibleStockIds, setVisibleStockIds] = useState(null)
  const [allStocks, setAllStocks] = useState(false)
  const [slowDays, setSlowDays] = useState(45)
  const [tick, setTick] = useState(0)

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
  const scopeName = selectedStock ? stockName(selectedStock) : 'Tất cả cơ sở'

  // Kỳ báo cáo
  const range = useMemo(() => {
    const fixed =
      filters.DatePreset !== 'CUSTOM' && rangeOfPreset(filters.DatePreset)
    let [s, e] = fixed || [
      filters.DateStart || new Date(),
      filters.DateEnd || new Date()
    ]
    if (moment(e).isBefore(s)) [s, e] = [e, s]
    return { s, e }
  }, [filters])
  const preset = PRESETS.find(p => p.value === filters.DatePreset)
  const periodLabel = `${fmtD(range.s)} – ${fmtD(range.e)}`
  const period =
    preset && preset.value !== 'CUSTOM'
      ? `${preset.label} (${periodLabel})`
      : periodLabel

  // Tham số API — chờ có danh sách cơ sở được xem
  const params = useMemo(
    () =>
      visibleStockIds && (visibleStockIds.length || allStocks)
        ? buildParams(
            { StockID: selectedStock, DateStart: range.s, DateEnd: range.e },
            visibleStockIds,
            allStocks
          )
        : null,
    [visibleStockIds, allStocks, selectedStock, range]
  )
  const scopeParams = useMemo(
    () => (params ? { StockIDs: params.StockIDs } : null),
    [params]
  )
  const trendParams = useMemo(
    () => (params ? { StockIDs: params.StockIDs, To: params.To } : null),
    [params]
  )

  const cat = useInv(
    'tq-danh-muc',
    useMemo(() => ({}), [])
  )
  const stock = useInv('tq-ton-kho', params, tick)
  const trendRaw = useInv('tq-xu-huong', trendParams, tick)
  const usageRaw = useInv('tq-tieu-hao', params, tick)
  const fcRaw = useInv('tq-du-bao', scopeParams, tick)

  const catalog = useMemo(
    () => (cat.data ? parseCatalog(cat.data) : EMPTY_CAT),
    [cat.data]
  )
  // Bộ lọc mã hàng (Loại, Phân nhóm, Nhà cung cấp) — lọc trên giao diện
  const type = filters.CategoriesTK ? Number(filters.CategoriesTK.value) : null
  const groupId = filters.CategoriesId ? Number(filters.CategoriesId.value) : 0
  const manuId = filters.BrandId ? Number(filters.BrandId.value) : 0
  const match = useMemo(
    () =>
      makeMatch({
        type,
        groups: groupTree(catalog.groups, groupId),
        manu: manuId
      }),
    [type, groupId, manuId, catalog.groups]
  )
  const hasProdFilter = type !== null || !!groupId || !!manuId

  const sk = useMemo(
    () =>
      stock.data && params
        ? parseStock(stock.data, { from: params.From, to: params.To, slowDays })
        : null,
    [stock.data, params, slowDays]
  )
  const items = useMemo(() => (sk ? sk.items.filter(match) : []), [sk, match])
  const k = useMemo(
    () => (sk ? kpisOf(items, sk.days, slowDays) : null),
    [items, sk, slowDays]
  )
  const itemOk = useCallback(
    id => {
      if (!hasProdFilter) return true
      const it = sk?.byId.get(id)
      return it ? match(it) : false
    },
    [hasProdFilter, sk, match]
  )
  const trend = useMemo(
    () => ({
      ...trendRaw,
      data: trendRaw.data ? parseTrend(trendRaw.data) : null
    }),
    [trendRaw]
  )
  const usage = useMemo(
    () => ({
      ...usageRaw,
      data: usageRaw.data ? parseUsage(usageRaw.data) : null
    }),
    [usageRaw]
  )
  const fc = useMemo(
    () => ({
      ...fcRaw,
      data: fcRaw.data
        ? parseForecast(
            fcRaw.data,
            hasProdFilter ? match : () => true,
            sk?.byId
          )
        : null
    }),
    [fcRaw, hasProdFilter, match, sk]
  )

  const current = TABS.find(t => t.id === tab)
  const Comp = current.Comp
  const noStock = visibleStockIds && !visibleStockIds.length && !allStocks
  const loading =
    stock.loading || trendRaw.loading || usageRaw.loading || fcRaw.loading
  const onTab = id => {
    setTab(id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const ctx = {
    k,
    items,
    sk,
    trend,
    usage,
    fc,
    catalog,
    params,
    period,
    scopeName,
    stockName,
    slowDays,
    setSlowDays,
    hasProdFilter,
    itemOk,
    onTab,
    open: setDetail,
    openItem: x =>
      setDetail({
        type: 'item',
        title: x.name,
        subtitle: `${x.code} • ${x.isNVL ? 'Nguyên vật liệu' : 'Sản phẩm'} • ${
          catalog.groupName[x.group] || 'Chưa phân nhóm'
        }`,
        data: x
      }),
    openDoc: (id, code) =>
      setDetail({ type: 'doc', title: `Phiếu ${code}`, data: { id } })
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
    if (JSON.stringify(values) === JSON.stringify(filters)) setTick(x => x + 1)
    else setFilters(values)
    setIsFilter(false)
  }

  return (
    <div className="py-main">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">
            Tổng quan kho
          </span>
          <span className="ps-0 ps-lg-3 text-muted d-block d-lg-inline-block">
            {scopeName} · {period}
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
        onRefresh={() => {
          setTick(x => x + 1)
          setIsFilter(false)
        }}
        loading={loading}
        onStocksListChange={onStocksListChange}
        showDebtStatus={false}
        datePresets={PRESETS}
        categoriesSPNVL
        fieldLabels={{ CategoriesId: 'Phân nhóm', BrandId: 'Nhà cung cấp' }}
      />

      <div className={clsx('co-view fp iv', !showInfo && 'co-noinfo')}>
        <nav className="co-side" aria-label="Phân tích kho">
          <div className="co-side-title">Phân tích kho</div>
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
                {scopeName}
                <span className="sep">•</span>
                <i
                  className="fa-regular fa-calendar"
                  aria-hidden="true"
                ></i>{' '}
                {period}
                {hasProdFilter && (
                  <>
                    <span className="sep">•</span>
                    <i
                      className="fa-regular fa-filter"
                      aria-hidden="true"
                    ></i>{' '}
                    {[
                      type === 1 ? 'NVL' : type === 0 ? 'Sản phẩm' : '',
                      groupId ? filters.CategoriesId.label : '',
                      manuId ? filters.BrandId.label : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </>
                )}
              </p>
            </div>
            <div className="co-head-tools">
              <button
                type="button"
                className="co-btn co-refresh"
                onClick={() => setTick(x => x + 1)}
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
          ) : stock.error && !sk ? (
            <div className="co-empty is-error">
              {stock.error}
              <button
                type="button"
                className="btn btn-sm btn-primary ms-2"
                onClick={() => setTick(x => x + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : !sk || !k ? (
            <Skeleton rows={3} />
          ) : (
            <div className={clsx(!stock.fresh && 'is-dim')}>
              <Comp key={tab} ctx={ctx} />
            </div>
          )}
        </main>
      </div>

      <InvDrawer
        item={detail}
        onHide={() => setDetail(null)}
        ctx={sk ? ctx : null}
      />
    </div>
  )
}

export default InventoryOverview
