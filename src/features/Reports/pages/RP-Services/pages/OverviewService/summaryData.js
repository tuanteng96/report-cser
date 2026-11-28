// Dữ liệu khối tổng quan "Dịch vụ thực hiện" (giao diện theo file HTML tĩnh).
// CHƯA có API: dùng SUMMARY_MOCK. Khi có API chỉ cần map về đúng cấu trúc dưới đây
// rồi truyền vào <ServiceSummary data={...} />.
//
// {
//   total: số dịch vụ, doing: đang thực hiện, done: hoàn thành,
//   services:  [{ id, label, count }],   // tỉ lệ dịch vụ
//   employees: [{ label, count }],       // theo nhân viên (1 buổi nhiều NV -> đếm cho từng NV)
//   slots:     [{ label: '08:00 - 09:00', count }] // theo khung giờ
// }

export const PALETTE = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#a855f7',
  '#ec4899',
  '#84cc16',
  '#64748b'
]

export const SUMMARY_MOCK = {
  total: 10,
  doing: 3,
  done: 7,
  services: [
    { id: 23840, label: 'Gội đầu dưỡng sinh', count: 15 },
    { id: 23846, label: 'Chăm sóc da', count: 12 },
    { id: 23851, label: 'Massage cổ vai gáy', count: 8 },
    { id: 23857, label: 'Trị thâm mụn', count: 5 },
    { id: 23860, label: 'Triệt lông toàn thân', count: 4 },
    { id: 23866, label: 'Làm trắng', count: 3 },
    { id: 23872, label: 'Massage chân', count: 2 }
  ],
  employees: [
    { label: 'Nguyễn Văn A', count: 10 },
    { label: 'Trần Thị B', count: 8 },
    { label: 'Lê Văn C', count: 6 },
    { label: 'Phạm Thị D', count: 5 },
    { label: 'Hoàng Văn E', count: 4 },
    { label: 'Vũ Thị F', count: 2 }
  ],
  slots: [
    ['08:00 - 09:00', 2],
    ['09:00 - 10:00', 4],
    ['10:00 - 11:00', 3],
    ['11:00 - 12:00', 1],
    ['12:00 - 13:00', 0],
    ['13:00 - 14:00', 2],
    ['14:00 - 15:00', 5],
    ['15:00 - 16:00', 3],
    ['16:00 - 17:00', 4],
    ['17:00 - 18:00', 6],
    ['18:00 - 19:00', 2],
    ['19:00 - 20:00', 1]
  ].map(([label, count]) => ({ label, count }))
}

const num = v => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

export const sumCount = list =>
  (list || []).reduce((s, x) => s + num(x.count), 0)

/** Xếp giảm dần, gắn màu cố định theo thứ tự, % theo tổng tất cả (không chỉ top) */
export const ranked = list => {
  const total = sumCount(list)
  return (list || [])
    .map((x, i) => ({ ...x, count: num(x.count), _i: i }))
    .sort((a, b) => b.count - a.count || a._i - b._i)
    .map((x, i) => ({
      ...x,
      color: PALETTE[i % PALETTE.length],
      pct: total ? (x.count / total) * 100 : 0
    }))
}

const pad = h => String(h).padStart(2, '0')

/**
 * API (result.Summary, chế độ Nhanh ShowsX "2") -> dữ liệu khối tổng quan.
 * { Total, Doing, Done, Services:[{ID,Title,Count}], Staffs:[{ID,FullName,Count}], Hours:[{Hour,Count}] }
 * Khung giờ: luôn hiện 08:00–20:00, mở rộng nếu có ca ngoài khoảng đó. null nếu API chưa trả Summary.
 */
export const mapSummary = s => {
  if (!s || typeof s !== 'object') return null
  const hours = (s.Hours || []).filter(h => Number.isInteger(Number(h.Hour)))
  const byHour = new Map(hours.map(h => [Number(h.Hour), num(h.Count)]))
  const hs = hours.map(h => Number(h.Hour))
  const from = Math.min(8, ...hs)
  const to = Math.max(19, ...hs)
  const slots = []
  for (let h = from; h <= to; h++)
    slots.push({
      label: `${pad(h)}:00 - ${pad(h + 1)}:00`,
      count: byHour.get(h) || 0
    })
  return {
    total: num(s.Total),
    doing: num(s.Doing),
    done: num(s.Done),
    services: (s.Services || []).map(x => ({
      id: x.ID,
      label: x.Title || '–',
      count: num(x.Count)
    })),
    employees: (s.Staffs || []).map(x => ({
      id: x.ID,
      label: x.FullName || `#${x.ID}`,
      count: num(x.Count)
    })),
    slots
  }
}

export const fmtPct = (v, d = 1) =>
  `${Number(v || 0).toLocaleString('vi-VN', {
    minimumFractionDigits: d,
    maximumFractionDigits: d
  })}%`
