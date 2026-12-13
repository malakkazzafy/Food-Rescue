'use client'

import { useLogs } from '@/lib/api'
import type { WorkflowLog } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FoodIcon, type FoodIconName } from '../food-icon'
import { Skeleton } from '../kit'

const WFS: { key: string; title: string; icon: FoodIconName }[] = [
  { key: 'WF1', title: 'Prediction', icon: 'egg' },
  { key: 'WF2', title: 'Morning notice', icon: 'bag' },
  { key: 'WF3', title: 'Actual surplus', icon: 'pot' },
  { key: 'WF4', title: 'Matching', icon: 'cherries' },
  { key: 'WF5', title: 'Confirm & pickup', icon: 'box' },
  { key: 'WF6', title: 'Reporting', icon: 'watermelon' },
]

const DOT: Record<WorkflowLog['status'], string> = { success: 'bg-primary', warning: 'bg-accent', failed: 'bg-destructive' }
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function WorkflowMonitor() {
  const { data: logs } = useLogs(30)
  if (!logs) return <Skeleton className="h-64" />

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WFS.map((w) => {
          const last = logs.find((l) => l.workflow.toUpperCase().startsWith(w.key))
          return (
            <li key={w.key} className="group flex items-center gap-3 rounded-2xl bg-muted px-3 py-3">
              <FoodIcon name={w.icon} size={40} />
              <div className="flex min-w-0 flex-col">
                <span className="font-display text-sm font-semibold">
                  {w.key} · {w.title}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                  <span className={cn('size-2 rounded-full', last ? DOT[last.status] : 'bg-border')} aria-hidden />
                  {last ? `${last.status} · ${time(last.created_at)}` : 'no runs yet'}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
      <ol className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1" aria-label="Recent workflow executions">
        {logs.map((l) => (
          <li key={l.id} className="flex items-start gap-3 rounded-2xl border-2 border-border px-3 py-2 text-sm">
            <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', DOT[l.status])} aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-bold">
                {l.workflow} <span className="font-semibold text-muted-foreground">· {l.status}</span>
              </span>
              {l.message && <span className="text-muted-foreground">{l.message}</span>}
            </div>
            <time className="shrink-0 text-xs font-bold text-muted-foreground" dateTime={l.created_at}>
              {time(l.created_at)}
            </time>
          </li>
        ))}
      </ol>
    </div>
  )
}
