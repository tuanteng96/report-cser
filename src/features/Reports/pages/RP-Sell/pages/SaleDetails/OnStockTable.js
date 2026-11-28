import React, { useMemo, useState } from 'react'
import { buildOnStock, matchRow } from './onStock'
import './OnStockTable.css'

const fmt = v =>
  Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 })

/**
 * Chế độ "Theo cơ sở": mỗi dòng 1 mặt hàng, mỗi cột 1 cơ sở được xem, cột cuối là Tổng.
 * data: phản hồi r27@OrderQtyByStock ({ lst: [...] })
 */
export default function OnStockTable({
  data,
  loading,
  selectedId,
  roleStocks
}) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState({ key: null, dir: 'desc' }) // key: null | 'title' | 'code' | 'total' | stockId

  const { columns, rows, totals, grand } = useMemo(
    () => buildOnStock(data?.lst, { selectedId, roleStocks }),
    [data, selectedId, roleStocks]
  )

  const shown = useMemo(() => {
    const list = rows.filter(r => matchRow(r, q))
    if (!sort.key) return list
    const val = r =>
      sort.key === 'title' || sort.key === 'code'
        ? r[sort.key]
        : sort.key === 'total'
        ? r.total
        : r.byStock[sort.key] || 0
    const m = sort.dir === 'asc' ? 1 : -1
    return list.slice().sort((a, b) => {
      const x = val(a)
      const y = val(b)
      return typeof x === 'string' ? x.localeCompare(y, 'vi') * m : (x - y) * m
    })
  }, [rows, q, sort])

  const onSort = key =>
    setSort(s =>
      s.key === key
        ? s.dir === 'desc'
          ? { key, dir: 'asc' }
          : { key: null, dir: 'desc' }
        : {
            key,
            dir: typeof key === 'string' && key !== 'total' ? 'asc' : 'desc'
          }
    )

  const Th = ({ k, children, className = '' }) => {
    const active = sort.key === k
    return (
      <th
        scope="col"
        className={className}
        aria-sort={
          active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'
        }
      >
        <button
          type="button"
          className={`os-sort ${active ? 'is-active' : ''}`}
          onClick={() => onSort(k)}
        >
          {children}
          <span className="os-sort-ic" aria-hidden="true">
            {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
          </span>
        </button>
      </th>
    )
  }

  return (
    <div className="os">
      <div className="os-head">
        <div>
          <div className="os-title">Danh sách SP, DV bán ra theo cơ sở</div>
          <div className="os-sub">
            {rows.length} mặt hàng · {columns.length} cơ sở · Tổng số lượng{' '}
            <b>{fmt(grand)}</b>
          </div>
        </div>
        <input
          type="search"
          className="os-search"
          placeholder="Tìm theo tên hoặc mã mặt hàng"
          aria-label="Tìm theo tên hoặc mã mặt hàng"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      <div className="os-scroll" aria-busy={loading}>
        {loading ? (
          <div className="os-loading">
            <div className="spinner spinner-primary" />
          </div>
        ) : !shown.length ? (
          <div className="os-empty">
            {rows.length
              ? 'Không có mặt hàng khớp từ khoá.'
              : 'Không có mặt hàng nào bán ra trong khoảng ngày này.'}
          </div>
        ) : (
          <table className="os-table">
            <thead>
              <tr>
                <Th k="title" className="os-c-name">
                  Tên mặt hàng
                </Th>
                <Th k="code" className="os-c-code">
                  Mã
                </Th>
                {columns.map(c => (
                  <Th key={c.id} k={c.id} className="os-r os-c-stock">
                    {c.title}
                  </Th>
                ))}
                <Th k="total" className="os-r os-c-total">
                  Tổng
                </Th>
              </tr>
            </thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.key}>
                  <th scope="row" className="os-c-name">
                    {r.title}
                  </th>
                  <td className="os-c-code">{r.code || '–'}</td>
                  {columns.map(c => {
                    const v = r.byStock[c.id] || 0
                    return (
                      <td
                        key={c.id}
                        className={`os-r os-num ${v ? '' : 'is-zero'}`}
                      >
                        {v ? fmt(v) : '–'}
                      </td>
                    )
                  })}
                  <td className="os-r os-num os-c-total">{fmt(r.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="os-c-name">
                  Tổng
                </th>
                <td className="os-c-code" />
                {columns.map(c => (
                  <td key={c.id} className="os-r os-num">
                    {totals[c.id] ? fmt(totals[c.id]) : '–'}
                  </td>
                ))}
                <td className="os-r os-num os-c-total">{fmt(grand)}</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>
      {q && !loading && rows.length > 0 && (
        <div className="os-note">
          Đang lọc {shown.length}/{rows.length} mặt hàng — dòng Tổng tính trên
          tất cả mặt hàng.
        </div>
      )}
    </div>
  )
}
