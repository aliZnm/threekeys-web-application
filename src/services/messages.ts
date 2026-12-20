import { requireSupabase } from '../lib/supabase'
import type { GuessResult, ReportReason, RoomFilter, TreasureMessage, TreasureSummary } from '../types'
import { toAppError } from './errors'

export const PAGE_SIZE = 12

const STATUS_FOR_FILTER: Record<RoomFilter, string | null> = {
  all: null,
  unopened: 'unopened',
  unsolved: 'opened',
  solved: 'solved',
}

export async function listTreasures(filter: RoomFilter, page: number): Promise<{ items: TreasureSummary[]; hasMore: boolean }> {
  let query = requireSupabase()
    .from('messages')
    .select('id, chest_style, attempts_remaining, status, created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE) // one extra row to detect more
  const status = STATUS_FOR_FILTER[filter]
  if (status) query = query.eq('status', status)
  const { data, error } = await query
  if (error) throw toAppError(error)
  const rows = (data ?? []) as TreasureSummary[]
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE }
}

export async function countTreasures(): Promise<Record<RoomFilter, number>> {
  const sb = requireSupabase()
  const count = async (status: string | null) => {
    let q = sb.from('messages').select('id', { count: 'exact', head: true })
    if (status) q = q.eq('status', status)
    const { count: c, error } = await q
    if (error) throw toAppError(error)
    return c ?? 0
  }
  const [all, unopened, unsolved, solved] = await Promise.all([count(null), count('unopened'), count('opened'), count('solved')])
  return { all, unopened, unsolved, solved }
}

export async function getTreasure(id: string): Promise<TreasureMessage | null> {
  const { data, error } = await requireSupabase()
    .from('messages')
    .select('id, message_body, clue, chest_style, attempts_remaining, status, opened_at, solved_at, failed_at, created_at')
    .eq('id', id)
    .maybeSingle()
  if (error) {
    // Malformed UUIDs surface as Postgres errors; treat as not found.
    if (error.code === '22P02') return null
    throw toAppError(error)
  }
  return data as TreasureMessage | null
}

export async function openTreasure(id: string): Promise<TreasureMessage> {
  const { data, error } = await requireSupabase().rpc('open_message', { p_message_id: id })
  if (error) throw toAppError(error)
  return data as TreasureMessage
}

export async function guessSender(id: string, guess: string): Promise<GuessResult> {
  const { data, error } = await requireSupabase().rpc('guess_sender', { p_message_id: id, p_guess: guess })
  if (error) throw toAppError(error)
  return data as GuessResult
}

/** Only succeeds for the recipient of a solved chest. The name is kept in memory only. */
export async function getRevealedSender(id: string): Promise<string> {
  const { data, error } = await requireSupabase().rpc('get_revealed_sender', { p_message_id: id })
  if (error) throw toAppError(error)
  return data as string
}

export async function deleteTreasure(id: string): Promise<void> {
  const { error } = await requireSupabase().from('messages').delete().eq('id', id)
  if (error) throw toAppError(error)
}

export async function reportTreasure(id: string, reason: ReportReason, details: string): Promise<void> {
  const { error } = await requireSupabase().rpc('report_message', {
    p_message_id: id,
    p_reason: reason,
    p_details: details.trim() || null,
  })
  if (error) throw toAppError(error)
}
