import React from 'react'
import { Offcanvas } from 'react-bootstrap'
import clsx from 'clsx'
import { money, num } from './mock'

const Row = ({ label, value, cls }) =>
  value === undefined || value === null || value === '' ? null : (
    <div className="fp-dl-row">
      <span>{label}</span>
      <b className={cls}>{value}</b>
    </div>
  )

const Explain = ({ tone, children }) => (
  <div className={clsx('fp-note', `tone-${tone}`)}>
    <i className="fa-regular fa-scale-balanced" aria-hidden="true"></i>
    <p>
      <b>Giải thích nghiệp vụ: </b>
      {children}
    </p>
  </div>
)

// Ô tiền: thiếu số liệu thì ẩn dòng
const m = v => (v === undefined || v === null ? undefined : money(v))
const pctV = v => `${(v || 0).toFixed(1).replace('.', ',')}%`

function Body({ type, data: d }) {
  const x = d.detail || {}
  if (type === 'card_expired')
    return (
      <>
        <Explain tone="green">
          Thẻ tiền đã hết hạn trong kỳ. Số dư còn lại (tính tới hết ngày cuối
          kỳ) được ghi nhận thành điều chỉnh <b>TĂNG</b> lợi nhuận quản trị.
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở" value={d.branch} />
          <Row label="Thẻ" value={d.ref} cls="text-primary" />
          <Row label="Mệnh giá thẻ" value={m(x.nominal)} />
          <Row label="Đã sử dụng" value={m(x.used)} />
          <Row label="Số dư hết hạn" value={m(x.remain)} />
          <Row label="Ngày hết hạn" value={x.expired} />
          <Row
            label="Điều chỉnh TĂNG lợi nhuận"
            value={`+${money(d.amount)}`}
            cls="co-good"
          />
          <Row label="Lý do" value={x.reason} />
        </div>
      </>
    )
  if (type === 'promo')
    return (
      <>
        <Explain tone="amber">
          Ưu đãi = mệnh giá thẻ − giá khách mua (ToPay / Qty), ghi nhận một lần
          tại thời điểm phát hành thẻ, giảm trừ trực tiếp vào lợi nhuận.
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở phát hành" value={d.branch} />
          <Row label="Thẻ" value={d.ref} cls="text-primary" />
          <Row label="Giá khách mua" value={m(x.paid)} />
          <Row label="Mệnh giá thẻ" value={m(x.nominal)} />
          <Row
            label="Số tiền điều chỉnh (ưu đãi)"
            value={`-${money(x.promo)}`}
            cls="fp-amber"
          />
        </div>
      </>
    )
  if (type === 'debt')
    return (
      <>
        <Explain tone="rose">
          Kết thúc dịch vụ khi khách còn nợ: phần không thu hồi được ghi nhận
          điều chỉnh <b>GIẢM</b> lợi nhuận = OrderToPayAdj − Value.
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở" value={d.branch} />
          <Row label="Nội dung" value={d.ref} cls="text-primary" />
          <Row label="Ngày" value={x.date} />
          <Row
            label="Phải trả điều chỉnh (OrderToPayAdj)"
            value={m(x.toPayAdj)}
          />
          <Row label="Giá trị (Value)" value={m(x.cash)} />
          <Row
            label="Nợ không thu hồi"
            value={`-${money(x.writeOff)}`}
            cls="co-bad"
          />
        </div>
      </>
    )
  if (type === 'wallet_gift' || type === 'wallet_recover') {
    const gift = type === 'wallet_gift'
    return (
      <>
        <Explain tone={gift ? 'amber' : 'green'}>
          {gift ? (
            <>
              Tiền tặng vào ví khách (MemberMoney.Value &gt; 0), ghi nhận điều
              chỉnh <b>GIẢM</b> lợi nhuận.
            </>
          ) : (
            <>
              Tiền đã tặng vào ví bị thu hồi (MemberMoney.Value &lt; 0), ghi
              nhận điều chỉnh <b>TĂNG</b> lợi nhuận.
            </>
          )}
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở" value={d.branch} />
          <Row label="Ngày" value={x.date} />
          <Row label="Nội dung" value={x.reason} />
          <Row label="Giá trị ví (Value)" value={m(x.value)} />
          <Row
            label={gift ? 'Điều chỉnh GIẢM' : 'Điều chỉnh TĂNG'}
            value={`${gift ? '-' : '+'}${money(Math.abs(d.amount))}`}
            cls={gift ? 'co-bad' : 'co-good'}
          />
        </div>
      </>
    )
  }
  if (type === 'lock')
    return (
      <>
        <Explain tone="amber">
          Khóa nợ / tặng đơn — kết thúc nợ: số tiền khách còn nợ được khóa hoặc
          tặng, không thu nữa, ghi nhận điều chỉnh <b>GIẢM</b> lợi nhuận = Value
          của phiếu.
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở" value={d.branch} />
          <Row label="Ngày" value={x.date} />
          <Row label="Nội dung" value={x.reason} />
          <Row
            label="Số tiền khóa nợ / tặng đơn"
            value={`-${money(x.lock)}`}
            cls="co-bad"
          />
        </div>
      </>
    )
  if (type === 'return')
    return (
      <>
        <Explain tone="rose">
          Đơn trả hàng (Orders.Status = cancel, IsReturn = đơn gốc). Lợi nhuận
          bị trả = doanh thu trả − SL × giá vốn, ghi nhận điều chỉnh <b>GIẢM</b>{' '}
          lợi nhuận.
        </Explain>
        <div className="fp-dl">
          <Row label="Khách hàng" value={d.customer} />
          <Row label="Cơ sở" value={d.branch} />
          <Row label="Ngày trả" value={x.date} />
          <Row label="Đơn gốc" value={x.origin ? `#${x.origin}` : ''} />
          <Row label="Sản phẩm" value={d.ref} cls="text-primary" />
          <Row label="Số lượng trả" value={x.qty === null ? '' : num(x.qty)} />
          <Row label="Doanh thu trả" value={m(x.revenue)} />
          <Row label="Giá vốn" value={m(x.cogs)} />
          <Row
            label="Lợi nhuận bị trả"
            value={`${x.profit > 0 ? '-' : '+'}${money(Math.abs(x.profit))}`}
            cls={x.profit > 0 ? 'co-bad' : 'co-good'}
          />
        </div>
      </>
    )
  if (type === 'cash')
    return (
      <div className="fp-dl">
        <Row label="Mã giao dịch" value={d.id} />
        <Row label="Ngày" value={d.date} />
        <Row label="Loại" value={d.type === 'in' ? 'Tiền thu' : 'Tiền chi'} />
        <Row label="Phân loại" value={d.category} />
        <Row label="Cơ sở" value={d.branch} />
        <Row label="Tham chiếu" value={d.ref} cls="text-primary" />
        <Row label="Diễn giải" value={d.desc} />
        <Row
          label="Số tiền"
          value={`${d.type === 'in' ? '+' : '-'}${money(d.amount)}`}
          cls={d.type === 'in' ? 'co-good' : 'co-bad'}
        />
      </div>
    )
  if (type === 'cost')
    return (
      <div className="fp-dl">
        <Row label="Khoản mục" value={d.name} />
        <Row label="Nhóm" value={d.group} />
        <Row label="Giá trị" value={money(d.value)} cls="co-bad" />
        <Row label="Tỷ trọng" value={pctV(d.share)} />
        <Row label="Kỳ trước" value={money(d.prev)} />
        <Row
          label="Biến động"
          value={
            typeof d.change === 'number'
              ? `${d.change >= 0 ? '+' : '−'}${pctV(Math.abs(d.change))}`
              : '—'
          }
          cls={d.change > 0 ? 'co-bad' : d.change < 0 ? 'co-good' : ''}
        />
      </div>
    )
  if (type === 'inv') {
    const q = v => num(Math.round(v * 100) / 100)
    return (
      <div className="fp-dl">
        <Row label="Tên" value={d.name} />
        <Row label="Mã" value={d.code} />
        <Row label="Nhóm" value={d.type} />
        <Row label="Tồn đầu" value={q(d.start)} />
        <Row label="Nhập" value={q(d.in)} cls="co-good" />
        <Row label="Xuất bán" value={q(d.sell)} />
        <Row label="Xuất dùng" value={q(d.use)} />
        <Row label="Xuất kho" value={q(d.out)} />
        <Row
          label="Tồn cuối"
          value={q(d.end)}
          cls={d.end < 0 ? 'co-bad' : ''}
        />
        <Row
          label="Giá vốn"
          value={d.cost > 0 ? money(d.cost) : 'Chưa khai báo'}
          cls={d.cost > 0 ? '' : 'fp-amber'}
        />
        <Row label="Giá trị tồn" value={money(d.value)} />
      </div>
    )
  }
  return (
    <div className="fp-dl">
      <Row label="Tên" value={d.name} />
      <Row label="Mã" value={d.code} />
      <Row label="Phân loại" value={d.category || d.type || d.group} />
      {d.sales !== undefined && <Row label="Đã bán" value={num(d.sales)} />}
      {d.priceBase !== undefined && (
        <Row
          label="Giá vốn / đơn vị"
          value={d.priceBase > 0 ? money(d.priceBase) : 'Chưa khai báo'}
          cls={d.priceBase > 0 ? '' : 'fp-amber'}
        />
      )}
      {d.sessions !== undefined && <Row label="Lượt làm" value={d.sessions} />}
      {d.revenue !== undefined && (
        <Row label="Doanh thu" value={money(d.revenue)} />
      )}
      {d.cogs !== undefined && (
        <Row label="Giá vốn" value={money(d.cogs)} cls="co-bad" />
      )}
      {d.profit !== undefined && (
        <Row label="Lợi nhuận" value={money(d.profit)} cls="co-good" />
      )}
      {typeof d.margin === 'number' && (
        <Row
          label="Biên lợi nhuận"
          value={`${d.margin.toFixed(1).replace('.', ',')}%`}
        />
      )}
      {d.perSession !== undefined && (
        <Row label="LN bình quân / buổi" value={money(d.perSession)} />
      )}
      {d.value !== undefined && <Row label="Giá trị" value={money(d.value)} />}
    </div>
  )
}

