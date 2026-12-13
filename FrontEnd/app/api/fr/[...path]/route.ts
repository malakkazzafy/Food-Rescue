import { NextResponse, type NextRequest } from 'next/server'
import { callBackend } from '@/lib/backend'

type Ctx = { params: Promise<{ path: string[] }> }

const ALLOWED_POST = [/^\/sales\/actual$/, /^\/matching\/run$/, /^\/donations\/\d+\/(respond|pickup|reoffer)$/, /^\/charities\/[A-Z_0-9]+\/availability$/]

export async function GET(req: NextRequest, { params }: Ctx) {
  const { path } = await params
  const { status, data } = await callBackend('GET', `/${path.join('/')}`, req.nextUrl.searchParams)
  return NextResponse.json(data, { status })
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { path } = await params
  const target = `/${path.join('/')}`
  if (!ALLOWED_POST.some((r) => r.test(target))) return NextResponse.json({ detail: 'not allowed' }, { status: 403 })
  let body: unknown = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ detail: 'invalid JSON body' }, { status: 400 })
  }
  const { status, data } = await callBackend('POST', target, req.nextUrl.searchParams, body)
  return NextResponse.json(data, { status })
}
