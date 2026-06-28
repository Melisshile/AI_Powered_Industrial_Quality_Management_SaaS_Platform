import { useEffect, useState } from 'react'
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore'
import { db } from '../services/firebase'

function sortTimestampDesc(a, b, field) {
  const toMs = (val) => {
    if (!val) return 0
    if (typeof val === 'object' && typeof val.seconds === 'number') {
      return val.seconds * 1000
    }
    if (val instanceof Date) return val.getTime()
    return 0
  }
  return toMs(b[field]) - toMs(a[field])
}

/**
 * Realtime listener for a collection scoped by company, optional extra filters.
 * Pass companyId=null for unscoped queries (e.g. super admin — use with care).
 */
export function useCompanyCollection(
  collectionName,
  companyId,
  {
    orderByField = 'createdAt',
    max = 100,
    operatorId = null,
    enabled = true,
  } = {},
) {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return undefined
    }
    setLoading(true)
    setError(null)

    const col = collection(db, collectionName)
    const constraints = []
    if (companyId !== null && companyId !== undefined) {
      constraints.push(where('companyId', '==', companyId))
    }
    if (operatorId) {
      constraints.push(where('operatorId', '==', operatorId))
    }

    // operatorId + orderBy(createdAt) needs a composite index — sort in memory instead
    const sortInMemory = Boolean(operatorId)
    if (!sortInMemory) {
      constraints.push(orderBy(orderByField, 'desc'))
    }
    constraints.push(limit(max))

    const q = query(col, ...constraints)

    const unsub = onSnapshot(
      q,
      (snap) => {
        let rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        if (sortInMemory) {
          rows = rows.sort((a, b) => sortTimestampDesc(a, b, orderByField))
        }
        setData(rows)
        setLoading(false)
        setError(null)
      },
      (err) => {
        setError(err)
        setData([])
        setLoading(false)
      },
    )
    return unsub
  }, [collectionName, companyId, orderByField, max, enabled, operatorId])

  return { data, loading, error }
}