const TITLES = {
  card_expired: 'Chi tiết điều chỉnh — Thẻ hết hạn',
  promo: 'Chi tiết điều chỉnh — Ưu đãi thẻ',
  debt: 'Chi tiết điều chỉnh — Xóa nợ',
  lock: 'Chi tiết điều chỉnh — Khóa nợ, tặng đơn',
  wallet_gift: 'Chi tiết điều chỉnh — Tặng tiền vào ví',
  wallet_recover: 'Chi tiết điều chỉnh — Thu hồi tặng tiền vào ví',
  return: 'Chi tiết điều chỉnh — Trả hàng sản phẩm',
  cash: 'Chi tiết giao dịch dòng tiền',
  item: 'Chi tiết khoản mục',
  cost: 'Chi tiết khoản mục chi phí',
  inv: 'Chi tiết tồn kho'
}

export default function DetailDrawer({ item, onHide }) {
  return (
    <Offcanvas
      show={!!item}
      onHide={onHide}
      placement="end"
      className="co-modal fp-drawer"
    >
      <Offcanvas.Header closeButton closeLabel="Đóng">
        <Offcanvas.Title>{item ? TITLES[item.type] : ''}</Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        {item && <Body {...item} />}
        <p className={item?.live ? 'd-none' : 'co-note mt-3 mb-0'}>
          Dữ liệu demo — sẽ hiển thị lịch sử giao dịch thật khi kết nối API.
        </p>
      </Offcanvas.Body>
    </Offcanvas>
  )
}
