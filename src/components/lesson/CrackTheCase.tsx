import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { SoftKey, SoftTrophy } from '../brand/SoftIllustrations'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { TEAM_ORDER, TEAM_THEMES } from '../../lib/teams'
import { fetchUnlockedClues } from '../../services/missions'
import { tryGetSupabase } from '../../lib/supabase'
import { createUniqueChannel, safeRemoveChannel } from '../../lib/realtime'

const LOCKS = [
  { team: TEAM_ORDER[0], clue: 'The Clock' },
  { team: TEAM_ORDER[1], clue: 'The Location Card' },
  { team: TEAM_ORDER[2], clue: 'The Secret Map' },
  { team: TEAM_ORDER[3], clue: 'The Golden Key' },
] as const

export function CrackTheCase({ sessionId }: { sessionId?: string }) {
  const [unlocked, setUnlocked] = useState<string[]>([])

  useEffect(() => {
    if (!sessionId) return
    const load = () => {
      void fetchUnlockedClues(sessionId)
        .then((rows) => setUnlocked(rows.map((r) => String(r.clue_key))))
        .catch(() => undefined)
    }
    load()
    const supabase = tryGetSupabase()
    if (!supabase) return
    const channel = createUniqueChannel(supabase, `clues:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'unlocked_clues',
          filter: `session_id=eq.${sessionId}`,
        },
        () => load(),
      )
      .subscribe()
    return () => {
      void safeRemoveChannel(supabase, channel)
    }
  }, [sessionId])

  const allUnlocked = LOCKS.every((lock) => unlocked.includes(lock.clue))

  return (
    <Card>
      <CardHeader>
        <CardTitle>Crack the Case</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          {LOCKS.map((lock) => {
            const team = TEAM_THEMES[lock.team]
            const open = unlocked.includes(lock.clue)
            return (
              <div key={lock.clue} className="rounded-[20px] p-4" style={{ background: team.background }}>
                <p className="font-bold" style={{ color: team.accent }}>
                  {lock.clue}
                </p>
                <p className="text-sm text-[var(--color-text-secondary)]">{team.name}</p>
                <p className="mt-2 text-sm font-semibold">
                  {open ? 'Unlocked after teacher approval' : 'Locked — waiting for approval'}
                </p>
              </div>
            )
          })}
        </div>

        <motion.div
          className="rounded-[28px] bg-[linear-gradient(180deg,#FFFDF8,#FFF3BF)] p-6 text-center"
          animate={{ scale: allUnlocked ? 1 : 0.98, opacity: allUnlocked ? 1 : 0.75 }}
        >
          <div className="mx-auto flex items-center justify-center gap-3">
            <SoftKey className="h-16 w-16" />
            <SoftTrophy className="h-20 w-20" />
          </div>
          {allUnlocked ? (
            <>
              <h3 className="mt-3 text-3xl font-extrabold text-[var(--color-text-heading)]">
                Mystery Solved!
              </h3>
              <p className="mt-2 text-[var(--color-text-secondary)]">
                The teacher was putting the trophy in the storage room.
              </p>
              <p className="mt-2 font-semibold text-[var(--color-text-heading)]">
                Excellent work, detectives! You solved the mystery together!
              </p>
              <p className="mt-3 text-sm text-[var(--color-text-muted)]">
                We do not rush to judge others before checking the evidence.
              </p>
            </>
          ) : (
            <p className="mt-3 text-[var(--color-text-secondary)]">
              Four teams · Four clues · One mystery. Clues open only after teacher approval.
            </p>
          )}
        </motion.div>
      </CardContent>
    </Card>
  )
}
