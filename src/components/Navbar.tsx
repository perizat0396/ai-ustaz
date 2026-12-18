import { NavLink, Link } from 'react-router-dom'
import { cx } from '@/lib/utils'
import { useStore } from '@/lib/store'
import { useAuth } from '@/lib/auth'
import { useI18n } from '@/lib/i18n'
import { useTheme } from '@/hooks/useTheme'
import { Avatar, Button } from './ui'
import { IconBookOpen, IconChartBar, IconCompass, IconLibrary, IconMoon, IconSpark, IconSun, IconUser, IconUsers } from './Icon'
import { LogoMark } from './Logo'

const allLinks = [
  { to: '/generate', key: 'nav.generate', icon: IconSpark },
  { to: '/community', key: 'nav.community', icon: IconCompass },
  { to: '/team', key: 'nav.team', icon: IconUsers },
  { to: '/library', key: 'nav.library', icon: IconLibrary },
  { to: '/textbook', key: 'nav.textbook', icon: IconBookOpen },
  { to: '/profile', key: 'nav.profile', icon: IconUser },
] as const

export function Navbar() {
  const { session, profile, isAdmin } = useAuth()
  const { teams } = useStore()
  // «Команда» видна только участникам команд и исследователю.
  const links = allLinks.filter((l) => l.to !== '/team' || isAdmin || teams.length > 0)
  const { theme, toggle } = useTheme()
  const { t, lang, setLang } = useI18n()

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 xl:gap-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-extrabold tracking-tight">
          <LogoMark size={32} />
          <span className="text-slate-900 dark:text-white">
            AI <span className="text-brand-600 dark:text-brand-400">Ustaz</span>
          </span>
        </Link>

        <nav className="hidden items-center lg:flex xl:gap-1">
          {links.map(({ to, key, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-2 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-medium transition xl:px-3',
                  isActive
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                )
              }
            >
              <Icon width={16} height={16} />
              {t(key)}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Переключатель языка интерфейса */}
          <div
            className="flex overflow-hidden rounded-lg border border-slate-200 text-xs font-semibold dark:border-slate-700"
            role="group"
            aria-label={t('nav.uiLang')}
          >
            {(['kk', 'ru'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={cx(
                  'px-2 py-1 transition',
                  lang === l
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800',
                )}
              >
                {l === 'kk' ? 'ҚАЗ' : 'РУС'}
              </button>
            ))}
          </div>

          <button
            onClick={toggle}
            className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label={t('nav.toggleTheme')}
          >
            {theme === 'dark' ? <IconSun width={18} height={18} /> : <IconMoon width={18} height={18} />}
          </button>

          <Link to="/generate" className="hidden sm:block lg:hidden xl:block">
            <Button size="sm">
              <IconSpark width={15} height={15} />
              {t('nav.create')}
            </Button>
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:flex dark:text-slate-300 dark:hover:bg-slate-800"
              title={t('admin.title')}
            >
              <IconChartBar width={17} height={17} />
            </Link>
          )}

          {session && profile ? (
            <Link to="/profile" className="flex items-center gap-2">
              <Avatar name={profile.name} color={profile.avatarColor} size={32} />
            </Link>
          ) : (
            <Link to="/login">
              <Button size="sm" variant="secondary">
                {t('auth.signIn')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* мобильная навигация */}
      <nav className="flex items-center justify-around border-t border-slate-200 px-2 py-1 lg:hidden dark:border-slate-800">
        {links.map(({ to, key, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cx(
                'flex flex-1 flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium',
                isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400',
              )
            }
          >
            <Icon width={18} height={18} />
            {t(key)}
          </NavLink>
        ))}
      </nav>
    </header>
  )
}
