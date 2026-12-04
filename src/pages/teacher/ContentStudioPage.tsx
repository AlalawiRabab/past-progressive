import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { TEAM_ORDER, TEAM_THEMES, type TeamKey } from '../../lib/teams'
import { DEMO_CONTENT_MARKER } from '../../lib/demoContent'
import {
  addExternalMedia,
  createDraftVersion,
  listContentVersions,
  listMedia,
  publishContentVersion,
  saveContentVersion,
  uploadMediaFile,
  type LessonContentVersion,
  type LessonMediaRow,
} from '../../services/contentStudio'

type StudioTab =
  | 'settings'
  | 'story'
  | 'missions'
  | 'stages'
  | 'clues'
  | 'assessments'
  | 'media'
  | 'presentation'
  | 'preview'

const TABS: Array<{ id: StudioTab; labelAr: string }> = [
  { id: 'settings', labelAr: 'إعدادات الدرس' },
  { id: 'story', labelAr: 'المقدمة والقصة' },
  { id: 'missions', labelAr: 'مهمات الفرق' },
  { id: 'stages', labelAr: 'مراحل الدرس' },
  { id: 'clues', labelAr: 'الأدلة واللغز' },
  { id: 'assessments', labelAr: 'التقويم' },
  { id: 'media', labelAr: 'الصور والفيديو' },
  { id: 'presentation', labelAr: 'العرض التقديمي' },
  { id: 'preview', labelAr: 'معاينة ونشر' },
]

