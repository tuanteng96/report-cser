// Dữ liệu DEMO cho giao diện Tổng quan nhân viên — sẽ thay bằng API khi có mô tả database
// Sinh số liệu cố định (seeded) cho 12 nhân sự theo từng tháng bất kỳ.

/* ===== Định dạng ===== */
export const money = v =>
  v === null || v === undefined || Number.isNaN(v)
    ? '—'
    : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(
        Math.round(v)
      )}đ`
export const num = (v, d = 0) =>
  v === null || v === undefined || Number.isNaN(v)
    ? '—'
    : new Intl.NumberFormat('vi-VN', {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      }).format(v)
export const short = v => {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  const a = Math.abs(v)
  const s = v < 0 ? '-' : ''
  if (a >= 1e9) return `${s}${(a / 1e9).toFixed(2).replace('.', ',')} Tỷ`
  if (a >= 1e6)
    return `${s}${(a / 1e6)
      .toFixed(1)
      .replace(/\.0$/, '')
      .replace('.', ',')} Tr`
  if (a >= 1e3) return `${s}${Math.round(a / 1e3)}K`
  return `${s}${Math.round(a)}đ`
}
export const pct = v =>
  v === null || v === undefined || !Number.isFinite(v)
    ? '—'
    : `${v.toFixed(1).replace('.', ',')}%`
export const dec = (v, d = 2) =>
  v === null || v === undefined || !Number.isFinite(v)
    ? '—'
    : v.toFixed(d).replace('.', ',')
export const delta = (cur, prev) =>
  prev === null ||
  prev === undefined ||
  !prev ||
  cur === null ||
  cur === undefined
    ? undefined
    : ((cur - prev) / Math.abs(prev)) * 100
export const axisM = v => `${Math.round(v / 1e6)}Tr`
// Số công: số nguyên hiển thị gọn, số lẻ giữ tối đa 2 chữ số (VD 25,5)
export const cong = v =>
  v === null || v === undefined || !Number.isFinite(v)
    ? '—'
    : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(v)
// Phút -> "1h20p" (0 -> "0p")
export const hmins = v => {
  const t = Math.max(0, Math.round(v || 0))
  const h = Math.floor(t / 60)
  const r = t % 60
  if (!h && !r) return '0p'
  return `${h ? `${h}h` : ''}${r ? `${r}p` : ''}`
}
// Số lần kèm tổng phút: "2 (1h20p)" hoặc "2"
export const timesMins = (count, minutes) =>
  minutes > 0 ? `${count || 0} (${hmins(minutes)})` : String(count || 0)

/* ===== Kỳ báo cáo: tháng / quý / năm / khoảng tháng ===== */
const mk = (y, m) => ({ y, m })
const addM = ({ y, m }, n) => {
  const t = y * 12 + (m - 1) + n
  return mk(Math.floor(t / 12), (t % 12) + 1)
}
const idx = ({ y, m }) => y * 12 + m - 1
const ofDate = d => mk(d.getFullYear(), d.getMonth() + 1)
export const mLabel = ({ y, m }) => `T${m}/${y}`
const mm = m => String(m).padStart(2, '0')

export function periodMonths(f) {
  const now = new Date()
  const d = f?.PeriodDate instanceof Date ? f.PeriodDate : now
  if (f?.PeriodType === 'YEAR')
    return Array.from({ length: 12 }, (_, i) => mk(d.getFullYear(), i + 1))
  if (f?.PeriodType === 'QUARTER') {
    const q = Math.floor(d.getMonth() / 3)
    return [1, 2, 3].map(i => mk(d.getFullYear(), q * 3 + i))
  }
  if (f?.PeriodType === 'RANGE') {
    let a = ofDate(f.MonthFrom instanceof Date ? f.MonthFrom : now)
    let b = ofDate(f.MonthTo instanceof Date ? f.MonthTo : now)
    if (idx(a) > idx(b)) [a, b] = [b, a]
    const n = Math.min(36, idx(b) - idx(a) + 1) // tối đa 36 tháng
    return Array.from({ length: n }, (_, i) => addM(a, i))
  }
  return [ofDate(d)]
}
// Kỳ trước: cùng số tháng, liền trước kỳ đang xem
export const prevMonths = list => list.map(x => addM(x, -list.length))
// n tháng gần nhất tính đến tháng cuối kỳ
export const lastMonths = (end, n) =>
  Array.from({ length: n }, (_, i) => addM(end, i - n + 1))

export function periodLabel(f, list) {
  const a = list[0]
  const b = list[list.length - 1]
  if (f?.PeriodType === 'YEAR') return `Năm ${a.y}`
  if (f?.PeriodType === 'QUARTER')
    return `Quý ${Math.ceil(a.m / 3)}/${a.y} (T${a.m} – T${b.m})`
  if (list.length === 1) return `Tháng ${mm(a.m)}/${a.y}`
  return `${mm(a.m)}/${a.y} – ${mm(b.m)}/${b.y} (${list.length} tháng)`
}
export const prevLabel = list =>
  list.length === 1
    ? `Tháng ${mm(list[0].m)}/${list[0].y}`
    : `${mm(list[0].m)}/${list[0].y} – ${mm(list[list.length - 1].m)}/${
        list[list.length - 1].y
      }`

/* ===== Từ điển chỉ số (nút ⓘ) ===== */
const k = (desc, formula, source, note) => ({ desc, formula, source, note })
export const INFO = {
  branch_workdays: k(
    'Tổng số công chấm được của toàn bộ nhân sự so với tổng ngày công quy định theo cấu hình lương tháng.',
    'Số công = Σ(công từng ngày; ngày nhiều lượt cộng dồn) · Tỷ lệ = Σ Số công / Σ Ngày công quy định × 100%',
    'Chấm công + cấu hình lương tháng (NGAY_CONG)',
    'Số công có thể lẻ (VD 0,5 công ca nửa ngày).'
  ),
  branch_overtime: k(
    'Tăng ca toàn cơ sở = các lượt đi sớm và về muộn được ghi nhận là việc CÔNG TY, kèm tiền tăng ca cộng vào lương.',
    'Phút tăng ca = Σ(phút đi sớm CTY + phút về muộn CTY); Thưởng OT = Σ(tiền đi sớm + tiền về muộn)',
    'Chấm công (lượt vào/ra theo ca)',
    'Đi sớm / về muộn vì việc cá nhân không được tính tiền.'
  ),
  branch_discipline: k(
    'Tổng lượt đi muộn / về sớm được ghi nhận là việc CÁ NHÂN toàn cơ sở, kèm tổng phút và tiền phạt trừ vào lương.',
    'Tổng phút = Σ(phút đi muộn CN + phút về sớm CN); Phạt = Σ(tiền phạt đi muộn + về sớm)',
    'Chấm công (lượt vào/ra theo ca)',
    'Đi muộn / về sớm vì việc công ty không bị phạt.'
  ),
  branch_kpi_pass: k(
    'Số lượng và tỷ lệ nhân sự đạt từ 100% chỉ tiêu doanh số trở lên trong kỳ. Chỉ xét nhân viên có chỉ tiêu tháng > 0 (nhân viên kinh doanh; KTV không có chỉ tiêu này).',
    'Đạt khi Σ doanh số kỳ ≥ Σ chỉ tiêu các tháng có chỉ tiêu; Tỷ lệ = Số NV đạt / Số NV có chỉ tiêu × 100%; Mục tiêu = Σ chỉ tiêu',
    'Chỉ tiêu tháng (CHI_TIEU_THANG) trong cấu hình lương, doanh số tháng của nhân viên',
    'Chỉ tiêu lấy theo cấu hình lương của từng tháng; doanh số tính ở mọi cơ sở.'
  ),
  branch_sessions: k(
    'Tổng số ca dịch vụ đã làm và tổng chỉ số thao tác (hệ số dịch vụ) của nhân sự; % đạt so với chỉ tiêu thao tác.',
    'Tổng ca = số buổi (buổi nhiều KTV làm chung đếm 1); Chỉ số = Σ hệ số dịch vụ; % đạt = Σ hệ số của NV có chỉ tiêu / Σ chỉ tiêu thao tác; TB = Chỉ số / Tổng ca',
    'Bảng lương ca (hệ số dịch vụ), chỉ tiêu thao tác (CHI_TIEU_THAO_TAC) trong cấu hình lương',
    'Chỉ tiêu thao tác so với tổng hệ số, không phải số ca. Chỉ xét NV có chỉ tiêu > 0.'
  ),
  branch_sales: k(
    'Tổng doanh số ghi nhận cho toàn bộ nhân sự (kể cả người không có chỉ tiêu), chia 3 nhóm SP/NVL · DV/PP · Thẻ tiền.',
    'Tổng = Σ doanh số từng nhân sự; % đạt mục tiêu = Doanh số của NV có chỉ tiêu / Σ chỉ tiêu × 100%',
    'Doanh số tháng của nhân viên (mọi cơ sở), chỉ tiêu tháng trong cấu hình lương',
    'Tổng doanh số có thể lớn hơn phần dùng để tính % đạt vì gồm cả nhân viên không có chỉ tiêu.'
  ),
  branch_rating: k(
    'Điểm sao trung bình trên các ca có đánh giá. Ca chưa đánh giá KHÔNG tính là 0 sao.',
    'Σ(Số sao các ca có đánh giá) / Tổng lượt đánh giá hợp lệ',
    'Đánh giá khách hàng sau ca (1–5 sao)',
    'Ghi nhận theo ngày hoàn thành ca được đánh giá.'
  ),
  branch_payroll: k(
    'Quỹ lương công ty trả cho nhân sự thuộc cơ sở trong kỳ (không phải bảng lương nhân viên thực nhận). Kèm số bảng lương NV, đã trả và còn phải trả.',
    'Σ từng NV × từng tháng: Thu nhập dự kiến (LUONG_DU_KIEN) + BHXH công ty đóng (21,5% × mức đóng BHXH, chỉ khi bật bảng lương nâng cao). Bảng lương NV = Thu nhập dự kiến (nâng cao: − BHXH 10,5% − thuế TNCN). Đã trả = phiếu chi lương tháng − phiếu thu giữ lương tháng; Còn phải trả = Bảng lương NV − Đã trả',
    'Bảng lương từng tháng (cùng công thức báo cáo Bảng lương) + cấu hình mức đóng BHXH',
    'Thuế TNCN và BHXH phần nhân viên không liên quan công ty nên không trừ vào quỹ lương. Theo tháng phát sinh lương (không theo ngày thực chi). Nhân viên thuộc cơ sở được tính cả dữ liệu ở cơ sở khác.'
  ),
  branch_chart_staff_compare: k(
    'So sánh từng nhân viên theo 4 tiêu chí: Chỉ số thao tác (% so với chỉ tiêu thao tác), Lương tour, Hoa hồng, Doanh số bán hàng.',
    '% chỉ số = Σ hệ số dịch vụ / Chỉ tiêu thao tác × 100% (mốc 100%; chỉ NV có chỉ tiêu) · Lương tour = Σ lương ca · Hoa hồng / Doanh số = SP/NVL + DV/PP + Thẻ tiền',
    'Bảng lương ca (hệ số dịch vụ), cấu hình lương (chỉ tiêu), hoa hồng, doanh số',
    'Các tab tiền xếp giảm dần; rê chuột để xem chi tiết (điểm, số ca, 3 nhóm, % KPI).'
  ),
  branch_chart_trend: k(
    'Đối chiếu Doanh số với Tổng quỹ lương và tỷ lệ Quỹ lương / Doanh số qua 12 tháng gần nhất. Chọn 1 trong 2 loại: Doanh số bán hàng (ghi nhận khi tư vấn bán SP + DV) hoặc Doanh số dịch vụ (giá trị các buổi DV đã làm).',
    'Tỷ lệ = Quỹ lương tháng / Doanh số tháng (loại đang chọn) × 100%; Doanh số dịch vụ = Σ giá trị buổi DV hoàn thành trong tháng',
    'Bảng doanh số & bảng lương',
    '12 tháng tính đến tháng cuối của kỳ đang xem.'
  ),
  branch_signals: k(
    'Phân nhóm tự động để quản lý ưu tiên xử lý. Mỗi khung có 2 tab: Tốt / Cần hỗ trợ (tối đa 4 người).',
    'KTV (có chỉ tiêu thao tác): Tốt = đánh giá TB > 4★ và chỉ số thao tác > 100% chỉ tiêu · Cần hỗ trợ = chỉ số < 50% chỉ tiêu hoặc đánh giá TB < 4★. Sale (có chỉ tiêu doanh số): Tốt = doanh số ≥ 100% chỉ tiêu · Cần hỗ trợ = < 50%. Chấm công: Tốt = 0 lần đi muộn / về sớm (việc cá nhân) và đủ công · Cần hỗ trợ = ≥ 2 lần. Công việc: Tốt = mọi việc đã tới hạn đều hoàn thành đúng hạn (không trễ, không quá hạn; việc chưa tới hạn không xét) · Cần hỗ trợ = có việc quá hạn hoặc tỷ lệ hoàn thành < 70%',
    'Chỉ tiêu thao tác (CHI_TIEU_THAO_TAC), chỉ tiêu tháng (CHI_TIEU_THANG), đánh giá ca, chấm công',
    'Đánh giá TB chỉ tính ca có đánh giá. Nhân viên có cả 2 chỉ tiêu xuất hiện ở cả khung KTV và Sale. Bấm tên để mở báo cáo chi tiết.'
  ),
  branch_matrix_table: k(
    'Ma trận so sánh hiệu suất toàn bộ nhân sự: số công, đi muộn / về sớm, tăng ca, ca DV, chỉ số thao tác so với chỉ tiêu, lương tour, hoa hồng dịch vụ, đánh giá, doanh số, KPI doanh số.',
    'Đi muộn, về sớm = số lần (tổng phút) việc cá nhân; OT = tổng giờ đi sớm + về muộn việc công ty; Ca DV = số buổi đã làm; Chỉ số DV / CT = Σ hệ số dịch vụ / Chỉ tiêu thao tác; Đạt KPI = Doanh số / Chỉ tiêu tháng ("—" khi không có chỉ tiêu). Dòng cuối là Tổng / TB cơ sở.',
    'Chấm công, bảng lương ca (hệ số), cấu hình lương (chỉ tiêu), hoa hồng, đánh giá, doanh số',
    'Lọc KPI: doanh số (NV có chỉ tiêu tháng) hoặc chỉ số thao tác (NV có chỉ tiêu thao tác), Đạt = ≥ 100%. Sắp xếp theo doanh số, số ca, chỉ số, lương tour, hoa hồng, đi muộn / về sớm, tăng ca, đánh giá; xuất CSV.'
  ),
  branch_ops_table: k(
    'Chấm công tháng từng nhân sự: số công, phụ cấp ngày, lương chấm công, số lần + phút và tiền của 4 loại ghi nhận.',
    'Lương chấm công = (Số công = Công QĐ ? Lương : Lương / Công QĐ × Số công) · Phụ cấp ngày = (Ngày > 0,9 công + ½ × Ngày 0,4–0,9 công) × Trợ cấp ngày · Phạt = đi muộn + về sớm (cá nhân) · Tăng ca = đi sớm + về muộn (công ty)',
    'Chấm công + cấu hình lương tháng',
    'Rê chuột / bấm nút ⓘ cạnh số lần để xem từng lượt (ngày, ca, giờ vào – ra).'
  ),
  branch_payroll_structure: k(
    'Quỹ lương công ty phải chi trong kỳ (không phải số nhân viên thực nhận trên bảng lương), chia theo cấu phần.',
    'Chấm công (Lương chấm công + Phụ cấp ngày − Phạt chuyên cần + OT + Phụ cấp tháng) + (Thưởng − Phạt) + (Lương tour + Hoa hồng + KPI doanh số) = Thu nhập dự kiến; Quỹ lương công ty trả = Thu nhập dự kiến + BHXH công ty đóng (21,5% × mức đóng BHXH). % = cấu phần / Quỹ lương công ty trả',
    'Bảng lương từng tháng + cấu hình mức đóng BHXH',
    'BHXH công ty đóng chỉ tính khi bật chế độ bảng lương nâng cao và nhân viên Chính thức (cùng điều kiện với BHXH 10,5% trừ lương). BHXH/thuế TNCN phần nhân viên không làm giảm quỹ lương công ty trả.'
  ),
  branch_payroll_table: k(
    'Chi tiết từng cấu phần lương, tổng lương, đã thanh toán và còn phải trả của từng nhân viên.',
    'Tổng lương = cộng dồn bảng lương từng tháng (trước giữ lương); Còn trả = Tổng lương − (phiếu chi lương tháng − phiếu thu giữ lương tháng)',
    'Bảng lương từng tháng (cùng công thức báo cáo Bảng lương)',
    'Lương tính theo tháng phát sinh, không theo ngày thực chi.'
  ),
  work_days: k(
    'Số công chấm được so với ngày công quy định trong cấu hình lương tháng.',
    'Số công / Ngày công quy định × 100%',
    'Chấm công + cấu hình lương tháng (NGAY_CONG)',
    'VD: 25,5/26 công → 98,1%.'
  ),
  overtime: k(
    'Tăng ca = đi sớm + về muộn được ghi nhận là việc CÔNG TY, kèm tiền tăng ca.',
    'Phút tăng ca = Σ(phút đi sớm CTY + phút về muộn CTY) · Tỷ lệ = Giờ tăng ca / Giờ theo ca × 100%',
    'Chấm công (giờ vào/ra so với giờ ca)',
    'Đi sớm / về muộn vì việc cá nhân không tính tiền.'
  ),
  emp_attendance_salary: k(
    'Lương theo số công chấm được và phụ cấp ngày, chưa gồm tăng ca / phạt.',
    'Lương chấm công = (Số công = Công QĐ ? Lương : Lương / Công QĐ × Số công) · Phụ cấp ngày = (Ngày > 0,9 công + ½ × Ngày 0,4–0,9 công) × Trợ cấp ngày',
    'Chấm công + cấu hình lương tháng',
    'Tiền tăng ca / phạt được cộng / trừ riêng trong bảng lương.'
  ),
  late_early: k(
    'Số lần và tổng phút đi muộn / về sớm được ghi nhận là việc CÁ NHÂN, kèm tiền phạt.',
    'Tổng phút = Σ(phút đi muộn + phút về sớm) · Phạt = Σ tiền phạt',
    'Chấm công (giờ vào/ra so với giờ ca)',
    'Đi muộn / về sớm vì việc công ty không bị phạt.'
  ),
  total_sessions: k(
    'Tổng số ca dịch vụ nhân viên đã làm, chia theo nguồn nhận ca: được giao (quản lý / lễ tân phân) hoặc tự chọn / khách yêu cầu.',
    'Tổng ca = số buổi đã làm; Tỷ lệ = Ca theo nguồn / Tổng ca × 100%',
    'Bảng lương ca, buổi dịch vụ (khách yêu cầu nhân viên hay spa tự phân)',
    'Không có chỉ tiêu số ca (chỉ tiêu thao tác tính theo hệ số — xem Tổng chỉ số dịch vụ).'
  ),
  done_sales: k(
    'Doanh số dịch vụ = giá trị các buổi dịch vụ nhân viên đã làm (kèm phụ phí đi kèm buổi).',
    'Σ doanh thu buổi (Cost1/2/3 theo phương thức giá + phụ phí); buổi nhiều KTV làm chung chia đều; TB/ca = Doanh số DV / Số ca; Lương tour / DT DV = Lương tour / Doanh số DV × 100%',
    'Buổi dịch vụ đã làm, phụ phí đi kèm, bảng lương ca',
    'Khác doanh số bán hàng (tư vấn bán SP / DV / thẻ tiền).'
  ),
  service_index: k(
    'Tổng điểm chỉ số thao tác của các ca và điểm bình quân mỗi ca.',
    'Tổng chỉ số = Σ(Chỉ số ca); TB/ca = Tổng chỉ số / Số ca',
    'Chỉ số dịch vụ trên từng ca',
    'Ghi nhận theo ngày hoàn thành ca.'
  ),
  session_source: k(
    'Số ca do quản lý/lễ tân giao và số ca nhân viên chủ động chọn.',
    'Tỷ lệ tự chọn = Ca tự chọn / Tổng ca × 100%',
    'Log điều phối lịch hẹn',
    'Tính trên các ca đã hoàn thành.'
  ),
  customer_rating: k(
    'Điểm sao trung bình và tỷ lệ 5 sao trên các ca có đánh giá.',
    'Điểm TB = Σ(Số sao) / Số lượt đánh giá hợp lệ',
    'Đánh giá sau ca dịch vụ',
    'Ca chưa đánh giá không tính là 0 sao.'
  ),
  sales_kpi: k(
    'Doanh số bán hàng ghi nhận cho nhân viên (tư vấn bán SP/NVL, DV/PP, thẻ tiền) so với chỉ tiêu tháng.',
    'Tỷ lệ đạt KPI = Doanh số bán hàng / Chỉ tiêu tháng × 100% (chỉ khi có chỉ tiêu > 0)',
    'Doanh số tháng của nhân viên (mọi cơ sở), chỉ tiêu tháng trong cấu hình lương',
    'KTV thường không có chỉ tiêu doanh số → không tính % đạt.'
  ),
  session_salary: k(
    'Tổng lương tour (tiền công thực hiện trực tiếp các ca dịch vụ) trong kỳ, kèm điểm đánh giá trung bình của các ca.',
    'Σ lương tour (như cột Lương ca của bảng lương); TB/ca = Tổng / Số ca; Đánh giá TB = Σ số sao / Số ca có đánh giá; Lương tour / DT dịch vụ = Tổng lương tour / Σ doanh thu buổi đã làm × 100%',
    'Bảng lương ca, đánh giá ca, doanh thu buổi (Cost1/2/3 theo phương thức giá + phụ phí)',
    'Ca chưa đánh giá không tính. Doanh thu mỗi buổi tính 1 lần dù nhiều KTV làm chung.'
  ),
  branch_commission: k(
    'Tổng hoa hồng của toàn bộ nhân sự trong kỳ, chia 3 nhóm SP/NVL · DV/PP · Thẻ tiền (không gồm KPI chốt tháng).',
    'Σ hoa hồng (như cột Hoa hồng của bảng lương); Tỷ trọng = Tổng hoa hồng / Tổng quỹ lương × 100%',
    'Bản ghi hoa hồng theo loại dòng đơn: sản phẩm, NVL, dịch vụ, phụ phí, thẻ tiền',
    'Theo ngày ghi nhận hoa hồng trong kỳ.'
  ),
  branch_income_donut: k(
    'Quỹ lương công ty trả cho từng nhân viên trong kỳ đang xem, xếp từ cao xuống thấp.',
    'Quỹ lương NV = Thu nhập dự kiến + BHXH công ty đóng; Tỷ trọng = Quỹ lương NV / Tổng quỹ lương kỳ × 100%',
    'Bảng lương từng tháng của kỳ',
    'Tổng khớp box Tổng quỹ lương. Bấm tên nhân viên để mở bảng lương chi tiết.'
  ),
  task_assigned: k(
    'Số việc giao cho nhân sự thuộc cơ sở trong kỳ (bảng UserToDo).',
    'Đếm việc theo kỳ; việc nhiều người cùng làm (ReceiverUserIDs) đếm 1 lần ở tổng cơ sở',
    'Giao việc (UserToDo)',
    'Đang làm = chưa hoàn thành và chưa tới hạn.'
  ),
  task_done: k(
    'Số việc đã hoàn thành.',
    'Hoàn thành khi có DoneTime (≤ hiện tại); Tỷ lệ = Hoàn thành / Được giao × 100%',
    'Giao việc (UserToDo)',
    'Gồm cả việc hoàn thành đúng hạn và sau hạn.'
  ),
  task_ontime: k(
    'Số việc hoàn thành trong hạn, kèm số việc hoàn thành sau hạn.',
    'Đúng hạn: ngày DoneTime ≤ ngày ToDate (so theo ngày). Trễ hạn: hoàn thành sau ngày hạn. Tỷ lệ đúng hạn = Đúng hạn / Được giao × 100%',
    'Giao việc (UserToDo)',
    'Việc không đặt hạn mà đã hoàn thành được tính đúng hạn.'
  ),
  task_overdue: k(
    'Số việc chưa hoàn thành mà đã qua hạn.',
    'Quá hạn: chưa có DoneTime và ngày ToDate < hôm nay',
    'Giao việc (UserToDo)',
    'Cần xử lý ngay; bấm nhân viên ở bảng dưới để xem từng việc.'
  ),
  task_chart: k(
    'Kết quả công việc của cơ sở theo 12 tháng gần nhất.',
    'Cột chồng: Đúng hạn · Trễ hạn · Quá hạn · Đang làm; Đường: Tỷ lệ hoàn thành',
    'Giao việc (UserToDo)',
    'Trạng thái tính tại thời điểm xem báo cáo.'
  ),
  task_table: k(
    'Công việc của từng nhân sự trong kỳ; xếp theo số việc quá hạn rồi số việc được giao.',
    'Hoàn thành % = Hoàn thành / Được giao × 100%',
    'Giao việc (UserToDo)',
    'Việc làm chung được tính cho từng người. Bấm dòng để xem danh sách việc của nhân viên.'
  ),
  pay_emp_contrib: k(
    'Tiền nhân viên phải nộp, công ty khấu trừ từ lương: BHXH phần nhân viên và thuế TNCN.',
    'Σ từng NV × từng tháng: BHXH NV = 10,5% × mức đóng BHXH; Thuế TNCN theo biểu lũy tiến (như bảng lương nâng cao)',
    'Bảng lương từng tháng (chế độ bảng lương nâng cao)',
    'Không bật bảng lương nâng cao thì bằng 0.'
  ),
  pay_paid: k(
    'Tiền lương đã chi cho nhân viên của các tháng lương trong kỳ.',
    'Σ phiếu chi lương (theo tháng lương) − phiếu thu giữ lương cùng tháng',
    'Phiếu chi lương, phiếu thu giữ lương',
    'Không tính tạm ứng. Theo tháng lương, không theo ngày thực chi.'
  ),
  pay_remain: k(
    'Phần quỹ lương còn lại chưa chi.',
    'Còn lại = Tổng quỹ lương (công ty trả) − Tiền NV nộp − Đã trả',
    'Bảng lương từng tháng, phiếu chi lương',
    'Gồm cả BHXH công ty đóng và phần lương chưa trả nhân viên (kể cả tiền giữ lương).'
  ),
  branch_income_share: k(
    'Quỹ lương công ty trả cho từng nhân viên (dọc) theo 12 tháng của năm (ngang).',
    'Quỹ lương NV tháng = Thu nhập dự kiến + BHXH công ty đóng',
    'Bảng lương từng tháng',
    'Năm = năm của tháng cuối kỳ đang xem; tháng chưa tới hiển thị "-". Bấm tên nhân viên để mở bảng lương chi tiết.'
  ),
  commission: k(
    'Tổng hoa hồng tư vấn bán sản phẩm và dịch vụ/liệu trình.',
    'Hoa hồng tư vấn SP + Hoa hồng tư vấn DV',
    'Bảng hoa hồng',
    'Theo ngày ghi nhận giao dịch hợp lệ trong kỳ.'
  ),
  total_salary: k(
    'Tổng lương của nhân viên trong kỳ = cộng dồn bảng lương từng tháng của kỳ (trước giữ lương), kèm số đã trả và còn phải trả.',
    'Mỗi tháng: Thu nhập dự kiến (LUONG_DU_KIEN = lương chấm công + phụ cấp + thưởng − phạt + lương tour + hoa hồng + KPI); chế độ bảng lương nâng cao: − BHXH − thuế TNCN. Đã trả = phiếu chi lương tháng − phiếu thu giữ lương tháng. Còn phải trả = Tổng − Đã trả',
    'Bảng lương từng tháng (cùng công thức báo cáo Bảng lương)',
    'Lương tính theo tháng phát sinh, không theo ngày thực chi. Tháng đã trả hết thì phần còn lại chính là tiền giữ lương.'
  ),
  emp_chart_done: k(
    '2 trục Y: cột Doanh số dịch vụ (trục trái), đường Chỉ số dịch vụ (trục phải) từng tháng.',
    'Doanh số DV = Σ doanh thu buổi đã làm (chia đều khi nhiều KTV); Chỉ số = Σ hệ số dịch vụ; Đường đứt = Chỉ tiêu thao tác (nếu có)',
    'Buổi dịch vụ, bảng lương ca (hệ số), cấu hình lương',
    '12 tháng tính đến tháng cuối của kỳ.'
  ),
  emp_chart_sales: k(
    'Xu hướng doanh số bán hàng so với chỉ tiêu từng tháng (xem 6T hoặc 12T).',
    'Cột = Doanh số bán hàng; Đường đứt = Chỉ tiêu tháng (chỉ khi có chỉ tiêu > 0)',
    'Doanh số tháng của nhân viên, cấu hình lương',
    'Doanh số tính ở mọi cơ sở.'
  ),
  emp_chart_commission: k(
    'Hoa hồng từng tháng chia 3 nhóm SP/NVL · DV/PP · Thẻ tiền (cột chồng).',
    'Tổng cột = Hoa hồng tháng (như cột Hoa hồng bảng lương, không gồm KPI chốt tháng)',
    'Bản ghi hoa hồng theo loại dòng đơn',
    '12 tháng tính đến tháng cuối của kỳ.'
  ),
  emp_chart_tour: k(
    '2 trục Y: cột Lương tour (trục trái), đường Số ca (trục phải) từng tháng.',
    'Lương tour = Σ lương ca (như cột Lương ca bảng lương); Số ca = số buổi đã làm',
    'Bảng lương ca',
    'Lương tour tăng mà số ca không đổi → làm dịch vụ giá trị cao hơn.'
  ),
  emp_chart_index: k(
    '2 trục Y: trục trái Tổng điểm chỉ số, trục phải Chỉ số bình quân/ca.',
    'Tổng = Σ(Chỉ số ca); TB/ca = Tổng / Số ca',
    'Bảng chỉ số dịch vụ',
    'Phát hiện số ca tăng nhưng chỉ làm dịch vụ nhẹ (TB/ca giảm).'
  ),
  emp_chart_rating: k(
    'Điểm sao trung bình kèm số lượt đánh giá từng tháng để đánh giá độ tin cậy của mẫu.',
    'Đường = Điểm sao TB; Cột nền = Số lượt đánh giá',
    'Đánh giá 1–5 sao',
    '4,9★ trên 60 lượt tin cậy hơn 5,0★ trên 2 lượt.'
  ),
  emp_actual_hours: k(
    'Tổng thời gian từ giờ vào đến giờ ra của các lượt chấm công, so với tổng giờ theo ca.',
    'Σ(Giờ ra − Giờ vào) · Giờ theo ca = Σ(Giờ kết thúc ca − Giờ bắt đầu ca)',
    'Chấm công',
    'Chỉ tính lượt có đủ giờ vào và giờ ra.'
  ),
  emp_calendar_heatmap: k(
    'Trạng thái chấm công từng ngày trong tháng. Bấm ô ngày để xem chi tiết lượt vào/ra.',
    'Màu: Đủ công, Nửa công, Tăng ca (đi sớm/về muộn CTY), Đi muộn, Về sớm, Muộn & sớm (cá nhân), Không chấm công',
    'Chấm công',
    'Hiển thị tháng cuối của kỳ lọc.'
  ),
  emp_att_trend_weekly: k(
    'Số công, giờ tăng ca, số lần muộn/sớm 6 tháng gần nhất và khối lượng từng tuần của tháng cuối kỳ.',
    'Gom theo 4 tuần trong tháng (1–7, 8–14, 15–21, 22–31)',
    'Chấm công + ca dịch vụ',
    'Đánh giá cường độ làm việc tổng thể, không chỉ nhìn chấm công.'
  ),
  emp_tracks_table: k(
    'Từng lượt chấm công trong kỳ: ca làm, giờ vào – ra, số công, ghi nhận đi muộn / đi sớm / về muộn / về sớm và tiền cộng / trừ.',
    'Tiền = + tăng ca (đi sớm, về muộn việc công ty) − phạt (đi muộn, về sớm việc cá nhân)',
    'Chấm công',
    'Lọc nhanh theo loại ghi nhận; bấm dòng để xem chi tiết.'
  ),
  emp_unique_customers: k(
    'Số khách hàng không trùng nhân viên đã phục vụ và mật độ ca/ngày công.',
    'Đếm mã khách không trùng trong các ca hoàn thành',
    'Lịch sử ca dịch vụ',
    'Tính trên các ca hoàn thành trong kỳ.'
  ),
  emp_star_ratio: k(
    'Tỷ lệ đánh giá 5 sao và 1–2 sao trên tổng lượt đánh giá hợp lệ.',
    'Lượt 5 sao / Tổng lượt đánh giá × 100%',
    'Đánh giá khách hàng',
    'Không tính các ca chưa đánh giá vào mẫu số.'
  ),
  emp_daily_sessions: k(
    'Số ca hoàn thành từng ngày trong kỳ.',
    'Đếm số ca hoàn thành gom theo ngày',
    'Lịch sử ca dịch vụ',
    'Nhận biết ngày cao điểm quá tải ca.'
  ),
  emp_source_and_stars: k(
    'Số lượng và tỷ lệ từng mức sao từ 5 xuống 1.',
    'Lượt từng mức sao / Tổng lượt có đánh giá × 100%',
    'Đánh giá 1–5 sao',
    'Ca chưa đánh giá được tách riêng.'
  ),
  emp_sessions_table: k(
    'Từng ca: ngày giờ, khách, dịch vụ, chỉ số, nguồn ca, lương ca và số sao.',
    'Lọc theo dịch vụ, nguồn ca, đánh giá; bấm dòng xem chi tiết',
    'Phiếu thực hiện dịch vụ & bảng lương ca',
    'Theo ngày hoàn thành ca.'
  ),
  emp_product_sales: k(
    'Doanh số bán hàng nhóm SP/NVL: sản phẩm và nguyên vật liệu nhân viên tư vấn bán.',
    'Σ doanh số ghi nhận của dòng đơn loại Sản phẩm + NVL; Tỷ trọng = SP/NVL / Tổng doanh số',
    'Doanh số ghi nhận cho nhân viên theo dòng đơn',
    'Theo ngày ghi nhận doanh số, mọi cơ sở.'
  ),
  emp_service_sales: k(
    'Doanh số bán hàng nhóm DV/PP: dịch vụ lẻ, thẻ liệu trình và phụ phí nhân viên tư vấn bán (khác doanh số làm dịch vụ).',
    'Σ doanh số ghi nhận của dòng đơn loại Dịch vụ + Phụ phí; Tỷ trọng = DV/PP / Tổng doanh số',
    'Doanh số ghi nhận cho nhân viên theo dòng đơn',
    'Theo ngày ghi nhận doanh số, mọi cơ sở.'
  ),
  emp_card_sales: k(
    'Doanh số bán hàng nhóm Thẻ tiền (nạp thẻ tiền) nhân viên tư vấn bán.',
    'Σ doanh số ghi nhận của dòng đơn loại Thẻ tiền; Tỷ trọng = Thẻ tiền / Tổng doanh số',
    'Doanh số ghi nhận cho nhân viên theo dòng đơn',
    'Theo ngày ghi nhận doanh số, mọi cơ sở.'
  ),
  emp_kpi_bonus: k(
    'Tỷ lệ hoàn thành mục tiêu doanh số và tiền thưởng KPI theo bậc đạt được.',
    'Tra doanh số tháng vào bảng bậc thưởng KPI hiệu lực của tháng',
    'Chính sách bậc thưởng KPI',
    'Tính độc lập từng tháng rồi cộng khi xem nhiều tháng.'
  ),
  emp_kpi_tiers: k(
    'Các mốc doanh số và mức thưởng, làm nổi bật bậc hiện tại và khoảng cách lên bậc kế tiếp.',
    'Thiếu lên bậc = Ngưỡng bậc kế tiếp − Doanh số hiện tại',
    'Chính sách thưởng KPI theo tháng',
    'Áp dụng chính sách của tháng cuối kỳ.'
  ),
  emp_sales_table: k(
    'Từng dòng doanh số ghi nhận cho nhân viên trong kỳ (mọi cơ sở).',
    'DS ghi nhận = giá trị doanh số đã chia cho nhân viên trên đơn hàng',
    'Doanh số nhân viên (OrderItemUser.Value) theo ngày tạo',
    'Tổng cột DS ghi nhận = Tổng doanh số bán hàng (DOANH_SO_THANG của bảng lương).'
  ),
  emp_commission_table: k(
    'Hoa hồng bán hàng của nhân viên theo từng giao dịch doanh số, chia SP/NVL · DV/PP · Thẻ tiền.',
    'Hoa hồng dòng = phiếu hoa hồng (Cash Source = Bonus, không phải KPI tháng) gắn với dòng hàng đó',
    'Doanh số nhân viên (OrderItemUser) + phiếu hoa hồng (Cash)',
    'Box Tổng hoa hồng lấy theo bảng lương (HOA_HONG) nên có thể lớn hơn tổng bảng nếu có hoa hồng không gắn với dòng doanh số (ví dụ hoa hồng phụ phí ca dịch vụ). Thưởng KPI tính riêng.'
  ),
  emp_workday_salary: k(
    'Lương cơ bản theo số ngày công thực tế trên ngày công quy định.',
    '(Lương cố định / Ngày công QĐ) × Ngày công thực tế',
    'Chính sách lương tháng & chấm công',
    'Áp dụng mức lương của chính sách tháng đó.'
  ),
  emp_allowance: k(
    'Phụ cấp cố định tháng cộng phụ cấp theo ngày công (ăn trưa, gửi xe…).',
    'Phụ cấp tháng + (Ngày > 0,9 công + ½ × Ngày 0,4–0,9 công) × Trợ cấp ngày',
    'Chính sách lương tháng',
    'Tính theo chính sách hiệu lực từng tháng.'
  ),
  emp_payroll_table: k(
    'Bảng lương 12 tháng của nhân viên, cùng các cột như báo cáo Bảng lương (mỗi dòng là 1 tháng). Bấm từng tháng xem phiếu lương.',
    'Thu nhập dự kiến = Lương chấm công + Đi sớm, về muộn − Đi muộn, về sớm + Phụ cấp ngày + Phụ cấp + Thưởng − Phạt + Lương tour + Hoa hồng + KPI · Thực trả dự kiến = Thu nhập dự kiến − Giữ lương · Phải trả = Thực trả dự kiến − Tạm ứng',
    'API bảng lương (LUONG_DU_KIEN, GIU_LUONG, THUC_TRA_DU_KIEN, TAM_UNG, DA_TRA, TON_GIU_LUONG)',
    'Lương chính sách chỉ để tham chiếu, không cộng vào tổng. Chế độ bảng lương nâng cao có thêm BHXH, giảm trừ gia cảnh, thuế TNCN.'
  ),
  branch_tasks: k(
    'Công việc được giao cho nhân sự có hạn hoàn thành trong kỳ, và kết quả: đã xong (đúng hạn / trễ hạn), quá hạn chưa xong, đang làm.',
    'Hoàn thành = việc đã có thời điểm hoàn thành (DoneTime) · Đúng hạn = hoàn thành ≤ hạn (ToDate) · Trễ hạn = hoàn thành sau hạn · Quá hạn = chưa hoàn thành và đã qua hạn · Đang làm = chưa hoàn thành, chưa tới hạn · Tỷ lệ hoàn thành = việc hoàn thành / việc được giao',
    'Giao việc (UserToDo): người nhận = ReceiverUserIDs (nhiều người cùng làm) + ReceiverUserID; hạn = ToDate; hoàn thành = DoneTime',
    'Việc cùng làm (nhiều người nhận) tính cho từng người; tổng cơ sở đếm mỗi việc 1 lần. Nhân sự thuộc cơ sở được tính cả việc ở cơ sở khác.'
  ),
  emp_tasks: k(
    'Công việc được giao cho nhân viên trong kỳ và kết quả hoàn thành.',
    'Hoàn thành / Được giao · Đúng hạn: ngày xong ≤ hạn · Quá hạn: chưa xong, đã qua hạn',
    'Giao việc (UserToDo)',
    'Hoàn thành = việc có thời điểm hoàn thành (DoneTime). Việc cùng làm (ReceiverUserIDs nhiều người) tính cho từng người nhận.'
  ),
  emp_task_table: k(
    'Danh sách công việc được giao trong kỳ: người giao, hạn, ngày hoàn thành, số đầu việc đã xong.',
    'Trạng thái: Đúng hạn / Trễ hạn / Quá hạn / Đang làm',
    'Giao việc (UserToDo, DetailJSON)',
    'Việc lặp lại (lịch giao việc) sinh mỗi ngày 1 việc.'
  ),
  emp_chart_tasks: k(
    'Số việc được giao từng tháng theo kết quả (cột chồng) và tỷ lệ hoàn thành (đường, trục phải).',
    'Tỷ lệ hoàn thành = (Đúng hạn + Trễ hạn) / Được giao',
    'Giao việc (UserToDo)',
    'Cột Quá hạn cao → cần nhắc việc / giao lại.'
  ),
  emp_chart_lateearly: k(
    'Số lần đi muộn, về sớm (việc cá nhân) và số lần đi sớm, về muộn (việc công ty) từng tháng.',
    'Đếm số lượt chấm công có ghi nhận; tiền tăng ca / phạt xem trong tooltip',
    'Chấm công (WorkTrack)',
    'Đi muộn, về sớm việc cá nhân bị phạt; đi sớm, về muộn việc công ty được cộng tiền.'
  )
}

/* ===== Dữ liệu mẫu ===== */
function seeded(seed) {
  let a = seed
  return () => {
    let t = (a += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TONES = ['blue', 'green', 'violet', 'amber', 'pink', 'cyan']
export const EMPLOYEES = [
  ['Nguyễn Minh Anh', 'Kỹ thuật viên cao cấp', 'KTV', '15/03/2023', 1.15, 1.05],
  ['Trần Thảo Vy', 'Kỹ thuật viên cao cấp', 'KTV', '10/06/2023', 1.05, 0.92],
  ['Lê Hoàng Yến', 'Kỹ thuật viên', 'KTV', '01/02/2024', 0.92, 0.85],
  ['Phạm Quỳnh Chi', 'Chuyên viên tư vấn', 'Tư vấn', '20/08/2022', 0.45, 1.45],
  ['Vũ Thu Hà', 'Tư vấn bán hàng', 'Tư vấn', '12/01/2025', 0.35, 1.25],
  ['Đỗ Khánh Linh', 'Kỹ thuật viên', 'KTV', '05/09/2025', 0.85, 0.78],
  [
    'Nguyễn Ngọc Trâm',
    'Kỹ thuật viên cao cấp',
    'KTV',
    '18/04/2022',
    1.22,
    1.12
  ],
  ['Huỳnh Bảo Ngọc', 'Kỹ thuật viên', 'KTV', '22/11/2023', 0.96, 0.9],
  ['Bùi Thanh Trúc', 'Chuyên viên tư vấn', 'Tư vấn', '14/05/2023', 0.4, 1.5],
  ['Đặng Phương Anh', 'Kỹ thuật viên', 'KTV', '02/07/2024', 0.88, 0.8],
  ['Phan Mỹ Duyên', 'Tư vấn bán hàng', 'Tư vấn', '10/03/2025', 0.3, 1.18],
  ['Ngô Gia Hân', 'Kỹ thuật viên', 'KTV', '01/10/2026', 0.72, 0.65]
].map(([name, role, roleGroup, startDate, baseSkill, salesSkill], i) => ({
  id: i + 1,
  idx: i,
  code: `NV-${String(i + 1).padStart(3, '0')}`,
  name,
  role,
  roleGroup,
  startDate,
  status: i === 11 ? 'Thử việc' : 'Đang làm việc',
  tone: TONES[i % TONES.length],
  initials: name
    .split(' ')
    .slice(-2)
    .map(w => w[0])
    .join(''),
  baseSkill,
  salesSkill
}))

export const SERVICES = [
  {
    name: 'Chăm sóc da chuyên sâu Hydrafacial',
    index: 2.0,
    unitPay: 110000,
    price: 1200000
  },
  {
    name: 'Trị liệu nâng cơ Hifu 4D',
    index: 3.0,
    unitPay: 180000,
    price: 2500000
  },
  {
    name: 'Peel da sinh học tái tạo',
    index: 1.8,
    unitPay: 95000,
    price: 900000
  },
  {
    name: 'Massage body đá nóng thư giãn',
    index: 1.5,
    unitPay: 85000,
    price: 600000
  },
  { name: 'Triệt lông Diode Laser', index: 1.2, unitPay: 65000, price: 500000 },
  {
    name: 'Gội đầu dưỡng sinh thảo dược',
    index: 1.0,
    unitPay: 55000,
    price: 250000
  }
]
// Giá buổi DV trung bình — dùng quy đổi chỉ tiêu doanh số làm DV (demo)
const AVG_SVC_PRICE =
  SERVICES.reduce((a, x) => a + x.price, 0) / SERVICES.length
const CUSTOMERS = [
  'Nguyễn Thị Lan',
  'Trần Minh Hương',
  'Lê Thu Trang',
  'Phạm Mai Linh',
  'Hoàng Anh Thư',
  'Vũ Bảo Châu',
  'Đặng Thùy Dương',
  'Bùi Phương Thảo',
  'Đỗ Hồng Nhung',
  'Ngô Thanh Tâm',
  'Phan Khánh Huyền',
  'Lý Ngọc Diệp'
]
const REVIEW_HIGH = [
  'Kỹ thuật viên làm rất nhẹ tay, tư vấn da kỹ càng và nhiệt tình.',
  'Trải nghiệm tuyệt vời, sẽ quay lại đặt lịch bạn này.',
  'Da căng bóng rõ rệt sau buổi làm, thái độ chuyên nghiệp.',
  'Rất hài lòng với quy trình chăm sóc, đúng giờ và chu đáo.'
]
const REVIEW_LOW = [
  'Thời gian chờ chuẩn bị phòng hơi lâu khoảng 10 phút.',
  'Lực tay hơi mạnh ở vùng vai gáy, cần điều chỉnh nhẹ hơn.',
  'Tư vấn sản phẩm hơi nhiều trong lúc đang thư giãn.'
]
const TASK_TITLES = [
  'Vệ sinh phòng trị liệu cuối ca',
  'Kiểm kho mỹ phẩm & NVL',
  'Gọi chăm sóc khách sau liệu trình',
  'Chụp ảnh before/after khách VIP',
  'Chuẩn bị quầy trưng bày sản phẩm mới',
  'Nhắn tin nhắc lịch hẹn ngày mai',
  'Cập nhật hồ sơ da khách hàng',
  'Đào tạo quy trình mới cho KTV',
  'Báo cáo phản hồi khách trong tuần',
  'Kiểm tra máy móc thiết bị'
]
const TASK_ASSIGNERS = ['Quản lý cơ sở', 'Lễ tân trưởng', 'Trưởng KTV']
export const KPI_TIERS = [
  { level: 1, label: 'Dưới 50 Tr', min: 0, max: 50e6, bonus: 0 },
  { level: 2, label: '50 Tr – dưới 80 Tr', min: 50e6, max: 80e6, bonus: 1e6 },
  {
    level: 3,
    label: '80 Tr – dưới 120 Tr',
    min: 80e6,
    max: 120e6,
    bonus: 2.5e6
  },
  {
    level: 4,
    label: 'Từ 120 Tr trở lên',
    min: 120e6,
    max: Infinity,
    bonus: 5e6
  }
]
export const kpiBonusOf = sales => {
  const tier =
    KPI_TIERS.find(t => sales >= t.min && sales < t.max) || KPI_TIERS[0]
  return { bonus: tier.bonus, tier }
}

const pad = n => String(n).padStart(2, '0')
const cache = new Map()

// Số liệu 1 nhân sự trong 1 tháng
export function monthData(emp, y, m) {
  const key = `${emp.idx}-${y}-${m}`
  if (cache.has(key)) return cache.get(key)
  const rng = seeded((emp.idx + 1) * 1000 + m * 37 + y)
  const isKTV = emp.roleGroup === 'KTV'
  const senior = emp.role.includes('cao cấp')
  const daysInMonth = new Date(y, m, 0).getDate()
  const standardWorkDays = 26
  const legacy = m <= 6
  const now = new Date()
  const curIdx = now.getFullYear() * 12 + now.getMonth()
  const thisIdx = y * 12 + m - 1

  const baseSalary = senior
    ? legacy
      ? 8e6
      : 8.5e6
    : emp.roleGroup === 'Tư vấn'
    ? legacy
      ? 7.5e6
      : 8e6
    : legacy
    ? 6.5e6
    : 7e6
  const monthlyAllowance = senior ? 1e6 : 7e5
  const dailyAllowanceRate = 35000
  const sessionTarget = isKTV
    ? Math.round(70 * emp.baseSkill)
    : Math.round(20 * emp.baseSkill)
  const indexTarget = Number((sessionTarget * 1.75).toFixed(1))
  const salesTarget = isKTV
    ? Math.round(65 * emp.salesSkill) * 1e6
    : Math.round(115 * emp.salesSkill) * 1e6
  const policy = {
    month: m,
    year: y,
    policyCode: `CS-${y}-${legacy ? 'H1' : 'H2'}`,
    isLegacyLocked: legacy,
    baseSalary,
    standardWorkDays,
    monthlyAllowance,
    dailyAllowanceRate,
    sessionTarget,
    indexTarget,
    salesTarget,
    formulaDescription: legacy
      ? 'Kỳ lương cũ: doanh số xét KPI đã được chốt trên hệ thống tại thời điểm khóa sổ tháng.'
      : `Chính sách H2/${y}: doanh số = 100% giá trị hóa đơn SP/DV ghi nhận cho vai trò tư vấn chính (không cộng trùng).`
  }

  // Chấm công — mô phỏng đúng cấu trúc WorkTrack: mỗi ngày 1 lượt vào/ra theo ca,
  // số công (WorkToday.Value) và 4 loại ghi nhận kèm tiền:
  //   Đi muộn / Về sớm việc CÁ NHÂN  -> phạt (trừ lương)
  //   Đi sớm / Về muộn việc CÔNG TY  -> tăng ca (cộng lương)
  // Ngày không có lượt chấm công -> 0 công.
  const hm = x => `${pad(Math.floor(x / 60))}:${pad(x % 60)}`
  const PER_MIN = 500 // tiền tăng ca demo: 500đ/phút
  const attendance = []
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${pad(d)}/${pad(m)}/${y}`
    const base = {
      id: `ATT-${emp.id}-${y}${m}-${d}`,
      day: d,
      date,
      diMuon: null,
      diSom: null,
      veSom: null,
      veMuon: null,
      otMins: 0,
      penaltyMins: 0,
      amountAdd: 0,
      amountSub: 0
    }
    const dow = new Date(y, m - 1, d).getDay()
    const r = rng()
    if (dow === (emp.idx % 4) + 1 || r < 0.03) {
      attendance.push({
        ...base,
        shiftFrom: '',
        shiftTo: '',
        checkIn: '',
        checkOut: '',
        workQty: 0,
        scheduledMins: 0,
        actualMins: 0,
        status: 'Không chấm công'
      })
      continue
    }
    const half = r < 0.07
    const fromM = 540
    const toM = half ? 780 : 1080
    let inM = fromM - Math.floor(rng() * 8)
    let outM = toM + Math.floor(rng() * 6)
    const rec = { ...base }
    // Đi muộn việc cá nhân
    if (rng() < 0.11) {
      const mins = 5 + Math.floor(rng() * 25)
      inM = fromM + mins
      rec.diMuon = { mins, amount: mins > 15 ? 50000 : 30000 }
    } else if (rng() < 0.07) {
      // Đi sớm việc công ty
      const mins = 15 + Math.floor(rng() * 4) * 15
      inM = fromM - mins
      rec.diSom = { mins, amount: mins * PER_MIN }
    }
    // Về sớm việc cá nhân / Về muộn việc công ty
    const ro = rng()
    if (ro < 0.05 && !half) {
      const mins = 10 + Math.floor(rng() * 25)
      outM = toM - mins
      rec.veSom = { mins, amount: 30000 }
    } else if (ro > 0.8) {
      const mins = 30 + Math.floor(rng() * 4) * 30
      outM = toM + mins
      rec.veMuon = { mins, amount: mins * PER_MIN }
    }
    rec.otMins = (rec.diSom?.mins || 0) + (rec.veMuon?.mins || 0)
    rec.penaltyMins = (rec.diMuon?.mins || 0) + (rec.veSom?.mins || 0)
    rec.amountAdd = (rec.diSom?.amount || 0) + (rec.veMuon?.amount || 0)
    rec.amountSub = (rec.diMuon?.amount || 0) + (rec.veSom?.amount || 0)
    attendance.push({
      ...rec,
      shiftFrom: hm(fromM),
      shiftTo: hm(toM),
      checkIn: hm(inM),
      checkOut: hm(outM),
      workQty: half ? 0.5 : 1,
      scheduledMins: toM - fromM,
      actualMins: outM - inM,
      status:
        rec.diMuon && rec.veSom
          ? 'Muộn & sớm'
          : rec.diMuon
          ? 'Đi muộn'
          : rec.veSom
          ? 'Về sớm'
          : rec.otMins
          ? 'Tăng ca'
          : half
          ? 'Nửa công'
          : 'Đủ công'
    })
  }
  const working = attendance.filter(a => a.workQty > 0)

  // Ca dịch vụ
  const sessions = []
  const season = 0.88 + (m / 12) * 0.22 + (m === 11 ? 0.06 : 0)
  const nSes = Math.max(
    12,
    Math.round(sessionTarget * season * (0.88 + rng() * 0.24))
  )
  for (let s = 0; s < nSes; s++) {
    const dr = working[s % working.length]
    const svc = SERVICES[Math.floor(rng() * SERVICES.length)]
    const customer = CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)]
    const source = rng() < (isKTV ? 0.38 : 0.25) ? 'Tự chọn' : 'Được giao'
    const time = `${pad(9 + Math.floor(rng() * 9))}:${
      rng() > 0.5 ? '30' : '00'
    }`
    const sessionSalary = Math.round(svc.unitPay * (senior ? 1.15 : 1))
    let rating = null
    let reviewComment = ''
    if (rng() < 0.78) {
      const rs = rng()
      if (rs < 0.78) {
        rating = 5
        reviewComment =
          rng() < 0.45
            ? REVIEW_HIGH[Math.floor(rng() * REVIEW_HIGH.length)]
            : ''
      } else if (rs < 0.94) {
        rating = 4
        reviewComment = rng() < 0.3 ? 'Dịch vụ ổn, nhân viên nhiệt tình.' : ''
      } else {
        rating = rs < 0.98 ? 3 : 2
        reviewComment = REVIEW_LOW[Math.floor(rng() * REVIEW_LOW.length)]
      }
    }
    sessions.push({
      id: `CA-${emp.id}-${y}${pad(m)}-${String(s + 1).padStart(3, '0')}`,
      day: dr.day,
      date: dr.date,
      time,
      customer,
      serviceName: svc.name,
      indexPoints: svc.index,
      serviceValue: svc.price,
      source,
      sessionSalary,
      formulaText: `Đơn giá ${num(svc.unitPay)}đ${
        senior ? ' × 1,15 (KTV cao cấp)' : ''
      }`,
      rating,
      reviewComment
    })
  }

  // Giao dịch doanh số
  const sales = []
  const nDeals = Math.max(
    8,
    Math.round((isKTV ? 14 : 24) * (0.82 + rng() * 0.34))
  )
  for (let i = 0; i < nDeals; i++) {
    const dr = working[Math.floor(rng() * working.length)]
    const isProduct = rng() < (isKTV ? 0.55 : 0.38)
    // Demo: một phần giao dịch không phải SP là bán thẻ tiền
    const isCard = !isProduct && rng() < 0.2
    const customer = CUSTOMERS[Math.floor(rng() * CUSTOMERS.length)]
    const baseVal = isProduct
      ? 1.2e6 + Math.floor(rng() * 35) * 1e5
      : isCard
      ? 5e6 + Math.floor(rng() * 6) * 1e6
      : 3.5e6 + Math.floor(rng() * 75) * 1e5
    const orderValue = Math.round((baseVal * emp.salesSkill) / 1e5) * 1e5
    const role = isKTV
      ? isProduct
        ? 'Bán lẻ Homecare'
        : 'KTV Upsell liệu trình'
      : 'Tư vấn chính'
    const splitRatio = role === 'KTV Upsell liệu trình' ? 0.8 : 1
    const recognizedSales = Math.round(orderValue * splitRatio)
    const commissionRate = isProduct ? 0.06 : isCard ? 0.02 : 0.04
    sales.push({
      id: `DS-${emp.id}-${y}${pad(m)}-${i + 1}`,
      invoiceId: `HD${String(y).slice(2)}${pad(m)}-${1000 + emp.idx * 50 + i}`,
      day: dr.day,
      date: dr.date,
      customer,
      type: isProduct ? 'Sản phẩm' : isCard ? 'Thẻ tiền' : 'Dịch vụ',
      orderValue,
      role,
      splitRatio,
      recognizedSales,
      commissionType: isProduct
        ? 'Hoa hồng tư vấn sản phẩm'
        : isCard
        ? 'Hoa hồng bán thẻ tiền'
        : 'Hoa hồng tư vấn dịch vụ',
      commissionRate,
      commissionAmount: Math.round(recognizedSales * commissionRate)
    })
  }

  // Công việc được giao — mô phỏng bảng UserToDo:
  //   Type VIEC_RIENG (giao riêng 1 người) / CUNG_LAM (giao nhóm, ai cũng tick đầu việc)
  //   Hạn = ToDate; hoàn thành = DoneTime (mọi đầu việc DetailJSON đã completed)
  //   Đúng hạn: DoneTime ≤ ToDate · Trễ hạn: DoneTime > ToDate
  //   Quá hạn: chưa xong và đã qua ToDate · Đang làm: chưa xong, chưa tới hạn
  const tasks = []
  const todayIdx =
    curIdx === thisIdx ? now.getDate() : thisIdx < curIdx ? 99 : 0
  const nTasks = 4 + Math.floor(rng() * 7)
  for (let i = 0; i < nTasks; i++) {
    const tpl = TASK_TITLES[Math.floor(rng() * TASK_TITLES.length)]
    const fromDay = 1 + Math.floor(rng() * (daysInMonth - 3))
    const toDay = Math.min(daysInMonth, fromDay + Math.floor(rng() * 4))
    const items = 1 + Math.floor(rng() * 5)
    const shared = rng() < 0.35
    const r = rng() * emp.baseSkill
    let doneDay = null
    if (r > 0.26) doneDay = toDay - Math.floor(rng() * (toDay - fromDay + 1))
    else if (r > 0.12)
      doneDay = Math.min(daysInMonth, toDay + 1 + Math.floor(rng() * 3))
    // Chưa tới ngày hoàn thành ở thời điểm xem báo cáo -> coi như chưa xong
    if (doneDay && doneDay > todayIdx) doneDay = null
    const status = doneDay
      ? doneDay <= toDay
        ? 'Đúng hạn'
        : 'Trễ hạn'
      : toDay < todayIdx
      ? 'Quá hạn'
      : 'Đang làm'
    const itemsDone = doneDay
      ? items
      : Math.min(items - 1, Math.floor(rng() * items))
    tasks.push({
      id: `CV-${emp.id}-${y}${pad(m)}-${i + 1}`,
      title: tpl,
      type: shared ? 'CUNG_LAM' : 'VIEC_RIENG',
      assigner: TASK_ASSIGNERS[Math.floor(rng() * TASK_ASSIGNERS.length)],
      members: shared ? 2 + Math.floor(rng() * 3) : 1,
      fromDay,
      toDay,
      fromDate: `${pad(fromDay)}/${pad(m)}/${y}`,
      toDate: `${pad(toDay)}/${pad(m)}/${y}`,
      doneDate: doneDay ? `${pad(doneDay)}/${pad(m)}/${y}` : '',
      lateDays: doneDay && doneDay > toDay ? doneDay - toDay : 0,
      items,
      itemsDone,
      status
    })
  }
  tasks.sort((a, b) => a.fromDay - b.fromDay)

  // Lương (theo bảng lương: lương chấm công = công đủ ? lương : lương/công × số công;
  // phụ cấp ngày: ngày > 0,9 công tính đủ, 0,4 < ngày < 0,9 tính 50%)
  const workQty = attendance.reduce((a, x) => a + x.workQty, 0)
  const workDaySalary = Math.round(
    workQty === standardWorkDays
      ? baseSalary
      : (baseSalary / standardWorkDays) * workQty
  )
  const allowanceDays = attendance.filter(x => x.workQty > 0.9).length
  const halfAllowanceDays = attendance.filter(
    x => x.workQty > 0.4 && x.workQty < 0.9
  ).length
  const dailyAllowance = Math.round(
    (allowanceDays + halfAllowanceDays / 2) * dailyAllowanceRate
  )
  const totalAllowance = monthlyAllowance + dailyAllowance
  const totalSessionSalary = sessions.reduce((a, s) => a + s.sessionSalary, 0)
  const totalCommission = sales.reduce((a, s) => a + s.commissionAmount, 0)
  const commissionOf = t =>
    sales.filter(s => s.type === t).reduce((a, s) => a + s.commissionAmount, 0)
  const productCommission = commissionOf('Sản phẩm')
  const cardCommission = commissionOf('Thẻ tiền')
  const totalSales = sales.reduce((a, s) => a + s.recognizedSales, 0)
  const { bonus: kpiBonus, tier: kpiTier } = kpiBonusOf(totalSales)
  // Thưởng OT = tiền đi sớm + về muộn (việc công ty); Phạt = đi muộn + về sớm (việc cá nhân)
  const otBonus = attendance.reduce((a, x) => a + x.amountAdd, 0)
  const penaltyDeduction = attendance.reduce((a, x) => a + x.amountSub, 0)
  const netAdjustment = otBonus - penaltyDeduction
  // Thưởng / Phạt khác (phiếu thưởng phạt trong tháng)
  const otherBonus = rng() < 0.35 ? (1 + Math.floor(rng() * 4)) * 1e5 : 0
  const otherPenalty = rng() < 0.2 ? (1 + Math.floor(rng() * 2)) * 1e5 : 0
  // Thu nhập dự kiến (LUONG_DU_KIEN) — trước giữ lương
  const calculatedTotal =
    workDaySalary +
    totalAllowance +
    totalSessionSalary +
    totalCommission +
    kpiBonus +
    netAdjustment +
    otherBonus -
    otherPenalty
  const paidFull = thisIdx < curIdx
  const partial = thisIdx === curIdx
  // Giữ lương 10% (GIU_LUONG) -> Thực trả dự kiến; Tạm ứng trừ vào Phải trả nhân viên
  const holdAmount = Math.round((calculatedTotal * 0.1) / 1000) * 1000
  const expectedPay = calculatedTotal - holdAmount
  const advance = partial ? 5e6 : paidFull && rng() < 0.3 ? 2e6 : 0
  const payable = expectedPay - advance
  const paidOnSlip = paidFull ? payable : 0 // Đã trả (CHI_LUONG tháng)
  // Đã trả thực tế = tạm ứng + chi lương; Còn lại = quỹ − đã trả (tháng trả hết = phần giữ lương)
  const paidAmount = advance + paidOnSlip
  const payroll = {
    month: m,
    year: y,
    policyCode: policy.policyCode,
    baseSalary,
    workDaySalary,
    monthlyAllowance,
    dailyAllowance,
    totalAllowance,
    totalSessionSalary,
    totalCommission,
    productCommission,
    cardCommission,
    serviceCommission: totalCommission - productCommission - cardCommission,
    totalSales,
    kpiBonus,
    kpiTier,
    otBonus,
    penaltyDeduction,
    netAdjustment,
    otherBonus,
    otherPenalty,
    calculatedTotal,
    holdAmount,
    expectedPay,
    advance,
    payable,
    paidOnSlip,
    heldBalance: paidFull ? holdAmount : 0,
    paidAmount,
    remainingPayable: calculatedTotal - paidAmount,
    paymentDate: paidFull
      ? `10/${pad((m % 12) + 1)}/${m === 12 ? y + 1 : y}`
      : partial
      ? 'Tạm ứng giữa tháng'
      : 'Chưa thanh toán',
    status: paidFull
      ? 'Đã thanh toán'
      : partial
      ? 'Thanh toán một phần'
      : 'Chưa thanh toán'
  }

  const out = {
    policy,
    attendance,
    sessions,
    sales,
    tasks,
    payroll: {
      ...payroll,
      workQty,
      allowanceDays,
      halfAllowanceDays,
      dailyAllowanceRate
    }
  }
  cache.set(key, out)
  return out
}

