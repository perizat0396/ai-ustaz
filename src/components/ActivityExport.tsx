import { useState } from 'react'
import { useI18n } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'
import { Button } from './ui'

/* Выгрузка действий участников команд для главы 3: одна строка — одно действие. Без имён. */

type Row = Record<string, unknown>

/** Supabase отдаёт не больше 1000 строк за раз — читаем страницами, чтобы ничего не потерять. */
async function readAll(table: string, columns: string, order: string): Promise<Row[]> {
  const out: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).order(order).range(from, from + 999)
    if (error) throw new Error(error.message)
    out.push(...((data ?? []) as unknown as Row[]))
    if (!data || data.length < 1000) return out
  }
}

const esc = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v)
  // Текст участника, начинающийся с «=», Excel выполнил бы как формулу.
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function ActivityExport() {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const [profiles, codes, teams, members, works, versions, reviews, comments, contribs] = await Promise.all([
        readAll('profiles', 'id, role', 'id'),
        readAll('participant_codes', 'user_id, code', 'user_id'),
        readAll('teams', 'id, name', 'id'),
        readAll('team_members', 'user_id, team_id', 'user_id'),
        readAll('works', 'id, author_id, team_id, forked_from_id, published_at', 'id'),
        readAll('work_versions', 'id, work_id, version, author_id, note, created_at', 'id'),
        readAll('reviews', 'id, work_id, author_id, version, scores, total, created_at', 'id'),
        readAll('comments', 'id, work_id, author_id, body, created_at', 'id'),
        readAll('contributions', 'id, work_id, author_id, added_items, status, created_at', 'id'),
      ])
      const role = new Map(profiles.map((p) => [p.id, p.role]))
      const code = new Map(codes.map((c) => [c.user_id, c.code]))
      const teamName = new Map(teams.map((x) => [x.id, x.name]))
      const inTeam = new Set(members.map((m) => m.user_id))
      const teamsOf = (u: unknown) => members.filter((m) => m.user_id === u).map((m) => teamName.get(m.team_id)).join('; ')
      const work = new Map(works.map((w) => [w.id, w]))
      const head = ['time', 'user_id', 'participant_code', 'role', 'user_teams', 'action', 'work_id', 'work_team', 'work_author_role', 'other_team', 'cross_level', 'version', 'score_total', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'detail']
      const lines: unknown[][] = []
      const add = (time: unknown, user: unknown, action: string, workId: unknown, x: { v?: unknown; total?: unknown; scores?: unknown; detail?: unknown } = {}) => {
        if (!inTeam.has(user)) return
        const w = work.get(workId)
        const own = w?.author_id === user
        const same = members.some((m) => m.user_id === user && m.team_id === w?.team_id)
        const sc = Array.isArray(x.scores) ? x.scores : []
        lines.push([time, user, code.get(user), role.get(user), teamsOf(user), action, workId, teamName.get(w?.team_id), role.get(w?.author_id),
          w && !same ? 1 : 0, w && !own && role.get(w.author_id) !== role.get(user) ? 1 : 0, x.v, x.total, ...[0, 1, 2, 3, 4, 5].map((i) => sc[i]), x.detail])
      }
      for (const w of works) add(w.published_at, w.author_id, w.forked_from_id ? 'adapt' : 'publish', w.id, { v: 1, detail: w.forked_from_id })
      for (const v of versions) if (Number(v.version) > 1) add(v.created_at, v.author_id, 'edit', v.work_id, { v: v.version, detail: v.note })
      for (const r of reviews) add(r.created_at, r.author_id, 'review', r.work_id, { v: r.version, total: r.total, scores: r.scores })
      for (const c of comments) add(c.created_at, c.author_id, 'comment', c.work_id, { detail: c.body })
      for (const c of contribs) add(c.created_at, c.author_id, c.status === 'merged' ? 'contribution_accepted' : 'contribution', c.work_id, { detail: c.added_items })
      lines.sort((a, b) => String(a[0]).localeCompare(String(b[0])))
      const csv = '\ufeff' + [head, ...lines].map((l) => l.map(esc).join(',')).join('\n')
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `ai-ustaz-activity-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    setBusy(false)
  }

  return (
    <section className="card flex flex-wrap items-center gap-4 p-5">
      <div className="min-w-64 flex-1">
        <h2 className="font-semibold text-slate-900 dark:text-white">{t('act.title')}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('act.hint')}</p>
        {error && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
      <Button disabled={busy} onClick={() => void run()}>
        {t('act.download')}
      </Button>
    </section>
  )
}
