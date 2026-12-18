import { useI18n } from '@/lib/i18n'
import { uid } from '@/lib/utils'
import { Button } from './ui'
import { IconPlus, IconTrash } from './Icon'

/* Один редактор на все типы материалов: обходит содержание и показывает поле для каждого
 * текста. Служебные поля (id, kind, format…) не показываются и не меняются. */

type Json = string | number | boolean | null | undefined | Json[] | { [k: string]: Json }
type Obj = { [k: string]: Json }

const HIDDEN = new Set(['id', 'kind', 'format', 'tone', 'language'])
/** Номер правильного варианта → список, из которого он выбирается. */
const INDEX_OF: Record<string, string> = { correctIndex: 'options', oddIndex: 'items' }
const CODE = new Set(['code', 'starterCode', 'solution'])

/** Пустой элемент по образцу соседнего: структура та же, тексты пустые, id новый. */
function blank(v: Json, key = ''): Json {
  if (key === 'id') return uid('it')
  if (key === 'kind' || key === 'format' || key === 'language') return v
  if (typeof v === 'string') return ''
  if (typeof v === 'number') return key in INDEX_OF ? 0 : v
  if (Array.isArray(v)) return v.map((x) => blank(x))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x, k)]))
  return v
}

export function ContentEditor<T extends object>({ value, onChange }: { value: T; onChange: (v: T) => void }) {
  return <ObjectFields value={value as unknown as Obj} onChange={(v) => onChange(v as unknown as T)} />
}

function ObjectFields({ value, onChange }: { value: Obj; onChange: (v: Obj) => void }) {
  return (
    <div className="space-y-4">
      {Object.entries(value).map(([k, v]) =>
        HIDDEN.has(k) || v === undefined || v === null || typeof v === 'boolean' ? null : (
          <Node key={k} name={k} value={v} parent={value} onChange={(x) => onChange({ ...value, [k]: x })} onParent={onChange} />
        ),
      )}
    </div>
  )
}

function Node({
  name,
  value,
  parent,
  onChange,
  onParent,
}: {
  name: string
  value: Json
  parent: Obj
  onChange: (v: Json) => void
  onParent: (v: Obj) => void
}) {
  const { t } = useI18n()
  const label = t(`f.${name}`)
  const caption = 'mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300'

  if (name in INDEX_OF) {
    const items = parent[INDEX_OF[name]]
    if (!Array.isArray(items) || items.length === 0) return null
    return (
      <label className="block">
        <span className={caption}>{name === 'correctIndex' ? t('edit.correct') : label}</span>
        <select className="input-base" value={Number(value)} onChange={(e) => onChange(Number(e.target.value))}>
          {items.map((o, i) => (
            <option key={i} value={i}>
              {i + 1}. {String(o) || t('edit.emptyOption', { n: i + 1 })}
            </option>
          ))}
        </select>
      </label>
    )
  }
  if (typeof value === 'number') {
    return (
      <label className="block">
        <span className={caption}>{label}</span>
        <input type="number" min={0} className="input-base w-32" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value)))} />
      </label>
    )
  }
  if (typeof value === 'string') {
    return (
      <label className="block">
        <span className={caption}>{label}</span>
        <TextBox value={value} onChange={onChange} code={CODE.has(name)} />
      </label>
    )
  }
  if (Array.isArray(value)) {
    const remove = (i: number) => {
      const next = value.filter((_, k) => k !== i)
      // Номер правильного ответа должен указывать на тот же вариант, что и до удаления.
      const idxKey = Object.keys(INDEX_OF).find((k) => INDEX_OF[k] === name && typeof parent[k] === 'number')
      if (!idxKey) return onChange(next)
      const cur = parent[idxKey] as number
      onParent({ ...parent, [name]: next, [idxKey]: cur > i ? cur - 1 : cur === i ? 0 : cur })
    }
    const simple = value.every((x) => typeof x === 'string')
    // У вопроса «впишите ответ» вариантов нет — добавлять их не предлагаем.
    if (name === 'options' && value.length === 0) return null
    return (
      <div>
        <p className={caption}>{label}</p>
        <div className={simple ? 'space-y-2' : 'space-y-4'}>
          {value.map((x, i) => (
            <div
              key={x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' ? x.id : i}
              className={simple ? 'flex items-start gap-2' : 'rounded-xl border border-slate-200 p-4 dark:border-slate-800'}
            >
              {simple ? (
                <>
                  <div className="flex-1">
                    <TextBox label={`${label} ${i + 1}`} value={x as string} onChange={(v) => onChange(value.map((y, k) => (k === i ? v : y)))} />
                  </div>
                  {value.length > 1 && <RemoveButton onClick={() => remove(i)} />}
                </>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{i + 1}</span>
                    {value.length > 1 && <RemoveButton onClick={() => remove(i)} />}
                  </div>
                  <ObjectFields value={x as Obj} onChange={(v) => onChange(value.map((y, k) => (k === i ? v : y)))} />
                </>
              )}
            </div>
          ))}
        </div>
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          onClick={() => onChange([...value, value.length ? blank(value[value.length - 1]) : ''])}
        >
          <IconPlus width={13} height={13} /> {t('edit.add')}
        </Button>
      </div>
    )
  }
  if (value && typeof value === 'object') {
    return (
      <fieldset className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</legend>
        <ObjectFields value={value} onChange={onChange} />
      </fieldset>
    )
  }
  return null
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  const { t } = useI18n()
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('edit.remove')}
      title={t('edit.remove')}
      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
    >
      <IconTrash width={16} height={16} />
    </button>
  )
}

function TextBox({ value, onChange, code, label }: { value: string; onChange: (v: string) => void; code?: boolean; label?: string }) {
  const rows = Math.min(14, Math.max(1, value.split('\n').length, Math.ceil(value.length / 90)))
  return (
    <textarea
      aria-label={label}
      className={code ? 'input-base font-mono text-xs' : 'input-base'}
      rows={rows}
      spellCheck={!code}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}