export function ContentStudioPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<StudioTab>('settings')
  const [versions, setVersions] = useState<LessonContentVersion[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState<LessonContentVersion | null>(null)
  const [media, setMedia] = useState<LessonMediaRow[]>([])
  const [missionKey, setMissionKey] = useState<TeamKey>('time_detectives')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [externalUrl, setExternalUrl] = useState('')
  const [previewAudience, setPreviewAudience] = useState<'teacher' | 'student' | 'presentation'>('teacher')

  const active = useMemo(
    () => draft ?? versions.find((v) => v.id === activeId) ?? null,
    [draft, versions, activeId],
  )

  async function reload() {
    setError(null)
    try {
      const [rows, mediaRows] = await Promise.all([listContentVersions(), listMedia()])
      setVersions(rows)
      setMedia(mediaRows)
      if (!activeId && rows[0]) {
        setActiveId(rows[0].id)
        setDraft(rows[0])
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Load failed'
      if (message === 'APPLY_008_REQUIRED') {
        setError(
          'يجب تطبيق supabase/APPLY_008_ONLY.sql في Supabase قبل استخدام محرر المحتوى وحفظ الوسائط.',
        )
      } else {
        setError(message)
      }
    }
  }

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function onCreateDraft() {
    setBusy(true)
    setNote(null)
    try {
      const created = await createDraftVersion(`مسودة ${new Date().toLocaleString()}`)
      setVersions((prev) => [created, ...prev])
      setActiveId(created.id)
      setDraft(created)
      setNote('تم إنشاء مسودة بمحتوى تجريبي واضح للاستبدال لاحقًا.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Create failed'
      setError(message === 'APPLY_008_REQUIRED' ? 'طبّقي APPLY_008_ONLY.sql أولًا.' : message)
    } finally {
      setBusy(false)
    }
  }

  async function onSave() {
    if (!draft) return
    setBusy(true)
    setNote(null)
    try {
      const saved = await saveContentVersion(draft.id, draft)
      setDraft(saved)
      setVersions((prev) => prev.map((v) => (v.id === saved.id ? saved : v)))
      setNote('تم حفظ المسودة في قاعدة البيانات.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  async function onPublish() {
    if (!draft) return
    const ok = window.confirm(
      'نشر هذا الإصدار؟ الجلسات النشطة لن تُستبدل تلقائيًا؛ الإصدار يُستخدم للجلسات الجديدة عند الربط.',
    )
    if (!ok) return
    setBusy(true)
    try {
      const published = await publishContentVersion(draft.id)
      setDraft(published)
      setVersions((prev) => prev.map((v) => (v.id === published.id ? published : v)))
      setNote('تم نشر الإصدار. الحالة: Published')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed')
    } finally {
      setBusy(false)
    }
  }

  function patchDraft(partial: Partial<LessonContentVersion>) {
    setDraft((prev) => (prev ? { ...prev, ...partial } : prev))
  }

  function missionOf(key: TeamKey) {
    const missions = (draft?.missions ?? {}) as Record<string, Record<string, unknown>>
    return missions[key] ?? {}
  }

  function patchMission(key: TeamKey, patch: Record<string, unknown>) {
    if (!draft) return
    const missions = { ...(draft.missions as Record<string, unknown>) }
    missions[key] = { ...missionOf(key), ...patch }
    patchDraft({ missions })
  }

  async function onUpload(file: File | null, kind: 'image' | 'video' | 'document') {
    if (!file) return
    setBusy(true)
    try {
      const row = await uploadMediaFile(file, kind)
      setMedia((prev) => [row, ...prev])
      setNote(`تم رفع الملف: ${row.title}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed'
      setError(
        message === 'APPLY_008_REQUIRED'
          ? 'طبّقي APPLY_008_ONLY.sql أولًا.'
          : message === 'APPLY_010_REQUIRED'
            ? 'طبّقي APPLY_010_ONLY.sql لرفع ملفات PDF/الشرائح.'
            : message,
      )
    } finally {
      setBusy(false)
    }
  }

  async function onAddExternal() {
    if (!externalUrl.trim()) return
    setBusy(true)
    try {
      const row = await addExternalMedia({
        kind: 'video',
        title: 'External video',
        externalUrl: externalUrl.trim(),
      })
      setMedia((prev) => [row, ...prev])
      setExternalUrl('')
      setNote('تمت إضافة رابط فيديو خارجي.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add link')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell
      title="Lesson Content Studio"
      subtitle="إدارة المحتوى التعليمي · أدوات الإدارة بالعربية · المحتوى المعروض بالإنجليزية"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void onCreateDraft()}>
            مسودة جديدة
          </Button>
          <Button size="sm" variant="secondary" disabled={busy || !draft} onClick={() => void onSave()}>
            حفظ
          </Button>
          <Button size="sm" disabled={busy || !draft} onClick={() => void onPublish()}>
            نشر
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate('/teacher')}>
            لوحة المعلمة
          </Button>
        </div>
      }
    >
      <p className="mb-3 rounded-[16px] bg-[var(--color-info-bg)] px-3 py-2 text-sm text-[#24577A]">
        {DEMO_CONTENT_MARKER} — المنصة تعمل بدون صور/فيديو نهائية. استبدلي المحتوى من هنا بعد تطبيق APPLY_008.
      </p>

      {error ? (
        <p className="mb-3 rounded-[16px] bg-[var(--color-error-bg)] px-3 py-2 text-sm text-[#8B3A3A]">{error}</p>
      ) : null}
      {note ? (
        <p className="mb-3 rounded-[16px] bg-[var(--color-success-bg)] px-3 py-2 text-sm text-[#216B45]">{note}</p>
      ) : null}

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={tab === item.id ? 'primary' : 'secondary'}
            onClick={() => setTab(item.id)}
          >
            {item.labelAr}
          </Button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="text-sm font-semibold">
          الإصدار النشط
          <select
            className="ml-2 h-10 rounded-[14px] border border-[var(--color-border)] bg-white px-3"
            value={activeId ?? ''}
            onChange={(e) => {
              const id = e.target.value
              setActiveId(id)
              setDraft(versions.find((v) => v.id === id) ?? null)
            }}
          >
            {versions.length === 0 ? <option value="">لا توجد مسودات بعد</option> : null}
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.version_label} · {v.status} · {new Date(v.updated_at).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
        {active ? (
          <span className="rounded-full bg-[var(--color-cream)] px-3 py-1 text-xs font-bold">
            {active.status === 'published' ? 'Published' : 'Draft'}
          </span>
        ) : null}
      </div>

      {!active ? (
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p>ابدئي بإنشاء مسودة تجريبية لاختبار المحرر.</p>
            <Button disabled={busy} onClick={() => void onCreateDraft()}>
              إنشاء مسودة Demo
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{TABS.find((t) => t.id === tab)?.labelAr}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {tab === 'settings' ? (
              <>
                <Field label="عنوان الدرس (EN)">
                  <Input
                    value={draft?.title ?? ''}
                    onChange={(e) => patchDraft({ title: e.target.value })}
                  />
                </Field>
                <Field label="العنوان الفرعي">
                  <Input
                    value={draft?.subtitle ?? ''}
                    onChange={(e) => patchDraft({ subtitle: e.target.value })}
                  />
                </Field>
                <Field label="الصف">
                  <Input value={draft?.grade ?? ''} onChange={(e) => patchDraft({ grade: e.target.value })} />
                </Field>
                <Field label="اسم المعلمة">
                  <Input
                    value={draft?.teacher_name ?? ''}
                    onChange={(e) => patchDraft({ teacher_name: e.target.value })}
                  />
                </Field>
                <Field label="المدة (دقائق)">
                  <Input
                    type="number"
                    value={draft?.duration_minutes ?? 45}
                    onChange={(e) => patchDraft({ duration_minutes: Number(e.target.value) || 45 })}
                  />
                </Field>
                <Field label="الوصف">
                  <textarea
                    className="min-h-24 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={draft?.description ?? ''}
                    onChange={(e) => patchDraft({ description: e.target.value })}
                  />
                </Field>
                <Field label="الأهداف (سطر لكل هدف)">
                  <textarea
                    className="min-h-28 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={Array.isArray(draft?.objectives) ? (draft?.objectives as string[]).join('\n') : ''}
                    onChange={(e) =>
                      patchDraft({
                        objectives: e.target.value
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </Field>
              </>
            ) : null}

            {tab === 'story' ? (
              <>
                <Field label="مقدمة / سيناريو (EN)">
                  <textarea
                    className="min-h-40 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={String((draft?.story as { intro?: string })?.intro ?? '')}
                    onChange={(e) =>
                      patchDraft({
                        story: { ...(draft?.story ?? {}), intro: e.target.value },
                      })
                    }
                  />
                </Field>
                <Field label="الشخصيات (مفصولة بفاصلة)">
                  <Input
                    value={((draft?.story as { characters?: string[] })?.characters ?? []).join(', ')}
                    onChange={(e) =>
                      patchDraft({
                        story: {
                          ...(draft?.story ?? {}),
                          characters: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                  />
                </Field>
              </>
            ) : null}

            {tab === 'missions' ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {TEAM_ORDER.map((key) => (
                    <Button
                      key={key}
                      size="sm"
                      variant={missionKey === key ? 'primary' : 'secondary'}
                      onClick={() => setMissionKey(key)}
                    >
                      {TEAM_THEMES[key].name}
                    </Button>
                  ))}
                </div>
                <Field label="عنوان المهمة (EN)">
                  <Input
                    value={String(missionOf(missionKey).title ?? '')}
                    onChange={(e) => patchMission(missionKey, { title: e.target.value })}
                  />
                </Field>
                <Field label="الوصف">
                  <textarea
                    className="min-h-24 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={String(missionOf(missionKey).description ?? '')}
                    onChange={(e) => patchMission(missionKey, { description: e.target.value })}
                  />
                </Field>
                <Field label="تعليمات الطالبات (سطر لكل تعليمة)">
                  <textarea
                    className="min-h-28 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={
                      Array.isArray(missionOf(missionKey).instructions)
                        ? (missionOf(missionKey).instructions as string[]).join('\n')
                        : ''
                    }
                    onChange={(e) =>
                      patchMission(missionKey, {
                        instructions: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </Field>
                <Field label="نموذج إجابة المعلمة (سري)">
                  <textarea
                    className="min-h-20 w-full rounded-[14px] border border-[var(--color-border)] p-3"
                    value={String(missionOf(missionKey).teacherAnswerKey ?? '')}
                    onChange={(e) => patchMission(missionKey, { teacherAnswerKey: e.target.value })}
                  />
                </Field>
              </>
            ) : null}

            {tab === 'stages' ? (
              <div className="space-y-3">
                {((draft?.stages as Array<Record<string, unknown>>) ?? []).map((stage, index) => (
                  <div
                    key={String(stage.id ?? index)}
                    className="rounded-[16px] border border-[var(--color-border)] bg-white/80 p-3"
                  >
                    <p className="text-xs font-bold text-[var(--color-text-muted)]">المرحلة {index + 1}</p>
                    <Input
                      className="mt-2"
                      value={String(stage.title ?? '')}
                      onChange={(e) => {
                        const stages = [...((draft?.stages as Array<Record<string, unknown>>) ?? [])]
                        stages[index] = { ...stage, title: e.target.value }
                        patchDraft({ stages })
                      }}
                    />
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={index === 0}
                        onClick={() => {
                          const stages = [...((draft?.stages as Array<Record<string, unknown>>) ?? [])]
                          ;[stages[index - 1], stages[index]] = [stages[index], stages[index - 1]]
                          patchDraft({
                            stages: stages.map((s, i) => ({ ...s, order: i + 1 })),
                          })
                        }}
                      >
                        أعلى
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={index >= ((draft?.stages as unknown[])?.length ?? 0) - 1}
                        onClick={() => {
                          const stages = [...((draft?.stages as Array<Record<string, unknown>>) ?? [])]
                          ;[stages[index + 1], stages[index]] = [stages[index], stages[index + 1]]
                          patchDraft({
                            stages: stages.map((s, i) => ({ ...s, order: i + 1 })),
                          })
                        }}
                      >
                        أسفل
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const stages = [...((draft?.stages as Array<Record<string, unknown>>) ?? [])]
                    stages.push({
                      id: `custom_${Date.now()}`,
                      title: 'New Stage',
                      order: stages.length + 1,
                      durationMinutes: 5,
                      audience: 'all',
                      visible: true,
                      blocks: [{ type: 'text', text: DEMO_CONTENT_MARKER }],
                    })
                    patchDraft({ stages })
                  }}
                >
                  إضافة مرحلة
                </Button>
              </div>
            ) : null}

            {tab === 'clues' ? (
              <div className="space-y-3">
                {TEAM_ORDER.map((key) => {
                  const clues = (draft?.clues ?? {}) as Record<string, Record<string, unknown>>
                  const clue = clues[key] ?? {}
                  return (
                    <div key={key} className="rounded-[16px] border border-[var(--color-border)] p-3">
                      <p className="font-bold">{TEAM_THEMES[key].name}</p>
                      <Input
                        className="mt-2"
                        value={String(clue.text ?? '')}
                        onChange={(e) => {
                          patchDraft({
                            clues: {
                              ...clues,
                              [key]: { ...clue, text: e.target.value },
                            },
                          })
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            ) : null}

            {tab === 'assessments' ? (
              <Field label="أسئلة التقويم القبلي (JSON بسيط / نص تجريبي)">
                <textarea
                  className="min-h-40 w-full rounded-[14px] border border-[var(--color-border)] p-3 font-mono text-xs"
                  value={JSON.stringify(draft?.assessments ?? {}, null, 2)}
                  onChange={(e) => {
                    try {
                      patchDraft({ assessments: JSON.parse(e.target.value) })
                    } catch {
                      /* keep typing */
                    }
                  }}
                />
              </Field>
            ) : null}

            {tab === 'media' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <label className="rounded-[14px] border border-[var(--color-border)] bg-white px-3 py-2 text-sm font-semibold">
                    رفع صورة تجريبية
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void onUpload(e.target.files?.[0] ?? null, 'image')}
                    />
                  </label>
                  <label className="rounded-[14px] border border-[var(--color-border)] bg-white px-3 py-2 text-sm font-semibold">
                    رفع فيديو صغير
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => void onUpload(e.target.files?.[0] ?? null, 'video')}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Input
                    placeholder="https://… رابط فيديو خارجي"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                  />
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => void onAddExternal()}>
                    إضافة رابط
                  </Button>
                </div>
                <ul className="space-y-2">
                  {media.length === 0 ? (
                    <li className="text-sm text-[var(--color-text-muted)]">لا توجد وسائط بعد — Placeholder آمن.</li>
                  ) : (
                    media.map((item) => (
                      <li key={item.id} className="rounded-[14px] border border-[var(--color-border)] px-3 py-2 text-sm">
                        <strong>{item.kind}</strong> · {item.title}
                        {item.external_url ? ` · ${item.external_url}` : ''}
                        {item.storage_path ? ` · ${item.storage_path}` : ''}
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ) : null}

            {tab === 'presentation' ? (
              <div className="space-y-4">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Presentation Studio: ارفعي صور الشرائح (PNG/JPEG/WebP) أو PDF. لملفات PPTX صدّريها من
                  PowerPoint إلى PDF أو صور ثم ارفعيها هنا. التحكم الحي من Command Center → Slide Controller.
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="rounded-[14px] border border-[var(--color-border)] bg-white px-3 py-2 text-sm font-semibold">
                    رفع شرائح صور
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      multiple
                      onChange={(e) => {
                        const files = e.target.files
                        if (!files) return
                        void (async () => {
                          for (const file of Array.from(files)) await onUpload(file, 'image')
                        })()
                      }}
                    />
                  </label>
                  <label className="rounded-[14px] border border-[var(--color-border)] bg-white px-3 py-2 text-sm font-semibold">
                    رفع PDF
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => void onUpload(e.target.files?.[0] ?? null, 'document')}
                    />
                  </label>
                </div>
                <ul className="space-y-2">
                  {media.filter((m) => m.kind === 'image' || m.kind === 'document').length === 0 ? (
                    <li className="text-sm text-[var(--color-text-muted)]">لا توجد شرائح بعد.</li>
                  ) : (
                    media
                      .filter((m) => m.kind === 'image' || m.kind === 'document')
                      .map((item) => (
                        <li key={item.id} className="rounded-[14px] border border-[var(--color-border)] px-3 py-2 text-sm">
                          <strong>{item.kind}</strong> · {item.title}
                        </li>
                      ))
                  )}
                </ul>
              </div>
            ) : null}

            {tab === 'preview' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {(['teacher', 'student', 'presentation'] as const).map((audience) => (
                    <Button
                      key={audience}
                      size="sm"
                      variant={previewAudience === audience ? 'primary' : 'secondary'}
                      onClick={() => setPreviewAudience(audience)}
                    >
                      {audience}
                    </Button>
                  ))}
                </div>
                <div className="rounded-[20px] border border-[var(--color-border)] bg-[var(--color-cream)] p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#8062B9]">Preview · {previewAudience}</p>
                  <h2 className="mt-2 text-2xl font-extrabold">{draft?.title}</h2>
                  <p className="text-[var(--color-text-secondary)]">{draft?.subtitle}</p>
                  <p className="mt-3 whitespace-pre-line text-sm">
                    {String((draft?.story as { intro?: string })?.intro ?? '')}
                  </p>
                  {previewAudience === 'teacher' ? (
                    <p className="mt-3 rounded-[12px] bg-white/80 p-2 text-xs">
                      Teacher-only answer keys remain hidden from student/presentation previews.
                    </p>
                  ) : null}
                  {previewAudience === 'student' ? (
                    <p className="mt-3 text-sm">
                      Mission: {String(missionOf('time_detectives').title ?? '')}
                    </p>
                  ) : null}
                </div>
                <Button disabled={busy} onClick={() => void onPublish()}>
                  اعتماد ونشر الإصدار
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </AppShell>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-semibold">
      <span>{label}</span>
      {children}
    </label>
  )
}
