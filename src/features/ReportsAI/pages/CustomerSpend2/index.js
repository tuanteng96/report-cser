import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import _ from 'lodash'
import Swal from 'sweetalert2'
import moment from 'moment'
import 'moment/locale/vi'
import IconMenuMobile from 'src/features/Reports/components/IconMenuMobile'
import ReactTableV7 from 'src/components/Tables/ReactTableV7'
import reportsApi from 'src/api/reports.api'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { PriceHelper } from 'src/helpers/PriceHelper'
import { saveSheet } from 'src/helpers/excelSheet'
import FilterSpend from './FilterSpend'
import DetailModal from './DetailModal'
import useStockOptions from './useStockOptions'
import {
  apiErrorText,
  buildParams,
  fmtDate,
  modeLabel,
  parseList
} from './query'
import './CustomerSpend2.css'

moment.locale('vi')

const vnd = v => PriceHelper.formatVND(v)

/* Khách hàng / Chi tiêu 2 (/khach-hang/chi-tieu-2)
   Chi tiêu = tiền thu thực TM / CK / QT trong khoảng thời gian (không tính khấu trừ, ví, thẻ tiền, hoàn trả),
   cách tính: Bán mới & thu nợ / Bán mới / Thu nợ; lọc theo khách, cơ sở thu, cơ sở đơn, loại, nhãn hàng, SP/DV, ngưỡng. */
