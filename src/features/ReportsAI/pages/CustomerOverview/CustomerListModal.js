import React, { useEffect, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import reportsApi from 'src/api/reports.api'
import TablePagination from 'src/components/Tables/TablePagination'
import {
  API,
  apiErrorText,
  parseList,
  fmtNum,
  fmtMoney,
  fmtVND,
  vnDate
} from './query'

// Cột giá trị theo ô được bấm: [nhãn V, định dạng V, nhãn V2, định dạng V2]
const money = v => fmtVND(v)
const num = v => fmtNum(v)
const yes = v => (Number(v) ? 'Có' : 'Chưa')
const SPEND = ['Doanh số kỳ', money, 'Số đơn', num]
const VISIT = ['Doanh số kỳ', money, 'Số lần đến', num]
const VALUE_COLS = {
  NEW: SPEND,
  ACTIVE: VISIT,
  RETURNING: VISIT,
  RETAINED: VISIT,
  LOST: ['Doanh số kỳ trước', money, 'Lần đến kỳ trước', num],
  SOURCE: VISIT,
  BUYERS: SPEND,
  VISITS: ['Số lần đến', num, 'Buổi DV', num],
  ROUTINE: ['Buổi DV', num, 'Số lần đến', num],
  WALLET: ['Ví + thẻ tiền', money, 'Trong đó ví', money],
  CHURN: ['Số ngày chưa quay lại', num],
  APP_USERS: ['Ngày từ lần mở App cuối', num],
  MAU: ['Ngày từ lần mở App cuối', num],
  APP_CONV: ['Số lượt', num],
  APP_BOOK: ['Số lịch', num],
  MONTH: ['Doanh số tháng', money, 'Số lần đến', num],
  DIM: SPEND,
  R30: ['Đã quay lại', yes],
  R60: ['Đã quay lại', yes],
  R90: ['Đã quay lại', yes],
  FORGOT: ['Giá trị tồn', money, 'Buổi còn', num],
  EXPIRING: ['Buổi còn ít nhất', num, 'Số ngày đến hạn', num],
  BADDEBT: ['Công nợ', money],
  DEBT: ['Công nợ', money],
  SINGLE: SPEND,
  SVC_ONLY: SPEND,
  MIX: SPEND,
  CROSS: SPEND,
  SPEND: SPEND,
  RET_SPLIT: ['Doanh số kỳ', money, 'Buổi DV', num],
  STOCK: SPEND,
  RFM: ['Chi tiêu 365 ngày', money, 'Số đơn', num],
  REWARD: ['Số lần đổi', num],
  MINIGAME: ['Số giải', num, 'Đã dùng', num],
  TIER_UP: ['Điểm hạng', money, 'Số lần đổi hạng', num],
  TIER_DOWN: ['Điểm hạng', money, 'Số lần đổi hạng', num]
}

const fullPhone = p => {
  const s = String(p || '').trim()
  return /^\d{9}$/.test(s) ? `0${s}` : s
}

export default function CustomerListModal({
  show,
  onHide,
  def,
  params,
  stockName
}) {
  const [page, setPage] = useState({ Pi: 1, Ps: 20 })
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [state, setState] = useState({
    loading: false,
    rows: [],
    total: 0,
    pageCount: 0,
    error: ''
  })
  const reqId = useRef(0)

  // Mở ô khác -> về trang 1, xoá tìm kiếm
  useEffect(() => {
    if (show) {
      setPage(p => (p.Pi === 1 ? p : { ...p, Pi: 1 }))
      setQ('')
      setQuery('')
    }
  }, [show, def?.key, def?.sub])

  useEffect(() => {
    if (!show || !def || !params) return
    const id = ++reqId.current
    setState(s => ({ ...s, loading: true, error: '' }))
    reportsApi
      .getCustomerOverview(API.list, {
        ...params,
        Key: def.key,
        Sub: def.sub || '',
        Q: query,
        PageIndex: page.Pi,
        PageSize: page.Ps
      })
      .then(({ data }) => {
        if (id !== reqId.current) return
        if (data?.isRight || data?.error) {
          setState({
            loading: false,
            rows: [],
            total: 0,
            pageCount: 0,
            error: apiErrorText(data.error, API.list)
          })
          return
        }
        setState({ loading: false, error: '', ...parseList(data) })
      })
      .catch(
        () =>
          id === reqId.current &&
          setState(s => ({
            ...s,
            loading: false,
            error: 'Không tải được danh sách'
          }))
      )
  }, [show, def, params, page, query])

  const cols = VALUE_COLS[def?.key] || []
  const start = (page.Pi - 1) * page.Ps

  return (
    <Modal
      show={show}
      onHide={onHide}
      size="xl"
      centered
      scrollable
      dialogClassName="co-modal"
    >
      <Modal.Header closeButton>
        <Modal.Title>
          {def?.title || 'Danh sách khách hàng'}
          <span className="co-modal-count">
            {state.loading ? '…' : `${fmtNum(state.total)} khách`}
          </span>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <form
          className="co-search"
          onSubmit={e => {
            e.preventDefault()
            setPage(p => ({ ...p, Pi: 1 }))
            setQuery(q.trim())
          }}
        >
          <i className="fa-regular fa-magnifying-glass" aria-hidden="true"></i>
          <input
            type="search"
            className="form-control"
            placeholder="Tìm tên, số điện thoại, mã khách…"
            aria-label="Tìm khách"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Tìm
          </button>
        </form>
        {state.error ? (
          <div className="co-empty is-error">{state.error}</div>
        ) : (
          <div className="co-table-wrap co-list" aria-busy={state.loading}>
            <table className="co-table">
              <thead>
                <tr>
                  <th className="c">#</th>
                  <th>Khách hàng</th>
                  <th>Cơ sở</th>
                  <th>Ngày tạo</th>
                  <th>Lần đến gần nhất</th>
                  {cols[0] && <th className="r">{cols[0]}</th>}
                  {cols[2] && <th className="r">{cols[2]}</th>}
                  <th className="r">Đã chi tiêu</th>
                  <th className="r">Ví + thẻ tiền</th>
                  <th className="r">Công nợ</th>
                </tr>
              </thead>
              <tbody>
                {state.loading && !state.rows.length ? (
                  <tr>
                    <td colSpan={10} className="co-empty">
                      Đang tải…
                    </td>
                  </tr>
                ) : !state.rows.length ? (
                  <tr>
                    <td colSpan={10} className="co-empty">
                      Không có khách nào
                    </td>
                  </tr>
                ) : (
                  state.rows.map((r, i) => (
                    <tr
                      key={r.MemberID}
                      className={state.loading ? 'is-dim' : ''}
                    >
                      <td className="c co-muted">{start + i + 1}</td>
                      <td>
                        <div className="b">
                          {r.FullName || `#${r.MemberID}`}
                        </div>
                        <div className="co-muted">
                          {fullPhone(r.MobilePhone)}
                          {r.HandCardID ? ` · ${r.HandCardID}` : ''} · #
                          {r.MemberID}
                        </div>
                      </td>
                      <td>{stockName(r.ByStockID)}</td>
                      <td>{vnDate(r.CreateDate)}</td>
                      <td>
                        {vnDate(r.LastVisit) || (
                          <span className="co-muted">–</span>
                        )}
                      </td>
                      {cols[0] && (
                        <td className="r b">
                          {r.V === null || r.V === undefined
                            ? '–'
                            : cols[1](r.V)}
                        </td>
                      )}
                      {cols[2] && (
                        <td className="r">
                          {r.V2 === null || r.V2 === undefined
                            ? '–'
                            : cols[3](r.V2)}
                        </td>
                      )}
                      <td className="r">{fmtMoney(r.DaChiTieu)}</td>
                      <td className="r">
                        {fmtMoney((r.Vi || 0) + (r.TheTien || 0))}
                      </td>
                      <td className={r.No > 0 ? 'r co-bad' : 'r'}>
                        {fmtMoney(r.No)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <TablePagination
          className="mt-15px"
          pageCount={state.pageCount}
          filters={page}
          sizes={[20, 50, 100, 500]}
          onPagesChange={({ Pi, Ps }) => setPage({ Pi, Ps })}
        />
      </Modal.Body>
    </Modal>
  )
}
