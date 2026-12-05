import React, { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import FilterList from 'src/components/Filter/FilterList'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import _ from 'lodash'
import { PriceHelper } from 'src/helpers/PriceHelper'
import reportsApi from 'src/api/reports.api'
import ModalViewMobile from './ModalViewMobile'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import Text from 'react-texty'

import moment from 'moment'
import 'moment/locale/vi'
import { BrowserHelpers } from 'src/helpers/BrowserHelpers'
import ReactTableV7 from 'src/components/Tables/ReactTableV7'
import clsx from 'clsx'
import { OverlayTrigger, Popover } from 'react-bootstrap'
moment.locale('vi')

let NGUONG_TNCN = [
  {
    Min: 0,
    Max: 10000000,
    Value: 0,
    PercentDifference: 5
  },
  {
    Min: 10000000,
    Max: 30000000,
    Value: 500000,
    PercentDifference: 10
  },
  {
    Min: 30000000,
    Max: 60000000,
    Value: 2500000,
    PercentDifference: 20
  },
  {
    Min: 60000000,
    Max: 100000000,
    Value: 8500000,
    PercentDifference: 30
  },
  {
    Min: 100000000,
    Value: 20500000,
    PercentDifference: 35
  }
]

const OverlayHH = ({
  rowData,
  filters,
  wrapClass = 'cursor-pointer d-flex justify-content-between w-100 align-items-center'
}) => {
  const [show, setShow] = useState(false)
  const [values, setValues] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    show && getDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const getDetail = () => {
    setLoading(true)
    reportsApi
      .getDetailPayroll(
        {
          UserID: rowData.Staff.ID,
          Mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : ''
        },
        'HOA_HONG'
      )
      .then(({ data }) => {
        setValues(data ? data.filter(x => x.Value > 0) : null)
        setLoading(false)
      })
  }

  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      key="bottom"
      placement="bottom"
      overlay={
        <Popover id={`popover-positioned-top` + rowData?.Staff.ID}>
          <Popover.Header className="py-10px text-uppercase fw-600" as="h3">
            Hoa hồng - {rowData?.Staff.FullName}
          </Popover.Header>
          <Popover.Body
            className="p-0"
            style={{
              maxHeight: '250px',
              overflow: 'auto'
            }}
          >
            {loading && (
              <div className="py-10px px-15px fw-500 font-size-md d-flex justify-content-between">
                <span>Đang tải ...</span>
              </div>
            )}
            {!loading && (
              <>
                {values &&
                  values.map((item, index) => (
                    <div
                      className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between"
                      key={index}
                    >
                      <span>
                        {item.StockTitle === 'Quản lý cơ sở'
                          ? 'Cơ sở tổng (Công ty)'
                          : item.StockTitle}
                      </span>
                      <span>{PriceHelper.formatVNDPositive(item.Value)}</span>
                    </div>
                  ))}
              </>
            )}
          </Popover.Body>
        </Popover>
      }
      onEntered={() => setShow(true)}
      onExited={() => setShow(false)}
    >
      <div className={wrapClass}>
        <div>{PriceHelper.formatVND(rowData.HOA_HONG)}</div>
        <div>
          <i className="fa-solid fa-circle-info text-warning"></i>
        </div>
      </div>
    </OverlayTrigger>
  )
}

const OverlayLCS = ({
  rowData,
  filters,
  wrapClass = 'cursor-pointer d-flex justify-content-between w-100 align-items-center'
}) => {
  const [show, setShow] = useState(false)
  const [values, setValues] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    show && getDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const getDetail = () => {
    setLoading(true)
    reportsApi
      .getDetailPayroll(
        {
          UserID: rowData.Staff.ID,
          Mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : ''
        },
        'LUONG_CHINH_SACH'
      )
      .then(({ data }) => {
        setValues(data ? data.filter(x => x.Value > 0) : null)
        setLoading(false)
      })
  }
  let NGAY_CONG = rowData?.TrackValue?.Config?.Values?.NGAY_CONG || 0
  if (!NGAY_CONG) {
    NGAY_CONG =
      moment(filters.Mon).daysInMonth() -
      (rowData?.TrackValue?.Config?.Values?.NGAY_NGHI || 0)
  }

  const LUONG_NGAY_CONG = rowData?.TrackValue?.Config?.Values?.LUONG / NGAY_CONG
  const getLuongNgayCongDaLamTron = qty =>
    qty > 0 ? Math.floor(LUONG_NGAY_CONG * qty) / qty : 0

  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      key="bottom"
      placement="bottom"
      overlay={
        <Popover id={`popover-positioned-top` + rowData?.Staff.ID}>
          <Popover.Header className="py-10px text-uppercase fw-600" as="h3">
            Tổng lương chấm công - {rowData?.Staff.FullName}
          </Popover.Header>
          <Popover.Body
            className="p-0"
            style={{
              maxHeight: '250px',
              overflow: 'auto'
            }}
          >
            {loading && (
              <div className="py-10px px-15px fw-500 font-size-md d-flex justify-content-between">
                <span>Đang tải ...</span>
              </div>
            )}
            {!loading && (
              <>
                {values &&
                  values.map((item, index) => (
                    <div
                      className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between"
                      key={index}
                    >
                      <span>
                        {item.StockTitle === 'Quản lý cơ sở'
                          ? 'Cơ sở tổng (Công ty)'
                          : item.StockTitle}
                      </span>
                      <span>
                        {PriceHelper.formatVNDPositive(
                          item?.Qty * getLuongNgayCongDaLamTron(item?.Qty)
                        )}
                      </span>
                    </div>
                  ))}
              </>
            )}
          </Popover.Body>
        </Popover>
      }
      onEntered={() => setShow(true)}
      onExited={() => setShow(false)}
    >
      <div className={wrapClass}>
        <div>{PriceHelper.formatVND(rowData.LUONG_CHAM_CONG)}</div>
        <div>
          <i className="fa-solid fa-circle-info text-warning"></i>
        </div>
      </div>
    </OverlayTrigger>
  )
}

