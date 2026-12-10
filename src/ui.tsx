import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ApiError, student, type Api, upload } from './api'
import { useAction, useSession } from './hooks'
import { loginPath } from './navigation'
import {
  categoryNames,
  dateLabel,
  statusNames,
  timeLabel,
  visibilityNames,
  type Profile,
  type Recruitment,
} from './model'

const icons: Record<string, string> = {
  discover: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM15.5 8.5l-2 5-5 2 2-5 5-2Z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  plus: 'M12 5v14M5 12h14',
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  search: 'm21 21-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  filter: 'M4 5h16M7 12h10m-7 7h4',
  chevron: 'm9 18 6-6-6-6',
  down: 'm6 9 6 6 6-6',
  back: 'm15 18-6-6 6-6',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm11-2v4M8 2v4m-5 4h18',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3.9a4 4 0 0 1 0 7.8',
  wallet: 'M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7a1 1 0 0 0 1 1h17v8h-5a4 4 0 0 1 0-8m0 4h.01',
  clipboard: 'M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3M9 2h6v5H9zm-1 10h8m-8 5h5',
  share: 'M12 15V3m-4 4 4-4 4 4m3 5h1a1 1 0 0 1 1 1v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a1 1 0 0 1 1-1h1',
  shield: 'M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Zm-3-10 2 2 4-4',
  check: 'm5 12 4 4L19 6',
  edit: 'm13 6 5 5M4 20l4-.7L20 7a2 2 0 0 0-3-3L5 16Z',
  lock: 'M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 0V7a4 4 0 1 1 8 0v4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3c-.5.3-1 .9-1 2m0 3h.01',
  flag: 'M5 22V3c6-4 8 4 14 0v11c-6 4-8-4-14 0',
  settings:
    'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10-3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  'eye-off':
    'm3 3 18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.2A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.5 17.5 0 0 1-3.2 4.1M6.1 6.1A17.5 17.5 0 0 0 2 12s3.5 7 10 7a10.9 10.9 0 0 0 4.1-.8',
  inbox: 'M4 4h16l2 10v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5L4 4Zm-2 10h6l2 3h4l2-3h6',
}
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name] || icons.inbox} />
    </svg>
  )
}

export function Header({
  title,
  back,
  onBack,
  right,
  subtitle,
}: {
  title: string
  back?: string
  onBack?: () => void
  right?: ReactNode
  subtitle?: ReactNode
}) {
  return (
    <header className="page-header">
      <div className="heading">
        <div className="title-group">
          {back && (
            <Link className="icon-button" to={back} aria-label="返回">
              <Icon name="back" />
            </Link>
          )}
          {onBack && (
            <button type="button" className="icon-button" onClick={onBack} aria-label="返回">
              <Icon name="back" />
            </button>
          )}
          <h1>{title}</h1>
        </div>
        {right}
      </div>
      {subtitle}
    </header>
  )
}
export function Section({
  title,
  children,
  className = '',
  id,
}: {
  title?: string
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={'panel ' + className}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}
export function Failure({ error, retry }: { error?: Error; retry?: () => void }) {
  if (!error) return null
  return (
    <div className="failure" role="alert">
      <span>
        {error.message}
        {error instanceof ApiError && error.requestId && <small> 请求编号 {error.requestId}</small>}
      </span>
      {retry && (
        <button type="button" onClick={retry}>
          重试
        </button>
      )}
    </div>
  )
}
export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon name="inbox" size={25} />
      </span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}
