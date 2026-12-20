import { validateSubmission, type ChestStyle } from '@shared/text.ts'
import { env } from '../lib/env'
import { BackendNotConfiguredError } from '../lib/supabase'
import { isBackendConfigured } from '../lib/env'
import { AppError, toAppError } from './errors'

export interface SendTreasureInput {
  username: string
  senderName: string
  message: string
  clue: string
  chestStyle: ChestStyle
  captchaToken?: string
  /** Honeypot value; must be empty for real users. */
  website: string
  /** Milliseconds since the form was shown (bot heuristic). */
  elapsedMs: number
}

/**
 * Sends an anonymous treasure through the send-treasure Edge Function.
 * Anonymous visitors cannot insert into the database directly.
 */
export async function sendTreasure(input: SendTreasureInput): Promise<{ recipient: string | null }> {
  if (!isBackendConfigured) throw new BackendNotConfiguredError()
  const check = validateSubmission(input)
  if (!check.ok) throw new AppError(`invalid_${check.field}`)

  let res: Response
  try {
    res = await fetch(`${env.supabaseUrl}/functions/v1/send-treasure`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.supabaseAnonKey,
      },
      body: JSON.stringify({ ...check.value, captchaToken: input.captchaToken, website: input.website, elapsedMs: input.elapsedMs }),
    })
  } catch (err) {
    throw toAppError(err)
  }
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; recipient?: string | null }
  if (!res.ok || !body.ok) throw new AppError(body.error ?? 'generic')
  return { recipient: body.recipient ?? null }
}
