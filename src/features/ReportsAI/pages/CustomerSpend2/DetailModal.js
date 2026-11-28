import React, { useEffect, useState } from 'react'
import { Modal } from 'react-bootstrap'
import clsx from 'clsx'
import reportsApi from 'src/api/reports.api'
import { PriceHelper } from 'src/helpers/PriceHelper'
import { apiErrorText, fmtDate, modeLabel, parseDetail } from './query'

const vnd = v => PriceHelper.formatVND(v)

/* Popup từng lần thu tiền của 1 khách, cùng bộ lọc của danh sách (View = DETAIL) */
function DetailModal({ show, onHide, member, params }) {
  const [state, setState] = useState({ loading: false, rows: [], error: '' })

  useEffect(() => {
    if (!show || !member?.MemberID || !params) return
    let alive = true
    setState({ loading: true, rows: [], error: '' })
    reportsApi
      .getCustomerSpend2({
        ...params,
        MemberID: member.MemberID,
        View: 'DETAIL'
      })
      .then(({ data: res }) => {
        if (!alive) return
        if (res?.error) throw new Error(apiErrorText(res.error))
        setState({ loading: false, rows: parseDetail(res), error: '' })
      })
      .catch(err => {
        if (alive)
          setState({ loading: false, rows: [], error: apiErrorText(err) })
      })
    return () => {
      alive = false
    }
  }, [show, member, params])

  const total = state.rows.reduce((s, r) => s + r.Amt, 0)
  const totalNew = state.rows.reduce((s, r) => s + (r.IsNew ? r.Amt : 0), 0)

  return (
    <Modal
      show={show}
      onHide={onHide}
      size="xl"
      centered
      scrollable
      dialogClassName="cs2-modal"
    >
      <Modal.Header closeButton>
        <Modal.Title>
          <div className="cs2-modal__title">
            {member?.FullName || 'Khách hàng'}
            <span className="cs2-modal__sub">
              {member?.MobilePhone} · {fmtDate(params?.From)} –{' '}
              {fmtDate(params?.To)} · {modeLabel(params?.Mode)}
            </span>
          </div>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="cs2-modal__stats">
          <div>
            <span>Bán mới</span>
            <b>{vnd(totalNew)}</b>
          </div>
          <div>
            <span>Thu nợ</span>
            <b>{vnd(total - totalNew)}</b>
          </div>
          <div className="is-total">
            <span>Tổng chi tiêu</span>
            <b>{vnd(total)}</b>
          </div>
        </div>
        {state.loading && (
          <div className="cs2-empty">
            <span className="spinner spinner-primary me-3"></span>Đang tải…
          </div>
        )}
        {!state.loading && state.error && (
          <div className="cs2-empty text-danger">{state.error}</div>
        )}
        {!state.loading && !state.error && !state.rows.length && (
          <div className="cs2-empty">Không có lần thu nào.</div>
        )}
        {!state.loading && state.rows.length > 0 && (
          <div className="cs2-table-wrap">
            <table className="cs2-table">
              <thead>
                <tr>
                  <th>Ngày thu</th>
                  <th>Mã đơn</th>
                  <th>Ngày đơn</th>
                  <th className="text-end">Số tiền</th>
                  <th>Phương thức</th>
                  <th>Cơ sở thu</th>
                  <th>Loại</th>
                  <th>Thanh toán cho</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((r, i) => (
                  <tr key={i}>
                    <td data-label="Ngày thu" className="cs2-nowrap">
                      {fmtDate(r.PayDate, 'DD/MM/YYYY HH:mm')}
                    </td>
                    <td data-label="Mã đơn">#{r.OrderID}</td>
                    <td data-label="Ngày đơn" className="cs2-nowrap">
                      {fmtDate(r.OrderDate, 'DD/MM/YYYY')}
                      {r.OrderStockName &&
                        r.OrderStockName !== r.PayStockName && (
                          <div className="cs2-muted">{r.OrderStockName}</div>
                        )}
                    </td>
                    <td
                      data-label="Số tiền"
                      className="text-end fw-600 cs2-nowrap"
                    >
                      {vnd(r.Amt)}
                    </td>
                    <td data-label="Phương thức">{r.MethodName}</td>
                    <td data-label="Cơ sở thu">{r.PayStockName}</td>
                    <td data-label="Loại">
                      <span
                        className={clsx(
                          'cs2-badge',
                          r.IsNew ? 'is-new' : 'is-debt'
                        )}
                      >
                        {r.TypeName}
                      </span>
                    </td>
                    <td data-label="Thanh toán cho" className="cs2-prods">
                      {r.Prods}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Tổng {state.rows.length} lần thu</td>
                  <td className="text-end">{vnd(total)}</td>
                  <td colSpan={4}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Modal.Body>
    </Modal>
  )
}

export default DetailModal
