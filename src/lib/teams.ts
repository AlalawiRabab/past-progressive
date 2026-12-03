import type { LucideIcon } from 'lucide-react'
import { Clock, Fingerprint, KeyRound, Search } from 'lucide-react'

export type TeamKey =
  | 'time_detectives'
  | 'secret_agents'
  | 'mystery_hunters'
  | 'code_breakers'

export interface TeamTheme {
  key: TeamKey
  name: string
  skill: string
  mission: string
  clue: string
  background: string
  primary: string
  accent: string
  icon: LucideIcon
}

export const TEAM_THEMES: Record<TeamKey, TeamTheme> = {
  time_detectives: {
    key: 'time_detectives',
    name: 'Time Detectives',
    skill: 'Affirmative Sentences',
    mission: 'Who was doing what?',
    clue: 'The Clock',
    background: 'var(--team-time-detectives-bg)',
    primary: 'var(--team-time-detectives-primary)',
    accent: 'var(--team-time-detectives-accent)',
    icon: Clock,
  },
  secret_agents: {
    key: 'secret_agents',
    name: 'Secret Agents',
    skill: 'Negative Sentences',
    mission: 'Find the False Statements',
    clue: 'The Location Card',
    background: 'var(--team-secret-agents-bg)',
    primary: 'var(--team-secret-agents-primary)',
    accent: 'var(--team-secret-agents-accent)',
    icon: Fingerprint,
  },
  mystery_hunters: {
    key: 'mystery_hunters',
    name: 'Mystery Hunters',
    skill: 'Questions',
    mission: 'Interview the Witnesses',
    clue: 'The Secret Map',
    background: 'var(--team-mystery-hunters-bg)',
    primary: 'var(--team-mystery-hunters-primary)',
    accent: 'var(--team-mystery-hunters-accent)',
    icon: Search,
  },
  code_breakers: {
    key: 'code_breakers',
    name: 'Code Breakers',
    skill: 'Short Answers',
    mission: 'Unlock the Secret Code',
    clue: 'The Golden Key',
    background: 'var(--team-code-breakers-bg)',
    primary: 'var(--team-code-breakers-primary)',
    accent: 'var(--team-code-breakers-accent)',
    icon: KeyRound,
  },
}

export const TEAM_ORDER: TeamKey[] = [
  'time_detectives',
  'secret_agents',
  'mystery_hunters',
  'code_breakers',
]
