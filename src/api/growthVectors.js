// Hardcoded base URL and token for development only.
// WARNING: Avoid committing secrets in source control.
const DEFAULT_BASE = 'https://api.growthvectors.io/'
const TOKEN = 'Bearer 1TvZxWBalwB0FMDYh4iiVroJsgCrxj'

export async function fetchShelfStats({ shelfId, start, end, rollupType = 'page_1', group, signal } = {}) {
  if (!shelfId) throw new Error('shelfId is required')
  const base = (DEFAULT_BASE || '').replace(/\/+$/, '') // remove trailing slashes
  const prefix = base ? `${base}/api` : '/api'
  const params = new URLSearchParams({
    rollup_type: String(rollupType),
    start: String(start),
    end: String(end),
  })
  if (group) params.set('group', String(group))
  const url = `${prefix}/shelf_stats/${shelfId}/?${params.toString()}`

  const headers = { 'Accept': 'application/json' }
  if (TOKEN) headers['Authorization'] = TOKEN

  const res = await fetch(url, { headers, method: 'GET', signal, mode: 'cors' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const err = new Error(`Request failed: ${res.status} ${res.statusText}`)
    err.status = res.status
    err.body = text
    throw err
  }
  return res.json()
}

export async function fetchSQPRQuery({ grouping, marketplace = 'USA', startDate, endDate, startDatePrevious, endDatePrevious, orgId, limit, cursor, ordering, signal } = {}) {
  const base = (DEFAULT_BASE || '').replace(/\/+$/, '')
  const prefix = base ? `${base}/api/v4/query/` : '/api/v4/query/'
  const params = new URLSearchParams({ table: 'sqpr', marketplace: String(marketplace) })
  if (grouping && (Array.isArray(grouping) ? grouping.length : String(grouping).length)) {
    const groupingStr = Array.isArray(grouping) ? grouping.join(',') : String(grouping)
    params.set('grouping', groupingStr)
  }
  if (startDate) params.set('start_date', String(startDate))
  if (endDate) params.set('end_date', String(endDate))
  if (startDatePrevious) params.set('start_date_previous', String(startDatePrevious))
  if (endDatePrevious) params.set('end_date_previous', String(endDatePrevious))
  if (orgId) params.set('org_id', String(orgId))
  if (limit != null) params.set('limit', String(limit))
  if (cursor != null) params.set('cursor', String(cursor))
  if (ordering) params.set('ordering', String(ordering))
  const url = `${prefix}?${params.toString()}`

  const headers = { 'Accept': 'application/json' }
  if (TOKEN) headers['Authorization'] = TOKEN
  const res = await fetch(url, { headers, method: 'GET', signal, mode: 'cors' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const err = new Error(`Request failed: ${res.status} ${res.statusText}`)
    err.status = res.status
    err.body = text
    throw err
  }
  return res.json()
}

export async function fetchProductQuery({ grouping = 'product_id', marketplace = 'USA', startDate, endDate, startDatePrevious, endDatePrevious, limit, cursor, ordering, signal } = {}) {
  const base = (DEFAULT_BASE || '').replace(/\/+$/, '')
  const prefix = base ? `${base}/api/v4/query/` : '/api/v4/query/'
  const params = new URLSearchParams({ table: 'product', marketplace: String(marketplace) })
  if (grouping) params.set('grouping', Array.isArray(grouping) ? grouping.join(',') : String(grouping))
  if (startDate) params.set('start_date', String(startDate))
  if (endDate) params.set('end_date', String(endDate))
  if (startDatePrevious) params.set('start_date_previous', String(startDatePrevious))
  if (endDatePrevious) params.set('end_date_previous', String(endDatePrevious))
  if (limit != null) params.set('limit', String(limit))
  if (cursor != null) params.set('cursor', String(cursor))
  if (ordering) params.set('ordering', String(ordering))
  const url = `${prefix}?${params.toString()}`

  const headers = { 'Accept': 'application/json' }
  if (TOKEN) headers['Authorization'] = TOKEN
  const res = await fetch(url, { headers, method: 'GET', signal, mode: 'cors' })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    const err = new Error(`Request failed: ${res.status} ${res.statusText}`)
    err.status = res.status
    err.body = text
    throw err
  }
  return res.json()
}
