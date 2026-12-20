// Shared between the browser app and the send-treasure Edge Function.
// Pure TypeScript with no runtime-specific imports (works in Deno, Node, Vite).
// The database re-validates everything; these checks give fast feedback and
// stop junk before it reaches Postgres.

export const LIMITS = {
  senderName: 50,
  message: 500,
  clue: 100,
  guess: 50,
  reportDetails: 500,
  displayName: 40,
} as const

export const CHEST_STYLES = ['classic', 'royal', 'midnight'] as const
export type ChestStyle = (typeof CHEST_STYLES)[number]

export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/

// oxlint-disable-next-line no-control-regex -- stripping control characters is the point
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g
// oxlint-disable-next-line no-misleading-character-class -- intentionally matches lone combining marks
const NAME_IGNORABLE = /[\u0640\u064B-\u065F\u0670\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g
const ANY_SPACE = /[\s\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/g

/** Counts user-perceived characters the way Postgres char_length() does (code points). */
export function charLength(value: string): number {
  return Array.from(value).length
}

export function sanitizeSingleLine(value: string): string {
  return value.normalize('NFC').replace(CONTROL_CHARS, '').replace(/[\s\u00A0\u2028\u2029]+/g, ' ').trim()
}

export function sanitizeMultiline(value: string): string {
  return value
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_CHARS, '')
    .replace(/\t/g, ' ')
    .replace(/[ \u00A0]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \u00A0]{2,}/g, ' ')
    .replace(/^[ \n]+|[ \n]+$/g, '')
}

/**
 * Mirror of public.normalize_sender_name() in the database. Used only for
 * client-side validation and the offline demo; the real comparison happens
 * in Postgres. Keep both in sync (tests/db/normalize.test.ts checks parity).
 */
export function normalizeSenderName(value: string): string {
  return value.normalize('NFKC').replace(NAME_IGNORABLE, '').replace(ANY_SPACE, ' ').trim().toLowerCase()
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(value))
}

export type SubmissionField = 'senderName' | 'message' | 'clue' | 'chestStyle' | 'username'

export interface SubmissionInput {
  username: unknown
  senderName: unknown
  message: unknown
  clue?: unknown
  chestStyle?: unknown
}

export interface CleanSubmission {
  username: string
  senderName: string
  message: string
  clue: string | null
  chestStyle: ChestStyle
}

export type ValidationResult =
  | { ok: true; value: CleanSubmission }
  | { ok: false; field: SubmissionField; error: 'required' | 'too_long' | 'invalid' }

export function validateSubmission(input: SubmissionInput): ValidationResult {
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  const username = normalizeUsername(str(input.username))
  if (!USERNAME_PATTERN.test(username)) return { ok: false, field: 'username', error: 'invalid' }

  const senderName = sanitizeSingleLine(str(input.senderName))
  if (!senderName || !normalizeSenderName(senderName)) return { ok: false, field: 'senderName', error: 'required' }
  if (charLength(senderName) > LIMITS.senderName) return { ok: false, field: 'senderName', error: 'too_long' }

  const message = sanitizeMultiline(str(input.message))
  if (!message) return { ok: false, field: 'message', error: 'required' }
  if (charLength(message) > LIMITS.message) return { ok: false, field: 'message', error: 'too_long' }

  const clueRaw = sanitizeSingleLine(str(input.clue))
  if (charLength(clueRaw) > LIMITS.clue) return { ok: false, field: 'clue', error: 'too_long' }

  const style = input.chestStyle === undefined || input.chestStyle === null || input.chestStyle === '' ? 'classic' : input.chestStyle
  if (typeof style !== 'string' || !(CHEST_STYLES as readonly string[]).includes(style)) {
    return { ok: false, field: 'chestStyle', error: 'invalid' }
  }

  return { ok: true, value: { username, senderName, message, clue: clueRaw || null, chestStyle: style as ChestStyle } }
}
