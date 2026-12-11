'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useDonations, useSurplusSummary } from '@/lib/api'
import { todayISO } from '@/lib/date'
import { cn } from '@/lib/utils'
import { ChatPanel } from './chat-panel'

const SIZE = 88
const EDGE = 16

function useReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/*
 * Mandy: a tangerine that wanders along the bottom of the screen, hops while walking,
 * pops up tips from live data, and opens the AI chat when clicked.
 */
export function FruitAssistant() {
  const id = useId().replace(/:/g, '')
  const pathname = usePathname()
  const role = pathname.startsWith('/restaurant') ? 'restaurant' : pathname.startsWith('/charity') ? 'charity' : pathname.startsWith('/admin') ? 'admin' : 'guest'
  const reduced = useReducedMotion()

  const [open, setOpen] = useState(false)
  const [right, setRight] = useState(EDGE)
  const [walkMs, setWalkMs] = useState(0)
  const [facingLeft, setFacingLeft] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [wiggleKey, setWiggleKey] = useState(0)
  const [tip, setTip] = useState<string | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const rightRef = useRef(EDGE)

  const { messages, sendMessage, status, error, stop, setMessages } = useChat({
    transport: useMemo(() => new DefaultChatTransport({ api: '/api/assistant' }), []),
  })

  const { data: summary } = useSurplusSummary()
  const { data: offers } = useDonations({ date: todayISO(), status: 'offered' })

  const tips = useMemo(() => {
    const total = summary?.reduce((n, r) => n + r.total_expected_surplus, 0)
    const top = summary?.[0]
    return [
      'Hi! I’m Mandy. Tap me to ask about today’s food.',
      total ? `Psst… about ${total} meals might need a new home today.` : null,
      top ? `${top.name} has the juiciest surplus today: ${top.total_expected_surplus} meals.` : null,
      offers?.length ? `${offers.length} donation offers are waiting for a charity’s answer.` : null,
      'Ask me why a charity was matched. I read the real records!',
    ].filter(Boolean) as string[]
  }, [summary, offers])

  // Wander along the bottom-right track of the viewport.
  useEffect(() => {
    if (reduced || open || hovered) return
    let t: ReturnType<typeof setTimeout>
    const step = () => {
      const vw = window.innerWidth
      const track = Math.max(0, Math.min(vw * (vw < 640 ? 0.55 : 0.42), vw - SIZE - EDGE * 2))
      const target = EDGE + Math.round(Math.random() * track)
      const distance = Math.abs(target - rightRef.current)
      const ms = Math.max(700, Math.round((distance / 70) * 1000))
      setFacingLeft(target > rightRef.current)
      setWalkMs(ms)
      setRight(target)
      rightRef.current = target
      t = setTimeout(() => {
        setWalkMs(0)
        t = setTimeout(step, 2500 + Math.random() * 3500)
      }, ms)
    }
    t = setTimeout(step, 1800)
    return () => clearTimeout(t)
  }, [reduced, open, hovered])

  // Rotate speech-bubble tips while closed.
  useEffect(() => {
    if (open) {
      setTip(null)
      return
    }
    let i = 0
    let hide: ReturnType<typeof setTimeout>
    const show = () => {
      setTip(tips[i % tips.length])
      i++
      hide = setTimeout(() => setTip(null), 5200)
    }
    const first = setTimeout(show, 2600)
    const loop = setInterval(show, 14000)
    return () => {
      clearTimeout(first)
      clearTimeout(hide)
      clearInterval(loop)
    }
  }, [open, tips])

  const toggle = useCallback(() => {
    setWiggleKey((k) => k + 1)
    setOpen((o) => {
      const next = !o
      if (next) {
        setWalkMs(450)
        setRight(EDGE)
        rightRef.current = EDGE
        setFacingLeft(true)
        setTimeout(() => setWalkMs(0), 450)
        setTimeout(() => inputRef.current?.focus(), 350)
      }
      return next
    })
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const walking = walkMs > 0

  return (
    <>
      {open && (
        <ChatPanel
          id={id}
          messages={messages}
          status={status}
          error={error}
          inputRef={inputRef}
          onSend={(text) => sendMessage({ text }, { body: { role } })}
          onStop={stop}
          onReset={() => setMessages([])}
          onClose={() => {
            setOpen(false)
            buttonRef.current?.focus()
          }}
        />
      )}

      <div
        className="fixed bottom-3 z-50 flex flex-col items-center"
        style={{ right, width: SIZE, transition: `right ${walkMs}ms linear` }}
      >
        {tip && !open && (
          <button
            type="button"
            onClick={toggle}
            className="absolute bottom-full right-0 mb-1 w-56 animate-pop-in rounded-3xl rounded-br-md border-2 border-border bg-card px-4 py-3 text-left text-sm font-semibold leading-snug text-card-foreground shadow-[0_5px_0_0_var(--border)]"
          >
            {tip}
          </button>
        )}

        <button
          ref={buttonRef}
          type="button"
          onClick={toggle}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-label={open ? 'Close Mandy, the Food Rescue AI assistant' : 'Open Mandy, the Food Rescue AI assistant'}
          className="relative rounded-full focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ring"
          style={{ width: SIZE, height: SIZE }}
        >
          <span className={cn('block size-full', walking ? 'animate-hop' : 'animate-bob')}>
            <span key={wiggleKey} className={cn('block size-full', wiggleKey > 0 && 'animate-wiggle')}>
              <Image
                src="/food/mascot.png"
                alt=""
                width={SIZE}
                height={SIZE}
                priority
                draggable={false}
                className="size-full select-none object-contain drop-shadow-[0_6px_8px_rgba(30,60,40,0.25)] transition-transform duration-300"
                style={{ transform: `scaleX(${facingLeft ? 1 : -1}) ${hovered && !walking ? 'scale(1.08)' : ''}` }}
              />
            </span>
          </span>
          {open && (
            <span className="absolute -right-1 -top-1 grid size-7 animate-pop-in place-items-center rounded-full border-2 border-card bg-foreground text-card" aria-hidden>
              <X className="size-4" strokeWidth={3} />
            </span>
          )}
          {!open && messages.length === 0 && (
            <span className="absolute -left-1 top-1 rounded-full border-2 border-card bg-primary px-2 py-0.5 font-display text-xs font-semibold text-primary-foreground" aria-hidden>
              AI
            </span>
          )}
        </button>
        <span aria-hidden className="-mt-2 h-2.5 w-14 animate-shadow-pulse rounded-[50%] bg-foreground/25 blur-[2px]" />
      </div>
    </>
  )
}
