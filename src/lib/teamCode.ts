/** Код из ссылки-приглашения /team?code=… хранится, пока участник регистрируется. */
const KEY = 'ai-ustaz:team-code'

export function rememberTeamCode(search: string) {
  const code = new URLSearchParams(search).get('code')
  if (!code) return
  try {
    localStorage.setItem(KEY, code.slice(0, 40))
  } catch {
    /* хранилище недоступно — код можно ввести вручную */
  }
}

export function pendingTeamCode(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearTeamCode() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
