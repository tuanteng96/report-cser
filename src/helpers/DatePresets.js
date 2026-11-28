import moment from 'moment'

// Kỳ báo cáo nhanh cho bộ lọc (trường DatePreset). CUSTOM = tự nhập ngày bắt đầu - kết thúc.
export const DATE_PRESETS = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'YESTERDAY', label: 'Hôm qua' },
  { value: '7D', label: '7 ngày qua' },
  { value: 'THIS_MONTH', label: 'Tháng này' },
  { value: 'LAST_MONTH', label: 'Tháng trước' },
  { value: 'THIS_QUARTER', label: 'Quý này' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
  { value: 'CUSTOM', label: 'Tùy chọn ngày' }
]

/** Khoảng ngày [DateStart, DateEnd] (Date) của một kỳ; null nếu CUSTOM / không rõ. */
export const rangeOfPreset = (preset, now = new Date()) => {
  const d = moment(now).startOf('day')
  switch (preset) {
    case 'TODAY':
      return [d.toDate(), d.toDate()]
    case 'YESTERDAY': {
      const y = d.clone().subtract(1, 'day').toDate()
      return [y, y]
    }
    case 'THIS_WEEK':
      return [d.clone().startOf('isoWeek').toDate(), d.toDate()]
    case '7D':
      return [d.clone().subtract(6, 'day').toDate(), d.toDate()]
    case 'THIS_MONTH':
      return [d.clone().startOf('month').toDate(), d.toDate()]
    case 'LAST_MONTH': {
      const m = d.clone().subtract(1, 'month')
      return [
        m.clone().startOf('month').toDate(),
        m.clone().endOf('month').startOf('day').toDate()
      ]
    }
    case 'THIS_QUARTER':
      return [d.clone().startOf('quarter').toDate(), d.toDate()]
    case 'THIS_YEAR':
      return [d.clone().startOf('year').toDate(), d.toDate()]
    // 3 / 6 tháng gần nhất: từ đầu tháng (gồm tháng này) đến hôm nay
    case 'LAST_3_MONTHS':
      return [
        d.clone().subtract(2, 'month').startOf('month').toDate(),
        d.toDate()
      ]
    case 'LAST_6_MONTHS':
      return [
        d.clone().subtract(5, 'month').startOf('month').toDate(),
        d.toDate()
      ]
    default:
      return null
  }
}

export const presetLabel = value =>
  DATE_PRESETS.find(p => p.value === value)?.label || ''
