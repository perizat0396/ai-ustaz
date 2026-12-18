import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Material, Work } from '@/types'
import { useI18n } from '@/lib/i18n'
import { friendlyError } from '@/lib/i18n-team'
import { useStore } from '@/lib/store'
import { ContentEditor } from '@/components/ContentEditor'
import { useCanEdit } from '@/components/WorkTeamBar'
import { Button, EmptyState, Field, Spinner } from '@/components/ui'

export function EditWork() {
  const { id = '' } = useParams()
  const { getWork, loading } = useStore()
  const { t } = useI18n()
  const work = getWork(id)
  const canEdit = useCanEdit(work)
  if (loading) return <Spinner className="mx-auto text-brand-600" />
  if (!work) return <EmptyState title={t('work.notFound')} />
  if (!canEdit) return <EmptyState title={t('edit.noAccess')} />
  return <Editor work={work} />
}

function Editor({ work: initial }: { work: Work }) {
  const { saveVersion } = useStore()
  const { t } = useI18n()
  const navigate = useNavigate()
  // Запоминаем версию, с которой начали: если за это время сохранит кто-то другой, база не даст затереть его правки.
  const [work] = useState(initial)
  const [material, setMaterial] = useState<Material>(work.material)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = useMemo(() => JSON.stringify(material) !== JSON.stringify(work.material), [material, work.material])

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      await saveVersion(work, material, note.trim())
      navigate(`/work/${work.id}`)
    } catch (e) {
      setError(friendlyError(e, t))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={`/work/${work.id}`} className="text-sm font-medium text-slate-500 hover:text-brand-600 dark:text-slate-400">
        ← {work.material.title}
      </Link>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t('edit.title')}</h1>
      <div className="card space-y-4 p-5">
        <Field label={t('edit.materialTitle')}>
          <input
            className="input-base"
            value={material.title}
            onChange={(e) => setMaterial((m) => ({ ...m, title: e.target.value, titleKk: undefined }))}
          />
        </Field>
        <Field label={t('edit.summary')}>
          <textarea
            className="input-base"
            rows={2}
            value={material.summary}
            onChange={(e) => setMaterial((m) => ({ ...m, summary: e.target.value, summaryKk: undefined }))}
          />
        </Field>
        <ContentEditor value={material.content} onChange={(content) => setMaterial((m) => ({ ...m, content }))} />
      </div>
      <div className="card space-y-3 p-5">
        <Field label={t('edit.note')} hint={t('edit.noteHint')}>
          <textarea className="input-base" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!changed || note.trim().length < 5 || !material.title.trim() || busy} onClick={() => void save()}>
            {t('edit.save')}
          </Button>
          {!changed && <span className="text-xs text-slate-500 dark:text-slate-400">{t('edit.nothing')}</span>}
        </div>
      </div>
    </div>
  )
}