const OverlayLT = ({
  rowData,
  filters,
  wrapClass = 'cursor-pointer d-flex justify-content-between w-100 align-items-center'
}) => {
  const [show, setShow] = useState(false)
  const [values, setValues] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    show && getDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const getDetail = () => {
    setLoading(true)
    reportsApi
      .getDetailPayroll(
        {
          UserID: rowData.Staff.ID,
          Mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : ''
        },
        'LUONG_TOUR'
      )
      .then(({ data }) => {
        setValues(data ? data.filter(x => x.Value > 0) : null)
        setLoading(false)
      })
  }

  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      key="bottom"
      placement="bottom"
      overlay={
        <Popover id={`popover-positioned-top` + rowData?.Staff.ID}>
          <Popover.Header className="py-10px text-uppercase fw-600" as="h3">
            Lương Tour - {rowData?.Staff.FullName}
          </Popover.Header>
          <Popover.Body
            className="p-0"
            style={{
              maxHeight: '250px',
              overflow: 'auto'
            }}
          >
            {loading && (
              <div className="py-10px px-15px fw-500 font-size-md d-flex justify-content-between">
                <span>Đang tải ...</span>
              </div>
            )}
            {!loading && (
              <>
                {values &&
                  values.map((item, index) => (
                    <div
                      className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between"
                      key={index}
                    >
                      <span>
                        {item.StockTitle === 'Quản lý cơ sở'
                          ? 'Cơ sở tổng (Công ty)'
                          : item.StockTitle}
                      </span>
                      <span>{PriceHelper.formatVNDPositive(item.Value)}</span>
                    </div>
                  ))}
              </>
            )}
          </Popover.Body>
        </Popover>
      }
      onEntered={() => setShow(true)}
      onExited={() => setShow(false)}
    >
      <div className={wrapClass}>
        <div>{PriceHelper.formatVND(rowData.LUONG_CA)}</div>
        <div>
          <i className="fa-solid fa-circle-info text-warning"></i>
        </div>
      </div>
    </OverlayTrigger>
  )
}

const OverlayDS = ({
  rowData,
  filters,
  wrapClass = 'cursor-pointer d-flex justify-content-between w-100 align-items-center'
}) => {
  const [show, setShow] = useState(false)
  const [values, setValues] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    show && getDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const getDetail = () => {
    setLoading(true)
    reportsApi
      .getDetailPayroll(
        {
          UserID: rowData.Staff.ID,
          Mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : ''
        },
        'DOANH_SO'
      )
      .then(({ data }) => {
        setValues(data ? data.filter(x => x.Value > 0) : null)
        setLoading(false)
      })
  }

  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      key="bottom"
      placement="bottom"
      overlay={
        <Popover id={`popover-positioned-top` + rowData?.Staff.ID}>
          <Popover.Header className="py-10px text-uppercase fw-600" as="h3">
            Doanh số - {rowData?.Staff.FullName}
          </Popover.Header>
          <Popover.Body
            className="p-0"
            style={{
              maxHeight: '250px',
              overflow: 'auto'
            }}
          >
            {loading && (
              <div className="py-10px px-15px fw-500 font-size-md d-flex justify-content-between">
                <span>Đang tải ...</span>
              </div>
            )}
            {!loading && (
              <>
                {values &&
                  values.map((item, index) => (
                    <div
                      className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between"
                      key={index}
                    >
                      <span>
                        {item.StockTitle === 'Quản lý cơ sở'
                          ? 'Cơ sở tổng (Công ty)'
                          : item.StockTitle}
                      </span>
                      <span>{PriceHelper.formatVNDPositive(item.Value)}</span>
                    </div>
                  ))}
              </>
            )}
          </Popover.Body>
        </Popover>
      }
      onEntered={() => setShow(true)}
      onExited={() => setShow(false)}
    >
      <div className={wrapClass}>
        <div>{PriceHelper.formatVND(rowData.DOANH_SO_THANG)}</div>
        <div>
          <i className="fa-solid fa-circle-info text-warning"></i>
        </div>
      </div>
    </OverlayTrigger>
  )
}

