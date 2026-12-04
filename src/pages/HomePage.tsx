import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap, Eye, Users } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { DetectiveMascot, SoftClock, SoftTrophy } from '../components/brand/SoftIllustrations'
import { DEFAULT_SCHOOL_META } from '../lib/lesson'
import { isSupabaseConfigured } from '../lib/supabase'
import { cn } from '../lib/cn'

const roles = [
  {
    to: '/teacher/login',
    title: 'Teacher',
    subtitle: 'Command Center',
    icon: GraduationCap,
    tint: 'bg-[var(--color-lavender-mist)]',
  },
  {
    to: '/student/join',
    title: 'Student',
    subtitle: 'Join Mission',
    icon: Users,
    tint: 'bg-[var(--color-powder-blue)]',
  },
  {
    to: '/observer/join',
    title: 'Observer',
    subtitle: 'Watch & Evaluate',
    icon: Eye,
    tint: 'bg-[var(--color-aqua-mint)]',
  },
]

const ctaClass =
  'inline-flex h-[52px] items-center justify-center gap-2 rounded-[18px] px-6 text-base font-semibold transition active:scale-[0.98]'

export function HomePage() {
  return (
    <AppShell
      title={DEFAULT_SCHOOL_META.lessonTitle}
      subtitle={`${DEFAULT_SCHOOL_META.grammarTopic} · Grade ${DEFAULT_SCHOOL_META.grade}`}
    >
      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-[#8062B9] shadow-sm">
            Light · Pastel · Classroom-Ready
          </div>
          <h2 className="max-w-xl text-4xl font-extrabold leading-tight text-[var(--color-text-heading)] sm:text-5xl">
            {DEFAULT_SCHOOL_META.projectName}
          </h2>
          <p className="max-w-xl text-base leading-relaxed text-[var(--color-text-secondary)] sm:text-lg">
            An interactive detective lesson for Past Progressive. Teacher-paced missions,
            live whiteboards, mission mirroring, and observer evaluation — designed for
            Microsoft Teams classrooms.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/student/join"
              className={cn(
                ctaClass,
                'bg-[linear-gradient(135deg,#DCCFFB,#CFE8FF)] text-[var(--color-text-heading)] shadow-[var(--shadow-card)]',
              )}
            >
              Start as Student
            </Link>
            <Link
              to="/teacher/login"
              className={cn(
                ctaClass,
                'border border-[var(--color-border)] bg-white text-[var(--color-text-primary)]',
              )}
            >
              Teacher Login
            </Link>
          </div>
          {!isSupabaseConfigured ? (
            <Card className="border-[var(--color-warning-bg)] bg-[var(--color-warning-bg)]/70">
              <CardContent className="pt-5 text-sm text-[#7A5B00]">
                Supabase is not configured yet. Copy <code>.env.example</code> to{' '}
                <code>.env.local</code>, add your project URL and anon key, then restart the
                app.
              </CardContent>
            </Card>
          ) : null}
        </motion.section>

        <motion.section
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="relative"
        >
          <div className="rounded-[36px] border border-[var(--color-border)] bg-white/80 p-6 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between gap-4">
              <DetectiveMascot className="h-36 w-36 sm:h-44 sm:w-44" />
              <div className="space-y-3">
                <SoftClock className="h-20 w-20" />
                <SoftTrophy className="h-20 w-20" />
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line rounded-[24px] bg-[var(--color-cream)] p-4 text-sm leading-relaxed text-[var(--color-text-primary)]">
              {DEFAULT_SCHOOL_META.openingMessage}
            </p>
          </div>
        </motion.section>
      </div>

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {roles.map((role) => {
          const Icon = role.icon
          return (
            <Link key={role.to} to={role.to} className="group">
              <Card className="h-full transition group-hover:-translate-y-1 group-hover:shadow-[var(--shadow-soft)]">
                <CardHeader>
                  <div
                    className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl ${role.tint}`}
                  >
                    <Icon className="h-6 w-6 text-[var(--color-text-heading)]" />
                  </div>
                  <CardTitle>{role.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-[var(--color-text-secondary)]">{role.subtitle}</p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </section>

      <section className="mt-8 grid gap-3 rounded-[28px] border border-[var(--color-border)] bg-white/70 p-5 text-sm text-[var(--color-text-secondary)] md:grid-cols-2">
        <div>
          <p className="font-bold text-[var(--color-text-heading)]">School</p>
          <p>{DEFAULT_SCHOOL_META.schoolNameAr}</p>
          <p>{DEFAULT_SCHOOL_META.educationDepartmentAr}</p>
        </div>
        <div>
          <p className="font-bold text-[var(--color-text-heading)]">Teacher</p>
          <p>
            {DEFAULT_SCHOOL_META.teacherNameEn} · {DEFAULT_SCHOOL_META.teacherNameAr}
          </p>
          <p>Principal: {DEFAULT_SCHOOL_META.principalNameAr}</p>
        </div>
      </section>

      <p
        className="mt-4 text-center text-[11px] font-semibold tracking-wide text-[var(--color-text-muted)]"
        data-testid="build-id"
      >
        Build {__APP_BUILD_ID__} · {__APP_BUILD_BRANCH__}
      </p>
    </AppShell>
  )
}
