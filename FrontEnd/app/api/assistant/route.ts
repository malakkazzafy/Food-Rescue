import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, toUIMessageStream, tool, type UIMessage } from 'ai'
import { google } from '@ai-sdk/google'
import { z } from 'zod'
import { callBackend } from '@/lib/backend'
import { shiftDays, todayISO } from '@/lib/date'

export const maxDuration = 30

const MODEL = google('gemini-3.5-flash-lite')

const ROLE_HINT: Record<string, string> = {
  restaurant: 'The user is a restaurant manager. Focus on their surplus, submissions and donation status.',
  charity: 'The user works for a charity. Focus on offers, quantities, pickup windows and eligibility.',
  admin: 'The user is a system administrator. Focus on totals, prediction accuracy, matching and workflow health.',
}

async function get(path: string, params: Record<string, string>) {
  const { status, data } = await callBackend('GET', path, new URLSearchParams(params))
  if (status >= 400) return { error: `Backend returned ${status}`, detail: data }
  return data
}

export async function POST(req: Request) {
  const { messages, role }: { messages: UIMessage[]; role?: string } = await req.json()
  const date = todayISO()
  const context = await get('/assistant/context', { date })

  const result = streamText({
    model: MODEL,
    instructions: [
      'You are Mandy, the cheerful tangerine assistant of Food Rescue AI, a platform that predicts restaurant food surplus in Cairo and redistributes it to charities.',
      'Answer ONLY from the system records below or from tool results. If the data does not contain the answer, say so plainly and suggest where in the dashboard to look. Never invent numbers.',
      'Food safety guardrail: never invent safety deadlines or override eligibility. Ineligible food cannot be offered; explain the recorded reason instead.',
      'Privacy: do not reveal emails, phone numbers or Telegram IDs.',
      'Style: warm, short and clear. Use plain text with short bullet lists when listing items. A light food pun is welcome at most once per answer.',
      ROLE_HINT[role ?? ''] ?? '',
      `Today is ${date}. System records for today (JSON):`,
      JSON.stringify(context),
    ].join('\n'),
    messages: await convertToModelMessages(messages),
    stopWhen: isStepCount(4),
    tools: {
      getReport: tool({
        description: 'Get the impact report (surplus, donated, wasted, donation rate, workflow runs) for the last N days ending today.',
        inputSchema: z.object({ days: z.number().int().min(1).max(92).describe('Number of days to include, e.g. 7 for this week') }),
        execute: async ({ days }) => get('/reports/summary', { date_from: shiftDays(date, -(days - 1)), date_to: date }),
      }),
      getPredictionAccuracy: tool({
        description: 'Get prediction accuracy (MAE of surplus, flagged items, predicted vs actual totals) for the last N days.',
        inputSchema: z.object({ days: z.number().int().min(1).max(92) }),
        execute: async ({ days }) => get('/reports/prediction-accuracy', { date_from: shiftDays(date, -(days - 1)), date_to: date }),
      }),
    },
  })

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })
}
