/* eslint-disable jsx-a11y/anchor-is-valid */

import React, { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useWindowSize } from 'src/hooks/useWindowSize'
import PerfectScrollbar from 'react-perfect-scrollbar'
import clsx from 'clsx'
import { useSelector, useDispatch } from 'react-redux'
import { ToggleAside } from '../../layout/LayoutSlice'
import Swal from 'sweetalert2'

const perfectScrollbarOptions = {
  wheelSpeed: 2,
  wheelPropagation: false
}

const hasRouter = () => {
  if (!process.env.NODE_ENV || process.env.NODE_ENV === 'development') return ''
  return '/admin/?mdl20=R23&act20=index#rp:'
}

function NavBar(props) {
  const { isShowMobile, GlobalConfig } = useSelector(({ layout, auth }) => ({
    isShowMobile: layout.aside.isShowMobile,
    GlobalConfig: auth?.GlobalConfig
  }))
  const { width } = useWindowSize()
  const [IndexShow, setIndexShow] = useState('')
  const [locationCurent, setLocationCurrent] = useState('')

  const [MenuList] = useState([
    {
      Title: 'Báo cáo ngày',
      TitleKey: 'BAO_CAO_NGAY',
      IconClass: 'fa-regular fa-chart-pie icon',
      Href: hasRouter() + '/bao-cao-ngay',
      Children: [
        // Tạm ẩn — thay bằng "Tổng quan cơ sở" (xem lại giao diện cũ bằng nút trong trang đó)
        // {
        //   Title: 'Tổng quan',
        //   Href: hasRouter() + '/bao-cao-ngay/tong-quan'
        // },
        {
          Title: 'Tổng quan cơ sở',
          Href: hasRouter() + '/bao-cao-ngay/tong-quan-co-so'
        },
        // Tạm ẩn — dùng "Theo khách hàng" thay thế (trang & route vẫn giữ)
        // {
        //   Title: 'Khách hàng',
        //   Href: hasRouter() + '/bao-cao-ngay/khach-hang'
        // },
        {
          Title: 'Theo khách hàng',
          Href: hasRouter() + '/bao-cao-ngay/theo-khach-hang'
        }
      ]
    },
    {
      Title: 'Bán hàng',
      TitleKey: 'BAN_HANG',
      IconClass: 'fa-regular fa-cart-circle-check icon',
      Href: hasRouter() + '/ban-hang',
      Children: [
        {
          Title: 'Doanh số (Bán mới + Thu nợ)',
          Href: hasRouter() + '/ban-hang/ban-moi-thanh-toan-no'
        },
        {
          Title: 'Doanh số đơn hàng mới',
          Desc: 'Tiền thu từ các đơn hàng tạo trong kỳ, không bao gồm thu nợ đơn cũ.',
          Href: hasRouter() + '/ban-hang/doanh-so'
        },
        {
          Title: 'Doanh số thu nợ',
          Desc: 'Tiền thu trong kỳ từ các đơn hàng được tạo trước kỳ báo cáo.',
          Href: hasRouter() + '/ban-hang/thanh-toan-tra-no'
        },
        {
          Title: 'Doanh số cơ sở',
          Href: hasRouter() + '/ban-hang/doanh-so-co-so',
          hidden: !GlobalConfig?.Admin?.chuyennhuong_khacdiem
        },
        {
          Title: 'Tiền hàng',
          Href: hasRouter() + '/ban-hang/tien-hang',
          hidden: !GlobalConfig?.Admin?.chuyennhuong_khacdiem
        },
        {
          Title: 'Dịch vụ xuất hoá đơn',
          Href: hasRouter() + '/ban-hang/dich-vu-xuat-hoa-don',
          hidden: !GlobalConfig?.Admin?.chuyennhuong_khacdiem
        },
        {
          Title: 'Doanh số mới',
          Href: hasRouter() + '/ban-hang/ds-bc-2',
          hidden: !GlobalConfig?.Admin?.bao_cao_mely
        },
        {
          Title: 'Sản phẩm, dịch vụ bán ra',
          Href: hasRouter() + '/ban-hang/sp-dv-ban-ra'
        },
        {
          Title: 'Trả hàng',
          Href: hasRouter() + '/ban-hang/tra-hang'
        },
        {
          Title: 'Top bán hàng, doanh số',
          Href: hasRouter() + '/ban-hang/top-ban-hang-doanh-so',
          hidden: true // đã bỏ — xem bằng nút "TOP bán hàng" / "TOP doanh số" trong Sản phẩm, dịch vụ bán ra
        },
        {
          Title: 'Doanh số giảm trừ ( kết thúc thẻ, xóa buổi )',
          Href: hasRouter() + '/ban-hang/doanh-so-giam-tru'
        },
        {
          Title: 'Bảng giá',
          Href: hasRouter() + '/ban-hang/bang-gia'
        },
        {
          Title: 'Lợi nhuận',
          Href: hasRouter() + '/ban-hang/loi-nhuan'
        },
        {
          Title: 'Doanh số thực thu',
          Href: hasRouter() + '/ban-hang/doanh-so-thuc-thu',
          hidden: true // đã bỏ — xem bằng nút "Doanh số thực thu" trong Doanh số (Bán mới + Thu nợ)
        }
      ]
    },
    {
      Title: 'Đặt lịch & Dịch vụ',
      TitleKey: 'DICH_VU',
      IconClass: 'fa-regular fa-chart-waterfall icon',
      Href: hasRouter() + '/dich-vu/tong-quan-dich-vu',
      Children: [
        {
          Title: 'Tổng quan dịch vụ và đặt lịch',
          Desc: 'Phân tích dịch vụ và lịch hẹn: doanh thu, kênh đặt lịch, hủy / không đến, khung giờ, phụ phí, liên chi nhánh.',
          Href: hasRouter() + '/dich-vu/tong-quan-dich-vu'
        },
        {
          Title: 'Dịch vụ thực hiện',
          Desc: 'Danh sách thực hiện dịch vụ và tổng doanh số các buổi dịch vụ đã thực hiện.',
          Href: hasRouter() + '/dich-vu/tong-quan'
        },
        {
          Title: 'Tồn dịch vụ',
          Desc: 'Thẻ liệu trình của khách, thẻ bảo hành, thẻ còn buổi nhưng hết hạn.',
          Href: hasRouter() + '/dich-vu/ton-dich-vu'
        },
        {
          Title: 'Báo cáo đặt lịch',
          Href: hasRouter() + '/dich-vu/bao-cao-dat-lich'
        },
        {
          Title: 'Lịch sử nghiệp vụ',
          Desc: 'Chuyển nhượng, tặng, xóa buổi của thẻ liệu trình, thẻ tiền.',
          Href: hasRouter() + '/dich-vu/bao-cao-nghiep-vu'
        },
        // Đã bỏ khỏi menu — mở bằng link trong trang "Dịch vụ thực hiện"
        {
          Title: 'Dịch vụ làm khác điểm',
          Href: hasRouter() + '/dich-vu/dv-diem-sd-diem-khac',
          hidden: true
        },
        {
          Title: 'Dịch vụ chưa upload ảnh',
          Href: hasRouter() + '/dich-vu/dich-vu-chua-upload-anh',
          hidden: true
        }
      ]
    },
    {
      Title: 'Khách hàng',
      TitleKey: 'KHACH_HANG',
      IconClass: 'fa-regular fa-chart-user icon',
      Href: hasRouter() + '/khach-hang',
      Children: [
        {
          Title: 'Tổng quan khách hàng',
          Desc: 'Phân tích tăng trưởng, giữ chân, hành vi, RFM, App.',
          Href: hasRouter() + '/khach-hang/tong-quan-khach-hang'
        },
        {
          Title: 'Danh sách khách hàng',
          Href: hasRouter() + '/khach-hang/tong-quan'
        },
        {
          Title: 'Tổng hợp khách hàng',
          Href: hasRouter() + '/khach-hang/tong-hop'
        },
        // Chi tiêu cũ (Report1) — đã ẩn, thay bằng Chi tiêu mới /khach-hang/chi-tieu-2
        {
          Title: 'Chi tiêu (cũ)',
          Href: hasRouter() + '/khach-hang/chi-tieu',
          hidden: true
        },
        {
          Title: 'Chi tiêu',
          Href: hasRouter() + '/khach-hang/chi-tieu-2'
        },
        {
          Title: 'Sử dụng dịch vụ',
          Href: hasRouter() + '/khach-hang/su-dung-dich-vu'
        },
        {
          Title: 'Dự kiến',
          Href: hasRouter() + '/khach-hang/du-kien'
        },
        {
          Title: 'Tần suất sử dụng',
          Href: hasRouter() + '/khach-hang/tan-suat-su-dung'
        },
        {
          Title: 'Chuyển đổi',
          Href: hasRouter() + '/khach-hang/chuyen-doi',
          hidden: true
        }
      ]
    },
    {
      Title: 'Tài chính & Lợi nhuận',
      TitleKey: 'BAO_CAO_THU_CHI',
      IconClass: 'fa-regular fa-piggy-bank icon',
      Href: hasRouter() + '/bao-cao-thu-chi',
      Children: [
        {
          Title: 'Tổng quan tài chính',
          Desc: 'Phân tích doanh thu, lợi nhuận, chi phí, dòng tiền và tài sản.',
          Href: hasRouter() + '/bao-cao-thu-chi/tai-chinh-loi-nhuan'
        },
        {
          Title: 'Thu chi / Sổ quỹ',
          Href: hasRouter() + '/bao-cao-thu-chi/tong-quan'
        },
        // Menu "Công nợ" cũ đã gộp vào đây (route /cong-no/... giữ nguyên để giữ quyền)
        {
          Title: 'Công nợ',
          Href: hasRouter() + '/cong-no/danh-sach'
        },
        {
          // 1 menu, trong trang có 2 nút chuyển Khóa nợ / Tặng (mặc định Khóa nợ)
          Title: 'Khóa nợ / Tặng',
          Href: hasRouter() + '/cong-no/khoa-no',
          Alias: [hasRouter() + '/cong-no/tang']
        },
        {
          Title: 'Báo cáo tặng',
          Href: hasRouter() + '/cong-no/tang',
          hidden: true
        },
        {
          Title: 'Thanh toán các phương thức chuyển khoản',
          Href: hasRouter() + '/bao-cao-thu-chi/cac-phuong-thuc-thanh-toan'
        }
      ]
    },
    {
      Title: 'Nhân viên',
      TitleKey: 'NHAN_VIEN',
      IconClass: 'fa-regular fa-chart-candlestick icon',
      Href: hasRouter() + '/nhan-vien',
      Children: [
        {
          Title: 'Tổng quan nhân viên',
          Desc: 'Phân tích ngày công, ca dịch vụ, doanh số, KPI và quỹ lương.',
          Href: hasRouter() + '/nhan-vien/tong-quan-nhan-vien',
          // Ẩn khi khách dùng bảng lương riêng (bang-luong-2 / -3 / -4)
          hidden:
            GlobalConfig?.Admin?.Nola_chinhsachluongchitiet ||
            GlobalConfig?.Admin?.chinhsachluongchitiet ||
            GlobalConfig?.Admin?.queen_chinhsachluongchitiet
        },
        {
          Title: 'Lương ca dịch vụ',
          Href: hasRouter() + '/nhan-vien/luong-ca-dich-vu'
        },
        {
          Title: 'Hoa hồng',
          Href: hasRouter() + '/nhan-vien/hoa-hong'
        },
        {
          Title: 'Doanh số',
          Href: hasRouter() + '/nhan-vien/doanh-so'
        },
        {
          Title: 'Bảng lương',
          Href: hasRouter() + '/nhan-vien/bang-luong',
          hidden:
            GlobalConfig?.Admin?.Nola_chinhsachluongchitiet ||
            GlobalConfig?.Admin?.chinhsachluongchitiet ||
            GlobalConfig?.Admin?.queen_chinhsachluongchitiet
        },
        {
          Title: 'Bảng lương',
          Href: hasRouter() + '/nhan-vien/bang-luong-2',
          hidden:
            GlobalConfig?.Admin?.Nola_chinhsachluongchitiet ||
            !GlobalConfig?.Admin?.chinhsachluongchitiet
        },
        {
          Title: 'Bảng lương',
          Href: hasRouter() + '/nhan-vien/bang-luong-3',
          hidden:
            GlobalConfig?.Admin?.Nola_chinhsachluongchitiet ||
            !GlobalConfig?.Admin?.queen_chinhsachluongchitiet
        },
        {
          Title: 'Bảng lương',
          Href: hasRouter() + '/nhan-vien/bang-luong-4',
          hidden: !GlobalConfig?.Admin?.Nola_chinhsachluongchitiet
        }
      ]
    },
    {
      Title: 'Kho & Hàng tồn',
      TitleKey: 'TON_KHO',
      IconClass: 'fa-regular fa-chart-pie icon',
      Href: hasRouter() + '/ton-kho/tong-quan-kho',
      Children: [
        {
          Title: 'Tổng quan kho',
          Desc: 'Giá trị tồn, xuất nhập, tiêu hao NVL, dự báo NVL cho dịch vụ đã bán, cảnh báo hạn dùng.',
          Href: hasRouter() + '/ton-kho/tong-quan-kho'
        },
        {
          Title: 'Tồn kho',
          Href: hasRouter() + '/ton-kho/danh-sach'
        },
        {
          Title: 'Tiêu hao',
          Href: hasRouter() + '/ton-kho/tieu-hao'
        },
        {
          Title: 'Nguyên vật liệu dự kiến',
          Href: hasRouter() + '/ton-kho/du-kien-nvl'
        }
      ]
    },
    {
      Title: 'CSKH',
      TitleKey: 'CSKH',
      IconClass: 'fa-regular fa-handshake icon',
      Href: hasRouter() + '/cskh',
      Children: [
        {
          Title: 'Báo cáo cài đặt APP',
          Href: hasRouter() + '/cskh/bao-cao-cai-dat-app'
        }
        // {
        //   Title: 'Khách hàng sinh nhật',
        //   Href: '/cskh/khach-hang-sinh-nhat'
        // },
        // {
        //   Title: 'Khách hàng sắp lên cấp',
        //   Href: '/cskh/khach-hang-sap-len-cap'
        // },
        // {
        //   Title: 'Khách hàng hết sản phẩm',
        //   Href: '/cskh/khach-hang-het-san-pham'
        // },
        // {
        //   Title: 'Khách hết thẻ trong ngày',
        //   Href: '/cskh/khach-het-the-trong-ngay'
        // },
        // {
        //   Title: 'Thẻ sắp hết hạn',
        //   Href: '/cskh/the-sap-het-han'
        // },
        // {
        //   Title: 'Thời gian nghe Smart Call',
        //   Href: '/cskh/thoi-gian-nghe-smart-call'
        // },
        // {
        //   Title: 'Đánh giá dịch vụ',
        //   Href: '/cskh/danh-gia-dich-vu'
        // },
        // {
        //   Title: 'Chỉ sử dụng mã giảm giá',
        //   Href: '/cskh/chi-su-dung-ma-giam-gia'
        // },
        // {
        //   Title: 'Chỉ sử dụng buổi lẻ',
        //   Href: '/cskh/chi-su-dung-buoi-le'
        // },
        // {
        //   Title: 'Top ưu đãi sử dụng',
        //   Href: '/cskh/top-uu-dai-su-dung'
        // },
        // {
        //   Title: 'Tần suất sử dụng dịch vụ',
        //   Href: '/cskh/tan-suat-su-dunng-dich-vu'
        // }
      ]
    },
    {
      Title: 'Khác',
      TitleKey: 'KHAC',
      IconClass: 'fa-regular fa-chart-scatter-bubble icon',
      Href: hasRouter() + '/khac',
      Children: [
        // {
        //   Title: 'Top đánh giá',
        //   Href: '/khac/top-danh-gia'
        // },
        // {
        //   Title: 'Dịch vụ đã bán chưa thực hiện',
        //   Href: '/khac/dich-vu-da-ban-chua-thuc-hien'
        // },
        {
          Title: 'Báo cáo ví',
          Href: hasRouter() + '/khac/bao-cao-vi'
        },
        {
          Title: 'Báo cáo thẻ tiền',
          Href: hasRouter() + '/khac/bao-cao-the-tien'
        },
        {
          Title: 'Báo cáo sử dụng thẻ tiền',
          Href: hasRouter() + '/khac/bao-cao-su-dung-the-tien'
        },
        {
          Title: 'Báo cáo khoá học',
          Href: hasRouter() + '/khac/bao-cao-khoa-hoc'
        },
        {
          Title: 'Báo cáo thông tin',
          Href: hasRouter() + '/khac/bao-cao-thong-tin-pos'
        }
      ]
    }
  ])
  let location = useLocation()
  const dispatch = useDispatch()

  window.ReportMenus = MenuList

  useEffect(() => {
    if (width < 1200) {
      dispatch(ToggleAside(false))
    }
    setLocationCurrent(location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location])

  useEffect(() => {
    if (location.pathname !== locationCurent) {
      Swal.close()
    }
  }, [location, locationCurent])

  useEffect(() => {
    const { pathname } = location
    const index = MenuList.findIndex(item => {
      if (item.Href === pathname) return item.Href === pathname
      return item.Children && item.Children.some(sub => sub.Href === pathname)
    })
    if (index > -1) {
      setIndexShow(MenuList[index].TitleKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MenuList, location])

  const OpenSubmenu = key => {
    if (key === IndexShow) {
      setIndexShow('')
    } else {
      setIndexShow(key)
    }
  }

  const onHideAside = () => {
    dispatch(ToggleAside(false))
  }

  const isActive = path => {
    if (!path) return false

    const pathRc =
      !process.env.NODE_ENV || process.env.NODE_ENV === 'development'
        ? path
        : path.split('#rp:')[1]

    if (!pathRc) return false

    return (
      location.pathname === pathRc || location.pathname.startsWith(`${pathRc}/`)
    )
  }

  const isSubActive = sub =>
    isActive(sub.Href) || (sub.Alias || []).some(isActive)
  // Menu mẹ sáng khi đang ở trang con (kể cả route khác gốc, vd /cong-no/...)
  const isGroupActive = item =>
    isActive(item.Href) || (item.Children || []).some(isSubActive)

  if (width < 1200) {
    return (
      <div className={clsx('ezs-navbars-mobile', isShowMobile && 'show')}>
        <div className="ezs-navbar-mobile">
          <PerfectScrollbar
            options={perfectScrollbarOptions}
            className="scroll h-100"
            style={{ position: 'relative' }}
          >
            <ul className="ezs-navbars">
              {MenuList &&
                MenuList.map((item, index) => (
                  <li
                    className={clsx(
                      IndexShow === item.TitleKey && 'menu-item-open'
                    )}
                    key={index}
                  >
                    {item.TitleKey === 'BAO_CAO_NGAY' && !window.isApp ? (
                      // Menu mẹ "Báo cáo ngày" vào thẳng Tổng quan cơ sở
                      <NavLink
                        to={hasRouter() + '/bao-cao-ngay/tong-quan-co-so'}
                      >
                        <i className={item.IconClass}></i>
                        <span>{item.Title}</span>
                      </NavLink>
                    ) : (
                      <NavLink to={item.Href}>
                        <i className={item.IconClass}></i>
                        <span>{item.Title}</span>
                      </NavLink>
                    )}

                    {item.Children &&
                      item.Children.filter(x => !x.hidden).length > 0 && (
                        <div
                          className="btn-down"
                          onClick={() => OpenSubmenu(item.TitleKey)}
                        >
                          <i className="fa-solid fa-chevron-down icon-down"></i>
                        </div>
                      )}
                    {item.Children &&
                      item.Children.filter(x => !x.hidden).length > 0 && (
                        <div className="ezs-navbar__sub">
                          <ul>
                            {item.Children.filter(x => !x.hidden).map(
                              (sub, i) => (
                                <li key={i}>
                                  {sub.Href ===
                                    '/admin/?mdl20=R23&act20=index#rp:/bao-cao-ngay/tong-quan' &&
                                  !window.isApp ? (
                                    <a
                                      href="#"
                                      onClick={() =>
                                        (window.top.location.href =
                                          '/admin/?mdl20=R23&act20=daily')
                                      }
                                    >
                                      <i className="menu-bullet menu-bullet-dot">
                                        <span></span>
                                      </i>
                                      <span className="menu-text">
                                        {sub.Title}
                                      </span>
                                    </a>
                                  ) : (
                                    <NavLink to={sub.Href}>
                                      <i className="menu-bullet menu-bullet-dot">
                                        <span></span>
                                      </i>
                                      <span className="menu-text">
                                        {sub.Title}
                                        {sub.Desc && (
                                          <span className="ezs-navbar__desc">
                                            {sub.Desc}
                                          </span>
                                        )}
                                      </span>
                                    </NavLink>
                                  )}
                                </li>
                              )
                            )}
                          </ul>
                        </div>
                      )}
                  </li>
                ))}
            </ul>
          </PerfectScrollbar>
        </div>
        <div className="navbar-overlay" onClick={onHideAside}></div>
      </div>
    )
  }
  return (
    <div className="top-0 left-0 bg-white position-fixed zindex-1001 w-100 h-55px px-30px">
      <ul className="ezs-navbar">
        {MenuList &&
          MenuList.map((item, index) => (
            <li key={index}>
              {item.TitleKey === 'BAO_CAO_NGAY' && !window.isApp ? (
                // Menu mẹ "Báo cáo ngày" vào thẳng Tổng quan cơ sở
                <NavLink
                  className={clsx(
                    isGroupActive(item) && 'active',
                    'cursor-pointer'
                  )}
                  to={hasRouter() + '/bao-cao-ngay/tong-quan-co-so'}
                >
                  <i className={item.IconClass}></i>
                  <span>{item.Title}</span>
                  {item.Children && item.Children.length > 0 && (
                    <i className="fa-solid fa-chevron-down icon-down"></i>
                  )}
                </NavLink>
              ) : (
                <>
                  {window.AppNavigation && item.TitleKey === 'BAO_CAO_NGAY' ? (
                    <a
                      className={clsx(isGroupActive(item) && 'active')}
                      onClick={() =>
                        window.AppNavigation &&
                        window.AppNavigation('/report-preview/')
                      }
                    >
                      <i className={item.IconClass}></i>
                      <span>{item.Title}</span>
                      {item.Children && item.Children.length > 0 && (
                        <i className="fa-solid fa-chevron-down icon-down"></i>
                      )}
                    </a>
                  ) : (
                    <NavLink
                      className={clsx(isGroupActive(item) && 'active')}
                      to={item.Href}
                    >
                      <i className={item.IconClass}></i>
                      <span>{item.Title}</span>
                      {item.Children && item.Children.length > 0 && (
                        <i className="fa-solid fa-chevron-down icon-down"></i>
                      )}
                    </NavLink>
                  )}
                </>
              )}

              {item.Children &&
                item.Children.filter(x => !x.hidden).length > 0 && (
                  <div className="ezs-navbar__sub">
                    <ul>
                      {item.Children.filter(x => !x.hidden).map((sub, i) => (
                        <li key={i}>
                          {sub.Href ===
                            '/admin/?mdl20=R23&act20=index#rp:/bao-cao-ngay/tong-quan' &&
                          !window.isApp ? (
                            <a
                              href="#"
                              onClick={() =>
                                (window.top.location.href =
                                  '/admin/?mdl20=R23&act20=daily')
                              }
                            >
                              {sub.Title}
                            </a>
                          ) : (
                            <>
                              {window.AppNavigation &&
                              sub.Href ===
                                '/admin/?mdl20=R23&act20=index#rp:/bao-cao-ngay/tong-quan' ? (
                                <a
                                  className={clsx(isSubActive(sub) && 'active')}
                                  href="#"
                                  onClick={() =>
                                    window.AppNavigation &&
                                    window.AppNavigation('/report-preview/')
                                  }
                                >
                                  {sub.Title}
                                </a>
                              ) : (
                                <NavLink
                                  className={clsx(isSubActive(sub) && 'active')}
                                  to={sub.Href}
                                >
                                  {sub.Title}
                                  {sub.Desc && (
                                    <span className="ezs-navbar__desc">
                                      {sub.Desc}
                                    </span>
                                  )}
                                </NavLink>
                              )}
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
            </li>
          ))}
      </ul>
    </div>
  )
}

export default NavBar
