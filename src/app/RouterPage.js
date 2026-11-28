import React, { Suspense, lazy } from 'react'
import { useSelector } from 'react-redux'
import { Route, Routes, Navigate } from 'react-router-dom'
import TopBarProgress from 'react-topbar-progress-indicator'

const LayoutReport = lazy(() => import('src/layout/LayoutReport'))
const RPCustomer = lazy(() => import('src/features/Reports/pages/RP-Customer'))
const RPDay = lazy(() => import('src/features/Reports/pages/RP-Day'))
const RPSell = lazy(() => import('src/features/Reports/pages/RP-Sell'))
const Returns = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/Returns')
)
const Sales = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/Sales')
)
const SalesStocks = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/SaleStocks')
)
const TransactionInfo = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/TransactionInfo')
)
const SalesNewDebt = lazy(() =>
  import('src/features/ReportsAI/pages/SalesNewDebt')
)
const Sales2 = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/Sales2')
)
const SaleDetails = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/SaleDetails')
)
const DebtPayment = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/DebtPayment')
)
const InvoiceServices = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/InvoiceServices')
)
const RPMore = lazy(() => import('src/features/Reports/pages/RP-More'))
const TopProducts = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/TopProducts')
)
const RPReEx = lazy(() => import('src/features/Reports/pages/RP-ReEx'))
const RPDebt = lazy(() => import('src/features/Reports/pages/RP-Debt'))
const DebtLock = lazy(() =>
  import('src/features/Reports/pages/RP-Debt/pages/DebtLock')
)
const DebtGift = lazy(() =>
  import('src/features/Reports/pages/RP-Debt/pages/Gift')
)
const DebtHome = lazy(() =>
  import('src/features/Reports/pages/RP-Debt/pages/Home')
)
const RPStaff = lazy(() => import('src/features/Reports/pages/RP-Staff'))
const SalaryServices = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/SalaryServices')
)
const RoseStaff = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/RoseStaff')
)
const SalesStaff = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/SalesStaff')
)
const PayrollStaff = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/PayrollStaff')
)
const PayrollStaff2 = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/PayrollStaff/index2')
)
const PayrollStaff3 = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/PayrollStaff/index3')
)
const PayrollStaff4 = lazy(() =>
  import('src/features/Reports/pages/RP-Staff/pages/PayrollStaff/index4')
)
const RPInventory = lazy(() =>
  import('src/features/Reports/pages/RP-Inventory')
)
const InventoryHome = lazy(() =>
  import('src/features/Reports/pages/RP-Inventory/pages/Home')
)
const InventoryAttrition = lazy(() =>
  import('src/features/Reports/pages/RP-Inventory/pages/Attrition')
)
const WarningMaterials = lazy(() =>
  import('src/features/Reports/pages/RP-Inventory/pages/WarningMaterials')
)
const BirthdayCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-CSKH/pages/BirthdayCustomer')
)
const RPCSKH = lazy(() => import('src/features/Reports/pages/RP-CSKH'))
const TotalWallet = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/TotalWallet')
)
const TotalCard = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/TotalCard')
)
const UseCardMoney = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/UseCardMoney')
)
const GeneralCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/GeneralCustomer')
)
const OverviewCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/OverviewCustomer')
)
const ExpenseCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/ExpenseCustomer')
)
const UseServiceCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/UseServiceCustomer')
)
const ExpectedCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/ExpectedCustomer')
)
const FrequencyUseCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/FrequencyUseCustomer')
)
const CustomerUseApp = lazy(() =>
  import('src/features/Reports/pages/RP-CSKH/pages/CustomerUseApp')
)
const PriceList = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/PriceList')
)
const OverviewService = lazy(() =>
  import('src/features/Reports/pages/RP-Services/pages/OverviewService')
)
const ServiceNoImage = lazy(() =>
  import('src/features/Reports/pages/RP-Services/pages/ServiceNoImage')
)
const RPServices = lazy(() => import('src/features/Reports/pages/RP-Services'))
const OddCardService = lazy(() =>
  import('src/features/Reports/pages/RP-Services/pages/OddCardService')
)
const SaleReduced = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/SaleReduced')
)
const UsedElsewhere = lazy(() =>
  import('src/features/Reports/pages/RP-Services/pages/UsedElsewhere')
)
const ConvertCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Customer/pages/ConvertCustomer')
)
const SellProfit = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/SellProfit')
)
const DaysCustomer = lazy(() =>
  import('src/features/Reports/pages/RP-Day/pages/DaysCustomer')
)
const DaysByCustomer = lazy(() =>
  import('src/features/ReportsAI/pages/DaysByCustomer')
)
const DaysStockOverview = lazy(() =>
  import('src/features/ReportsAI/pages/DaysStockOverview')
)
const FinanceProfit = lazy(() =>
  import('src/features/ReportsAI/pages/FinanceProfit')
)
const CustomerSpend2 = lazy(() =>
  import('src/features/ReportsAI/pages/CustomerSpend2')
)
const CustomerOverview = lazy(() =>
  import('src/features/ReportsAI/pages/CustomerOverview')
)
const StaffOverview = lazy(() =>
  import('src/features/ReportsAI/pages/StaffOverview')
)
const ServiceOverview = lazy(() =>
  import('src/features/ReportsAI/pages/ServiceOverview')
)
const InventoryOverview = lazy(() =>
  import('src/features/ReportsAI/pages/InventoryOverview')
)
const DaysOverview = lazy(() =>
  import('src/features/Reports/pages/RP-Day/pages/DaysOverview')
)
const ActualSell = lazy(() =>
  import('src/features/Reports/pages/RP-Sell/pages/ActualSell')
)
const InventoryService = lazy(() =>
  import(
    'src/features/Reports/pages/RP-Services/pages/InventoryService/InventoryService'
  )
)
const BookService = lazy(() =>
  import('src/features/Reports/pages/RP-Services/pages/BookService')
)
const BanksOrders = lazy(() =>
  import('src/features/Reports/pages/RP-ReEx/pages/BanksOrders')
)
const ReExs = lazy(() =>
  import('src/features/Reports/pages/RP-ReEx/pages/ReExs')
)

