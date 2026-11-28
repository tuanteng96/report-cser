import React from 'react'
import { NavLink } from 'react-router-dom'
import './ServiceLinks.css'

// Giống NavBar: production chạy trong trang admin (#rp:)
const hasRouter = () =>
  !process.env.NODE_ENV || process.env.NODE_ENV === 'development'
    ? ''
    : '/admin/?mdl20=R23&act20=index#rp:'

// 2 báo cáo đã bỏ khỏi menu "Đặt lịch & Dịch vụ", mở từ trang Dịch vụ thực hiện
export const SERVICE_LINKS = [
  { title: 'Dịch vụ làm khác điểm', path: '/dich-vu/dv-diem-sd-diem-khac' },
  { title: 'Dịch vụ chưa upload ảnh', path: '/dich-vu/dich-vu-chua-upload-anh' }
]

export default function ServiceLinks({ className = '' }) {
  return (
    <nav className={`svl ${className}`} aria-label="Báo cáo liên quan">
      {SERVICE_LINKS.map(l => (
        <NavLink key={l.path} to={hasRouter() + l.path} className="svl-link">
          {l.title}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </NavLink>
      ))}
    </nav>
  )
}
