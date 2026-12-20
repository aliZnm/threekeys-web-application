import { requireSupabase } from '../lib/supabase'
import type { ChestStyle, GuessResult, ReportReason, WallTreasure, WallTreasureSummary } from '../types'
import { toAppError } from './errors'

export const WALL_PAGE_SIZE = 24

const toSummary = <T extends { solved_count: number | string }>(row: T) => ({ ...row, solved_count: Number(row.solved_count) })

/** Everyone can browse. Sender names are never part of this data. */
export async function listWall(search: string, page: number): Promise<{ items: WallTreasureSummary[]; hasMore: boolean }> {
  const { data, error } = await requireSupabase().rpc('list_public_treasures', {
    p_search: search.trim() || null,
    p_limit: WALL_PAGE_SIZE + 1, // one extra row to detect more
    p_offset: page * WALL_PAGE_SIZE,
  })
  if (error) throw toAppError(error)
  const rows = ((data ?? []) as WallTreasureSummary[]).map(toSummary)
  return { items: rows.slice(0, WALL_PAGE_SIZE), hasMore: rows.length > WALL_PAGE_SIZE }
}

export async function getWallTreasure(id: string): Promise<WallTreasure | null> {
  const { data, error } = await requireSupabase().rpc('get_public_treasure', { p_id: id })
  if (error) {
    if (error.code === '22P02') return null // malformed id
    throw toAppError(error)
  }
  const row = (data as WallTreasure[] | null)?.[0]
  return row ? toSummary(row) : null
}

export async function postWallTreasure(input: {
  recipientName: string
  senderName: string
  message: string
  clue: string
  chestStyle: ChestStyle
}): Promise<string> {
  const { data, error } = await requireSupabase().rpc('post_public_treasure', {
    p_recipient_name: input.recipientName,
    p_sender_name: input.senderName,
    p_message: input.message,
    p_clue: input.clue.trim() || null,
    p_chest_style: input.chestStyle,
  })
  if (error) throw toAppError(error)
  return data as string
}

export async function openWallTreasure(id: string): Promise<void> {
  const { error } = await requireSupabase().rpc('open_public_treasure', { p_id: id })
  if (error) throw toAppError(error)
}

export async function guessWallTreasure(id: string, guess: string): Promise<GuessResult> {
  const { data, error } = await requireSupabase().rpc('guess_public_treasure', { p_id: id, p_guess: guess })
  if (error) throw toAppError(error)
  return data as GuessResult
}

export async function deleteWallTreasure(id: string): Promise<void> {
  const { error } = await requireSupabase().rpc('delete_my_public_treasure', { p_id: id })
  if (error) throw toAppError(error)
}

/** Resolves to true when this report was the third and removed the treasure. */
export async function reportWallTreasure(id: string, reason: ReportReason, details: string): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('report_public_treasure', {
    p_id: id,
    p_reason: reason,
    p_details: details.trim() || null,
  })
  if (error) throw toAppError(error)
  return Boolean((data as { removed?: boolean } | null)?.removed)
}