const CourseReport = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/CourseReport')
)

const InformationPos = lazy(() =>
  import('src/features/Reports/pages/RP-More/pages/InformationPos')
)

const InformationPos1 = lazy(() =>
  import(
    'src/features/Reports/pages/RP-More/pages/InformationPos/InformationPos1'
  )
)

const InformationPos2 = lazy(() =>
  import(
    'src/features/Reports/pages/RP-More/pages/InformationPos/InformationPos2'
  )
)

const InformationPos3 = lazy(() =>
  import(
    'src/features/Reports/pages/RP-More/pages/InformationPos/InformationPos3'
  )
)

const InformationPos4 = lazy(() =>
  import(
    'src/features/Reports/pages/RP-More/pages/InformationPos/InformationPos4'
  )
)

const SuspensedView = ({ children }) => {
  TopBarProgress.config({
    barColors: {
      0: '#3699ff'
    },
    barThickness: 1,
    shadowBlur: 5
  })
  return <Suspense fallback={<TopBarProgress />}>{children}</Suspense>
}

function RouterPage(props) {
  // Khách dùng bảng lương riêng (bang-luong-2 / -3 / -4): ẩn Tổng quan nhân viên
  const customPayroll = useSelector(({ auth }) => {
    const a = auth?.GlobalConfig?.Admin
    return Boolean(
      a?.Nola_chinhsachluongchitiet ||
        a?.chinhsachluongchitiet ||
        a?.queen_chinhsachluongchitiet
    )
  })
  const staffHome = customPayroll ? 'luong-ca-dich-vu' : 'tong-quan-nhan-vien'

  return (
    <Routes>
      <Route
        index
        element={<Navigate to="/bao-cao-ngay/tong-quan-co-so" replace />}
      />
      <Route
        path="/bao-cao-ngay"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPDay />
            </LayoutReport>
          </SuspensedView>
        }
      >
        {/* mặc định vào Tổng quan cơ sở; trang Tổng quan cũ vẫn giữ (mở bằng nút "Giao diện cũ") */}
        <Route index element={<Navigate to="tong-quan-co-so" replace />} />
        <Route path="tong-quan" element={<DaysOverview />} />
        <Route path="tong-quan-co-so" element={<DaysStockOverview />} />
        <Route path="khach-hang" element={<DaysCustomer />} />
        <Route path="theo-khach-hang" element={<DaysByCustomer />} />
      </Route>
      <Route
        path="/khach-hang"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPCustomer />
            </LayoutReport>
          </SuspensedView>
        }
      >
        {/* mặc định vào Tổng quan khách hàng (mới); "tong-quan" cũ nay là Danh sách khách hàng */}
        <Route index element={<Navigate to="tong-quan-khach-hang" replace />} />
        <Route path="tong-quan-khach-hang" element={<CustomerOverview />} />
        <Route path="tong-quan" element={<OverviewCustomer />} />
        <Route path="tong-hop" element={<GeneralCustomer />} />
        <Route path="chi-tieu" element={<ExpenseCustomer />} />
        <Route path="chi-tieu-2" element={<CustomerSpend2 />} />
        <Route path="su-dung-dich-vu" element={<UseServiceCustomer />} />
        <Route path="du-kien" element={<ExpectedCustomer />} />
        <Route path="tan-suat-su-dung" element={<FrequencyUseCustomer />} />
        <Route path="chuyen-doi" element={<ConvertCustomer />} />
      </Route>
      <Route
        path="/dich-vu"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPServices />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="tong-quan-dich-vu" replace />} />
        <Route path="tong-quan-dich-vu" element={<ServiceOverview />} />
        <Route path="tong-quan" element={<OverviewService />} />
        <Route path="dich-vu-chua-upload-anh" element={<ServiceNoImage />} />
        <Route path="bao-cao-nghiep-vu" element={<OddCardService />} />
        <Route path="dv-diem-sd-diem-khac" element={<UsedElsewhere />} />
        <Route path="ton-dich-vu" element={<InventoryService />} />
        <Route path="bao-cao-dat-lich" element={<BookService />} />
      </Route>
      <Route
        path="/ban-hang"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPSell />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="doanh-so" replace />} />
        <Route path="doanh-so" element={<Sales />} />
        <Route path="ban-moi-thanh-toan-no" element={<SalesNewDebt />} />
        <Route path="doanh-so-co-so" element={<SalesStocks />} />
        <Route path="tien-hang" element={<TransactionInfo />} />
        <Route path="ds-bc-2" element={<Sales2 />} />
        <Route path="sp-dv-ban-ra" element={<SaleDetails />} />
        <Route path="thanh-toan-tra-no" element={<DebtPayment />} />
        <Route path="dich-vu-xuat-hoa-don" element={<InvoiceServices />} />
        <Route path="tra-hang" element={<Returns />} />
        <Route path="top-ban-hang-doanh-so" element={<TopProducts />} />
        <Route path="bang-gia" element={<PriceList />} />
        <Route path="doanh-so-giam-tru" element={<SaleReduced />} />
        <Route path="loi-nhuan" element={<SellProfit />} />
        <Route path="doanh-so-thuc-thu" element={<ActualSell />} />
      </Route>
      <Route
        path="/bao-cao-thu-chi"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPReEx />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="tai-chinh-loi-nhuan" replace />} />
        <Route path="tai-chinh-loi-nhuan" element={<FinanceProfit />} />
        <Route path="tong-quan" element={<ReExs />} />
        <Route path="cac-phuong-thuc-thanh-toan" element={<BanksOrders />} />
      </Route>
      <Route
        path="/cong-no"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPDebt />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="danh-sach" replace />} />
        <Route path="danh-sach" element={<DebtHome />} />
        <Route path="khoa-no" element={<DebtLock />} />
        <Route path="tang" element={<DebtGift />} />
      </Route>
      <Route
        path="/nhan-vien"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPStaff />
            </LayoutReport>
          </SuspensedView>
        }
      >
        {/* mặc định vào Tổng quan nhân viên (mới) */}
        <Route index element={<Navigate to={staffHome} replace />} />
        <Route
          path="tong-quan-nhan-vien"
          element={
            customPayroll ? (
              <Navigate to="../luong-ca-dich-vu" replace />
            ) : (
              <StaffOverview />
            )
          }
        />
        <Route path="luong-ca-dich-vu" element={<SalaryServices />} />
        <Route path="hoa-hong" element={<RoseStaff />} />
        <Route path="doanh-so" element={<SalesStaff />} />
        <Route path="bang-luong" element={<PayrollStaff />} />
        <Route path="bang-luong-2" element={<PayrollStaff2 />} />
        <Route path="bang-luong-3" element={<PayrollStaff3 />} />
        <Route path="bang-luong-4" element={<PayrollStaff4 />} />
      </Route>
      <Route
        path="/ton-kho"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPInventory />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="tong-quan-kho" replace />} />
        <Route path="tong-quan-kho" element={<InventoryOverview />} />
        <Route path="danh-sach" element={<InventoryHome />} />
        <Route path="tieu-hao" element={<InventoryAttrition />} />
        <Route path="du-kien-nvl" element={<WarningMaterials />} />
      </Route>
      <Route
        path="/cskh"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPCSKH />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="bao-cao-cai-dat-app" replace />} />
        <Route path="khach-hang-sinh-nhat" element={<BirthdayCustomer />} />
        <Route path="bao-cao-cai-dat-app" element={<CustomerUseApp />} />
      </Route>
      <Route
        path="/khac"
        element={
          <SuspensedView>
            <LayoutReport>
              <RPMore />
            </LayoutReport>
          </SuspensedView>
        }
      >
        <Route index element={<Navigate to="bao-cao-vi" replace />} />
        <Route path="bao-cao-vi" element={<TotalWallet />} />
        <Route path="bao-cao-the-tien" element={<TotalCard />} />
        <Route path="bao-cao-su-dung-the-tien" element={<UseCardMoney />} />
        <Route path="bao-cao-khoa-hoc" element={<CourseReport />} />
        <Route path="bao-cao-thong-tin-pos" element={<InformationPos />} />
        <Route path="bao-cao-thong-tin-pos-1" element={<InformationPos1 />} />
        <Route path="bao-cao-thong-tin-pos-2" element={<InformationPos2 />} />
        <Route path="bao-cao-thong-tin-pos-3" element={<InformationPos3 />} />
        <Route path="bao-cao-thong-tin-pos-4" element={<InformationPos4 />} />
      </Route>
      {!window?.isDesktop && (
        <Route path="/app23/index.html" element={<Navigate to="/" replace />} />
      )}
    </Routes>
  )
}

export default RouterPage
