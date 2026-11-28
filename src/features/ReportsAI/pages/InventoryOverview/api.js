import { useEffect, useState } from 'react'
import reportsApi from 'src/api/reports.api'
import { PermissionHelpers } from 'src/helpers/PermissionHelpers'
import { sets } from '../CustomerOverview/query'

/* Kho & Hàng tồn / Tổng quan kho — gọi API /api/v3/r23/ton-kho/<name> (sql/kho-tong-quan/KHO_TQ_*.sql)
   tq-danh-muc {}                         nhóm SP, NCC, phân loại phiếu
   tq-ton-kho  {StockIDs, From, To}       xuất nhập tồn theo mã hàng
   tq-xu-huong {StockIDs, To}             12 tháng
   tq-chung-tu {StockIDs, From, To, Kind} phiếu nhập xuất
   tq-chung-tu-ct {ID}                    chi tiết phiếu
   tq-tieu-hao {StockIDs, From, To}       định mức vs thực tế
   tq-du-bao   {StockIDs}                 NVL cho buổi đã bán chưa làm */

const errText = (e, name) => {
  const s = typeof e === 'string' ? e : e?.message || ''
  if (/khong_ton_tai/i.test(s))
    return `Chưa có API /api/v3/r23/ton-kho/${name} trên server (cần file KHO_TQ_*.sql + R23List.json).`
  return s || 'Không tải được dữ liệu'
}

const cache = new Map()
const TTL = 2 * 60 * 1000

export function fetchInv(name, params, force = false) {
  const key = `${name}|${JSON.stringify(params)}`
  const hit = cache.get(key)
  if (!force && hit && Date.now() - hit.t < TTL) return hit.p
  const p = reportsApi
    .getInventoryOverview(name, params)
    .then(({ data: res }) => {
      if (res?.isRight) {
        PermissionHelpers.ErrorAccess(res.error)
        throw new Error('Bạn không có quyền xem báo cáo này.')
      }
      if (res?.error) throw new Error(errText(res.error, name))
      PermissionHelpers.HideErrorAccess()
      return sets(res)
    })
    .catch(err => {
      cache.delete(key)
      throw new Error(errText(err?.response?.data?.error || err, name))
    })
  cache.set(key, { p, t: Date.now() })
  return p
}

/** Nạp 1 API theo tham số; giữ dữ liệu cũ trong lúc tải lại */
export function useInv(name, params, tick = 0) {
  const want = params ? `${JSON.stringify(params)}#${tick}` : ''
  const [st, setSt] = useState({ key: '', data: null, error: '' })
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!params) return undefined
    let off = false
    setLoading(true)
    fetchInv(name, params, tick > 0)
      .then(data => !off && setSt({ key: want, data, error: '' }))
      .catch(err => {
        console.log(err)
        !off && setSt(s => ({ ...s, key: want, error: err.message }))
      })
      .finally(() => !off && setLoading(false))
    return () => {
      off = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want])
  return { ...st, loading, fresh: st.key === want }
}
