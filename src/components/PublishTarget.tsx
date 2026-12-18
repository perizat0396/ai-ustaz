import { useState } from 'react'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { useStore } from '@/lib/store'

function useMyTeams() {
  const { teams } = useStore()
  const { profile } = useAuth()
  return teams.filter((x) => x.members.some((m) => m.id === profile?.id))
}

/** Куда публиковать: участнику команды по умолчанию предлагается его команда. Пустая строка — всем. */
export function usePublishTarget(): [string, (v: string) => void] {
  const mine = useMyTeams()
  const [picked, setPicked] = useState<string | null>(null)
  return [picked ?? mine[0]?.id ?? '', setPicked]
}

export function PublishTarget({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const mine = useMyTeams()
  const { t } = useI18n()
  if (mine.length === 0) return null
  return (
    <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
      {t('team.target')}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input-base w-auto py-1.5 text-xs">
        {mine.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
        <option value="">{t('team.targetAll')}</option>
      </select>
    </label>
  )
}
