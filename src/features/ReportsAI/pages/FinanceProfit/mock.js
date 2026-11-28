// Dữ liệu DEMO cho giao diện Tổng quan tài chính — sẽ thay bằng API khi có mô tả database
export const MONTHS = [
  'Th 1',
  'Th 2',
  'Th 3',
  'Th 4',
  'Th 5',
  'Th 6',
  'Th 7',
  'Th 8',
  'Th 9',
  'Th 10',
  'Th 11',
  'Th 12'
]

export const money = v =>
  `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(
    Math.round(v || 0)
  )}đ`
export const num = v => new Intl.NumberFormat('vi-VN').format(v || 0)
export const short = v => {
  const a = Math.abs(v || 0)
  const s = v < 0 ? '-' : ''
  if (a >= 1e9) return `${s}${(a / 1e9).toFixed(2).replace('.', ',')} Tỷ`
  // 1 số lẻ (59,6 Tr) để cộng/trừ các ô không lệch do làm tròn; bỏ ",0"
  if (a >= 1e6)
    return `${s}${(a / 1e6)
      .toFixed(1)
      .replace(/\.0$/, '')
      .replace('.', ',')} Tr`
  return money(v)
}
export const axisM = v => `${Math.round(v / 1e6)}M`

const REVENUE = 1245000000
const COGS = 259500000
const GROSS_BEFORE = REVENUE - COGS
const ADJ_PROMO = 45000000
const ADJ_BAD_DEBT = 12500000
const ADJ_CARD_EXPIRED = 20000000
const ADJ_DEC = ADJ_PROMO + ADJ_BAD_DEBT
const ADJ_INC = ADJ_CARD_EXPIRED
const NET_ADJ = ADJ_INC - ADJ_DEC
const GROSS_AFTER = GROSS_BEFORE + NET_ADJ
const OPEX = 450200000
const EBIT = GROSS_AFTER - OPEX

const cash = {
  start: 1200000000,
  inflow: 985000000,
  outflow: 805000000,
  net: 180000000,
  end: 1380000000
}
const inventory = { ending: 120500000, imported: 400000000 }
const receivables = 60000000
const payables = 100000000
const staffAdvance = 25000000
const exportReceivable = 18000000 // công nợ đại lý (đơn xuất cần thu tiền)
const fixedAssets = 350000000
const materialInventory = 45000000
const obligations = { cards: 1105000000, packages: 640000000, wallet: 85000000 }
obligations.total =
  obligations.cards + obligations.packages + obligations.wallet
const staffObl = { salaryHeld: 42000000 }
staffObl.total = staffObl.salaryHeld
const TOTAL_ASSETS =
  cash.end +
  fixedAssets +
  inventory.ending +
  materialInventory +
  receivables +
  exportReceivable +
  staffAdvance
const TOTAL_LIAB = payables + obligations.total + staffObl.total

export const P = {
  REVENUE,
  COGS,
  GROSS_BEFORE,
  ADJ_PROMO,
  ADJ_BAD_DEBT,
  ADJ_CARD_EXPIRED,
  ADJ_DEC,
  ADJ_INC,
  NET_ADJ,
  GROSS_AFTER,
  OPEX,
  EBIT,
  cash,
  inventory,
  receivables,
  payables,
  obligations,
  staffAdvance,
  exportReceivable,
  fixedAssets,
  materialInventory,
  staffObl,
  TOTAL_ASSETS,
  TOTAL_LIAB,
  NET_ASSETS: TOTAL_ASSETS - TOTAL_LIAB
}

export const trend = MONTHS.map((name, i) => {
  const rev = 800000000 + i * 50000000 + (i % 2 === 0 ? 50000000 : -20000000)
  const gross = rev * 0.78
  const after = gross - rev * (0.04 + (i % 4) * 0.012) + rev * 0.015
  return { name, rev, gross, after, margin: (after / rev) * 100 }
})

export const adjTrend = MONTHS.slice(0, 6).map((name, i) => ({
  name,
  promo: -(30000000 + i * 3000000),
  debt: -(5000000 + (i % 2 === 0 ? 4000000 : 1000000)),
  expired: 8000000 + i * 2000000
}))

export const branchAdj = [
  {
    id: 1,
    name: 'CN Hà Nội - Hoàn Kiếm',
    promo: 18e6,
    debt: 4.5e6,
    expired: 8e6
  },
  { id: 2, name: 'CN TP.HCM - Quận 1', promo: 15e6, debt: 5e6, expired: 9e6 },
  { id: 3, name: 'CN Đà Nẵng - Hải Châu', promo: 8e6, debt: 2e6, expired: 2e6 },
  { id: 4, name: 'CN Hải Phòng - Lê Chân', promo: 4e6, debt: 1e6, expired: 1e6 }
]
  .map(b => ({
    ...b,
    dec: b.promo + b.debt,
    inc: b.expired,
    net: b.expired - b.promo - b.debt
  }))
  .sort((a, b) => Math.abs(b.net) - Math.abs(a.net))

export const ADJ_TYPES = {
  promo: { label: 'Ưu đãi thẻ', tone: 'amber' },
  debt: { label: 'Xóa nợ', tone: 'rose' },
  card_expired: { label: 'Thẻ hết hạn', tone: 'green' },
  lock: { label: 'Khóa nợ, tặng đơn', tone: 'amber' },
  return: { label: 'Trả hàng SP', tone: 'rose' },
  wallet_gift: { label: 'Tặng ví', tone: 'amber' },
  wallet_recover: { label: 'Thu hồi ví', tone: 'green' }
}

