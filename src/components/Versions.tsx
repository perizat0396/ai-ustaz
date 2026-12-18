import { useEffect, useState } from 'react'
import type { Work, WorkVersion } from '@/types'
import { useI18n } from '@/lib/i18n'
import { loadVersions } from '@/lib/store'
import { timeAgo } from '@/lib/utils'
import { MaterialRenderer } from './MaterialRenderer'
import { Button } from './ui'
import { IconRotate } from './Icon'

/** История: от исходного черновика ИИ до текущей версии, с причиной каждого изменения. */
export function Versions({ work }: { work: Work }) {
  const { t, lang } = useI18n()
  const [list, setList] = useState<WorkVersion[] | null>(null)
  const [shown, setShown] = useState(false)
  const [opened, setOpened] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!shown) return
    let cancelled = false
    loadVersions(work.id)
      .then((v) => !cancelled && setList(v))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [shown, work.id, work.version])

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <IconRotate width={16} height={16} /> {t('ver.title')} ({work.version})
        </p>
        {!shown && (
          <Button size="sm" variant="secondary" onClick={() => setShown(true)}>
            {t('ver.show')}
          </Button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {shown && list && (
        <ol className="mt-4 space-y-3">
          {list.map((v) => (
            <li key={v.version} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="flex flex-wrap items-start gap-3">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {v.version}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                    {v.version === 1 ? t('ver.first') : v.note}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {v.author.name} · {timeAgo(v.createdAt, lang)}
                    {v.version === work.version && ` · ${t('ver.current')}`}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setOpened((o) => (o === v.version ? null : v.version))}>
                  {opened === v.version ? t('common.collapse') : t('ver.open')}
                </Button>
              </div>
              {opened === v.version && (
                <div className="mt-4">
                  <MaterialRenderer material={v.material} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
