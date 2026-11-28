import { mapSummary, ranked } from '../summaryData'
import { buildDetailTable } from '../ServiceSummary'

jest.mock('react-chartjs-2', () => ({
  Bar: () => null,
  Doughnut: () => null,
  Pie: () => null
}))

it('buildDetailTable: bảng Excel 3 popup, dòng cuối là Tổng', () => {
  const sv = buildDetailTable('service', [
    { id: 1, label: 'Chăm sóc da', count: 3 },
    { id: 2, label: 'Gội đầu', count: 1 }
  ])
  expect(sv[0]).toEqual([
    'STT',
    'ID DỊCH VỤ',
    'TÊN DỊCH VỤ',
    'SỐ LƯỢNG',
    'TỈ LỆ (%)'
  ])
  expect(sv[1]).toEqual([1, 1, 'Chăm sóc da', 3, 75])
  expect(sv[sv.length - 1]).toEqual(['', '', 'TỔNG', 4, 100])

  const nv = buildDetailTable('employee', [
    { label: 'Hà Anh', count: 0.5 },
    { label: 'Thu Trang', count: 0.5 }
  ])
  expect(nv[1]).toEqual([1, 'Hà Anh', 0.5, 50])
  expect(nv[3]).toEqual(['', 'TỔNG', 1, 100])
  // tổng làm tròn: 3 x 0,33 = 0,99 -> 1
  const nv3 = buildDetailTable('employee', [
    { label: 'A', count: 0.33 },
    { label: 'B', count: 0.33 },
    { label: 'C', count: 0.33 }
  ])
  expect(nv3[4]).toEqual(['', 'TỔNG', 1, 100])

  const tg = buildDetailTable('time', [{ label: '08:00 - 09:00', count: 0 }])
  expect(tg[0][2]).toBe('TỔNG SỐ CA')
  expect(tg[2]).toEqual(['', 'TỔNG', 0, 0])
})

it('mapSummary: API Summary -> dữ liệu khối tổng quan', () => {
  const r = mapSummary({
    Total: 10,
    Doing: 3,
    Done: 7,
    Services: [{ ID: 23864, Title: 'Chăm sóc da', Count: 4 }],
    Staffs: [
      { ID: 11674, FullName: 'Hà Anh', Count: 1.5 },
      { ID: 11675, FullName: 'Thu Trang', Count: 0.5 }
    ],
    Hours: [
      { Hour: 9, Count: 2 },
      { Hour: 21, Count: 1 }
    ]
  })
  expect(r).toMatchObject({ total: 10, doing: 3, done: 7 })
  expect(r.services[0]).toEqual({ id: 23864, label: 'Chăm sóc da', count: 4 })
  expect(r.employees.map(e => e.count)).toEqual([1.5, 0.5])
  // 08:00 -> 22:00 (mở rộng vì có ca 21h)
  expect(r.slots[0]).toEqual({ label: '08:00 - 09:00', count: 0 })
  expect(r.slots[1]).toEqual({ label: '09:00 - 10:00', count: 2 })
  expect(r.slots[r.slots.length - 1]).toEqual({
    label: '21:00 - 22:00',
    count: 1
  })
  expect(r.slots).toHaveLength(14)
})

it('mapSummary: API chưa trả Summary -> null (dùng dữ liệu mẫu)', () => {
  expect(mapSummary(undefined)).toBeNull()
  const empty = mapSummary({ Total: 0 })
  expect(empty.slots).toHaveLength(12) // 08:00 - 20:00
  expect(empty.services).toEqual([])
})

it('ranked: xếp giảm dần, % theo tổng', () => {
  const r = ranked([
    { label: 'A', count: 0.5 },
    { label: 'B', count: 1.5 }
  ])
  expect(r.map(x => x.label)).toEqual(['B', 'A'])
  expect(r[0].pct).toBe(75)
})
