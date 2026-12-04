import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppRole } from '../types/database'
import type { LessonStageId, PaceMode, SessionStatus } from '../lib/lesson'
import type { TeamKey } from '../lib/teams'

export interface LocalParticipant {
  id: string
  displayName: string
  role: AppRole
  teamKey?: TeamKey
  studentRole?: string
}

export interface LocalSessionSnapshot {
  id: string
  joinCode: string
  title: string
  status: SessionStatus
  paceMode: PaceMode
  currentStage: LessonStageId
  teacherName?: string
  stageRevision?: number
  updatedAt?: string
  activityClosed?: boolean
  whiteboardOpen?: boolean
  questionIndex?: number
}

interface SessionState {
  session: LocalSessionSnapshot | null
  participant: LocalParticipant | null
  reducedMotion: boolean
  setSession: (session: LocalSessionSnapshot | null) => void
  setParticipant: (participant: LocalParticipant | null) => void
  setStage: (stage: LessonStageId) => void
  setReducedMotion: (value: boolean) => void
  clearLocalSession: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      participant: null,
      reducedMotion: false,
      setSession: (session) => set({ session }),
      setParticipant: (participant) => set({ participant }),
      setStage: (currentStage) =>
        set((state) =>
          state.session ? { session: { ...state.session, currentStage } } : state,
        ),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      clearLocalSession: () => set({ session: null, participant: null }),
    }),
    {
      name: 'eda-session-v1',
      partialize: (state) => ({
        session: state.session,
        participant: state.participant,
        reducedMotion: state.reducedMotion,
      }),
    },
  ),
)
