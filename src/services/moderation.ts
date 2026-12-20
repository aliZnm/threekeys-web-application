import { requireSupabase } from '../lib/supabase'
import type { ModerationReport } from '../types'
import { toAppError } from './errors'

export async function isModerator(): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('is_moderator')
  if (error) throw toAppError(error)
  return data === true
}

export async function listReports(status: ModerationReport['status'], offset: number, limit = 20): Promise<ModerationReport[]> {
  const { data, error } = await requireSupabase().rpc('moderation_list_reports', {
    p_status: status,
    p_limit: limit,
    p_offset: offset,
  })
  if (error) throw toAppError(error)
  return ((data ?? []) as ModerationReport[]).map((r) => ({ ...r, sender_report_count: Number(r.sender_report_count) }))
}

export async function resolveReport(id: string, action: 'dismiss' | 'remove_message' | 'block_sender'): Promise<void> {
  const { error } = await requireSupabase().rpc('moderation_resolve_report', { p_report_id: id, p_action: action })
  if (error) throw toAppError(error)
}
