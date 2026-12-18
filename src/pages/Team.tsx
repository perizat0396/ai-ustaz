import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Team as TeamT } from '@/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { friendlyError } from '@/lib/i18n-team'
import { useStore } from '@/lib/store'
import { clearTeamCode, pendingTeamCode } from '@/lib/teamCode'
import { Avatar, Button, Field, Spinner } from '@/components/ui'
import { IconPlus } from '@/components/Icon'

export function Team() {
  const { teams, loading, loadError } = useStore()
  const { isAdmin, profile } = useAuth()
  const { t } = useI18n()
  const [invited, setInvited] = useState(() => !!pendingTeamCode())
  if (loading || !profile) return <Spinner className="mx-auto text-brand-600" />
  const mine = teams.filter((x) => x.members.some((m) => m.id === profile.id))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t(isAdmin ? 'team.adminTitle' : 'team.title')}</h1>
      {loadError && <p className="text-sm text-rose-600 dark:text-rose-400">{loadError}</p>}
      {isAdmin && <CreateTeam />}
      {(invited || (!isAdmin && mine.length === 0)) && <JoinTeam onJoined={() => setInvited(false)} />}
      {teams.map((x) => (
        <TeamCard key={x.id} team={x} />
      ))}
    </div>
  )
}

function JoinTeam({ onJoined }: { onJoined: () => void }) {
  const navigate = useNavigate()
  const { joinTeam } = useStore()
  const { t } = useI18n()
  const [code, setCode] = useState(pendingTeamCode)
  const [participant, setParticipant] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await joinTeam(code, participant)
      clearTeamCode()
      navigate('/team', { replace: true })
      onJoined()
    } catch (e) {
      clearTeamCode()
      setError(friendlyError(e, t))
    }
    setBusy(false)
  }

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('team.join')}</h2>
      <Field label={t('team.code')} hint={t('team.joinHint')}>
        <input className="input-base font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <Field label={t('team.participant')} hint={t('team.participantHint')}>
        <input className="input-base" maxLength={20} value={participant} onChange={(e) => setParticipant(e.target.value)} />
      </Field>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      <Button type="submit" disabled={busy || !code.trim()}>
        {t('team.joinBtn')}
      </Button>
    </form>
  )
}

function CreateTeam() {
  const { createTeam } = useStore()
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      className="card flex flex-wrap items-end gap-3 p-5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        createTeam(name)
          .then(() => setName(''))
          .catch((err) => setError(friendlyError(err, t)))
      }}
    >
      <div className="min-w-56 flex-1">
        <Field label={t('team.name')}>
          <input className="input-base" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
      <Button type="submit" disabled={!name.trim()}>
        <IconPlus width={15} height={15} /> {t('team.create')}
      </Button>
      {error && <p className="w-full text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </form>
  )
}

function TeamCard({ team }: { team: TeamT }) {
  const { works } = useStore()
  const { t, tRole, tTitle, tType } = useI18n()
  const { isAdmin } = useAuth()
  const [copied, setCopied] = useState(false)
  const list = works.filter((w) => w.teamId === team.id)
  const link = `${window.location.origin}${import.meta.env.BASE_URL}team?code=${team.code}`

  return (
    <section className="card space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{team.name}</h2>
        {isAdmin && (
          <div className="flex items-center gap-3">
            <code className="text-sm text-slate-500 dark:text-slate-400">{team.code}</code>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}
            >
              {copied ? t('team.copied') : t('team.copyLink')}
            </Button>
          </div>
        )}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {t('team.members')} ({team.members.length})
        </p>
        {team.members.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('team.noMembers')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {team.members.map((m) => (
              <li key={m.id} className="flex items-center gap-3">
                <Avatar name={m.name} color={m.avatarColor} size={34} />
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{m.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tRole(m.role)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
          {t('team.works')} ({list.length})
        </p>
        {list.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('team.noWorks')}</p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((w) => (
              <li key={w.id}>
                <Link
                  to={`/work/${w.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <span>
                    <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">{tTitle(w.material)}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {tType(w.material.type)} · {w.author.name}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t('team.progress', { r: w.reviews.length, v: w.version })} · {t(`team.vis.${w.visibility}`)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