export const adjTx = [
  {
    id: 'ADJ-1030',
    date: '18/12/2026',
    type: 'card_expired',
    customer: 'Nguyễn Văn A',
    branch: 'CN Hà Nội - Hoàn Kiếm',
    ref: 'CARD-1001',
    amount: 10000000,
    status: 'Đã tất toán',
    detail: {
      paid: 10e6,
      nominal: 13e6,
      promo: 3e6,
      used: 3e6,
      remain: 10e6,
      expired: '18/12/2026',
      reason: 'Thẻ hết hạn, không còn quyền sử dụng'
    }
  },
  {
    id: 'ADJ-1029',
    date: '18/12/2026',
    type: 'promo',
    customer: 'Nguyễn Thị Hoa',
    branch: 'CN Hà Nội - Hoàn Kiếm',
    ref: 'CARD-991',
    amount: -3000000,
    status: 'Đã ghi nhận',
    detail: { paid: 10e6, nominal: 13e6, promo: 3e6 }
  },
  {
    id: 'ADJ-1028',
    date: '17/12/2026',
    type: 'debt',
    customer: 'Trần Văn Nam',
    branch: 'CN TP.HCM - Quận 1',
    ref: 'PKG-442',
    amount: -2500000,
    status: 'Đã duyệt xóa',
    detail: {
      pkg: 15e6,
      used: 10.5e6,
      paid: 8e6,
      writeOff: 2.5e6,
      reason: 'Khách đi định cư, không đòi được nợ'
    }
  },
  {
    id: 'ADJ-1027',
    date: '15/12/2026',
    type: 'promo',
    customer: 'Lê Yến Nhi',
    branch: 'CN Đà Nẵng - Hải Châu',
    ref: 'CARD-955',
    amount: -2000000,
    status: 'Đã ghi nhận',
    detail: { paid: 8e6, nominal: 10e6, promo: 2e6 }
  }
]

export const products = [
  {
    id: 1,
    name: 'Kem dưỡng phục hồi 50ml',
    category: 'Skincare',
    sales: 120,
    revenue: 120e6,
    cogs: 40e6
  },
  {
    id: 2,
    name: 'Serum Vitamin C 30ml',
    category: 'Treatment',
    sales: 95,
    revenue: 85.5e6,
    cogs: 30e6
  },
  {
    id: 3,
    name: 'Sữa rửa mặt dịu nhẹ',
    category: 'Cleansing',
    sales: 210,
    revenue: 63e6,
    cogs: 18e6
  },
  {
    id: 4,
    name: 'Mặt nạ HA (Hộp 5 miếng)',
    category: 'Mask',
    sales: 150,
    revenue: 45e6,
    cogs: 15e6
  },
  {
    id: 5,
    name: 'Tẩy trang Bi-phase',
    category: 'Cleansing',
    sales: 110,
    revenue: 38.5e6,
    cogs: 16.5e6
  },
  {
    id: 6,
    name: 'Kem chống nắng SPF50',
    category: 'Protection',
    sales: 180,
    revenue: 90e6,
    cogs: 45e6
  },
  {
    id: 7,
    name: 'Toner cấp ẩm 200ml',
    category: 'Skincare',
    sales: 140,
    revenue: 42e6,
    cogs: 21e6
  },
  {
    id: 8,
    name: 'Tẩy da chết hóa học',
    category: 'Treatment',
    sales: 60,
    revenue: 36e6,
    cogs: 22e6
  }
]
  .map(x => ({
    ...x,
    profit: x.revenue - x.cogs,
    margin: ((x.revenue - x.cogs) / x.revenue) * 100
  }))
  .sort((a, b) => b.profit - a.profit)

export const services = [
  {
    id: 1,
    name: 'Chăm sóc da chuyên sâu',
    type: 'Liệu trình',
    sessions: 350,
    revenue: 210e6,
    cogs: 42e6
  },
  {
    id: 2,
    name: 'Trị liệu nâng cơ Hifu',
    type: 'Dịch vụ lẻ',
    sessions: 45,
    revenue: 135e6,
    cogs: 27e6
  },
  {
    id: 3,
    name: 'Massage body đá nóng',
    type: 'Dịch vụ lẻ',
    sessions: 280,
    revenue: 112e6,
    cogs: 11.2e6
  },
  {
    id: 4,
    name: 'Triệt lông vĩnh viễn',
    type: 'Liệu trình',
    sessions: 420,
    revenue: 168e6,
    cogs: 33.6e6
  },
  {
    id: 5,
    name: 'Gội đầu dưỡng sinh',
    type: 'Dịch vụ lẻ',
    sessions: 450,
    revenue: 67.5e6,
    cogs: 13.5e6
  },
  {
    id: 6,
    name: 'Peel da sinh học',
    type: 'Liệu trình',
    sessions: 85,
    revenue: 85e6,
    cogs: 25.5e6
  }
]
  .map(x => ({
    ...x,
    profit: x.revenue - x.cogs,
    margin: ((x.revenue - x.cogs) / x.revenue) * 100,
    perSession: (x.revenue - x.cogs) / x.sessions
  }))
  .sort((a, b) => b.profit - a.profit)

export const serviceTypes = [
  { name: 'Liệu trình (Gói)', value: 463000000 },
  { name: 'Dịch vụ lẻ', value: 314500000 }
]

export const costs = [
  {
    id: 'C01',
    name: 'Lương KTV & Hoa hồng',
    value: 145e6,
    group: 'Nhân sự',
    change: 8
  },
  {
    id: 'C02',
    name: 'Lương Quản lý & Lễ tân',
    value: 55e6,
    group: 'Nhân sự',
    change: -2
  },
  {
    id: 'C03',
    name: 'Thuê mặt bằng',
    value: 80e6,
    group: 'Cố định',
    change: 0
  },
  {
    id: 'C04',
    name: 'Marketing & Ads',
    value: 45e6,
    group: 'Biến đổi',
    change: 12
  },
  {
    id: 'C05',
    name: 'Điện, nước, internet',
    value: 18e6,
    group: 'Vận hành',
    change: -4
  },
  {
    id: 'C06',
    name: 'Khấu hao máy móc',
    value: 15e6,
    group: 'Cố định',
    change: 0
  },
  {
    id: 'C07',
    name: 'Phần mềm & IT',
    value: 3e6,
    group: 'Vận hành',
    change: 1
  },
  {
    id: 'C08',
    name: 'Giặt ủi & Vệ sinh',
    value: 7e6,
    group: 'Vận hành',
    change: -3
  }
].sort((a, b) => b.value - a.value)

