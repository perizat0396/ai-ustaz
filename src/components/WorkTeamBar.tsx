import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Work } from '@/types'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { friendlyError } from '@/lib/i18n-team'
import { useStore } from '@/lib/store'
import { Badge, Button } from './ui'
import { IconEdit, IconUsers } from './Icon'

/** Править материал могут автор и участники его команды. */
// eslint-disable-next-line react-refresh/only-export-components
export function useCanEdit(work: Work | undefined): boolean {
  const { profile } = useAuth()
  const { teams } = useStore()
  if (!work || !profile) return false
  if (work.author.id === profile.id) return true
  return teams.some((x) => x.id === work.teamId && x.members.some((m) => m.id === profile.id))
}

export function WorkTeamBar({ work }: { work: Work }) {
  const { teams, setVisibility } = useStore()
  const { t } = useI18n()
  const canEdit = useCanEdit(work)
  const [error, setError] = useState<string | null>(null)
  if (!canEdit && !work.teamId) return null
  const team = teams.find((x) => x.id === work.teamId)
  const next = work.visibility === 'team' ? 'network' : 'team'

  return (
    <div className="card flex flex-wrap items-center gap-3 p-4">
      {work.teamId && (
        <Badge className="bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <IconUsers width={13} height={13} /> {team ? `${team.name} · ` : ''}
          {t(`team.vis.${work.visibility}`)}
        </Badge>
      )}
      {canEdit && (
        <div className="ml-auto flex flex-wrap gap-2">
          {work.teamId && work.visibility !== 'public' && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setVisibility(work.id, next).catch((e) => setError(friendlyError(e, t)))}
            >
              {next === 'network' ? t('team.share') : t('team.hide')}
            </Button>
          )}
          <Link to={`/work/${work.id}/edit`}>
            <Button size="sm">
              <IconEdit width={14} height={14} /> {t('team.edit')}
            </Button>
          </Link>
        </div>
      )}
      {error && <p className="w-full text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  )
}
