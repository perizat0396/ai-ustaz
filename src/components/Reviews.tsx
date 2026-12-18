import { useState } from 'react'
import type { Review, Work } from '@/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { friendlyError } from '@/lib/i18n-team'
import { useStore } from '@/lib/store'
import { cx, timeAgo } from '@/lib/utils'
import { Avatar, Button, Field } from './ui'
import { IconClipboardCheck } from './Icon'

const CRITERIA = [1, 2, 3, 4, 5, 6] as const

/** Рецензии по протоколу экспертизы: 6 критериев × 0–2 балла, каждый балл обоснован. */
export function Reviews({ work }: { work: Work }) {
  const { profile } = useAuth()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const own = work.author.id === profile?.id
  const done = work.reviews.some((r) => r.author.id === profile?.id && r.version === work.version)

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <IconClipboardCheck width={16} height={16} /> {t('review.title')} ({work.reviews.length})
        </p>
        {profile && !own && !done && !open && (
          <Button size="sm" onClick={() => setOpen(true)}>
            {t('review.write')}
          </Button>
        )}
      </div>
      {done && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('review.done')}</p>}
      {open && !done && <ReviewForm work={work} />}
      {work.reviews.length === 0 ? (
        !open && <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{t('review.none')}</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {[...work.reviews].reverse().map((r) => (
            <ReviewItem key={r.id} review={r} />
          ))}
        </ul>
      )}
    </div>
  )
}

function ReviewItem({ review: r }: { review: Review }) {
  const { t, lang, tRole } = useI18n()
  return (
    <li className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex items-center gap-3">
        <Avatar name={r.author.name} color={r.author.avatarColor} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{r.author.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tRole(r.author.role)} · {t('review.forVersion', { v: r.version })} · {timeAgo(r.createdAt, lang)}
          </p>
        </div>
        <p className="text-lg font-bold text-slate-900 dark:text-white">{r.total}/12</p>
      </div>
      <dl className="mt-3 space-y-2">
        {CRITERIA.map((n) => (
          <div key={n} className="flex gap-3 text-sm">
            <ScoreChip score={r.scores[n - 1]} />
            <div>
              <dt className="font-medium text-slate-700 dark:text-slate-300">{t(`review.c${n}`)}</dt>
              <dd className="whitespace-pre-wrap text-slate-600 dark:text-slate-400">{r.reasons[n - 1]}</dd>
            </div>
          </div>
        ))}
      </dl>
      {r.proposal && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          <b>{t('review.proposal')}:</b> {r.proposal}
        </p>
      )}
    </li>
  )
}

function ScoreChip({ score }: { score: number }) {
  return (
    <span
      className={cx(
        'mt-0.5 grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold',
        score === 2
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
          : score === 1
            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
      )}
    >
      {score}
    </span>
  )
}

function ReviewForm({ work }: { work: Work }) {
  const { submitReview } = useStore()
  const { t } = useI18n()
  const [scores, setScores] = useState<(number | null)[]>(CRITERIA.map(() => null))
  const [reasons, setReasons] = useState<string[]>(CRITERIA.map(() => ''))
  const [proposal, setProposal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const left = CRITERIA.filter((_, i) => scores[i] === null || reasons[i].trim().length < 3).length

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      await submitReview(work.id, scores as number[], reasons.map((r) => r.trim()), proposal)
    } catch (e) {
      setError(friendlyError(e, t))
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 space-y-5">
      <p className="text-sm text-slate-600 dark:text-slate-300">{t('review.intro')}</p>
      {CRITERIA.map((n, i) => (
        <fieldset key={n} className="space-y-2">
          <legend className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {n}. {t(`review.c${n}`)}
          </legend>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t(`review.h${n}`)}</p>
          <div className="flex gap-2">
            {[0, 1, 2].map((s) => (
              <label
                key={s}
                className={cx(
                  'grid h-10 w-12 cursor-pointer place-items-center rounded-lg border text-sm font-bold transition focus-within:ring-2 focus-within:ring-brand-500/50',
                  scores[i] === s
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`c${n}`}
                  checked={scores[i] === s}
                  onChange={() => setScores((x) => x.map((v, k) => (k === i ? s : v)))}
                />
                {s}
              </label>
            ))}
          </div>
          <textarea
            className="input-base"
            rows={2}
            aria-label={`${t(`review.c${n}`)}: ${t('review.reason')}`}
            placeholder={t('review.reason')}
            value={reasons[i]}
            onChange={(e) => setReasons((x) => x.map((v, k) => (k === i ? e.target.value : v)))}
          />
        </fieldset>
      ))}
      <Field label={t('review.proposal')}>
        <textarea className="input-base" rows={2} value={proposal} onChange={(e) => setProposal(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={left > 0 || busy} onClick={() => void send()}>
          {t('review.submit')}
        </Button>
        {left > 0 && <span className="text-xs text-slate-500 dark:text-slate-400">{t('review.left', { n: left })}</span>}
      </div>
    </div>
  )
}
