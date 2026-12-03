import { useState } from 'react'
import { motion } from 'framer-motion'
import { SoftClock } from '../brand/SoftIllustrations'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'

export function TimeMachine() {
  const [inPast, setInPast] = useState(false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Time Machine</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <motion.div animate={{ rotate: inPast ? 360 : 0 }} transition={{ duration: 1.2 }}>
            <SoftClock className="h-28 w-28" />
          </motion.div>
          <Button onClick={() => setInPast((v) => !v)}>
            {inPast ? 'Return to NOW' : 'Time Travel'}
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[20px] bg-[var(--color-powder-blue)] p-4">
            <p className="font-bold text-[#407DAA]">NOW</p>
            <p>She is watching TV.</p>
            <p>They are playing.</p>
          </div>
          <div className="rounded-[20px] bg-[var(--color-lavender-mist)] p-4">
            <p className="font-bold text-[#8062B9]">YESTERDAY</p>
            <p className={inPast ? 'opacity-100' : 'opacity-40'}>She was watching TV.</p>
            <p className={inPast ? 'opacity-100' : 'opacity-40'}>They were playing.</p>
          </div>
        </div>
        {inPast ? (
          <div className="rounded-[18px] bg-[var(--color-aqua-mint)] p-4 text-sm">
            <p className="font-bold">Grammar shift</p>
            <p>am / is → was · are → were</p>
            <p className="mt-2 text-[var(--color-text-secondary)]">
              Past Progressive describes an action that was happening at a specific time in the
              past.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[var(--color-text-secondary)]">
            What changes when we travel to yesterday? Try to notice before the rule appears.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
