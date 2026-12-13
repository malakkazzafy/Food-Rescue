import 'server-only'
import { MockError, mockGet, mockPost } from './mock-store'

/*
 * Single place where the frontend talks to the FastAPI backend.
 *   BACKEND_URL      e.g. http://localhost:8000   (unset -> built-in mock data)
 *   BACKEND_API_KEY  same value as the backend's API_KEY (sent as X-API-Key, never exposed to the browser)
 */
export const BACKEND_URL = process.env.BACKEND_URL?.replace(/\/$/, '')

export interface BackendResult {
  status: number
  data: unknown
}

export async function callBackend(method: 'GET' | 'POST', path: string, search: URLSearchParams, body?: unknown): Promise<BackendResult> {
  if (!BACKEND_URL) {
    try {
      const data = method === 'GET' ? mockGet(path, search) : mockPost(path, (body ?? {}) as Record<string, unknown>)
      return { status: 200, data }
    } catch (e) {
      if (e instanceof MockError) return { status: e.status, data: { detail: e.message } }
      throw e
    }
  }

  const qs = search.toString()
  try {
    const res = await fetch(`${BACKEND_URL}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.BACKEND_API_KEY ? { 'X-API-Key': process.env.BACKEND_API_KEY } : {}),
      },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      cache: 'no-store',
    })
    const text = await res.text()
    let data: unknown = text
    try {
      data = text ? JSON.parse(text) : null
    } catch {}
    return { status: res.status, data }
  } catch (e) {
    return { status: 502, data: { detail: `Backend unreachable at ${BACKEND_URL}: ${(e as Error).message}` } }
  }
}