export const costTrend = MONTHS.slice(0, 6).map((name, i) => ({
  name,
  hr: 180e6 + ((i * 7) % 5) * 4e6,
  fixed: 95e6,
  variable: 40e6 + ((i * 3) % 4) * 2.5e6,
  ops: 25e6 + (i % 3) * 1.5e6
}))

export const cashTrend = MONTHS.slice(0, 6).map((name, i) => {
  const inflow = 900e6 + ((i * 5) % 6) * 35e6
  const outflow = 700e6 + ((i * 4) % 5) * 30e6
  return { name, inflow, outflow }
})

export const cashIn = [
  { name: 'Bán thẻ tiền', value: 350e6 },
  { name: 'Bán liệu trình', value: 250e6 },
  { name: 'Bán sản phẩm', value: 200e6 },
  { name: 'Dịch vụ lẻ', value: 100e6 },
  { name: 'Thu nợ KH', value: 85e6 }
]
export const cashOut = [
  { name: 'Thanh toán NCC', value: 300e6 },
  { name: 'Lương & HH', value: 200e6 },
  { name: 'Mặt bằng', value: 80e6 },
  { name: 'Marketing', value: 45e6 },
  { name: 'Vận hành khác', value: 180e6 }
]

export const cashTx = [
  {
    id: 'CSH-101',
    date: '18/12/2026',
    type: 'in',
    category: 'Bán thẻ tiền',
    ref: 'CARD-1001',
    desc: 'Thu tiền bán thẻ (chỉ ghi nhận tiền thực trả)',
    amount: 10e6
  },
  {
    id: 'CSH-102',
    date: '18/12/2026',
    type: 'out',
    category: 'Thanh toán NCC',
    ref: 'PO-992',
    desc: 'Trả tiền nhập vật tư',
    amount: 15e6
  },
  {
    id: 'CSH-103',
    date: '17/12/2026',
    type: 'in',
    category: 'Thu nợ KH',
    ref: 'PKG-442',
    desc: 'Khách thanh toán nợ liệu trình cũ',
    amount: 2e6
  },
  {
    id: 'CSH-104',
    date: '17/12/2026',
    type: 'out',
    category: 'Lương & HH',
    ref: 'SAL-12',
    desc: 'Tạm ứng lương tháng 12',
    amount: 50e6
  }
]

export const inventoryRows = [
  {
    id: 'SP01',
    name: 'Kem dưỡng phục hồi',
    type: 'Bán lẻ',
    start: 100,
    in: 50,
    sell: 40,
    use: 0,
    destroyed: 0,
    end: 110,
    cost: 400000
  },
  {
    id: 'SP02',
    name: 'Serum Vitamin C',
    type: 'Bán lẻ',
    start: 50,
    in: 100,
    sell: 30,
    use: 20,
    destroyed: 2,
    end: 98,
    cost: 300000
  },
  {
    id: 'VT01',
    name: 'Tế bào gốc lăn kim',
    type: 'Vật tư',
    start: 200,
    in: 0,
    sell: 0,
    use: 150,
    destroyed: 5,
    end: 45,
    cost: 150000
  }
].map(x => ({ ...x, value: x.end * x.cost }))

