import React from 'react'
import { useSelector } from 'react-redux'
import DatePicker from 'react-datepicker'
import clsx from 'clsx'
import { Formik, Form } from 'formik'
import Select from 'react-select'
import NumberFormat from 'react-number-format'
import AsyncSelectGroupsCustomer from 'src/components/Selects/AsyncSelectGroupsCustomer'
import AsyncSelectSource from 'src/components/Selects/AsyncSelectSource'
import AsyncSelectBrands from 'src/components/Selects/AsyncSelectBrands'
import AsyncSelectProducts from 'src/components/Selects/AsyncSelectProducts'
import AsyncSelectMembers from 'src/components/Selects/AsyncSelectMembers'
import { JsonFilter } from 'src/Json/JsonFilter'
import { useApp } from 'src/app/App'
import { MODES } from './query'

const { TypeCNList } = JsonFilter

/* Bộ lọc Chi tiêu 2 — cùng khung "filter-box" của bộ lọc chung, chia 4 nhóm:
   Khách hàng · Chi tiêu (thời gian, cơ sở, loại, nhãn hàng, SP/DV) · Cách tính · Ngưỡng chi tiêu */

const Section = ({ title, hint, children, first }) => (
  <div className={clsx('p-20px', !first && 'border-top')}>
    <div className="cs2-filter-title">{title}</div>
    {hint && <div className="cs2-filter-hint">{hint}</div>}
    {children}
  </div>
)

const DateRange = ({ label, start, end, onStart, onEnd, className }) => (
  <div className={clsx('form-group', className)}>
    <label>{label}</label>
    <div className="d-flex">
      <div className="flex-1">
        <DatePicker
          onChange={onStart}
          selected={start}
          className="form-control"
          dateFormat="dd/MM/yyyy"
          placeholderText="Từ ngày"
        />
      </div>
      <div className="d-flex align-items-center justify-content-center w-35px">
        <i className="fa-regular text-black-50 fa-arrow-right-long"></i>
      </div>
      <div className="flex-1">
        <DatePicker
          onChange={onEnd}
          selected={end}
          className="form-control"
          dateFormat="dd/MM/yyyy"
          placeholderText="Đến ngày"
        />
      </div>
    </div>
  </div>
)

