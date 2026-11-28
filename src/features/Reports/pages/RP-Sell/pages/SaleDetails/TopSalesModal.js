import React, { useEffect, useMemo, useState } from 'react'
import { Modal } from 'react-bootstrap'
import moment from 'moment'
import reportsApi from 'src/api/reports.api'
import { PriceHelper } from 'src/helpers/PriceHelper'
import { TOP_LIMIT, TOP_MODES, TOP_TABS, tabCounts, topList } from './topSales'
import './TopSalesModal.css'

const FORMAT_LABEL = { 1: 'SP, NVL', 2: 'DV, PP', 3: 'Thẻ tiền' }
const fmtQty = v =>
  Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })

/**
 * Popup TOP bán hàng (mode="qty") / TOP doanh số (mode="money")
 * theo bộ lọc của trang: cơ sở + khoảng ngày. 4 tab: Tất cả · SP, NVL · DV, PP · Thẻ tiền.
 */
export default function TopSalesModal({
  mode,
  onHide,
  stockId,
  stockName,
  dateStart,
  dateEnd
}) {
  const show = !!mode
  const cfg = TOP_MODES[mode] || TOP_MODES.qty
  const [tab, setTab] = useState('all')
  const [state, setState] = useState({ loading: false, list: [], error: '' })

  const from = moment(dateStart).format('DD/MM/YYYY')
  const to = moment(dateEnd).format('DD/MM/YYYY')

  useEffect(() => {
    if (show) setTab('all')
  }, [show, mode])

  useEffect(() => {
    if (!show) return
    let alive = true
    setState({ loading: true, list: [], error: '' })
    reportsApi
      .getListTopSalesDetail({
        StockID: stockId || '',
        DateStart: from,
        DateEnd: to,
        TopType: ''
      })
      .then(({ data }) => {
        if (!alive) return
        if (data?.isRight || (data?.error && !data?.result)) {
          setState({
            loading: false,
            list: [],
            error:
              (typeof data.error === 'string' && data.error) ||
              'Bạn không có quyền xem báo cáo TOP bán hàng.'
          })
          return
        }
        setState({ loading: false, list: data?.result || [], error: '' })
      })
      .catch(
        () =>
          alive &&
          setState({
            loading: false,
            list: [],
            error: 'Không tải được dữ liệu.'
          })
      )
    return () => {
      alive = false
    }
    // tải lại khi mở popup hoặc đổi bộ lọc; đổi tab chỉ lọc tại chỗ
  }, [show, stockId, from, to])

  const counts = useMemo(() => tabCounts(state.list), [state.list])
  const current = TOP_TABS.find(t => t.key === tab) || TOP_TABS[0]
  const rows = useMemo(
    () => topList(state.list, { format: current.format, sortKey: cfg.sortKey }),
    [state.list, current.format, cfg.sortKey]
  )
  const maxVal = rows.length ? Number(rows[0][cfg.sortKey]) || 0 : 0

  const onTabKey = e => {
    const i = TOP_TABS.findIndex(t => t.key === tab)
    let next = null
    if (e.key === 'ArrowRight') next = TOP_TABS[(i + 1) % TOP_TABS.length]
    if (e.key === 'ArrowLeft')
      next = TOP_TABS[(i - 1 + TOP_TABS.length) % TOP_TABS.length]
    if (next) {
      e.preventDefault()
      setTab(next.key)
      document.getElementById(`ts-tab-${next.key}`)?.focus()
    }
  }

  return (
    <Modal
      show={show}
      onHide={onHide}
      size="lg"
      centered
      scrollable
      dialogClassName="ts-dlg"
      aria-labelledby="ts-title"
    >
      <Modal.Header closeButton closeLabel="Đóng" className="ts-head">
        <div>
          <h3 className="ts-title" id="ts-title">
            {cfg.title}
          </h3>
          <div className="ts-meta">
            {cfg.hint} · {stockName} · {from} – {to}
          </div>
        </div>
      </Modal.Header>
      <div
        className="ts-tabs"
        role="tablist"
        aria-label="Loại mặt hàng"
        onKeyDown={onTabKey}
      >
        {TOP_TABS.map(t => (
          <button
            key={t.key}
            id={`ts-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            aria-controls="ts-panel"
            tabIndex={tab === t.key ? 0 : -1}
            className={`ts-tab ${tab === t.key ? 'is-active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
            {!state.loading && (
              <span className="ts-count">{counts[t.key] || 0}</span>
            )}
          </button>
        ))}
      </div>
      <Modal.Body className="ts-body" aria-busy={state.loading}>
        <div id="ts-panel" role="tabpanel" aria-labelledby={`ts-tab-${tab}`}>
          {state.loading && (
            <div className="ts-loading">
              <div className="spinner spinner-primary" />
            </div>
          )}
          {!state.loading && state.error && (
            <div className="ts-error" role="alert">
              {state.error}
            </div>
          )}
          {!state.loading && !state.error && !rows.length && (
            <div className="ts-empty">
              Không có mặt hàng nào trong khoảng ngày này.
            </div>
          )}
          {!state.loading && !state.error && rows.length > 0 && (
            <>
              <table className="ts-table">
                <colgroup>
                  <col className="ts-c-rank" />
                  <col />
                  <col className="ts-c-qty" />
                  <col className="ts-c-money" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="ts-c">
                      #
                    </th>
                    <th scope="col">Tên mặt hàng</th>
                    <th
                      scope="col"
                      className={`ts-r ${mode === 'qty' ? 'is-sort' : ''}`}
                    >
                      SL
                    </th>
                    <th
                      scope="col"
                      className={`ts-r ${mode === 'money' ? 'is-sort' : ''}`}
                    >
                      Doanh số
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const v = Number(r[cfg.sortKey]) || 0
                    const w =
                      maxVal > 0
                        ? Math.max(2, Math.round((v / maxVal) * 100))
                        : 0
                    return (
                      <tr key={`${r.ProdTitle}-${i}`}>
                        <td className="ts-c">
                          <span
                            className={`ts-rank ${
                              i < 3 ? `is-top is-top${i + 1}` : ''
                            }`}
                          >
                            {i + 1}
                          </span>
                        </td>
                        <td>
                          <div className="ts-name">
                            {r.ProdTitle}
                            {current.format === null &&
                              FORMAT_LABEL[r.Format] && (
                                <span className={`ts-badge f${r.Format}`}>
                                  {FORMAT_LABEL[r.Format]}
                                </span>
                              )}
                          </div>
                          <div className="ts-bar" aria-hidden="true">
                            <i style={{ width: `${w}%` }} />
                          </div>
                        </td>
                        <td
                          className={`ts-r ts-num ${
                            mode === 'qty' ? 'is-sort' : ''
                          }`}
                        >
                          {fmtQty(r.SumQTy)}
                        </td>
                        <td
                          className={`ts-r ts-num ${
                            mode === 'money' ? 'is-sort' : ''
                          }`}
                        >
                          {PriceHelper.formatVND(r.SumTopay)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {counts[tab] > TOP_LIMIT && (
                <div className="ts-foot">
                  Hiển thị {TOP_LIMIT} / {counts[tab]} mặt hàng đứng đầu
                </div>
              )}
            </>
          )}
        </div>
      </Modal.Body>
    </Modal>
  )
}