const OverlayKPI = ({
  rowData,
  filters,
  wrapClass = 'cursor-pointer d-flex justify-content-between w-100 align-items-center'
}) => {
  const [show, setShow] = useState(false)
  const [values, setValues] = useState(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    show && getDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  const getDetail = async () => {
    setLoading(true)
    reportsApi
      .getDetailPayroll(
        {
          UserID: rowData.Staff.ID,
          Mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : ''
        },
        'DOANH_SO'
      )
      .then(({ data }) => {
        if (data && data.length > 0) {
          let newsKPIS = data ? data.filter(x => x.Value > 0) : null
          if (newsKPIS && newsKPIS.length > 0) {
            let result = []
            for (let item of newsKPIS) {
              let x = 0
              let y = rowData.DOANH_SO_THANG > 30000000 ? 500000 : -500000
              if (
                15000000 <= rowData.DOANH_SO_THANG &&
                rowData.DOANH_SO_THANG < 45000000
              ) {
                x = 5
              } else if (
                45000000 <= rowData.DOANH_SO_THANG &&
                rowData.DOANH_SO_THANG < 60000000
              ) {
                x = 6
              } else if (
                60000000 <= rowData.DOANH_SO_THANG &&
                rowData.DOANH_SO_THANG < 1000000000
              ) {
                x = 7
              }
              result.push({
                ...item,
                x,
                y
              })
            }

            setValues(result)
          }
        }
        setLoading(false)
      })
  }

  return (
    <OverlayTrigger
      rootClose
      trigger="click"
      key="bottom"
      placement="bottom"
      overlay={
        <Popover id={`popover-positioned-top` + rowData?.Staff.ID}>
          <Popover.Header className="py-10px text-uppercase fw-600" as="h3">
            KPI - {rowData?.Staff.FullName}
          </Popover.Header>
          <Popover.Body
            className="p-0"
            style={{
              maxHeight: '250px',
              overflow: 'auto'
            }}
          >
            {loading && (
              <div className="py-10px px-15px fw-500 font-size-md d-flex justify-content-between">
                <span>Đang tải ...</span>
              </div>
            )}
            {!loading && (
              <>
                <div className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between">
                  <span>Doanh số cơ sở chính</span>
                  <span>
                    {PriceHelper.formatVND(
                      rowData.DOANH_SO_THANG >= 30000000 ? 500000 : -500000
                    )}
                  </span>
                </div>
                {values &&
                  values.map((item, index) => (
                    <div
                      className="border-gray-200 py-10px px-15px fw-600 font-size-md border-bottom d-flex justify-content-between"
                      key={index}
                    >
                      <span>
                        {item.StockTitle === 'Quản lý cơ sở'
                          ? 'Cơ sở tổng (Công ty)'
                          : item.StockTitle}
                      </span>
                      <span>
                        {PriceHelper.formatVNDPositive(
                          (item.Value * item.x) / 100
                        )}
                      </span>
                    </div>
                  ))}
              </>
            )}
          </Popover.Body>
        </Popover>
      }
      onEntered={() => setShow(true)}
      onExited={() => setShow(false)}
    >
      <div className={wrapClass}>
        <div>{PriceHelper.formatVND(rowData.KPI_Hoa_hong)}</div>
        <div>
          <i className="fa-solid fa-circle-info text-warning"></i>
        </div>
      </div>
    </OverlayTrigger>
  )
}

// Bản BETA: dùng API bảng lương mới (/nhan-vien/bang-luong-moi, cùng cấu trúc kết quả).
// Người dùng tự bật/tắt, lưu theo trình duyệt. Thử trên ~100 khách hàng rồi mới thay chính thức.
const BETA_KEY = 'payroll_beta_api'

const readBeta = () => {
  try {
    return window.localStorage.getItem(BETA_KEY) === '1'
  } catch {
    return false
  }
}

const writeBeta = v => {
  try {
    window.localStorage.setItem(BETA_KEY, v ? '1' : '0')
  } catch {
    // trình duyệt chặn localStorage: chỉ giữ trong phiên
  }
}

function PayrollStaff({ title = 'Bảng lương nhân viên' }) {
  const [beta, setBeta] = useState(readBeta)
  const getList = beta
    ? reportsApi.getListStaffPayrollNew
    : reportsApi.getListStaffPayroll

  const onToggleBeta = e => {
    const v = e.target.checked
    writeBeta(v)
    setBeta(v)
  }
  const { CrStockID, Stocks, GlobalConfig } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID || '',
    Stocks: auth?.Info?.Stocks || [],
    GlobalConfig: auth?.GlobalConfig
  }))
  const [filters, setFilters] = useState({
    StockID: CrStockID || '', // ID Stock
    Mon: new Date(), // Ngày bắt đầu
    Pi: 1, // Trang hiện tại
    Ps: 1000, // Số lượng item
    Shows: '0'
  })
  const [StockName, setStockName] = useState('')
  const [isFilter, setIsFilter] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingExport, setLoadingExport] = useState(false)
  const [ListData, setListData] = useState([])
  const [Total, setTotal] = useState({})
  const [PageTotal, setPageTotal] = useState(0)
  const [pageCount, setPageCount] = useState(0)
  const [initialValuesMobile, setInitialValuesMobile] = useState(null)
  const [isModalMobile, setIsModalMobile] = useState(false)

  useEffect(() => {
    const index = Stocks.findIndex(
      item => Number(item.ID) === Number(filters.StockID)
    )
    if (index > -1) {
      setStockName(
        Stocks[index].Title === 'Quản lý cơ sở'
          ? 'Cơ sở tổng (Công ty)'
          : Stocks[index].Title
      )
    } else {
      setStockName('Tất cả cơ sở')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters])

  useEffect(() => {
    getListPayroll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, beta])

  const getListPayroll = async (isLoading = true, callback) => {
    isLoading && setLoading(true)

    // let { data: configs } = await reportsApi.getSalarySettings2({
    //   userStockID: filters.StockID || '',
    //   mon: filters.Mon ? moment(filters.Mon).format('MM/YYYY') : '',
    //   UserID: ''
    // })
    getList(BrowserHelpers.getRequestParamsList(filters))
      .then(({ data }) => {
        // BETA: server chưa có API mới (không trả Items) -> quay về bảng lương cũ
        if (beta && !data.isRight && !data.error && !data.result?.Items) {
          writeBeta(false)
          setBeta(false)
          return
        }
        if (data.isRight) {
          PermissionHelpers.ErrorAccess(data.error)
          setLoading(false)
        } else {
          const { Items, Total, PCount, SumTotal } = {
            Items: data.result?.Items
              ? data.result?.Items.map(x => {
                  let newItem = { ...x, IDs: x?.Staff?.ID }
                  if (GlobalConfig?.Admin?.bang_luong_nang_cao) {
                    newItem['DONG_BHXH'] = 0

                    newItem['GIAM_TRU_GIA_CANH'] = 0

                    newItem['NGUONG_THUE'] = 0

                    if (
                      x?.Staff?.Address &&
                      x?.Staff?.Address?.toUpperCase() === 'CHÍNH THỨC'
                    ) {
                      newItem['DONG_BHXH'] =
                        ((x?.TrackValue?.Config?.Values?.LUONG_NOP_BHXH || 0) *
                          10.5) /
                        100
                    }

                    if (
                      x?.TrackValue?.Config?.Values?.WORKING_STATUS !== 0 &&
                      x?.Staff?.Address &&
                      x?.Staff?.Address?.toUpperCase() === 'CHÍNH THỨC'
                    ) {
                      newItem['GIAM_TRU_GIA_CANH'] =
                        x?.TrackValue?.Config?.Values?.GIAM_TRU_GIA_CANH || 0

                      newItem['NGUONG_THUE'] = 15500000
                    }

                    newItem['THU_NHAP_CHIU_THUE'] =
                      x.LUONG_DU_KIEN -
                      newItem['NGUONG_THUE'] -
                      newItem['DONG_BHXH'] -
                      newItem['GIAM_TRU_GIA_CANH']

                    if (newItem['THU_NHAP_CHIU_THUE'] < 0) {
                      newItem['THU_NHAP_CHIU_THUE'] = 0
                    }

                    newItem['THUE_THU_NHAP_CA_NHAN'] = 0

                    if (
                      x?.TrackValue?.Config?.Values?.WORKING_STATUS !== 0 &&
                      x?.Staff?.Address &&
                      x?.Staff?.Address?.toUpperCase() === 'CHÍNH THỨC'
                    ) {
                      const NGUONG_TNCN_CURRENT = NGUONG_TNCN.find(
                        item =>
                          newItem['THU_NHAP_CHIU_THUE'] > item.Min &&
                          (item.Max
                            ? newItem['THU_NHAP_CHIU_THUE'] <= item.Max
                            : true)
                      )
                      if (NGUONG_TNCN_CURRENT) {
                        newItem['THUE_THU_NHAP_CA_NHAN'] =
                          NGUONG_TNCN_CURRENT.Value +
                          (newItem['THU_NHAP_CHIU_THUE'] -
                            NGUONG_TNCN_CURRENT.Min) *
                            (NGUONG_TNCN_CURRENT.PercentDifference / 100)
                      }
                    } else {
                      if (newItem['THU_NHAP_CHIU_THUE'] < 5000000) {
                        newItem['THUE_THU_NHAP_CA_NHAN'] = 0
                      } else {
                        newItem['THUE_THU_NHAP_CA_NHAN'] =
                          (newItem['THU_NHAP_CHIU_THUE'] * 10) / 100
                      }
                    }
                    newItem['LUONG_THUC_NHAN'] =
                      x?.LUONG_DU_KIEN -
                      newItem['DONG_BHXH'] -
                      newItem['THUE_THU_NHAP_CA_NHAN']

                    newItem['GIU_LUONG'] =
                      x?.TrackValue?.Config?.Values?.GIU_LUONG || 0

                    if (newItem['GIU_LUONG'] <= 100) {
                      newItem['GIU_LUONG'] =
                        (newItem['LUONG_THUC_NHAN'] * newItem['GIU_LUONG']) /
                        100
                    }

                    newItem['THUC_TRA_DU_KIEN'] =
                      newItem['LUONG_THUC_NHAN'] - newItem['GIU_LUONG']
                  }
                  return newItem
                })
              : [],
            Total: data.result?.Total || 0,
            PCount: data?.result?.PCount || 0,
            SumTotal: data.result?.Sum || {}
          }
          setListData(Items)
          setTotal({ ...Total, ...SumTotal })
          setLoading(false)
          setPageTotal(Total)
          setPageCount(PCount)
          isFilter && setIsFilter(false)
          callback && callback()
          PermissionHelpers.HideErrorAccess()
        }
      })
      .catch(error => console.log(error))
  }

  const onOpenFilter = () => {
    setIsFilter(true)
  }

  const onHideFilter = () => {
    setIsFilter(false)
  }

  const onFilter = values => {
    if (_.isEqual(values, filters)) {
      getListPayroll()
    } else {
      setFilters({ ...values, Pi: 1 })
    }
  }

  const onRefresh = () => {
    getListPayroll()
  }

  const onExport = () => {
    PermissionHelpers.ExportExcel({
      FuncStart: () => setLoadingExport(true),
      FuncEnd: () => setLoadingExport(false),
      FuncApi: () =>
        getList(
          BrowserHelpers.getRequestParamsList(filters, {
            Total: PageTotal
          })
        ),
      UrlName: '/nhan-vien/bang-luong'
    })
  }

  const columns = useMemo(
    () => [
      {
        key: 'index',
        title: 'STT',
        dataKey: 'index',
        cellRenderer: ({ rowIndex }) =>
          filters.Ps * (filters.Pi - 1) + (rowIndex + 1),
        width: 60,
        sortable: false,
        align: 'center',
        mobileOptions: {
          visible: true
        }
      },
      {
        key: 'Id',
        title: 'ID',
        dataKey: 'Id',
        cellRenderer: ({ rowData }) => `#${rowData.Staff?.ID}`,
        width: 100,
        sortable: false,
        mobileOptions: {
          visible: true
        }
      },
      {
        key: 'Staff.FullName',
        title: 'Tên nhân viên',
        dataKey: 'Staff.FullName',
        cellRenderer: ({ rowData }) => rowData?.Staff?.FullName || '',
        width: 250,
        sortable: false,
        mobileOptions: {
          visible: true
        }
      },
      {
        key: 'DiemQL',
        title: 'Cơ sở',
        dataKey: 'DiemQL',
        cellRenderer: ({ rowData }) => (
          <Text tooltipMaxWidth={300}>
            {rowData?.DiemQL && rowData?.DiemQL.length > 0
              ? rowData?.DiemQL.map(stock =>
                  stock?.StockTitle === 'Quản lý cơ sở'
                    ? 'Cơ sở tổng (Công ty)'
                    : stock?.StockTitle
                )
                  .filter(Boolean)
                  .join(', ')
              : 'Chưa xác định'}
          </Text>
        ),
        width: 250,
        sortable: false
      },
      {
        key: 'Staff.Address',
        title: 'Loại hợp đồng',
        dataKey: 'Staff.Address',
        width: 180,
        sortable: false,
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'TINH_TRANG',
        title: 'Tình trạng',
        dataKey: 'TINH_TRANG',
        cellRenderer: ({ rowData }) => {
          if (rowData?.TrackValue?.Config?.Values?.WORKING_STATUS === 0) {
            return <>Đã nghỉ</>
          }
          return <>Hoạt động</>
        },
        width: 180,
        sortable: false,
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'LUONG_CHAM_CONG',
        title: 'Lương chấm công',
        dataKey: 'LUONG_CHAM_CONG',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(
            rowData?.TrackValue?.WorkQty ===
              rowData?.TrackValue?.Config?.Values?.NGAY_CONG
              ? rowData?.TrackValue?.Config?.Values?.LUONG
              : rowData?.TrackValue?.WorkQty * rowData?.NGAY_LUONG_CO_BAN
          ),
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(ListData, rowData =>
                rowData?.TrackValue?.WorkQty ===
                rowData?.TrackValue?.Config?.Values?.NGAY_CONG
                  ? Number(rowData?.TrackValue?.Config?.Values?.LUONG) || 0
                  : (rowData?.TrackValue?.WorkQty || 0) *
                    (rowData?.NGAY_LUONG_CO_BAN || 0)
              )
            )}
          </span>
        ),
        width: 180,
        sortable: false
      },
      {
        key: 'DI_SOM_VE_MUON',
        title: 'Đi sớm, Về muộn',
        dataKey: 'DI_SOM_VE_MUON',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(
            rowData?.TrackValue?.DI_SOM + rowData?.TrackValue?.VE_MUON
          ),
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData =>
                  (Number(rowData?.TrackValue?.DI_SOM) || 0) +
                  (Number(rowData?.TrackValue?.VE_MUON) || 0)
              )
            )}
          </span>
        ),
        width: 180,
        sortable: false
      },
      {
        key: 'DI_MUON_VE_SOM',
        title: 'Đi muộn, Về sớm',
        dataKey: 'DI_MUON_VE_SOM',
        cellRenderer: ({ rowData }) =>
          rowData?.TrackValue?.DI_MUON + rowData?.TrackValue?.VE_SOM > 0
            ? PriceHelper.formatVND(
                (rowData?.TrackValue?.DI_MUON + rowData?.TrackValue?.VE_SOM) *
                  -1
              )
            : PriceHelper.formatVND(
                rowData?.TrackValue?.DI_MUON + rowData?.TrackValue?.VE_SOM
              ),
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData =>
                  -Math.abs(
                    (Number(rowData?.TrackValue?.DI_MUON) || 0) +
                      (Number(rowData?.TrackValue?.VE_SOM) || 0)
                  )
              )
            )}
          </span>
        ),
        width: 180,
        sortable: false
      },
      {
        key: 'PHU_CAP_NGAY',
        title: 'Phụ cấp ngày',
        dataKey: 'PHU_CAP_NGAY',
        cellRenderer: ({ rowData }) => {
          if (GlobalConfig?.Admin?.phu_cap_ngay_cong2) {
            return PriceHelper.formatVND(
              (rowData?.TrackValue?.WorkQtyAllowance || 0) *
                (rowData?.TRO_CAP_NGAY || 0) +
                (rowData?.TrackValue?.WorkQtyAllowance2 || 0) *
                  ((rowData?.TRO_CAP_NGAY || 0) / 2)
            )
          }
          return PriceHelper.formatVND(
            (rowData?.TrackValue?.WorkQtyAllowance || 0) * rowData?.TRO_CAP_NGAY
          )
        },
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData =>
                  (rowData?.TrackValue?.WorkQtyAllowance || 0) *
                    (rowData?.TRO_CAP_NGAY || 0) +
                  (GlobalConfig?.Admin?.phu_cap_ngay_cong2
                    ? (rowData?.TrackValue?.WorkQtyAllowance2 || 0) *
                      ((rowData?.TRO_CAP_NGAY || 0) / 2)
                    : 0)
              )
            )}
          </span>
        ),
        width: 180,
        sortable: false
      },
      {
        key: 'LUONG_CHINH_SACH',
        title: 'Lương chính sách',
        dataKey: 'LUONG_CHINH_SACH',
        cellRenderer: ({ rowData }) => (
          <OverlayLCS rowData={rowData} filters={filters} />
        ),
        footerRenderer: () => (
          <span className="text-success font-size-md font-number">
            {PriceHelper.formatVND(Total?.LUONG_CHAM_CONG)}
          </span>
        ),
        width: 150,
        sortable: false
      },
      {
        key: 'PHU_CAP',
        title: 'Phụ cấp',
        dataKey: 'PHU_CAP',
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.PHU_CAP),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.PHU_CAP)}
          </span>
        )
      },
      // {
      //   key: 'TRU_NGAY_NGHI',
      //   title: 'Ngày nghỉ',
      //   dataKey: 'TRU_NGAY_NGHI',
      //   cellRenderer: ({ rowData }) =>
      //     PriceHelper.formatVND(rowData.TRU_NGAY_NGHI),
      //   width: 150,
      //   sortable: false,
      //   footerRenderer: () => (
      //     <span className="font-size-md font-number text-danger">
      //       {PriceHelper.formatVND(Total?.TRU_NGAY_NGHI)}
      //     </span>
      //   )
      // },
      {
        key: 'THUONG',
        title: 'Thưởng',
        dataKey: 'THUONG',
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.THUONG),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.THUONG)}
          </span>
        )
      },
      {
        key: 'TRU_PHAT',
        title: 'Phạt',
        dataKey: 'TRU_PHAT',
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.TRU_PHAT),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number text-danger">
            {PriceHelper.formatVND(Total?.TRU_PHAT)}
          </span>
        )
      },
      {
        key: 'LUONG_CA_CAI_DAT',
        title: 'Lương ca cài đặt',
        dataKey: 'LUONG_CA_CAI_DAT',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.LUONG_CA_CAI_DAT),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.LUONG_CA_CAI_DAT) || 0
              )
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'LUONG_CA_EXTRA',
        title: 'Thưởng KH chọn',
        dataKey: 'LUONG_CA_EXTRA',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.LUONG_CA_EXTRA),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(ListData, rowData => Number(rowData?.LUONG_CA_EXTRA) || 0)
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'LUONG_CA',
        title: 'Lương Tour',
        dataKey: 'LUONG_CA',
        cellRenderer: ({ rowData }) => (
          <OverlayLT rowData={rowData} filters={filters} />
        ),
        width: 180,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.LUONG_CA)}
          </span>
        )
      },
      {
        key: 'HOA_HONG_Sanpham',
        title: 'HH Sản phẩm',
        dataKey: 'HOA_HONG_Sanpham',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.HOA_HONG_Sanpham),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.HOA_HONG_Sanpham) || 0
              )
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'HOA_HONG_Dichvu',
        title: 'HH Dịch vụ',
        dataKey: 'HOA_HONG_Dichvu',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.HOA_HONG_Dichvu),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.HOA_HONG_Dichvu) || 0
              )
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'HOA_HONG_Thetien',
        title: 'HH Thẻ tiền',
        dataKey: 'HOA_HONG_Thetien',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.HOA_HONG_Thetien),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.HOA_HONG_Thetien) || 0
              )
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'HOA_HONG_NVL',
        title: 'HH NVL',
        dataKey: 'HOA_HONG_NVL',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.HOA_HONG_NVL),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(ListData, rowData => Number(rowData?.HOA_HONG_NVL) || 0)
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'HOA_HONG_Phuphi',
        title: 'HH Phụ phí',
        dataKey: 'HOA_HONG_Phuphi',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.HOA_HONG_Phuphi),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.HOA_HONG_Phuphi) || 0
              )
            )}
          </span>
        ),
        hidden: Number(filters.Shows) === 0
      },
      {
        key: 'HOA_HONG',
        title: 'Hoa Hồng',
        dataKey: 'HOA_HONG',
        cellRenderer: ({ rowData }) => (
          <OverlayHH rowData={rowData} filters={filters} />
        ),

        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.HOA_HONG)}
          </span>
        )
      },
      {
        key: 'DOANH_SO_THANG',
        title: 'Doanh số',
        dataKey: 'DOANH_SO_THANG',
        cellRenderer: ({ rowData }) => (
          <OverlayDS rowData={rowData} filters={filters} />
        ),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.DOANH_SO_THANG)}
          </span>
        )
      },
      {
        key: 'KPI_Hoa_hong',
        title: 'KPI',
        dataKey: 'KPI_Hoa_hong',
        cellRenderer: ({ rowData }) =>
          GlobalConfig?.Admin?.chi_tiet_cong ? (
            <OverlayKPI rowData={rowData} filters={filters} />
          ) : (
            PriceHelper.formatVND(rowData?.KPI_Hoa_hong)
          ),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.KPI_Hoa_hong)}
          </span>
        )
      },
      {
        key: 'LUONG_DU_KIEN',
        title: 'Thu nhập dự kiến',
        dataKey: 'LUONG_DU_KIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.LUONG_DU_KIEN),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.LUONG_DU_KIEN)}
          </span>
        )
      },
      {
        key: 'DONG_BHXH',
        title: 'BHXH (10.5%)',
        dataKey: 'DONG_BHXH',
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(rowData?.DONG_BHXH)
        },
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(ListData, rowData => Number(rowData?.DONG_BHXH) || 0)
            )}
          </span>
        ),
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'GIAM_TRU_GIA_CANH',
        title: 'Giảm trừ gia cảnh',
        dataKey: 'GIAM_TRU_GIA_CANH',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData?.GIAM_TRU_GIA_CANH || 0),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.GIAM_TRU_GIA_CANH) || 0
              )
            )}
          </span>
        ),
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'THU_NHAP_CHIU_THUE',
        title: 'Thu nhập chịu thuế',
        dataKey: 'THU_NHAP_CHIU_THUE',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData?.THU_NHAP_CHIU_THUE),
        width: 200,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.THU_NHAP_CHIU_THUE) || 0
              )
            )}
          </span>
        ),
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'THUE_THU_NHAP_CA_NHAN',
        title: 'Thuế thu nhập cá nhân',
        dataKey: 'THUE_THU_NHAP_CA_NHAN',
        cellRenderer: ({ rowData }) => {
          return PriceHelper.formatVND(rowData?.THUE_THU_NHAP_CA_NHAN)
        },
        width: 200,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.THUE_THU_NHAP_CA_NHAN) || 0
              )
            )}
          </span>
        ),
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'LUONG',
        title: 'Lương',
        dataKey: 'LUONG',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.LUONG_THUC_NHAN),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.LUONG_THUC_NHAN) || 0
              )
            )}
          </span>
        ),
        hidden: !GlobalConfig?.Admin?.bang_luong_nang_cao
      },
      {
        key: 'GIU_LUONG',
        title: 'Giữ lương',
        dataKey: 'GIU_LUONG',
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.GIU_LUONG),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(ListData, rowData => Number(rowData?.GIU_LUONG) || 0)
            )}
          </span>
        )
      },
      {
        key: 'THUC_TRA_DU_KIEN',
        title: 'Thực trả dự kiến',
        dataKey: 'THUC_TRA_DU_KIEN',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.THUC_TRA_DU_KIEN),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData => Number(rowData?.THUC_TRA_DU_KIEN) || 0
              )
            )}
          </span>
        )
      },
      {
        key: 'TAM_UNG',
        title: 'Tạm ứng',
        dataKey: 'TAM_UNG',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData?.TAM_UNG - rowData?.HOAN_UNG),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.TAM_UNG - Total?.HOAN_UNG)}
          </span>
        )
      },
      {
        key: 'Phai_Tra_Nhan_Vien',
        title: 'Phải trả nhân viên',
        dataKey: 'Phai_Tra_Nhan_Vien',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(
            rowData.THUC_TRA_DU_KIEN - (rowData.TAM_UNG - rowData.HOAN_UNG)
          ),
        width: 200,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number text-success">
            {PriceHelper.formatVND(
              _.sumBy(
                ListData,
                rowData =>
                  (Number(rowData?.THUC_TRA_DU_KIEN) || 0) -
                  ((Number(rowData?.TAM_UNG) || 0) -
                    (Number(rowData?.HOAN_UNG) || 0))
              )
            )}
          </span>
        )
      },
      {
        key: 'DA_TRA',
        title: 'Đã trả',
        dataKey: 'DA_TRA',
        cellRenderer: ({ rowData }) => PriceHelper.formatVND(rowData.DA_TRA),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.DA_TRA)}
          </span>
        )
      },
      {
        key: 'TON_GIU_LUONG',
        title: 'Tồn giữ lương',
        dataKey: 'TON_GIU_LUONG',
        cellRenderer: ({ rowData }) =>
          PriceHelper.formatVND(rowData.TON_GIU_LUONG),
        width: 150,
        sortable: false,
        footerRenderer: () => (
          <span className="font-size-md font-number">
            {PriceHelper.formatVND(Total?.TON_GIU_LUONG)}
          </span>
        )
      }
    ], // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, Total, GlobalConfig, ListData]
  )

  const onPagesChange = ({ Pi, Ps }) => {
    setFilters({ ...filters, Pi, Ps })
  }

  const OpenModalMobile = value => {
    setInitialValuesMobile(value)
    setIsModalMobile(true)
  }

  const HideModalMobile = () => {
    setInitialValuesMobile(null)
    setIsModalMobile(false)
  }

  const headerRenderer = ({ cells, columns, headerIndex }) => {
    if (headerIndex === 0) {
      return cells
    }
    const groupCells = []
    columns.forEach((column, columnIndex) => {
      groupCells.push(
        <div
          className={clsx(
            cells[columnIndex].props.className,
            !column.footerRenderer && 'bg-stripes',
            'bg-gray-200'
          )}
          key={`header-group-cell-${column.key}`}
          style={{ ...cells[columnIndex].props.style }}
        >
          {column.footerRenderer && column.footerRenderer()}
        </div>
      )
    })
    return groupCells
  }

  return (
    <div className="py-main">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">{title}</span>
          <span className="ps-0 ps-lg-3 text-muted d-block d-lg-inline-block">
            {StockName}
          </span>
        </div>
        <div className="w-85px d-flex justify-content-end">
          <button
            type="button"
            className="p-0 btn btn-primary w-40px h-35px"
            onClick={onOpenFilter}
          >
            <i className="fa-regular fa-filters font-size-lg mt-5px"></i>
          </button>
          <IconMenuMobile />
        </div>
      </div>
      <FilterList
        show={isFilter}
        filters={filters}
        onHide={onHideFilter}
        onSubmit={onFilter}
        onRefresh={onRefresh}
        loading={loading}
        loadingExport={loadingExport}
        onExport={onExport}
        limitDateType="THEO_THANG"
        isWarehouse={true}
        WarehouseName="Cơ sở tổng (Công ty)"
      />
      <div className="bg-white rounded">
        <div className="border-gray-200 px-20px py-15px border-bottom d-flex align-items-center justify-content-between">
          <div className="fw-500 font-size-lg">Danh sách nhân viên</div>
          <div className="form-check form-switch d-flex align-items-center gap-2 mb-0 min-h-auto">
            <input
              className="form-check-input mt-0 cursor-pointer"
              type="checkbox"
              role="switch"
              id="payroll-beta"
              checked={beta}
              onChange={onToggleBeta}
              disabled={loading}
            />
            <label
              className="form-check-label cursor-pointer user-select-none"
              htmlFor="payroll-beta"
              title="Dùng cách tính bảng lương mới (nhanh hơn, cùng kết quả). Đang thử nghiệm."
            >
              Bản BETA
              <span className="d-none d-md-inline text-muted ms-1">
                (tính nhanh hơn)
              </span>
            </label>
          </div>
        </div>
        <div className="p-20px">
          <ReactTableV7
            rowKey="IDs"
            //filters={filters}
            columns={columns}
            data={ListData}
            loading={loading}
            pageCount={pageCount}
            onPagesChange={onPagesChange}
            optionMobile={{
              CellModal: cell => OpenModalMobile({ ...cell, TypeOf: true })
            }}
            headerHeight={[50, 50]}
            headerRenderer={headerRenderer}
          />
        </div>
        <ModalViewMobile
          show={isModalMobile}
          onHide={HideModalMobile}
          data={initialValuesMobile}
          columns={columns}
          title={initialValuesMobile?.Staff?.FullName}
          filters={filters}
          OverlayLCS={OverlayLCS}
          OverlayLT={OverlayLT}
          OverlayDS={OverlayDS}
          OverlayHH={OverlayHH}
          OverlayKPI={OverlayKPI}
        />
      </div>
    </div>
  )
}

export default PayrollStaff