function FilterSpend({
  show,
  onHide,
  filters,
  onSubmit,
  loading,
  loadingExport,
  onRefresh,
  onExport,
  stocks = [],
  isAllStock
}) {
  const { GlobalConfig, AuthID } = useSelector(({ auth }) => ({
    GlobalConfig: auth?.GlobalConfig,
    AuthID: auth?.Info?.User?.ID
  }))
  const { GGLoading } = useApp()

  // "Tất cả cơ sở" chỉ có khi được xem mọi cơ sở
  const stockOptions = isAllStock
    ? [{ value: '', label: 'Tất cả cơ sở' }, ...stocks]
    : stocks
  const emptyLabel = isAllStock ? 'Tất cả cơ sở' : 'Các cơ sở được phân quyền'

  const stockSelect = (name, label, values, setFieldValue, required) => (
    <div className="form-group mb-20px">
      <label>{label}</label>
      <Select
        name={name}
        isClearable={!required && !isAllStock}
        placeholder={emptyLabel}
        classNamePrefix="select"
        className="select-control"
        menuPosition="fixed"
        options={stockOptions}
        value={stockOptions.filter(
          x => String(x.value) === String(values[name] ?? '')
        )}
        onChange={otp => setFieldValue(name, otp ? otp.value : '')}
        noOptionsMessage={() => 'Không có cơ sở'}
      />
    </div>
  )

  return (
    <div className={clsx('filter-box', show && 'show')}>
      <Formik initialValues={filters} onSubmit={onSubmit} enableReinitialize>
        {({ values, setFieldValue }) => (
          <Form>
            <div className="filter-box__content">
              <div className="border-gray-200 filter-box__header d-flex justify-content-between align-items-center border-bottom px-20px py-20px">
                <div className="font-size-lg fw-500 text-uppercase">
                  Bộ lọc danh sách
                </div>
                <div
                  className="cursor-pointer w-30px h-30px d-flex justify-content-center align-items-center"
                  onClick={onHide}
                  role="button"
                  aria-label="Đóng bộ lọc"
                >
                  <i className="fa-regular fa-xmark font-size-lg text-muted"></i>
                </div>
              </div>
              <div className="filter-box__body">
                {/* 1. Khách hàng */}
                <Section title="Khách hàng" first>
                  <div className="form-group mb-20px">
                    <label>Khách hàng</label>
                    <AsyncSelectMembers
                      isClearable
                      menuPosition="fixed"
                      name="MemberID"
                      value={values.MemberID}
                      onChange={otp => setFieldValue('MemberID', otp, false)}
                    />
                  </div>
                  <DateRange
                    className="mb-20px"
                    label="Ngày tạo khách"
                    start={values.MDateStart}
                    end={values.MDateEnd}
                    onStart={d => setFieldValue('MDateStart', d, false)}
                    onEnd={d => setFieldValue('MDateEnd', d, false)}
                  />
                  {stockSelect(
                    'MStockID',
                    'Cơ sở khách',
                    values,
                    setFieldValue
                  )}
                  <div className="form-group mb-20px">
                    <label>Nhóm khách hàng</label>
                    <AsyncSelectGroupsCustomer
                      isClearable
                      menuPosition="fixed"
                      name="GroupCustomerID"
                      value={values.GroupCustomerID}
                      onChange={otp =>
                        setFieldValue('GroupCustomerID', otp, false)
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Nguồn khách hàng</label>
                    <AsyncSelectSource
                      isClearable
                      menuPosition="fixed"
                      name="SourceName"
                      value={values.SourceName}
                      onChange={otp => setFieldValue('SourceName', otp, false)}
                    />
                  </div>
                </Section>

                {/* 2. Chi tiêu */}
                <Section title="Chi tiêu">
                  <DateRange
                    className="mb-20px"
                    label="Thời gian thanh toán"
                    start={values.DateStart}
                    end={values.DateEnd}
                    onStart={d => setFieldValue('DateStart', d, false)}
                    onEnd={d => setFieldValue('DateEnd', d, false)}
                  />
                  {stockSelect(
                    'StockID',
                    'Thanh toán tại cơ sở',
                    values,
                    setFieldValue,
                    true
                  )}
                  {stockSelect(
                    'OrderStockID',
                    'Cho đơn hàng tại cơ sở',
                    values,
                    setFieldValue
                  )}
                  <div className="form-group mb-20px">
                    <label>Loại</label>
                    <Select
                      isMulti
                      isClearable
                      menuPosition="fixed"
                      name="TypeOrder"
                      placeholder="Tất cả loại"
                      classNamePrefix="select"
                      className="select-control"
                      options={TypeCNList}
                      value={values.TypeOrder}
                      onChange={otp => setFieldValue('TypeOrder', otp || [])}
                    />
                  </div>
                  <div className="form-group mb-20px">
                    <label>Nhãn hàng</label>
                    <AsyncSelectBrands
                      isClearable
                      menuPosition="fixed"
                      name="BrandOrderID"
                      value={values.BrandOrderID}
                      onChange={otp =>
                        setFieldValue('BrandOrderID', otp, false)
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Sản phẩm / Dịch vụ</label>
                    <AsyncSelectProducts
                      isClearable
                      closeMenuOnScroll
                      menuPosition="fixed"
                      name="ProductOrderID"
                      value={values.ProductOrderID}
                      onChange={otp =>
                        setFieldValue('ProductOrderID', otp, false)
                      }
                    />
                  </div>
                </Section>

                {/* 3. Cách tính chi tiêu */}
                <Section title="Cách tính chi tiêu">
                  <div className="form-group">
                    <Select
                      name="Mode"
                      aria-label="Cách tính chi tiêu"
                      classNamePrefix="select"
                      className="select-control"
                      menuPosition="fixed"
                      options={MODES}
                      value={MODES.filter(
                        m => m.value === (values.Mode || 'ALL')
                      )}
                      onChange={otp =>
                        setFieldValue('Mode', otp?.value || 'ALL')
                      }
                    />
                  </div>
                </Section>

                {/* 4. Ngưỡng chi tiêu */}
                <Section title="Ngưỡng chi tiêu">
                  <div className="form-group">
                    <div className="d-flex">
                      <div className="flex-1">
                        <NumberFormat
                          allowNegative={false}
                          name="PriceFrom"
                          placeholder="Từ"
                          className="form-control"
                          thousandSeparator
                          value={values.PriceFrom}
                          onValueChange={v =>
                            setFieldValue('PriceFrom', v.floatValue ?? '')
                          }
                          autoComplete="off"
                        />
                      </div>
                      <div className="d-flex align-items-center justify-content-center w-35px">
                        <i className="fa-regular text-black-50 fa-arrow-right-long"></i>
                      </div>
                      <div className="flex-1">
                        <NumberFormat
                          allowNegative={false}
                          name="PriceTo"
                          placeholder="Đến"
                          className="form-control"
                          thousandSeparator
                          value={values.PriceTo}
                          onValueChange={v =>
                            setFieldValue('PriceTo', v.floatValue ?? '')
                          }
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  </div>
                </Section>
              </div>
              <div className="filter-box__footer p-20px d-flex justify-content-end">
                {(GlobalConfig?.Admin?.byAdminExcel
                  ? AuthID === 1
                  : !GlobalConfig?.Admin?.byAdminExcel) && (
                  <button
                    type="button"
                    className={clsx(
                      'btn btn-primary me-2 max-w-135px text-truncate',
                      (loadingExport || GGLoading) &&
                        'spinner spinner-white spinner-right'
                    )}
                    disabled={loadingExport || loading || GGLoading}
                    onClick={onExport}
                  >
                    <i className="far fa-file-excel pr-8px"></i>
                    {GGLoading ? 'Đang tải tài nguyên ...' : 'Xuất Excel'}
                  </button>
                )}
                <button
                  type="button"
                  className={clsx(
                    'btn btn-info',
                    loading && 'spinner spinner-white spinner-right'
                  )}
                  disabled={loading}
                  onClick={onRefresh}
                  aria-label="Làm mới"
                >
                  <i className="fa-regular fa-arrows-rotate"></i>
                </button>
                <button
                  type="submit"
                  className={clsx(
                    'btn btn-success ms-2 max-w-135px text-truncate',
                    loading && 'spinner spinner-white spinner-right'
                  )}
                  disabled={loading}
                >
                  <i className="fa-regular fa-magnifying-glass pr-5px"></i>
                  <span>Lọc kết quả</span>
                </button>
              </div>
            </div>
          </Form>
        )}
      </Formik>
      <div className="filter-box__overlay" onClick={onHide}></div>
    </div>
  )
}

export default FilterSpend