function CustomerSpend2() {
  const { CrStockID } = useSelector(({ auth }) => ({
    CrStockID: auth?.Info?.CrStockID || ''
  }))
  const { stocks, isAllStock, visibleIds } = useStockOptions()

  const [filters, setFilters] = useState(() => ({
    // Khách hàng
    MemberID: null,
    MDateStart: null,
    MDateEnd: null,
    MStockID: '',
    GroupCustomerID: null,
    SourceName: null,
    // Chi tiêu
    DateStart: moment().startOf('month').toDate(),
    DateEnd: new Date(),
    StockID: CrStockID || '',
    OrderStockID: '',
    TypeOrder: [],
    BrandOrderID: null,
    ProductOrderID: null,
    // Cách tính + ngưỡng
    Mode: 'ALL',
    PriceFrom: '',
    PriceTo: '',
    Pi: 1,
    Ps: 15
  }))
  const [data, setData] = useState({ Total: 0, PCount: 0, Sum: {}, Items: [] })
  const [lastParams, setLastParams] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingExport, setLoadingExport] = useState(false)
  const [error, setError] = useState('')
  const [isFilter, setIsFilter] = useState(false)
  const [detail, setDetail] = useState(null)
  const reqId = useRef(0)

  // Cơ sở thanh toán mặc định: cơ sở đang chọn nếu được xem; không thì "Tất cả" (quyền đủ) / cơ sở đầu tiên
  const stockID = useMemo(() => {
    const id = Number(filters.StockID)
    if (id > 0 && visibleIds.includes(id)) return id
    if (filters.StockID === '' && isAllStock) return ''
    return isAllStock ? '' : visibleIds[0] || ''
  }, [filters.StockID, visibleIds, isAllStock])

  const effFilters = useMemo(
    () => ({ ...filters, StockID: stockID }),
    [filters, stockID]
  )

  const stockName = useMemo(() => {
    if (!stockID) return 'Tất cả cơ sở'
    return stocks.find(x => x.value === stockID)?.label || ''
  }, [stockID, stocks])

  const load = (f = effFilters) => {
    if (!visibleIds.length) {
      setError('Bạn chưa được cấp quyền xem báo cáo này ở cơ sở nào.')
      return
    }
    const params = buildParams(f, visibleIds, isAllStock)
    const id = ++reqId.current
    setLoading(true)
    setError('')
    reportsApi
      .getCustomerSpend2(params)
      .then(({ data: res }) => {
        if (id !== reqId.current) return
        if (res?.isRight) {
          PermissionHelpers.ErrorAccess(res.error)
          setLoading(false)
          return
        }
        if (res?.error) throw new Error(apiErrorText(res.error))
        setData(parseList(res))
        setLastParams(params)
        setLoading(false)
        setIsFilter(false)
        PermissionHelpers.HideErrorAccess()
      })
      .catch(err => {
        if (id !== reqId.current) return
        console.log(err)
        setError(apiErrorText(err))
        setLoading(false)
      })
  }

  useEffect(() => {
    load(effFilters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effFilters, visibleIds.join(','), isAllStock])

  const onFilter = values => {
    if (_.isEqual({ ...values, Pi: 1 }, effFilters)) load()
    else setFilters({ ...values, Pi: 1 })
  }

  const onPagesChange = ({ Pi, Ps }) => setFilters(f => ({ ...f, Pi, Ps }))

  const onExport = async () => {
    if (loadingExport || !visibleIds.length) return
    setLoadingExport(true)
    try {
      const params = {
        ...buildParams(effFilters, visibleIds, isAllStock),
        PageIndex: 1,
        PageSize: Math.max(data.Total, 1)
      }
      const { data: res } = await reportsApi.getCustomerSpend2(params)
      if (res?.isRight) {
        PermissionHelpers.ErrorAccess(res.error)
        return
      }
      if (res?.error) throw new Error(apiErrorText(res.error))
      const { Items } = parseList(res)
      const table = [
        [
          'STT',
          'MÃ KH',
          'KHÁCH HÀNG',
          'SỐ ĐIỆN THOẠI',
          'CƠ SỞ KHÁCH',
          'NHÓM',
          'NGUỒN',
          'NGÀY TẠO',
          'BÁN MỚI',
          'THU NỢ',
          'TỔNG CHI TIÊU',
          'SỐ ĐƠN CÓ THANH TOÁN',
          'THANH TOÁN GẦN NHẤT'
        ],
        ...Items.map((x, i) => [
          i + 1,
          x.MemberID,
          x.FullName || '',
          x.MobilePhone || '',
          x.MemberStockName || '',
          x.Groups || '',
          x.Source || '',
          fmtDate(x.MemberCreateDate),
          x.BanMoi,
          x.ThuNo,
          x.Tong,
          x.SoDon,
          fmtDate(x.LastPay, 'DD/MM/YYYY HH:mm')
        ])
      ]
      const range = `${fmtDate(params.From, 'DD-MM-YYYY')}_${fmtDate(
        params.To,
        'DD-MM-YYYY'
      )}`
      await saveSheet({
        fileName: `chi-tieu-${range}`,
        title: `Chi tiêu khách hàng (${modeLabel(params.Mode)}) ${fmtDate(
          params.From
        )} - ${fmtDate(params.To)} · ${stockName}`,
        table,
        numberCols: [8, 9, 10, 11]
      })
    } catch (e) {
      console.log(e)
      Swal.fire({ icon: 'error', title: 'Không xuất được Excel' })
    } finally {
      setLoadingExport(false)
    }
  }

  const columns = useMemo(
    () => [
      {
        key: 'STT',
        title: 'STT',
        dataKey: 'STT',
        width: 60,
        align: 'center',
        sortable: false,
        mobileOptions: { visible: true }
      },
      {
        key: 'FullName',
        title: 'Khách hàng',
        dataKey: 'FullName',
        width: 200,
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <button
            type="button"
            className="cs2-name"
            onClick={() => setDetail(rowData)}
            title="Xem từng lần thu"
          >
            <span className="cs2-name__text">{rowData.FullName}</span>
            <span className="cs2-name__id">#{rowData.MemberID}</span>
          </button>
        ),
        mobileOptions: { visible: true }
      },
      {
        key: 'MobilePhone',
        title: 'Số điện thoại',
        dataKey: 'MobilePhone',
        width: 115,
        sortable: false,
        mobileOptions: { visible: true }
      },
      {
        key: 'MemberStockName',
        title: 'Cơ sở khách',
        dataKey: 'MemberStockName',
        width: 150,
        sortable: false
      },
      {
        key: 'Groups',
        title: 'Nhóm',
        dataKey: 'Groups',
        width: 130,
        sortable: false
      },
      {
        key: 'Source',
        title: 'Nguồn',
        dataKey: 'Source',
        width: 130,
        sortable: false
      },
      {
        key: 'MemberCreateDate',
        title: 'Ngày tạo',
        dataKey: 'MemberCreateDate',
        width: 100,
        sortable: false,
        cellRenderer: ({ rowData }) => fmtDate(rowData.MemberCreateDate)
      },
      {
        key: 'BanMoi',
        title: 'Bán mới',
        dataKey: 'BanMoi',
        width: 120,
        align: 'right',
        sortable: false,
        cellRenderer: ({ rowData }) => vnd(rowData.BanMoi),
        mobileOptions: { visible: true }
      },
      {
        key: 'ThuNo',
        title: 'Thu nợ',
        dataKey: 'ThuNo',
        width: 120,
        align: 'right',
        sortable: false,
        cellRenderer: ({ rowData }) => vnd(rowData.ThuNo),
        mobileOptions: { visible: true }
      },
      {
        key: 'Tong',
        title: 'Tổng chi tiêu',
        dataKey: 'Tong',
        width: 140,
        frozen: 'right',
        align: 'right',
        sortable: false,
        cellRenderer: ({ rowData }) => (
          <span className="fw-700">{vnd(rowData.Tong)}</span>
        ),
        mobileOptions: { visible: true }
      },
      {
        key: 'SoDon',
        title: 'Số đơn',
        dataKey: 'SoDon',
        width: 80,
        align: 'center',
        sortable: false,
        mobileOptions: { visible: true }
      },
      {
        key: 'LastPay',
        title: 'Thanh toán gần nhất',
        dataKey: 'LastPay',
        width: 145,
        sortable: false,
        cellRenderer: ({ rowData }) =>
          fmtDate(rowData.LastPay, 'DD/MM/YYYY HH:mm'),
        mobileOptions: { visible: true }
      }
    ],
    []
  )

  return (
    <div className="py-main cs2">
      <div className="subheader d-flex justify-content-between align-items-center">
        <div className="flex-1">
          <span className="text-uppercase font-size-xl fw-600">Chi tiêu</span>
        </div>
        <div className="w-85px d-flex justify-content-end">
          <button
            type="button"
            className="p-0 btn btn-primary w-40px h-35px"
            onClick={() => setIsFilter(true)}
            aria-label="Mở bộ lọc"
          >
            <i className="fa-regular fa-filters font-size-lg mt-5px"></i>
          </button>
          <IconMenuMobile />
        </div>
      </div>
      <FilterSpend
        show={isFilter}
        filters={effFilters}
        onHide={() => setIsFilter(false)}
        onSubmit={onFilter}
        onRefresh={() => load()}
        loading={loading}
        loadingExport={loadingExport}
        onExport={onExport}
        stocks={stocks}
        isAllStock={isAllStock}
      />

      <div className="cs2-stats">
        <div className="cs2-stat">
          <span className="cs2-stat__label">Số khách</span>
          <span className="cs2-stat__value">
            {PriceHelper.formatVND(data.Total)}
          </span>
          <span className="cs2-stat__sub">
            {PriceHelper.formatVND(data.Sum.SoDon || 0)} đơn có thanh toán
          </span>
        </div>
        <div className="cs2-stat">
          <span className="cs2-stat__label">Bán mới</span>
          <span className="cs2-stat__value">{vnd(data.Sum.BanMoi || 0)}</span>
          <span className="cs2-stat__sub">Đơn tạo trong kỳ</span>
        </div>
        <div className="cs2-stat">
          <span className="cs2-stat__label">Thu nợ</span>
          <span className="cs2-stat__value">{vnd(data.Sum.ThuNo || 0)}</span>
          <span className="cs2-stat__sub">Đơn tạo trước kỳ</span>
        </div>
        <div className="cs2-stat is-total">
          <span className="cs2-stat__label">Tổng chi tiêu</span>
          <span className="cs2-stat__value">{vnd(data.Sum.Tong || 0)}</span>
          <span className="cs2-stat__sub">
            {modeLabel(lastParams?.Mode)} · TM / CK / QT
          </span>
        </div>
      </div>

      <div className="bg-white rounded">
        <div className="border-gray-200 px-20px py-15px border-bottom d-flex align-items-center justify-content-between">
          <div className="fw-500 font-size-lg">Danh sách khách hàng</div>
          <div className="text-muted font-size-sm d-none d-md-block">
            Bấm tên khách để xem từng lần thu
          </div>
        </div>
        <div className="p-20px">
          {error ? (
            <div className="cs2-empty text-danger">{error}</div>
          ) : (
            <ReactTableV7
              rowKey="MemberID"
              filters={filters}
              columns={columns}
              data={data.Items}
              dataMobile={data.Items}
              loading={loading}
              pageCount={data.PCount}
              onPagesChange={onPagesChange}
              optionMobile={{ CellModal: row => setDetail(row) }}
            />
          )}
        </div>
      </div>

      <DetailModal
        show={!!detail}
        onHide={() => setDetail(null)}
        member={detail}
        params={lastParams}
      />
    </div>
  )
}

export default CustomerSpend2
