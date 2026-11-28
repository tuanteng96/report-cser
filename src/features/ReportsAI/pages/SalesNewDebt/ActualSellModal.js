import React, { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import reportsApi from 'src/api/reports.api'
import { BrowserHelpers } from 'src/helpers/BrowserHelpers'
import { money, vnDate } from './format'
import { buildActualSell } from './actualSell'

// 3 cột giá trị, mỗi cột = ô số tiền + ô % riêng (tiêu đề căn với số tiền)
const VALUE_COLS = [
  { key: 'total', pct: 'totalPct', label: 'Tổng' },
  { key: 'cash', pct: 'cashPct', label: 'TM / CK / QT' },
  { key: 'wallet', pct: 'walletPct', label: 'Ví, Thẻ tiền' }
]

const Pct = ({ v }) =>
  v === null || v === undefined ? null : (
    <span className={`sp-as-pct ${v ? '' : 'is-zero'}`}>{v}%</span>
  )

function GroupTable({ group }) {
  const { label, total, rows } = group
  return (
    <section className={`sp-as-sec sp-as-${group.key}`}>
      <h4>{label}</h4>
      <div className="sp-as-scroll">
        <table className="sp-as-table">
          <colgroup>
            <col className="sp-as-c1" />
            {VALUE_COLS.map(c => (
              <React.Fragment key={c.key}>
                <col />
                <col className="sp-as-cp" />
              </React.Fragment>
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Loại</th>
              {VALUE_COLS.map(c => (
                <React.Fragment key={c.key}>
                  <th scope="col" className="sp-r">
                    {c.label}
                  </th>
                  <th aria-hidden="true" />
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="sp-as-total">
              <th scope="row">{total.label}</th>
              {VALUE_COLS.map(c => (
                <React.Fragment key={c.key}>
                  <td className="sp-r">{money(total[c.key])}</td>
                  <td />
                </React.Fragment>
              ))}
            </tr>
            {rows.map(r => (
              <tr key={r.key}>
                <th scope="row">{r.label}</th>
                {VALUE_COLS.map(c => (
                  <React.Fragment key={c.key}>
                    <td className="sp-r">{money(r[c.key])}</td>
                    <td className="sp-as-pcell">
                      <Pct v={r[c.pct]} />
                    </td>
                  </React.Fragment>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/**
 * Popup phân bổ doanh số bán mới - thu nợ theo SP / DV / Thẻ tiền
 * (API của trang Doanh số thực thu cũ), theo bộ lọc hiện tại: cơ sở + khoảng ngày.
 * stockId: '' = tất cả cơ sở (giống trang cũ).
 */
export default function ActualSellModal({
  show,
  onHide,
  stockId,
  from,
  to,
  stockName
}) {
  const [state, setState] = useState({
    loading: false,
    groups: null,
    error: ''
  })

  useEffect(() => {
    if (!show) return
    let alive = true
    setState({ loading: true, groups: null, error: '' })
    reportsApi
      .getListActualSell(
        BrowserHelpers.getRequestParamsList({
          StockID: stockId || '',
          Pi: 1,
          Ps: 15,
          DateStart: from,
          DateEnd: to
        })
      )
      .then(({ data }) => {
        if (!alive) return
        if (data?.isRight || data?.error) {
          setState({
            loading: false,
            groups: null,
            error:
              (typeof data.error === 'string' && data.error) ||
              'Bạn không có quyền xem doanh số thực thu.'
          })
          return
        }
        setState({
          loading: false,
          groups: buildActualSell(data?.result),
          error: ''
        })
      })
      .catch(() => {
        if (alive)
          setState({
            loading: false,
            groups: null,
            error: 'Không tải được dữ liệu.'
          })
      })
    return () => {
      alive = false
    }
  }, [show, stockId, from, to])

  return (
    <Modal
      show={show}
      onHide={onHide}
      size="lg"
      centered
      scrollable
      dialogClassName="sp-dlg"
      aria-labelledby="sp-as-title"
    >
      <Modal.Header closeButton closeLabel="Đóng" className="sp-as-head">
        <div>
          <h3 className="sp-dlg-title" id="sp-as-title">
            Phân bổ doanh số bán mới - Thu nợ
          </h3>
          <div className="sp-as-meta">
            Theo sản phẩm - Dịch vụ - Thẻ tiền · {stockName} · {vnDate(from)} –{' '}
            {vnDate(to)}
          </div>
        </div>
      </Modal.Header>
      <Modal.Body className="sp-dlg-body sp-as-body" aria-busy={state.loading}>
        {state.loading && (
          <div className="sp-loading">
            <div className="spinner spinner-primary" />
          </div>
        )}
        {!state.loading && state.error && (
          <div className="sp-as-error" role="alert">
            {state.error}
          </div>
        )}
        {!state.loading &&
          state.groups &&
          state.groups.map(g => <GroupTable key={g.key} group={g} />)}
      </Modal.Body>
    </Modal>
  )
}
