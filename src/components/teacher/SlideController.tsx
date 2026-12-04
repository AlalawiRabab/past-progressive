import { useMemo, useState } from 'react'
import { Button } from '../ui/Button'
import {
  patchPresentationPayload,
  setPresentationMode,
  type PresentationSlide,
} from '../../services/presentation'
import { listMedia, mediaPublicUrl, uploadMediaFile } from '../../services/contentStudio'

export function SlideController({ sessionId }: { sessionId: string }) {
  const [slides, setSlides] = useState<PresentationSlide[]>([])
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const current = slides[index] ?? null

  const preview = useMemo(() => current, [current])

  async function loadFromLibrary() {
    setBusy(true)
    setNote(null)
    try {
      const media = await listMedia()
      const next = media
        .filter((m) => m.kind === 'image' || m.kind === 'document')
        .map((m) => {
          const url = mediaPublicUrl(m)
          return url
            ? {
                id: m.id,
                title: m.title,
                url,
                mimeType: m.mime_type,
              }
            : null
        })
        .filter(Boolean) as PresentationSlide[]
      setSlides(next)
      setIndex(0)
      if (next[0]) {
        await setPresentationMode(sessionId, 'slides', {
          slides: next,
          slideIndex: 0,
          showStudentNames: true,
        })
      }
      setNote(next.length ? `Loaded ${next.length} slide(s)` : 'No slide images/PDFs in Content Studio yet')
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Load failed')
    } finally {
      setBusy(false)
    }
  }

  async function onUpload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setNote(null)
    try {
      const added: PresentationSlide[] = []
      for (const file of Array.from(files)) {
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
        const isImage = file.type.startsWith('image/')
        if (!isPdf && !isImage) {
          setNote('Use PNG/JPEG/WebP slides or PDF')
          continue
        }
        const row = await uploadMediaFile(file, isPdf ? 'document' : 'image')
        const url = mediaPublicUrl(row)
        if (!url) continue
        added.push({ id: row.id, title: row.title, url, mimeType: row.mime_type })
      }
      const next = [...slides, ...added]
      setSlides(next)
      await setPresentationMode(sessionId, 'slides', {
        slides: next,
        slideIndex: next.length ? next.length - added.length : 0,
      })
      setNote(`Uploaded ${added.length} file(s)`)
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setBusy(false)
    }
  }

  async function go(delta: number) {
    if (!slides.length) return
    const next = Math.min(slides.length - 1, Math.max(0, index + delta))
    setIndex(next)
    setBusy(true)
    try {
      await patchPresentationPayload(sessionId, { slideIndex: next, slides }, 'slides')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-[24px] border border-[var(--color-border)] bg-white p-4" data-testid="slide-controller">
      <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-[#8062B9]">
        Presentation Studio · Live Slides
      </p>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
        Upload PNG/JPEG/WebP or PDF (after APPLY_010). PPTX: export to PDF/images in PowerPoint, then import.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex cursor-pointer items-center rounded-full bg-[var(--color-cream)] px-3 py-1.5 text-xs font-bold">
          Upload slides
          <input
            type="file"
            className="hidden"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            multiple
            disabled={busy}
            onChange={(e) => void onUpload(e.target.files)}
          />
        </label>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void loadFromLibrary()}>
          Load from Content Studio
        </Button>
        <Button size="sm" variant="secondary" disabled={busy || index <= 0} onClick={() => void go(-1)}>
          Prev slide
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || index >= slides.length - 1}
          onClick={() => void go(1)}
        >
          Next slide
        </Button>
        <Button
          size="sm"
          disabled={busy || !slides.length}
          onClick={() => void setPresentationMode(sessionId, 'slides', { slides, slideIndex: index })}
        >
          Show on Presentation
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void setPresentationMode(sessionId, 'hidden', {})}>
          Hide Presentation
        </Button>
      </div>
      {note ? <p className="mt-2 text-xs text-[var(--color-text-muted)]">{note}</p> : null}
      <div className="mt-3 overflow-hidden rounded-[16px] bg-[var(--color-cream)]">
        {preview ? (
          preview.mimeType === 'application/pdf' || /\.pdf$/i.test(preview.url) ? (
            <iframe title={preview.title} src={preview.url} className="h-56 w-full" />
          ) : (
            <img src={preview.url} alt={preview.title} className="max-h-56 w-full object-contain" />
          )
        ) : (
          <p className="p-6 text-sm text-[var(--color-text-muted)]">No slide selected.</p>
        )}
      </div>
      <p className="mt-2 text-xs text-[var(--color-text-muted)]">
        Slide {slides.length ? index + 1 : 0} / {slides.length}
      </p>
    </div>
  )
}
