'use client'

import type { UIMessage } from 'ai'
import { ArrowUp, RotateCcw, Square, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { cn } from '@/lib/utils'
import { FoodIcon, type FoodIconName } from '../food-icon'
import { RichText } from './rich-text'

const SUGGESTIONS: { icon: FoodIconName; text: string }[] = [
  { icon: 'egg', text: 'How much surplus is expected today?' },
  { icon: 'pot', text: 'Which restaurants have the highest expected surplus?' },
  { icon: 'bag', text: "Which charities can accept today's available food?" },
  { icon: 'watermelon', text: 'How many meals were donated this week?' },
  { icon: 'cherries', text: 'Why was this charity selected?' },
]

const TOOL_LABEL: Record<string, string> = {
  'tool-getReport': 'Checked the impact report',
  'tool-getPredictionAccuracy': 'Checked prediction accuracy',
}

interface ChatPanelProps {
  id: string
  messages: UIMessage[]
  status: 'submitted' | 'streaming' | 'ready' | 'error'
  error?: Error
  onSend: (text: string) => void
  onStop: () => void
  onReset: () => void
  onClose: () => void
  inputRef: RefObject<HTMLTextAreaElement | null>
}

export function ChatPanel({ id, messages, status, error, onSend, onStop, onReset, onClose, inputRef }: ChatPanelProps) {
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const busy = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, status])

  const send = (text: string) => {
    const t = text.trim()
    if (!t || busy) return
    onSend(t)
    setInput('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return
      e.preventDefault()
      send(input)
    }
  }

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-title`}
      className="fixed bottom-28 right-4 z-50 flex h-[min(600px,calc(100dvh-9rem))] w-[min(400px,calc(100vw-2rem))] origin-bottom-right animate-pop-in flex-col overflow-hidden rounded-[2rem] border-2 border-border bg-card shadow-[0_8px_0_0_var(--border),0_24px_60px_-20px_rgba(30,60,40,0.35)]"
    >
      <header className="relative flex items-center gap-3 bg-accent px-4 py-3 text-accent-foreground">
        <div className="grid size-12 place-items-center rounded-2xl bg-card">
          <FoodIcon name="mascot" size={40} motion="bob" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={`${id}-title`} className="font-display text-lg font-semibold leading-tight">
            Mandy
          </h2>
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <span className={cn('size-2 rounded-full bg-primary', busy && 'animate-pulse')} aria-hidden />
            {busy ? 'Peeling through the records…' : 'Reads live Food Rescue records'}
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="grid size-9 place-items-center rounded-xl bg-card/70 transition-colors hover:bg-card"
            aria-label="Start a new conversation"
          >
            <RotateCcw className="size-4" />
          </button>
        )}
        <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-xl bg-card/70 transition-colors hover:bg-card" aria-label="Close assistant">
          <X className="size-5" />
        </button>
      </header>

      <div ref={scrollRef} className="dot-grid flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-end gap-2">
              <Bubble from="assistant">
                <p className="font-display text-base font-semibold">{'Hi, I’m Mandy!'}</p>
                <p>I answer from the real system records: surplus, charities, donations and reports. Pick a question or ask your own.</p>
              </Bubble>
            </div>
            <ul className="flex flex-col gap-2" aria-label="Suggested questions">
              {SUGGESTIONS.map((s, i) => (
                <li key={s.text} className="animate-rise" style={{ animationDelay: `${120 + i * 70}ms` }}>
                  <button
                    type="button"
                    onClick={() => send(s.text)}
                    className="group flex w-full items-center gap-3 rounded-2xl border-2 border-border bg-card px-3 py-2 text-left text-sm font-semibold transition-colors hover:border-accent hover:bg-peel-soft"
                  >
                    <FoodIcon name={s.icon} size={30} />
                    {s.text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={cn('flex items-end gap-2', m.role === 'user' && 'justify-end')}>
              {m.role === 'assistant' && <FoodIcon name="mascot" size={28} className="mb-1 shrink-0" />}
              <Bubble from={m.role === 'user' ? 'user' : 'assistant'}>
                {m.parts.map((part, i) => {
                  if (part.type === 'text') return m.role === 'user' ? <p key={i}>{part.text}</p> : <RichText key={i} text={part.text} />
                  if (part.type in TOOL_LABEL)
                    return (
                      <span key={i} className="inline-flex w-fit items-center gap-1.5 rounded-full bg-leaf-soft px-2.5 py-1 text-xs font-bold text-secondary-foreground">
                        <FoodIcon name="broccoli" size={16} motion="none" />
                        {TOOL_LABEL[part.type]}
                      </span>
                    )
                  return null
                })}
              </Bubble>
            </div>
          ))
        )}

        {status === 'submitted' && (
          <div className="flex items-end gap-2">
            <FoodIcon name="mascot" size={28} className="mb-1 shrink-0 animate-hop" />
            <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-md border-2 border-border bg-card px-4 py-3" aria-label="Mandy is typing">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 animate-typing rounded-full bg-accent" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-2xl border-2 border-destructive/30 bg-card px-3 py-2 text-sm font-semibold text-destructive">
            {'Oops, I dropped my peel. '}
            {error.message || 'The assistant could not answer right now.'}
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="flex items-end gap-2 border-t-2 border-border bg-card p-3"
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          Ask Mandy a question
        </label>
        <textarea
          ref={inputRef}
          id={`${id}-input`}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask about surplus, charities, reports…"
          className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border-2 border-input bg-background px-3 py-2.5 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus:border-primary"
        />
        {busy ? (
          <button type="button" onClick={onStop} className="candy-btn size-11 shrink-0 bg-foreground p-0 text-card" aria-label="Stop answering">
            <Square className="size-4 fill-current" />
          </button>
        ) : (
          <button type="submit" disabled={!input.trim()} className="candy-btn size-11 shrink-0 bg-primary p-0 text-primary-foreground disabled:opacity-50" aria-label="Send question">
            <ArrowUp className="size-5" strokeWidth={2.75} />
          </button>
        )}
      </form>
    </div>
  )
}

function Bubble({ from, children }: { from: 'user' | 'assistant'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex max-w-[85%] flex-col gap-2 rounded-3xl px-4 py-3 text-sm leading-relaxed',
        from === 'user' ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border-2 border-border bg-card text-card-foreground',
      )}
    >
      {children}
    </div>
  )
}