// Tổng hợp 1 nhân sự trong nhiều tháng
export function aggregateEmployee(emp, months) {
  let attendance = []
  let sessions = []
  let sales = []
  let tasks = []
  const policies = []
  const payrolls = []
  months.forEach(({ y, m }) => {
    const r = monthData(emp, y, m)
    policies.push(r.policy)
    payrolls.push(r.payroll)
    attendance = attendance.concat(r.attendance)
    sessions = sessions.concat(r.sessions)
    sales = sales.concat(r.sales)
    tasks = tasks.concat(r.tasks)
  })
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0)
  const rate = (a, b) => (b > 0 ? (a / b) * 100 : 0)
  // Đếm số lần / phút / tiền của 1 loại ghi nhận (diMuon | diSom | veSom | veMuon)
  const kind = key => {
    const list = attendance.filter(a => a[key])
    return {
      count: list.length,
      mins: sum(list, a => a[key].mins),
      amount: sum(list, a => a[key].amount)
    }
  }
  const lateIn = kind('diMuon')
  const earlyIn = kind('diSom')
  const earlyOut = kind('veSom')
  const lateOut = kind('veMuon')

  const standardWorkDays = sum(policies, p => p.standardWorkDays)
  const actualWorkDays = sum(attendance, a => a.workQty)
  const checkInDays = attendance.filter(a => a.workQty > 0).length
  const totalScheduledHours = sum(attendance, a => a.scheduledMins) / 60
  const totalActualHours = sum(attendance, a => a.actualMins) / 60
  const otMins = earlyIn.mins + lateOut.mins
  const otHours = otMins / 60
  const totalSessions = sessions.length
  const sessionTarget = sum(policies, p => p.sessionTarget)
  const totalIndex = sum(sessions, s => s.indexPoints)
  const indexTarget = sum(policies, p => p.indexTarget)
  const assignedCount = sessions.filter(s => s.source === 'Được giao').length
  const selfPickedCount = totalSessions - assignedCount
  const rated = sessions.filter(s => s.rating !== null)
  const ratingCount = rated.length
  const totalStars = sum(rated, s => s.rating)
  const fiveStarCount = rated.filter(s => s.rating === 5).length
  const lowStarCount = rated.filter(s => s.rating <= 2).length
  const totalSales = sum(sales, s => s.recognizedSales)
  const productSales = sum(
    sales.filter(s => s.type === 'Sản phẩm'),
    s => s.recognizedSales
  )
  const salesTarget = sum(policies, p => p.salesTarget)
  const totalSessionSalary = sum(sessions, s => s.sessionSalary)
  const doneSales = sum(sessions, s => s.serviceValue || 0)
  const doneSalesTarget = Math.round(sessionTarget * AVG_SVC_PRICE)
  const productCommission = sum(
    sales.filter(s => s.type === 'Sản phẩm'),
    s => s.commissionAmount
  )
  const cardSales = sum(
    sales.filter(s => s.type === 'Thẻ tiền'),
    s => s.recognizedSales
  )
  const cardCommission = sum(
    sales.filter(s => s.type === 'Thẻ tiền'),
    s => s.commissionAmount
  )
  const totalCommission = sum(sales, s => s.commissionAmount)
  // Doanh số của NV có chỉ tiêu (để tính % đạt mục tiêu); NV không có chỉ tiêu vẫn cộng vào tổng
  const targetedSales = salesTarget > 0 ? totalSales : 0
  const targetedIndex = indexTarget > 0 ? totalIndex : 0
  const P = f => sum(payrolls, f)
  const taskCount = st => tasks.filter(t => t.status === st).length
  const taskOnTime = taskCount('Đúng hạn')
  const taskLate = taskCount('Trễ hạn')
  const taskOverdue = taskCount('Quá hạn')
  const taskOpen = taskCount('Đang làm')
  const taskAssigned = tasks.length
  const taskDone = taskOnTime + taskLate

  return {
    policies,
    payrolls,
    attendance,
    sessions,
    sales,
    tasks,
    metrics: {
      // Công việc được giao (UserToDo)
      taskAssigned,
      taskDone,
      taskOnTime,
      taskLate,
      taskOverdue,
      taskOpen,
      taskItems: sum(tasks, t => t.items),
      taskItemsDone: sum(tasks, t => t.itemsDone),
      taskDoneRate: rate(taskDone, taskAssigned),
      taskOnTimeRate: rate(taskOnTime, taskAssigned),
      standardWorkDays,
      actualWorkDays,
      checkInDays,
      workDayRate: rate(actualWorkDays, standardWorkDays),
      totalScheduledHours,
      totalActualHours,
      // Tăng ca = đi sớm + về muộn (việc công ty)
      otMins,
      otHours,
      otRate: rate(otHours, totalScheduledHours),
      // Đi muộn / về sớm (việc cá nhân) -> phạt
      lateInCount: lateIn.count,
      lateInMins: lateIn.mins,
      lateInAmount: lateIn.amount,
      earlyOutCount: earlyOut.count,
      earlyOutMins: earlyOut.mins,
      earlyOutAmount: earlyOut.amount,
      earlyInCount: earlyIn.count,
      earlyInMins: earlyIn.mins,
      earlyInAmount: earlyIn.amount,
      lateOutCount: lateOut.count,
      lateOutMins: lateOut.mins,
      lateOutAmount: lateOut.amount,
      lateEarlyMins: lateIn.mins + earlyOut.mins,
      allowanceDays: sum(payrolls, p => p.allowanceDays),
      halfAllowanceDays: sum(payrolls, p => p.halfAllowanceDays),
      totalSessions,
      sessionTarget,
      sessionAchievementRate: rate(totalSessions, sessionTarget),
      totalIndex,
      indexTarget,
      indexAchievementRate: rate(totalIndex, indexTarget),
      avgIndex: totalSessions ? totalIndex / totalSessions : 0,
      assignedCount,
      selfPickedCount,
      assignedRatio: rate(assignedCount, totalSessions),
      selfPickedRatio: rate(selfPickedCount, totalSessions),
      uniqueCustomers: new Set(sessions.map(s => s.customer)).size,
      sessionsPerWorkDay: actualWorkDays ? totalSessions / actualWorkDays : 0,
      ratingCount,
      totalStars,
      avgRating: ratingCount ? totalStars / ratingCount : null,
      fiveStarCount,
      lowStarCount,
      fiveStarRate: rate(fiveStarCount, ratingCount),
      lowStarRate: rate(lowStarCount, ratingCount),
      ratedRate: rate(ratingCount, totalSessions),
      totalSales,
      productSales,
      cardSales,
      serviceSales: totalSales - productSales - cardSales,
      targetedSales,
      targetedIndex,
      salesTarget,
      salesAchievementRate: rate(totalSales, salesTarget),
      salesPerWorkDay: actualWorkDays ? totalSales / actualWorkDays : 0,
      doneSales,
      doneSalesTarget,
      doneSalesAchievementRate: rate(doneSales, doneSalesTarget),
      totalSessionSalary,
      avgSessionSalary: totalSessions ? totalSessionSalary / totalSessions : 0,
      productCommission,
      cardCommission,
      serviceCommission: totalCommission - productCommission - cardCommission,
      totalCommission,
      workDaySalary: P(p => p.workDaySalary),
      monthlyAllowance: P(p => p.monthlyAllowance),
      dailyAllowance: P(p => p.dailyAllowance),
      totalAllowance: P(p => p.totalAllowance),
      kpiBonus: P(p => p.kpiBonus),
      otBonus: P(p => p.otBonus),
      penaltyDeduction: P(p => p.penaltyDeduction),
      netAdjustment: P(p => p.netAdjustment),
      totalSalary: P(p => p.calculatedTotal),
      paidAmount: P(p => p.paidAmount),
      remainingPayable: P(p => p.remainingPayable)
    }
  }
}

