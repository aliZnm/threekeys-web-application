import type { ChestStyle } from '@shared/text.ts'

export type { ChestStyle }

export type MessageStatus = 'unopened' | 'opened' | 'solved' | 'failed'

export interface Profile {
  id: string
  username: string
  display_name: string
  accepting_messages: boolean
  profile_enabled: boolean
  created_at: string
}

export interface PublicProfile {
  username: string
  display_name: string
  accepting_messages: boolean
}

export interface TreasureMessage {
  id: string
  message_body: string
  clue: string | null
  chest_style: ChestStyle
  attempts_remaining: number
  status: MessageStatus
  opened_at: string | null
  solved_at: string | null
  failed_at: string | null
  created_at: string
}

export type TreasureSummary = Pick<TreasureMessage, 'id' | 'chest_style' | 'attempts_remaining' | 'status' | 'created_at'>

export type GuessResult =
  | { result: 'correct'; attempts_remaining: number; sender_name: string }
  | { result: 'incorrect'; attempts_remaining: number }
  | { result: 'failed'; attempts_remaining: 0 }

export type RoomFilter = 'all' | 'unopened' | 'unsolved' | 'solved'

export type ReportReason = 'harassment' | 'threat' | 'hate' | 'sexual' | 'spam' | 'impersonation' | 'self_harm' | 'other'

export interface ModerationReport {
  id: string
  message_id: string | null
  reason: ReportReason
  details: string | null
  message_snapshot: string
  clue_snapshot: string | null
  status: 'open' | 'dismissed' | 'actioned'
  created_at: string
  reviewed_at: string | null
  message_exists: boolean
  sender_report_count: number
  sender_blocked: boolean
}

/** Visual phases of the 3D chest. */
export type ChestPhase = 'closed' | 'open' | 'seal' | 'vanished'
export type ChestMood = 'normal' | 'glow' | 'solved' | 'dim'
