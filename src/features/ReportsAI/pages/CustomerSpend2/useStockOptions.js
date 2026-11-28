import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import { useLocation } from 'react-router-dom'
import { getPermissionPath } from 'src/helpers/PermissionPathAlias'

/* Cơ sở được xem theo quyền báo cáo của trang (cùng quy tắc FilterToggle / FilterListAdvanced):
   - quyền mọi cơ sở -> isAllStock = true, có option "Tất cả cơ sở"
   - quyền giới hạn  -> chỉ các cơ sở được cấp, không có "Tất cả cơ sở"
   Trả về { stocks: [{value,label}], isAllStock, visibleIds } */
export default function useStockOptions() {
  const { Stocks, PermissionReport, rightTree } = useSelector(({ auth }) => ({
    Stocks: auth.Info?.Stocks || [],
    PermissionReport: auth.Info?.rightsSum?.report,
    rightTree: auth?.Info?.rightTree
  }))
  const { pathname: locationPathname } = useLocation()
  const pathname = getPermissionPath(locationPathname)

  return useMemo(() => {
    const all = Stocks.filter(x => x.ID !== 778).map(x => ({
      value: x.ID,
      label: x.Title || x.label
    }))
    const result = (list, isAllStock) => ({
      stocks: list,
      isAllStock,
      visibleIds: list.map(x => x.value)
    })
    const byIds = str => {
      const allow = String(str).split(',').map(Number).filter(Boolean)
      return all.filter(x => allow.includes(x.value))
    }
    const matchItem = item =>
      item &&
      (item.url === pathname ||
        (Array.isArray(item.paths) && item.paths.includes(pathname)))

    if (window.isApp) {
      const groups = rightTree?.groups || []
      for (const p of groups) {
        if (p.group !== 'Báo cáo') continue
        for (const r of p.rights || []) {
          if (r?.name !== 'report') continue
          if (r.IsAllStock) return result(all, true)
          for (const g of r?.reports?.groups || []) {
            for (const i of g.items || []) {
              if (!matchItem(i.jdata)) continue
              if (!i.stocks) return result(all, true)
              const list = byIds(i.stocks)
              return result(list, list.length > 0 && list.length === all.length)
            }
          }
        }
      }
      return result([], false)
    }

    if (!PermissionReport?.hasRight) return result(all, false)
    if (!PermissionReport?.jdata) return result(all, true)
    const items = []
    for (const g of PermissionReport.jdata.groups || [])
      for (const i of g.items || []) items.push(i)
    const item = items.find(matchItem)
    if (!item) return result([], false)
    if (!item.stocks) return result(all, true)
    return result(byIds(item.stocks), false)
  }, [Stocks, PermissionReport, rightTree, pathname])
}