// Tổng hợp cả cơ sở (danh sách nhân sự) trong nhiều tháng
export function aggregateBranch(staff, months) {
  const rows = staff.map(emp => {
    const a = aggregateEmployee(emp, months)
    // att: các lượt chấm công trong kỳ (popover chi tiết ở tab Chấm công)
    return { emp, m: a.metrics, att: a.attendance }
  })
  const sum = f => rows.reduce((a, r) => a + f(r.m), 0)
  const rate = (a, b) => (b > 0 ? (a / b) * 100 : 0)
  const totalStaff = rows.length
  const s = {
    totalStaff,
    taskAssigned: sum(m => m.taskAssigned),
    taskDone: sum(m => m.taskDone),
    taskOnTime: sum(m => m.taskOnTime),
    taskLate: sum(m => m.taskLate),
    taskOverdue: sum(m => m.taskOverdue),
    taskOpen: sum(m => m.taskOpen),
    taskOverdueStaff: rows.filter(r => r.m.taskOverdue > 0).length,
    actualWorkDays: sum(m => m.actualWorkDays),
    standardWorkDays: sum(m => m.standardWorkDays),
    checkInDays: sum(m => m.checkInDays),
    totalScheduledHours: sum(m => m.totalScheduledHours),
    otMins: sum(m => m.otMins),
    otHours: sum(m => m.otHours),
    lateInCount: sum(m => m.lateInCount),
    lateInMins: sum(m => m.lateInMins),
    lateInAmount: sum(m => m.lateInAmount),
    earlyOutCount: sum(m => m.earlyOutCount),
    earlyOutMins: sum(m => m.earlyOutMins),
    earlyOutAmount: sum(m => m.earlyOutAmount),
    earlyInCount: sum(m => m.earlyInCount),
    earlyInMins: sum(m => m.earlyInMins),
    earlyInAmount: sum(m => m.earlyInAmount),
    lateOutCount: sum(m => m.lateOutCount),
    lateOutMins: sum(m => m.lateOutMins),
    lateOutAmount: sum(m => m.lateOutAmount),
    lateEarlyMins: sum(m => m.lateEarlyMins),
    allowanceDays: sum(m => m.allowanceDays),
    halfAllowanceDays: sum(m => m.halfAllowanceDays),
    dailyAllowance: sum(m => m.dailyAllowance),
    totalSessions: sum(m => m.totalSessions),
    sessionTarget: sum(m => m.sessionTarget),
    totalIndex: sum(m => m.totalIndex),
    indexTarget: sum(m => m.indexTarget),
    assignedCount: sum(m => m.assignedCount),
    selfPickedCount: sum(m => m.selfPickedCount),
    ratingCount: sum(m => m.ratingCount),
    totalStars: sum(m => m.totalStars),
    fiveStarCount: sum(m => m.fiveStarCount),
    totalSales: sum(m => m.totalSales),
    productSales: sum(m => m.productSales),
    serviceSales: sum(m => m.serviceSales),
    cardSales: sum(m => m.cardSales),
    targetedSales: sum(m => m.targetedSales),
    targetedIndex: sum(m => m.targetedIndex),
    salesTarget: sum(m => m.salesTarget),
    // KPI doanh số: chỉ xét NV có chỉ tiêu tháng > 0
    kpiStaff: rows.filter(r => r.m.salesTarget > 0).length,
    kpiPassedCount: rows.filter(
      r => r.m.salesTarget > 0 && r.m.totalSales >= r.m.salesTarget
    ).length,
    workDaySalary: sum(m => m.workDaySalary),
    totalAllowance: sum(m => m.totalAllowance),
    doneSales: sum(m => m.doneSales),
    doneSalesTarget: sum(m => m.doneSalesTarget),
    totalSessionSalary: sum(m => m.totalSessionSalary),
    totalCommission: sum(m => m.totalCommission),
    productCommission: sum(m => m.productCommission),
    serviceCommission: sum(m => m.serviceCommission),
    cardCommission: sum(m => m.cardCommission),
    kpiBonus: sum(m => m.kpiBonus),
    otBonus: sum(m => m.otBonus),
    penaltyDeduction: sum(m => m.penaltyDeduction),
    totalSalary: sum(m => m.totalSalary),
    paidAmount: sum(m => m.paidAmount),
    remainingPayable: sum(m => m.remainingPayable)
  }
  s.taskDoneRate = rate(s.taskDone, s.taskAssigned)
  s.taskOnTimeRate = rate(s.taskOnTime, s.taskAssigned)
  s.workDayRate = rate(s.actualWorkDays, s.standardWorkDays)
  s.otRate = rate(s.otHours, s.totalScheduledHours)
  s.sessionAchievementRate = rate(s.totalSessions, s.sessionTarget)
  s.avgIndex = s.totalSessions ? s.totalIndex / s.totalSessions : 0
  s.avgRating = s.ratingCount ? s.totalStars / s.ratingCount : null
  s.fiveStarRate = rate(s.fiveStarCount, s.ratingCount)
  // % đạt: tử số chỉ gồm NV có chỉ tiêu (NV không chỉ tiêu vẫn cộng vào tổng)
  s.salesAchievementRate = rate(s.targetedSales, s.salesTarget)
  s.indexAchievementRate = rate(s.targetedIndex, s.indexTarget)
  s.doneSalesAchievementRate = rate(s.doneSales, s.doneSalesTarget)
  s.kpiPassedRate = rate(s.kpiPassedCount, s.kpiStaff)
  s.tourToDoneRatio = rate(s.totalSessionSalary, s.doneSales)
  s.fundTotal = s.totalSalary // demo: không có BHXH công ty
  s.payrollToSalesRatio = rate(s.fundTotal, s.totalSales)
  return { rows, summary: s }
}