export function Skeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="stack" role="status" aria-label="加载中">
      {Array.from({ length: count }, (_, index) => (
        <div className="panel skeleton" key={index}>
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  )
}
export function Segments({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: [string, ReactNode][]
  value: string
  onChange: (value: string) => void
  label: string
  className?: string
}) {
  return (
    <div className={'segments ' + className} role="group" aria-label={label}>
      {options.map(([key, caption]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>
          {caption}
        </button>
      ))}
    </div>
  )
}
export function RequireStudent({ children }: { children: ReactNode }) {
  const session = useSession()
  const here = useLocation()
  return session ? children : <Navigate to={loginPath(here.pathname + here.search)} replace />
}

export function SecureImage({
  path,
  alt,
  api = student,
  className,
}: {
  path: string
  alt: string
  api?: Api
  className?: string
}) {
  const session = useSession(api)
  const [result, setResult] = useState<{ path: string; signedIn: boolean; url?: string }>()
  const signedIn = Boolean(session)
  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined
    void api
      .blob(path, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setResult({ path, signedIn, url })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ path, signedIn })
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [api, path, signedIn])
  if (result?.path !== path || result.signedIn !== signedIn)
    return (
      <span className="muted" role="status">
        图片加载中
      </span>
    )
  return result.url ? (
    <img className={className} src={result.url} alt={alt} />
  ) : (
    <span className="muted">图片无法读取</span>
  )
}
export function Avatar({
  person,
  context,
  className = '',
}: {
  person: Profile
  context?: string
  className?: string
}) {
  return (
    <span className={'avatar ' + className} aria-hidden="true">
      {person.avatar_id && person.avatar_id !== '0' ? (
        <SecureImage
          path={'/assets/' + person.avatar_id + '/content' + (context ? '?context=' + context : '')}
          alt=""
        />
      ) : (
        (person.nickname || '同').slice(0, 1)
      )}
    </span>
  )
}
export function TeamCard({ team }: { team: Recruitment }) {
  return (
    <Link className="panel team-card" to={'/recruitments/' + team.id}>
      <div className="spread">
        <div className="inline">
          <span className="badge blue">{categoryNames[team.category] || team.category}</span>
          {team.visibility && <span className="badge">{visibilityNames[team.visibility]}</span>}
        </div>
        <span className={'badge ' + (team.status === 'OPEN' ? 'green' : '')}>
          {team.status === 'OPEN'
            ? '缺' + team.remaining_count + '人'
            : statusNames[team.status] || team.status}
        </span>
      </div>
      <h2>{team.title}</h2>
      {team.time_type && (
        <div className="team-meta">
          <Icon name="calendar" size={16} />
          <span>
            {timeLabel(team)} · {team.location_type === 'ONLINE' ? '线上' : team.location || '线下'}
          </span>
        </div>
      )}
      <div className="spread team-foot">
        <div className="inline">
          <Avatar person={team.owner} context={team.id} />
          {team.owner.nickname}
          {team.owner.verified && <span>· 已认证</span>}
        </div>
        <strong>
          {team.confirmed_count}/{team.capacity}人
        </strong>
      </div>
    </Link>
  )
}
export function MenuRow({
  icon,
  label,
  hint,
  to,
}: {
  icon: string
  label: string
  hint?: string
  to: string
}) {
  return (
    <Link className="menu-row" to={to}>
      <Icon name={icon} size={18} />
      <span>{label}</span>
      <small>{hint}</small>
      <Icon name="chevron" size={16} />
    </Link>
  )
}
export function ImageUpload({
  purpose,
  ids,
  onChange,
  onPendingChange,
  max = 3,
  label,
  disabled,
}: {
  purpose: string
  ids: string[]
  onChange: (ids: string[]) => void
  onPendingChange?: (delta: number) => void
  max?: number
  label: string
  disabled?: boolean
}) {
  const action = useAction()
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  function add(files: File[]) {
    if (request.current || !files.length) return
    const controller = new AbortController()
    request.current = controller
    onPendingChange?.(1)
    void action.run(async () => {
      const uploaded = [...ids]
      try {
        for (const file of files) uploaded.push((await upload(file, purpose, controller.signal)).id)
      } catch (error) {
        if (!controller.signal.aborted) throw error
      } finally {
        request.current = null
        onPendingChange?.(-1)
        if (uploaded.length > ids.length) onChange(uploaded)
      }
    })
  }

  return (
    <fieldset className="upload">
      <legend>{label}</legend>
      <div className="inline wrap">
        {ids.map((id, index) => (
          <div className="file-chip" key={id}>
            <span>图片 {index + 1}</span>
            <button
              className="link-button"
              type="button"
              disabled={action.busy || disabled}
              onClick={() => onChange(ids.filter((entry) => entry !== id))}
            >
              移除
            </button>
          </div>
        ))}
        {ids.length < max && (
          <label className="file-button">
            <Icon name="plus" />
            {action.busy ? '上传中…' : '添加图片'}
            <input
              type="file"
              aria-label={label}
              accept="image/jpeg,image/png"
              multiple={max - ids.length > 1}
              disabled={action.busy || disabled}
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files || []).slice(0, max - ids.length)
                event.currentTarget.value = ''
                add(files)
              }}
            />
          </label>
        )}
        {action.busy && (
          <button type="button" className="link-button" onClick={() => request.current?.abort()}>
            取消上传
          </button>
        )}
      </div>
      <Failure error={action.error} />
    </fieldset>
  )
}
export function Field({
  label,
  required,
  error,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  children: ReactNode
}) {
  return (
    <label className="field">
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {children}
      {error && <small className="field-error">{error}</small>}
    </label>
  )
}
export function When({ date, full }: { date?: string; full?: boolean }) {
  return <time dateTime={date}>{dateLabel(date, full)}</time>
}

export function Modal({
  title,
  onClose,
  children,
  className,
  onBackdropClick,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  onBackdropClick?: () => void
}) {
  const [closing, setClosing] = useState(false)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!closing) return
    const timer = window.setTimeout(() => close.current(), 160)
    return () => window.clearTimeout(timer)
  }, [closing])
  const requestClose = () => {
    if (closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
  }
  return (
    <dialog
      className={className}
      data-closing={closing || undefined}
      ref={(element) => {
        if (element && !element.open) element.showModal()
      }}
      aria-label={title}
      onClick={(event) => {
        if (!onBackdropClick || event.target !== event.currentTarget) return
        const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
          requestClose()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
    >
      <Section>
        <div className="spread">
          <h2>{title}</h2>
          <button type="button" className="link-button" onClick={requestClose}>
            关闭
          </button>
        </div>
        {children}
      </Section>
    </dialog>
  )
}
