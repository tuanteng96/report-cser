import React from 'react'
import { NavLink } from 'react-router-dom'
import clsx from 'clsx'
import './DebtSwitch.css'

// Giống NavBar: production chạy trong trang admin (#rp:)
const hasRouter = () =>
  !process.env.NODE_ENV || process.env.NODE_ENV === 'development'
    ? ''
    : '/admin/?mdl20=R23&act20=index#rp:'

// Menu "Khóa nợ / Tặng": 2 nút chuyển qua lại, mặc định Khóa nợ
const ITEMS = [
  {
    key: 'lock',
    title: 'Khóa nợ',
    icon: 'fa-lock',
    path: '/cong-no/khoa-no'
  },
  { key: 'gift', title: 'Tặng', icon: 'fa-gift', path: '/cong-no/tang' }
]

// Desktop: đặt cạnh nút bộ lọc · Mobile (mobile=true): hàng riêng dưới tiêu đề
export default function DebtSwitch({ active = 'lock', mobile = false }) {
  return (
    <nav
      className={clsx(
        'dbs',
        mobile ? 'is-mobile d-flex d-md-none' : 'd-none d-md-flex'
      )}
      aria-label="Khóa nợ / Tặng"
    >
      {ITEMS.map(x => (
        <NavLink
          key={x.key}
          to={hasRouter() + x.path}
          className={clsx('dbs-btn', active === x.key && 'on')}
          aria-current={active === x.key ? 'page' : undefined}
        >
          <i className={`fa-regular ${x.icon}`} aria-hidden="true"></i>
          {x.title}
        </NavLink>
      ))}
    </nav>
  )
}