// Định nghĩa từng ô: Mô tả / Công thức / Lưu ý
export const INFO = {
  revenue: {
    desc: 'Doanh thu sản phẩm đã bán + giá trị dịch vụ đã hoàn thành. Không cộng tiền bán thẻ/gói chưa sử dụng.',
    formula:
      'DT sản phẩm (tab Lợi nhuận sản phẩm) + DT dịch vụ gồm phụ phí (tab Lợi nhuận dịch vụ)'
  },
  cogs: {
    desc: 'Giá vốn sản phẩm đã bán + toàn bộ cost trực tiếp của buổi dịch vụ hoàn thành.',
    formula: 'Giá vốn sản phẩm đã bán + Cost trực tiếp DV'
  },
  gross_before: {
    desc: 'Lợi nhuận gộp trước các khoản điều chỉnh.',
    formula: 'Tổng DT ghi nhận − Giá vốn trực tiếp'
  },
  total_adj_decrease: {
    desc: 'Các khoản làm giảm lợi nhuận trong kỳ: ưu đãi thẻ tiền phát hành + nợ không thu hồi. Mũi tên: so với kỳ trước.',
    formula: 'Ưu đãi thẻ tiền + Nợ không thu hồi',
    source: 'MemberMoney (THE_TIEN) + OrderItems · Cash (KET_THUC_DICH_VU)'
  },
  raw_profit: {
    desc: 'Lợi nhuận trước điều chỉnh = lợi nhuận bán sản phẩm + lợi nhuận dịch vụ.',
    formula: 'LN thô = LN sản phẩm + LN dịch vụ',
    source:
      'API loi-nhuan-san-pham (SUM(ToPay) − SUM(Qty × PriceBase)) + API loi-nhuan-dich-vu (SUM(Cost theo CostMerthod) − SUM(CostBase))'
  },
  adj_inc_total: {
    desc: 'Tổng các khoản làm TĂNG lợi nhuận trong kỳ.',
    formula: 'ĐC tăng = Thẻ tiền hết hạn + Thu hồi tặng tiền vào ví',
    source: 'API dieu-chinh-loi-nhuan: Expired + WalletRecover'
  },
  adj_dec_total: {
    desc: 'Tổng các khoản làm GIẢM lợi nhuận trong kỳ.',
    formula:
      'ĐC giảm = Tặng tiền khi mua thẻ tiền + Tặng tiền vào ví + Khóa nợ + Xóa thẻ không thu được nợ + Trả hàng sản phẩm',
    source:
      'API dieu-chinh-loi-nhuan: Promo + WalletGift + DebtLock + BadDebt + Returned'
  },
  wallet_gift: {
    desc: 'Tiền tặng vào ví khách (đăng nhập lần đầu, đăng ký thành viên, chúc mừng sinh nhật, thưởng mua hàng, giới thiệu, chia sẻ mã giảm giá).',
    formula: 'SUM(Value)',
    source:
      "MemberMoney: IsPending = 0, CreateDate trong kỳ, StockID theo cơ sở AND (SumType IN ('DANG_NHAP_LAN_DAU','DANG_KY_THANH_VIEN','CHUC_MUNG_SN_THANG','CHUC_MUNG_SN') OR (Type = 'MUA_HANG' AND Value > 0) OR (Type = 'GIOI_THIEU' AND Value > 0) OR (Type = 'CHIA_SE_MAGIAMGIA' AND Value > 0))"
  },
  wallet_recover: {
    desc: 'Tiền đã tặng vào ví bị thu hồi lại (thưởng mua hàng / giới thiệu bị trừ), ghi nhận tăng lợi nhuận.',
    formula: 'SUM(−Value)  (Value âm → hiển thị số dương)',
    source:
      "MemberMoney: IsPending = 0, CreateDate trong kỳ, StockID theo cơ sở AND ((Type = 'MUA_HANG' AND Value < 0) OR (Type = 'GIOI_THIEU' AND Value < 0) OR (Type = 'CHIA_SE_MAGIAMGIA' AND Value < 0))"
  },
  total_adj_increase: {
    desc: 'Số dư còn lại của các thẻ tiền hết hạn trong kỳ — khách không dùng nữa nên ghi nhận tăng lợi nhuận.',
    formula:
      'Thẻ có MoneyEndDate trong kỳ → DS OrderItemMoneyID → SUM(Value) mọi bản ghi MemberMoney cùng OrderItemMoneyID, CreateDate từ đầu tới hết ngày cuối kỳ',
    source:
      "MemberMoney: Source = 'THE_TIEN', Type = 'THE_TIEN', IsPending = 0, StockID theo cơ sở; số dư gồm cả bản ghi nạp và các lần dùng thẻ"
  },
  gross_after: {
    desc: 'Lợi nhuận sau khi cộng các khoản điều chỉnh tăng và trừ các khoản điều chỉnh giảm.',
    formula: 'LN sau ĐC = LN thô + ĐC tăng − ĐC giảm',
    source: 'API lợi nhuận sản phẩm + lợi nhuận dịch vụ + điều chỉnh lợi nhuận'
  },
  opex: {
    desc: 'Tổng chi phí vận hành phát sinh trong kỳ, chưa nằm trong giá vốn.',
    formula:
      'Chi phí nhân sự + Chi phí khác = ABS(Cash 2040) + ABS(Cash 2049) · Cash.StockID = cơ sở, CreateDate trong kỳ. Biến động so với kỳ trước cùng số ngày.'
  },
  ebit: {
    desc: 'Lợi nhuận cốt lõi của doanh nghiệp.',
    formula:
      'LN gộp sau ĐC − Chi phí vận hành (nhân sự 2040 + chi phí khác 2049) · Biến động so với kỳ trước cùng số ngày'
  },
  cashflow_net: {
    desc: 'Chênh lệch giữa tổng tiền thực thu và tổng tiền thực chi.',
    formula: 'Tổng tiền thực thu − Tổng tiền thực chi',
    note: 'Chuyển khoản nội bộ giữa các quỹ không phải dòng tiền thu/chi.'
  },
  cash_balance: {
    desc: 'Tổng tiền còn lại tại thời điểm cuối kỳ trong các quỹ.',
    formula: 'Số dư đầu kỳ + Dòng tiền thuần',
    note: 'Chuyển khoản nội bộ giữa các quỹ không làm thay đổi số dư tổng.'
  },
  inventory_value: {
    desc: 'Biến động tồn kho Sản phẩm + NVL trong kỳ (không gồm Tài sản), gộp các cơ sở đang chọn.',
    formula:
      'Stock (IsPending = 0, ProdCode = Products.DynamicID): Tồn đầu = SUM(Qty) trước ngày bắt đầu · Xuất bán = Source OrderEnt · Xuất dùng = Source ServiceItem (tiêu hao DV) · Nhập / Xuất kho = phiếu nhập-xuất còn lại (Qty > 0 / < 0) · Tồn cuối = SUM(Qty) tới hết ngày lọc · Giá trị tồn = Tồn cuối × PriceBase',
    note: 'Giá trị nhập hàng và tồn kho không trừ trực tiếp vào lợi nhuận.'
  },
  receivables: {
    desc: 'Tiền khách và đại lý còn nợ Spa tới hết ngày lọc.',
    formula:
      'Thu công nợ khách hàng + Thu công nợ đại lý (lấy từ tab Tài sản & công nợ)'
  },
  payables: {
    desc: 'Tiền hàng nhập còn nợ nhà cung cấp tới hết ngày lọc.',
    formula:
      'Hàng nhập chưa thanh toán NCC = ABS(Cash 2036) − ABS(Cash 2050) theo phiếu nhập (lấy từ tab Tài sản & công nợ)',
    note: 'Chỉ ghi nhận dòng tiền ra khi thực sự thanh toán.'
  },
  ov_inventory: {
    desc: 'Giá trị hàng tồn tới hết ngày lọc theo giá vốn.',
    formula:
      'Tồn kho sản phẩm + Tồn kho nguyên vật liệu (lấy từ tab Tài sản & công nợ, không gồm Tài sản)'
  },
  ov_obligations: {
    desc: 'Quyền lợi khách đã trả tiền nhưng chưa sử dụng.',
    formula:
      'Tồn ví + Tồn thẻ tiền + Tồn liệu trình (lấy từ tab Tài sản & công nợ)'
  },
  obligations: {
    desc: 'Tổng nghĩa vụ thẻ tiền, liệu trình chưa thực hiện và số dư ví khách.',
    formula:
      'Tồn thẻ tiền + Tồn liệu trình + Tồn ví. Bấm ⓘ từng dòng để xem công thức chi tiết.',
    note: 'Là chỉ tiêu quản trị nghĩa vụ phục vụ khách, không mặc định bằng nợ kế toán.'
  },
  net_adj: {
    desc: 'Mức chênh lệch giữa điều chỉnh tăng và điều chỉnh giảm.',
    formula: 'Tổng ĐC tăng − Tổng ĐC giảm',
    note: 'Được cộng trực tiếp vào LN gộp sau điều chỉnh.'
  },
  card_promo: {
    desc: 'Phần giá trị tặng thêm khách nhận được khi mua thẻ tiền trong kỳ (ghi nhận một lần lúc phát hành).',
    formula: 'SUM(MemberMoney.Value − OrderItems.ToPay / OrderItems.Qty)',
    source:
      "MemberMoney: Source = 'THE_TIEN', Type = 'THE_TIEN', IsPending = 0, CreateDate trong kỳ, StockID theo cơ sở → OrderItems.ID = MemberMoney.OrderItemMoneyID (giá mua = ToPay / Qty)"
  },
  bad_debt: {
    desc: 'Kết thúc thẻ/dịch vụ khi khách còn nợ: phần nợ không thu được.',
    formula: 'SUM(OrderToPayAdj − Value)',
    source:
      "Cash: AbstractSource = 'KET_THUC_DICH_VU', CreateDate trong kỳ, StockID theo cơ sở"
  },
  debt_lock: {
    desc: 'Khóa nợ - kết thúc nợ và tặng đơn hàng - kết thúc nợ: khoản khách còn nợ được khóa hoặc tặng, không thu nữa.',
    formula: 'SUM(Cash.Value)',
    source:
      "Cash: AbstractSource IN ('KHOA_NO_KET_THUC_NO', 'TANG_DH_KET_THUC_NO'), CreateDate trong kỳ, StockID theo cơ sở"
  },
  product_return: {
    desc: 'Lợi nhuận của sản phẩm / NVL khách trả lại trong kỳ, tính giống lợi nhuận sản phẩm.',
    formula: 'SUM(OrderItems.ToPay) − SUM(OrderItems.Qty × Products.PriceBase)',
    source:
      "Orders: Status = 'cancel' và IsReturn ≠ 0 (IsReturn = đơn gốc), CreateDate trong kỳ · OrderItems: ProdOrService 0, 3",
    note: 'Đơn bán lỗ (giá bán < giá vốn) khi trả lại cho số âm, tức điều chỉnh tăng: bù lại khoản lỗ đã ghi lúc bán, không trừ 2 lần.'
  },
  adj_trend: {
    desc: 'Điều chỉnh theo từng tháng, 6 tháng tính tới tháng của ngày cuối kỳ (tháng cuối tính tới hết ngày cuối kỳ).',
    formula:
      'Tăng: thẻ tiền hết hạn (số dư tới cuối tháng) + thu hồi tặng tiền vào ví · Giảm: tặng tiền khi mua thẻ + tặng tiền vào ví + khóa nợ + xóa thẻ không thu được nợ + trả hàng SP · Đường: ĐC ròng = tăng − giảm',
    source:
      'MemberMoney + OrderItems + Orders + Cash (cùng điều kiện từng khoản)'
  },
  adj_stocks: {
    desc: 'Chỉ hiện khi chọn "Tất cả cơ sở" (bỏ cơ sở không có điều chỉnh). Bấm cột biểu đồ hoặc một dòng để xem riêng cơ sở đó.',
    formula:
      'Theo StockID: Ưu đãi thẻ, Nợ xóa, Tổng giảm, Tăng (thẻ hết hạn), Ròng = Tăng − Giảm',
    source: 'MemberMoney.StockID (thẻ tiền) · Cash.StockID (nợ không thu hồi)'
  },
  adj_tx: {
    desc: 'Từng sự kiện điều chỉnh trong kỳ (bỏ dòng = 0): thẻ hết hạn còn dư, thẻ phát hành có ưu đãi, nợ không thu hồi. Bấm một dòng để xem chi tiết.',
    formula: 'Giá trị ĐC: + tăng lợi nhuận, − giảm lợi nhuận',
    source: 'MemberMoney + OrderItems + Cash; tên khách từ Members'
  },
  service_revenue: {
    desc: 'Giá trị các buổi dịch vụ đã hoàn thành trong kỳ + phụ phí đi kèm các buổi đó. Không phụ thuộc khách đã thanh toán hay chưa. Mũi tên: so với kỳ trước cùng số ngày.',
    formula:
      'SUM(Cost1 | Cost2 | Cost3 theo CostMerthod = 1 | 2 | 3) của buổi chính + của bản ghi phụ phí',
    source:
      "Buổi chính: OrderService với Status = 'done', IsAddFee = 0, BookDate trong kỳ, StockID theo cơ sở.\nPhụ phí: OrderServiceFee.OrderServiceMainID = ID buổi chính → OrderService.ID = OrderServiceFeeID (không lọc trạng thái/ngày vì phụ phí có Status rỗng, CreateDate không cập nhật)."
  },
  service_sessions: {
    desc: 'Số buổi dịch vụ đã hoàn thành trong kỳ (không tính bản ghi phụ phí); dòng phụ là số dịch vụ khác nhau.',
    formula: 'COUNT(dòng OrderService của buổi chính)',
    source: "OrderService: Status = 'done', IsAddFee = 0, BookDate trong kỳ"
  },
  service_cogs: {
    desc: 'Giá vốn vật tư của các buổi hoàn thành + của phụ phí đi kèm.',
    formula: 'SUM(CostBase) buổi chính + SUM(CostBase) phụ phí',
    source:
      'OrderService.CostBase (buổi chính và bản ghi phụ phí qua OrderServiceFee)'
  },
  service_profit: {
    desc: 'Lợi nhuận trực tiếp từ dịch vụ, trước các khoản điều chỉnh.',
    formula:
      'SUM(CASE CostMerthod WHEN 1 THEN Cost1 WHEN 2 THEN Cost2 ELSE Cost3 END) − SUM(CostBase)  (buổi chính + phụ phí)',
    source:
      "OrderService: Status = 'done', BookDate trong kỳ, StockID theo cơ sở + phụ phí qua OrderServiceFee.OrderServiceMainID"
  },
  service_margin: {
    desc: 'Mỗi 100đ doanh thu dịch vụ tạo ra bao nhiêu đồng lợi nhuận. Mũi tên: chênh lệch (điểm %) so với kỳ trước.',
    formula: 'LN dịch vụ / Doanh thu DV × 100%',
    source: 'OrderService + OrderServiceFee'
  },
  service_mix: {
    desc: 'Doanh thu dịch vụ chia theo loại. Bấm một phần để lọc bảng chi tiết.',
    formula:
      'Liệu trình: dòng đơn (OrderItemID) có > 1 buổi · Dịch vụ lẻ: dòng đơn chỉ 1 buổi · Phụ phí: bản ghi qua OrderServiceFee',
    source: 'OrderService (đếm số buổi theo OrderItemID) + OrderServiceFee'
  },
  service_table: {
    desc: 'Từng dịch vụ gốc theo loại, sắp theo lợi nhuận giảm dần. Bấm một dòng để xem chi tiết.',
    formula:
      'Theo ProdServiceID + loại: Lượt = số buổi · Doanh thu = SUM(Cost theo CostMerthod) · Giá vốn = SUM(CostBase) · LN/buổi = LN / Lượt',
    source:
      'OrderService (+ OrderServiceFee cho phụ phí), tên dịch vụ lấy từ Products.Title theo ProdServiceID'
  },
  service_stocks: {
    desc: 'Chỉ hiện khi chọn "Tất cả cơ sở". So sánh doanh thu, giá vốn vật tư, lợi nhuận dịch vụ giữa các cơ sở. Bấm cột biểu đồ hoặc một dòng để xem riêng cơ sở đó.',
    formula:
      'Theo StockID của buổi chính: Lượt = số buổi · DT = SUM(Cost theo CostMerthod) + phụ phí · Giá vốn = SUM(CostBase) · Tỷ trọng = DT cơ sở / Tổng DT',
    source: 'OrderService.StockID (phụ phí tính theo cơ sở của buổi chính)'
  },
  product_revenue: {
    desc: 'Số tiền khách thực tế phải thanh toán cho sản phẩm + nguyên vật liệu đã bán (đơn hoàn thành) trong kỳ. Mũi tên: so với kỳ trước cùng số ngày.',
    formula: 'SUM(ToPay)',
    source:
      "OrderItems: OrderStatus = 'finish', ProdOrService IN (0 = sản phẩm, 3 = NVL), CreateDate trong kỳ, StockID theo cơ sở đã chọn"
  },
  product_qty: {
    desc: 'Tổng số lượng sản phẩm + NVL đã bán trong kỳ; dòng phụ là số mã sản phẩm khác nhau.',
    formula: 'SUM(Qty)',
    source: 'OrderItems (cùng điều kiện doanh thu)'
  },
  product_cogs: {
    desc: 'Giá vốn của phần ĐÃ BÁN trong kỳ.',
    formula: 'SUM(Qty × PriceBase)',
    source:
      'OrderItems (cùng điều kiện doanh thu) JOIN Products ON Products.ID = OrderItems.ProdID → Products.PriceBase (giá vốn 1 đơn vị)',
    note: 'Sản phẩm chưa khai báo PriceBase thì giá vốn tính bằng 0.'
  },
  product_profit: {
    desc: 'Lợi nhuận gộp từ bán sản phẩm + NVL.',
    formula: 'SUM(ToPay) − SUM(Qty × PriceBase)',
    source: 'OrderItems + Products.PriceBase'
  },
  product_margin: {
    desc: 'Mỗi 100đ doanh thu sản phẩm tạo ra bao nhiêu đồng lợi nhuận gộp. Mũi tên: chênh lệch (điểm %) so với kỳ trước.',
    formula: 'Lợi nhuận gộp / Doanh thu × 100%',
    source: 'OrderItems + Products.PriceBase'
  },
  product_stocks: {
    desc: 'Chỉ hiện khi chọn "Tất cả cơ sở". So sánh doanh thu, giá vốn, lợi nhuận gộp sản phẩm + NVL giữa các cơ sở trong kỳ. Bấm cột biểu đồ hoặc một dòng để xem riêng cơ sở đó.',
    formula:
      'Theo từng StockID: Doanh thu = SUM(ToPay) · Giá vốn = SUM(Qty × PriceBase) · LN = DT − Giá vốn · Biên = LN / DT · Tỷ trọng = DT cơ sở / Tổng DT · So kỳ trước = (DT − DT kỳ trước) / DT kỳ trước',
    source:
      'OrderItems.StockID (cơ sở bán) + Products.PriceBase; tên cơ sở lấy theo danh sách cơ sở của tài khoản'
  },
  product_table: {
    desc: 'Từng sản phẩm bán trong kỳ, sắp theo lợi nhuận giảm dần. Bấm một dòng để xem chi tiết.',
    formula:
      'Theo từng ProdID: SL = SUM(Qty) · Doanh thu = SUM(ToPay) · Giá vốn = SUM(Qty) × PriceBase · LN = Doanh thu − Giá vốn',
    source:
      'OrderItems (ProdID, ProdCode, ProdTitle, Qty, ToPay) + Products.PriceBase'
  },
  inventory_imported: {
    desc: 'Tổng giá trị hàng nhập thực tế trong kỳ.',
    formula: 'Tổng giá trị nhập hàng thực tế',
    note: 'Không trừ trực tiếp vào lợi nhuận.'
  },
  cost_hr: {
    desc: 'Tiền lương đã chi cho nhân viên trong kỳ.',
    formula:
      'ABS(Cash SysTagID = 2040) · Cash.StockID = cơ sở, CreateDate trong kỳ'
  },
  cost_other: {
    desc: 'Các khoản chi vận hành khác (mặt bằng, điện nước, vật dụng…).',
    formula:
      'ABS(Cash SysTagID = 2049) · Cash.StockID = cơ sở, CreateDate trong kỳ'
  },
  cost_groups: {
    desc: 'Chi phí khác chia theo phân loại khoản chi.',
    formula:
      'ABS(Cash 2049) trong kỳ, gom theo Cash.CustomType. Danh sách nhóm lấy từ cấu hình CashCustomType:CHI_THUONG; khoản không chọn phân loại = Chưa phân loại.'
  },
  cost_trend: {
    desc: 'Chi phí nhân sự và chi phí khác theo từng tháng, 6 tháng gần nhất tính tới ngày lọc.',
    formula: 'ABS(Cash 2040) và ABS(Cash 2049) gom theo tháng CreateDate'
  },
  cost_ratio: {
    desc: 'Mức tiêu hao chi phí trên một đồng doanh thu thực thu.',
    formula:
      '(Chi phí nhân sự + Chi phí khác) / Doanh thu thực thu × 100% · Doanh thu thực thu = ABS(Cash 2034 THU_BAN_HANG, IsAbstract = 0) trong kỳ',
    note: 'Càng thấp càng tốt.'
  },
  cash_start: {
    desc: 'Số dư tiền mặt và ngân hàng tại thời điểm đầu kỳ.',
    formula:
      'Tổng THU − Tổng CHI từ đầu tới trước ngày bắt đầu (cùng công thức Tiền mặt & ngân hàng ở tab Tài sản & công nợ), bỏ phiếu IsAbstract = 1'
  },
  cash_in: {
    desc: 'Tiền thu vào quỹ trong kỳ.',
    formula:
      'ABS(Cash) các SysTag THU: 2034 Thu bán hàng · 2037 Thu nạp ví · 2041 Thu khác · 2042 Thu xuất kho đại lý · 2044 Thu hoàn ứng · 2058 Thu giữ lương · Cash.StockID = cơ sở, IsAbstract = 0. Biến động so với kỳ trước cùng số ngày.',
    note: 'Khách mua thẻ 10tr được 13tr thì tiền thực thu chỉ là 10tr.'
  },
  cash_out: {
    desc: 'Tiền chi ra khỏi quỹ trong kỳ.',
    formula:
      'ABS(Cash) các SysTag CHI: 2038 Khách rút ví · 2040 Chi lương · 2049 Chi khác · 2050 Chi nhập hàng · 2052 Chi tạm ứng · 2059 Chi trả tiền đã giữ lương · Cash.StockID = cơ sở, IsAbstract = 0. Biến động so với kỳ trước cùng số ngày.',
    note: 'Nhập hàng chưa trả tiền thì không ghi nhận chi.'
  },
  cash_end: {
    desc: 'Tiền chốt cuối kỳ.',
    formula: 'Số dư đầu kỳ + Tổng tiền thực thu − Tổng tiền thực chi',
    note: 'Bằng Tiền mặt & ngân hàng ở tab Tài sản & công nợ khi lọc cùng ngày kết thúc.'
  },
  cash_in_mix: {
    desc: 'Tiền thực thu trong kỳ chia theo loại phiếu thu (SysTag).',
    formula:
      '2034 Thu bán hàng · 2037 Thu nạp ví · 2041 Thu khác · 2042 Thu xuất kho đại lý · 2044 Thu hoàn ứng · 2058 Thu giữ lương'
  },
  cash_out_mix: {
    desc: 'Tiền thực chi trong kỳ chia theo loại phiếu chi (SysTag).',
    formula:
      '2038 Khách rút ví · 2040 Chi lương · 2049 Chi khác · 2050 Chi nhập hàng · 2052 Chi tạm ứng · 2059 Chi trả tiền đã giữ lương'
  },
  cashflow_trend: {
    desc: 'Tiền thực thu và thực chi theo từng tháng, 6 tháng gần nhất tính tới ngày lọc.',
    formula: 'Tổng THU / Tổng CHI (bỏ IsAbstract = 1) gom theo tháng CreateDate'
  },
  total_assets: {
    desc: 'Toàn bộ giá trị tài sản Spa đang có.',
    formula:
      'Tiền mặt & ngân hàng + Tài sản + Tồn kho SP + Tồn kho NVL + Thu công nợ khách hàng + Thu công nợ đại lý + Thu NV tạm ứng. Bấm ⓘ từng dòng để xem công thức chi tiết.'
  },
  liab_cash: {
    desc: 'Tiền mặt & ngân hàng còn lại tới hết ngày lọc tại cơ sở.',
    formula:
      'ABS(Cash THU: 2041, 2034 IsAbstract = 0, 2037, 2044, 2058, 2042) − ABS(Cash CHI: 2038, 2040, 2049, 2050, 2052, 2059) · Cash.StockID = cơ sở, từ đầu tới hết ngày lọc'
  },
  liab_fixed: {
    desc: 'Giá trị tài sản (máy móc, thiết bị) đang tồn tại cơ sở.',
    formula:
      'SUM(Stock.Qty, IsPending = 0, tới hết ngày lọc) × Products.PriceBase · Sản phẩm IsNVL = 1, PhacDo = 1'
  },
  liab_product: {
    desc: 'Giá trị tồn kho sản phẩm bán lẻ theo giá vốn.',
    formula:
      'SUM(Stock.Qty, IsPending = 0, tới hết ngày lọc) × Products.PriceBase · Sản phẩm IsNVL = 0, IsMoney = 0, IsService = 0'
  },
  liab_material: {
    desc: 'Giá trị tồn kho nguyên vật liệu theo giá vốn.',
    formula:
      'SUM(Stock.Qty, IsPending = 0, tới hết ngày lọc) × Products.PriceBase · Sản phẩm IsNVL = 1, PhacDo = 0'
  },
  liab_customer: {
    desc: 'Tiền khách còn nợ trên các đơn đã hoàn thành.',
    formula:
      'Theo từng đơn (Status = finish, tạo trước hết ngày lọc, cơ sở của đơn): ToPay − ABS(Cash 2034) − ABS(MemberMoney THANH_TOAN_DH, SourceID = ID đơn). Khách trả nợ ở cơ sở khác vẫn trừ vào đơn gốc.'
  },
  liab_agency: {
    desc: 'Tiền đại lý còn nợ trên các phiếu xuất kho.',
    formula:
      'Phiếu xuất (ImportExport Type = X, Source = cơ sở, tạo trước hết ngày lọc, bỏ chuyển kho nội bộ Target > 0): ABS(Cash 2035) − ABS(Cash 2042) theo SourceID = ID phiếu'
  },
  liab_advance: {
    desc: 'Tiền nhân viên của cơ sở đang tạm ứng chưa hoàn.',
    formula:
      'Nhân viên có Users.StockID = cơ sở: ABS(Cash 2052 CHI_TAM_UNG) − ABS(Cash 2044 THU_HOAN_UNG), ReceiverUserID = nhân viên, không phân biệt cơ sở ứng/hoàn'
  },
  liab_card: {
    desc: 'Giá trị còn lại của thẻ tiền khách chưa dùng.',
    formula:
      'Thẻ bán tại cơ sở (MemberMoney Source = Type = THE_TIEN, IsPending = 0, mua trước hết ngày lọc, MoneyEndDate trống hoặc sau ngày lọc) → SUM(Value) mọi bản ghi cùng OrderItemMoneyID tới hết ngày lọc, không phân biệt cơ sở sử dụng'
  },
  liab_package: {
    desc: 'Giá trị các buổi liệu trình khách đã mua nhưng chưa thực hiện.',
    formula:
      'OrderService của đơn thuộc cơ sở, Status trống, tạo trước hết ngày lọc, EndDate trống hoặc sau ngày lọc; chưa xóa hoặc xóa sau ngày lọc (LastDoneUpdate) → SUM(Cost1 | Cost2 | Cost3 theo CostMerthod)'
  },
  liab_wallet: {
    desc: 'Số dư ví của khách thuộc cơ sở.',
    formula:
      'Khách có Members.ByStockID = cơ sở → SUM(MemberMoney.Value) của các khách đó với OrderItemMoneyID = 0, IsPending = 0, tạo trước hết ngày lọc, không phân biệt cơ sở nạp/dùng',
    note: 'Ví không gắn đơn gốc nên quy về cơ sở của khách (gần đúng). Khách nạp ở cơ sở khác vẫn tính cho cơ sở của khách.'
  },
  liab_salary: {
    desc: 'Tiền lương Spa đang giữ của nhân viên.',
    formula:
      'ABS(Cash 2058 THU_GIU_LUONG) − ABS(Cash 2059 CHI_GIU_LUONG) · Cash.StockID = cơ sở, tới hết ngày lọc'
  },
  liab_supplier: {
    desc: 'Tiền hàng nhập còn nợ nhà cung cấp.',
    formula:
      'Phiếu nhập (ImportExport Type = N, Source = cơ sở, tạo trước hết ngày lọc, bỏ nhận chuyển kho nội bộ Target = 0 & TargetCreated = 1): ABS(Cash 2036) − ABS(Cash 2050 CHI_NHAP_KHO) theo SourceID = ID phiếu'
  },
  staff_obligations: {
    desc: 'Khoản Spa đang giữ của nhân viên và tiền hàng còn nợ nhà cung cấp.',
    formula:
      'Tiền giữ lương nhân viên + Hàng nhập chưa thanh toán NCC. Bấm ⓘ từng dòng để xem công thức chi tiết.'
  },
  total_liabilities: {
    desc: 'Toàn bộ nợ và trách nhiệm dịch vụ chưa thực hiện.',
    formula:
      'Tồn thẻ tiền + Tồn liệu trình + Tồn ví + Tiền giữ lương nhân viên + Hàng nhập chưa thanh toán NCC. Bấm ⓘ từng dòng để xem công thức chi tiết.'
  },
  net_assets: {
    desc: 'Giá trị còn lại sau khi cấn trừ nợ & nghĩa vụ (theo mệnh giá quản trị).',
    formula: 'Tổng tài sản − Tổng nợ & nghĩa vụ',
    note: 'Là tài sản thuần quản trị, KHÔNG phải vốn chủ sở hữu kế toán.'
  },
  ai_insight: {
    desc: 'Tự động tổng hợp số liệu 6 tab (lợi nhuận SP, DV, điều chỉnh, chi phí, dòng tiền, tài sản & công nợ) và đánh giá theo bộ ngưỡng chuẩn.',
    formula:
      'Điểm sức khỏe = (số chỉ số Tốt × 1 + Cần chú ý × 0,5) / số chỉ số có dữ liệu × 100 · Biến động = (Kỳ này − Kỳ trước) / |Kỳ trước| × 100%',
    note: 'Phân tích theo quy tắc trên số liệu thật, không tự sinh số liệu tài chính.'
  }
}
