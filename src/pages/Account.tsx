import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError, query, student } from '../api'
import { useAction, useResource, useSession } from '../hooks'
import { statusNames, type Me, type Profile, type Verification } from '../model'
import {
  Empty,
  Failure,
  Field,
  Header,
  Icon,
  ImageUpload,
  Modal,
  Section,
  SecureImage,
  Segments,
  Skeleton,
  When,
} from '../ui'
import { safePath } from '../navigation'
import { SchoolFields } from './Discover'

type Channel = 'phone' | 'email'
type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error'
type Proof = { contact: string; code: string; challenge_id: string }
const blankProof: Proof = { contact: '', code: '', challenge_id: '' }
const validPhone = (value: string) => /^1[3-9]\d{9}$/.test(value.replace(/^\+86/, ''))
const validEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254
const validUsername = (value: string) => /^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(value)
const validPassword = (value: string) => value.length >= 8 && value.length <= 72
const validContact = (channel: Channel, value: string) =>
  channel === 'email' ? validEmail(value) : validPhone(value)
const validProof = (channel: Channel, value: Proof) =>
  validContact(channel, value.contact) && /^\d{6}$/.test(value.code) && Boolean(value.challenge_id)

function ChallengeFields({
  channel,
  purpose,
  proof,
  onChange,
  label,
  sendInline = false,
}: {
  channel: Channel
  purpose: string
  proof: Proof
  onChange: (value: Proof) => void
  label?: string
  sendInline?: boolean
}) {
  const [expires, setExpires] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const action = useAction()
  const id = useId()
  useEffect(() => {
    if (!expires) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((expires - Date.now()) / 1000)))
    const timer = window.setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [expires])
  const start = (seconds: number) => {
    setRemaining(seconds)
    setExpires(Date.now() + seconds * 1000)
  }
  const email = channel === 'email'
  const contactKey = email ? 'email' : 'phone'
  const contactLabel = label || (email ? '邮箱' : '手机号')
  const contactInput = (
    <input
      id={sendInline ? id : undefined}
      type={email ? 'email' : 'tel'}
      autoComplete={email ? 'email' : 'tel-national'}
      disabled={action.busy}
      inputMode={email ? 'email' : 'tel'}
      maxLength={email ? 254 : 14}
      value={proof.contact}
      onChange={(event) => onChange({ ...blankProof, contact: event.target.value.trim() })}
      placeholder={email ? 'name@example.com' : '+86'}
    />
  )
  const sendButton = (
    <button
      type="button"
      className="button"
      disabled={!validContact(channel, proof.contact) || remaining > 0 || action.busy}
      onClick={() =>
        void action.run(async () => {
          try {
            const result = await student.getJson<{ challenge_id: string; resend_after: number }>(
              email ? '/auth/email-challenges' : '/auth/sms-challenges',
              { method: 'POST', body: { purpose, [contactKey]: proof.contact } },
            )
            onChange({ ...proof, code: '', challenge_id: result.challenge_id })
            start(result.resend_after || 60)
          } catch (error) {
            if (error instanceof ApiError && error.retryAfter) start(error.retryAfter)
            throw error
          }
        })
      }
    >
      {remaining ? remaining + ' 秒后可重发' : action.busy ? '发送中…' : '获取验证码'}
    </button>
  )
  return (
    <div className="form-grid">
      {sendInline ? (
        <div className="field">
          <label htmlFor={id}>
            {contactLabel}
            <b aria-hidden="true"> *</b>
          </label>
          <div className="contact-code-row">
            {contactInput}
            {sendButton}
          </div>
        </div>
      ) : (
        <Field label={contactLabel} required>
          {contactInput}
        </Field>
      )}
      <Field label={email ? '邮箱验证码' : '短信验证码'} required>
        <input
          type="text"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={6}
          disabled={action.busy}
          value={proof.code}
          onChange={(event) => onChange({ ...proof, code: event.target.value.replace(/\D/g, '') })}
        />
      </Field>
      {!sendInline && sendButton}
      <Failure error={action.error} />
    </div>
  )
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  minLength?: number
}) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        <b aria-hidden="true"> *</b>
      </label>
      <div className="password-field">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={72}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? '隐藏密码' : '显示密码'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon name={visible ? 'eye' : 'eye-off'} size={18} />
        </button>
      </div>
    </div>
  )
}

export function Login() {
  const [params] = useSearchParams()
  const returnTo = safePath(params.get('return_to'))
  const session = useSession()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [username, setUsername] = useState('')
  const [usernameLookup, setUsernameLookup] = useState<{ username: string; status: UsernameStatus }>()
  const [proof, setProof] = useState(blankProof)
  const [agreed, setAgreed] = useState(false)
  const [reading, setReading] = useState(false)
  const action = useAction()
  useEffect(() => {
    if (mode !== 'register' || !validUsername(username)) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setUsernameLookup({ username, status: 'checking' })
      void student
        .getJson<{ available: boolean }>(
          '/auth/username-availability?username=' + encodeURIComponent(username),
          { signal: controller.signal },
        )
        .then((result) => {
          if (!controller.signal.aborted) {
            setUsernameLookup({ username, status: result.available ? 'available' : 'taken' })
          }
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          setUsernameLookup({
            username,
            status: error instanceof ApiError && error.code === 'invalid_username' ? 'invalid' : 'error',
          })
        })
    }, 400)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [mode, username])
  const usernameStatus: UsernameStatus =
    mode !== 'register' || !username
      ? 'idle'
      : !validUsername(username)
        ? 'invalid'
        : usernameLookup?.username === username
          ? usernameLookup.status
          : 'checking'
  if (session) return <Navigate to={returnTo} replace />
  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setAccount('')
    setPassword('')
    setConfirmation('')
    setUsername('')
    setUsernameLookup(undefined)
    setProof(blankProof)
    setAgreed(false)
    action.clear()
  }
  const submit = () => {
    void action.run(async () => {
      if (mode === 'register' && password !== confirmation) throw new Error('两次输入的密码不一致')
      try {
        const result = await student.login(
          mode === 'register' ? '/auth/register' : '/auth/login',
          mode === 'register'
            ? {
                email: proof.contact,
                code: proof.code,
                challenge_id: proof.challenge_id,
                username,
                password,
                agreement_version: 'v1',
                return_to: returnTo,
              }
            : { account: account.trim(), password, return_to: returnTo },
        )
        navigate(safePath(result.return_to || returnTo), { replace: true })
      } catch (error) {
        if (mode === 'register' && error instanceof ApiError && error.code === 'username_unavailable') {
          setUsernameLookup({ username, status: 'taken' })
        }
        throw error
      }
    })
  }
  const loginReady = account.trim().length > 0 && password.length > 0
  const registerReady =
    validProof('email', proof) &&
    (usernameStatus === 'available' || usernameStatus === 'error') &&
    validPassword(password) &&
    password === confirmation &&
    agreed
  return (
    <>
      <Header title={mode === 'login' ? '登录' : '注册'} back="/" />
      <main className="page stack login-page">
        <Section>
          <Segments
            label="登录或注册"
            value={mode}
            onChange={(value) => switchMode(value === 'register' ? 'register' : 'login')}
            options={[
              ['login', '登录'],
              ['register', '注册'],
            ]}
          />
          <form
            className="form-grid login-form"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            {mode === 'login' ? (
              <>
                <Field label="用户名或邮箱" required>
                  <input
                    autoComplete="username"
                    maxLength={254}
                    value={account}
                    onChange={(event) => setAccount(event.target.value)}
                    placeholder="用户名或邮箱"
                  />
                </Field>
                <PasswordField
                  label="密码"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                />
              </>
            ) : (
              <>
                <ChallengeFields
                  channel="email"
                  purpose="register"
                  proof={proof}
                  onChange={setProof}
                  sendInline
                />
                <Field label="用户名" required>
                  <input
                    autoComplete="username"
                    minLength={3}
                    maxLength={20}
                    value={username}
                    onChange={(event) => {
                      const next = event.target.value.trim()
                      setUsername(next)
                      if (usernameLookup && usernameLookup.username !== next) setUsernameLookup(undefined)
                    }}
                    placeholder="3–20 位，以字母开头"
                  />
                </Field>
                <small
                  aria-live="polite"
                  className={
                    usernameStatus === 'taken' || usernameStatus === 'invalid'
                      ? 'field-error'
                      : usernameStatus === 'available'
                        ? 'field-success'
                        : 'muted'
                  }
                >
                  {usernameStatus === 'checking'
                    ? '正在检查用户名…'
                    : usernameStatus === 'available'
                      ? '用户名可用'
                      : usernameStatus === 'taken'
                        ? '该用户名已被使用，请换一个'
                        : usernameStatus === 'invalid'
                          ? '用户名需为 3–20 位，以字母开头，仅含字母、数字或下划线'
                          : usernameStatus === 'error'
                            ? '暂时无法检查用户名，提交时会再次校验'
                            : '可使用字母、数字和下划线，登录时不区分大小写。'}
                </small>
                <PasswordField
                  label="密码（8–72 位）"
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  minLength={8}
                />
                <PasswordField
                  label="确认密码"
                  value={confirmation}
                  onChange={setConfirmation}
                  autoComplete="new-password"
                  minLength={8}
                />
                {confirmation.length > 0 && password !== confirmation && (
                  <small className="field-error">两次输入的密码不一致</small>
                )}
                <label className="check-label">
                  <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
                  我已阅读并同意账号与隐私说明
                </label>
                <button className="link-button accent" type="button" onClick={() => setReading(true)}>
                  阅读账号与隐私说明
                </button>
              </>
            )}
            <Failure error={action.error} />
            <button
              className="button primary"
              disabled={action.busy || (mode === 'login' ? !loginReady : !registerReady)}
            >
              {action.busy ? (mode === 'login' ? '登录中…' : '注册中…') : mode === 'login' ? '登录' : '注册并登录'}
            </button>
          </form>
          <button
            className="link-button"
            type="button"
            onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? '还没有账号？立即注册' : '已有账号？现在去登录'}
          </button>
        </Section>
        <Link className="link-button" to="/account-appeal">
          账号受限申诉
        </Link>
        {reading && (
          <Modal title="账号与隐私说明" onClose={() => setReading(false)}>
            <p>
              邮箱用于注册验证、登录和安全验证；用户名和密码用于后续登录，请妥善保管。手机号可在注册后绑定，用于安全验证。公开资料展示昵称和已授权展示的校园身份信息。请勿在公开招募填写邮箱、手机号、学号、真实姓名或联系二维码。
            </p>
            <p>
              校园认证材料用于人工审核。联系方式由发起人设置，仅在具备查看权限的队伍成员中开放。账号设置提供邮箱、手机号的绑定与换绑及注销申请入口。
            </p>
          </Modal>
        )}
      </main>
    </>
  )
}

export function VerificationPage({ reloadMe }: { reloadMe: () => void }) {
  const [params] = useSearchParams()
  const returnTo = safePath(params.get('return_to'), '/me')
  const verification = useResource<Verification>('/me/verification')
  const help = useResource<{ review_hours: string }>('/help')
  const action = useAction()
  const [show, setShow] = useState(false)
  const [selected, setSelected] = useState('')
  const detail = useResource<{
    document: { name: string; student_no: string; note: string }
    asset_ids: string[]
  }>(selected ? '/verification-requests/' + selected : null)
  const latest = verification.data?.requests?.[0]
  return (
    <>
      <Header title="校园认证" back={returnTo} />
      <main className="page stack">
        <Failure error={verification.error} retry={verification.reload} />
        <Failure error={action.error} />
        {verification.loading && <Skeleton count={1} />}
        {verification.data && (
          <Section
            title={
              verification.data.status === 'PENDING'
                ? '校园身份审核中'
                : statusNames[verification.data.status] || '校园认证'
            }
          >
            {help.data?.review_hours && <p>审核时段 {help.data.review_hours}</p>}
            {verification.data.verified && (
              <p>
                认证有效期至 <When date={verification.data.identity?.valid_until} full />
              </p>
            )}
            {latest?.reason && <p>审核说明 {latest.reason}</p>}
            {latest?.status === 'PENDING' ? (
              <button
                className="button danger"
                disabled={action.busy}
                onClick={() => {
                  if (window.confirm('撤回这份校园认证申请？'))
                    void action.run(async () => {
                      await student.getJson('/verification-requests/' + latest.id + '/withdraw', {
                        method: 'POST',
                        body: { version: latest.version },
                      })
                      verification.reload()
                      reloadMe()
                    })
                }}
              >
                撤回审核申请
              </button>
            ) : (
              <button className="button primary" onClick={() => setShow((value) => !value)}>
                {show ? '收起认证表单' : verification.data.verified ? '提交续期认证' : '填写认证申请'}
              </button>
            )}
          </Section>
        )}
        {show && (
          <VerificationForm
            onDone={() => {
              setShow(false)
              verification.reload()
              reloadMe()
            }}
          />
        )}
        {verification.data?.requests?.length ? (
          <Section title="认证记录">
            {verification.data.requests.map((item) => (
              <div className="menu-row" key={item.id}>
                <span>{statusNames[item.status] || item.status}</span>
                <small>
                  <When date={item.created_at} />
                </small>
                <button className="link-button accent" onClick={() => setSelected(item.id)}>
                  查看
                </button>
              </div>
            ))}
          </Section>
        ) : null}
        {latest && ['REJECTED', 'REVOKED'].includes(verification.data?.status || '') && (
          <Link
            className="button"
            to={query('/me/appeals', { object_type: 'VERIFICATION', object_id: latest.id })}
          >
            提交认证申诉
          </Link>
        )}
        {selected && (
          <Modal title="认证申请材料" onClose={() => setSelected('')}>
            {detail.loading && <Skeleton count={1} />}
            <Failure error={detail.error} retry={detail.reload} />
            {detail.data && (
              <div className="stack">
                <p>姓名 {detail.data.document.name}</p>
                <p>学号 {detail.data.document.student_no}</p>
                {detail.data.document.note && <p>{detail.data.document.note}</p>}
                <div className="photo-grid">
                  {detail.data.asset_ids?.map((id) => (
                    <SecureImage
                      key={id}
                      path={'/assets/' + id + '/content'}
                      alt="本人提交的认证材料"
                      className="asset-photo"
                    />
                  ))}
                </div>
              </div>
            )}
          </Modal>
        )}
      </main>
    </>
  )
}

function VerificationForm({ onDone }: { onDone: () => void }) {
  const [school, setSchool] = useState('')
  const [campus, setCampus] = useState('')
  const [ids, setIds] = useState<string[]>([])
  const [uploads, setUploads] = useState(0)
  const [suggest, setSuggest] = useState(false)
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void action.run(async () => {
      if (!ids.length) throw new Error('请上传至少一张清晰的校园身份证明')
      const expires = String(form.get('expires') || '')
      await student.getJson('/verification-requests', {
        method: 'POST',
        body: {
          school_id: school,
          campus_id: campus,
          name: String(form.get('name')).trim(),
          student_no: String(form.get('student_no')).trim(),
          note: form.get('note'),
          asset_ids: ids,
          consent_version: 'v1',
          card_expires_at: expires ? new Date(expires + 'T23:59:59+08:00').toISOString() : undefined,
        },
      })
      onDone()
    })
  }
  return (
    <>
      <Section title="填写校园身份">
        <form className="form-grid" onSubmit={submit}>
          <SchoolFields
            schoolId={school}
            campusId={campus}
            onSchool={(value) => {
              setSchool(value)
              setCampus('')
            }}
            onCampus={setCampus}
            required
          />
          <button type="button" className="link-button accent" onClick={() => setSuggest(true)}>
            找不到学校或校区
          </button>
          <Field label="真实姓名" required>
            <input name="name" required minLength={2} maxLength={50} autoComplete="name" />
          </Field>
          <Field label="学号" required>
            <input name="student_no" required minLength={2} maxLength={40} autoComplete="off" />
          </Field>
          <Field label="证件有效期（选填）">
            <input name="expires" type="date" />
          </Field>
          <Field label="补充说明（选填）">
            <textarea name="note" rows={2} maxLength={300} />
          </Field>
          <ImageUpload
            purpose="VERIFICATION"
            ids={ids}
            onChange={setIds}
            onPendingChange={(delta) => setUploads((count) => count + delta)}
            label="校园身份证明（1–3 张，每张不超过 10 MB）"
          />
          <label className="check-label">
            <input type="checkbox" required />
            我同意将以上信息用于校园身份人工审核
          </label>
          <p className="muted">申请材料仅限本人和具备审核权限的工作人员查看。</p>
          <Failure error={action.error} />
          <button className="button primary" disabled={action.busy || uploads > 0}>
            提交审核
          </button>
        </form>
      </Section>
      {suggest && <SchoolSuggestion close={() => setSuggest(false)} />}
    </>
  )
}

function SchoolSuggestion({ close }: { close: () => void }) {
  const action = useAction()
  const [done, setDone] = useState(false)
  return (
    <Modal title="学校或校区补录" onClose={close}>
      {done ? (
        <p role="status">补录申请已提交，处理结果会通过站内消息通知。</p>
      ) : (
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            void action.run(async () => {
              await student.getJson('/school-suggestions', { method: 'POST', body: Object.fromEntries(data) })
              setDone(true)
            })
          }}
        >
          <Field label="学校全名" required>
            <input name="school" required maxLength={100} />
          </Field>
          <Field label="校区名称">
            <input name="campus" maxLength={100} />
          </Field>
          <Field label="所在城市" required>
            <input name="city" required maxLength={50} />
          </Field>
          <Failure error={action.error} />
          <button className="button primary" disabled={action.busy}>
            提交补录
          </button>
        </form>
      )}
    </Modal>
  )
}

export function ProfilePage({ me, reload }: { me?: Me; reload: () => void }) {
  return (
    <>
      <Header title="个人资料" back="/me" />
      <main className="page">
        {me ? (
          <ProfileForm key={me.account.id} profile={me.account} reload={reload} />
        ) : (
          <Skeleton count={1} />
        )}
      </main>
    </>
  )
}
function ProfileForm({ profile, reload }: { profile: Profile; reload: () => void }) {
  const [avatar, setAvatar] = useState(
    profile.avatar_id && profile.avatar_id !== '0' ? [profile.avatar_id] : [],
  )
  const [done, setDone] = useState(false)
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  return (
    <Section>
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const items = (key: string) =>
            String(data.get(key) || '')
              .split(/[、，,]/u)
              .map((item) => item.trim())
              .filter(Boolean)
          void action.run(async () => {
            await student.getJson('/me', {
              method: 'PATCH',
              body: {
                nickname: data.get('nickname'),
                bio: data.get('bio'),
                interests: items('interests'),
                skills: items('skills'),
                avatar_id: avatar[0] || '0',
              },
            })
            reload()
            setDone(true)
          })
        }}
      >
        <ImageUpload
          purpose="AVATAR"
          ids={avatar}
          onChange={setAvatar}
          onPendingChange={(delta) => setUploads((count) => count + delta)}
          label="头像（不超过 5 MB）"
          max={1}
        />
        <Field required label="昵称">
          <input name="nickname" minLength={2} maxLength={20} required defaultValue={profile.nickname} />
        </Field>
        <Field label="个人介绍">
          <textarea name="bio" rows={4} maxLength={200} defaultValue={profile.bio} />
        </Field>
        <Field label="兴趣（用顿号分隔）">
          <input name="interests" defaultValue={profile.interests?.join('、')} />
        </Field>
        <Field label="技能（用顿号分隔）">
          <input name="skills" defaultValue={profile.skills?.join('、')} />
        </Field>
        <Failure error={action.error} />
        {done && (
          <p className="banner" role="status">
            个人资料已保存
          </p>
        )}
        <button className="button primary" disabled={action.busy || uploads > 0}>
          保存资料
        </button>
      </form>
    </Section>
  )
}

export function Settings({
  username,
  email,
  phone,
  reload,
}: {
  username?: string
  email?: string
  phone?: string
  reload: () => void
}) {
  const navigate = useNavigate()
  const [flow, setFlow] = useState<'bind-phone' | 'bind-email' | 'change' | 'change-email' | 'deletion'>()
  const [old, setOld] = useState(blankProof)
  const [next, setNext] = useState(blankProof)
  const [confirmed, setConfirmed] = useState(false)
  const action = useAction()
  const deletionChannel: Channel = phone ? 'phone' : 'email'
  const flowChannel: Channel =
    flow === 'bind-email' || flow === 'change-email' || (flow === 'deletion' && deletionChannel === 'email')
      ? 'email'
      : 'phone'
  const title =
    flow === 'bind-phone'
      ? '绑定手机号'
      : flow === 'bind-email'
        ? '绑定邮箱'
        : flow === 'change'
          ? '更换手机号'
          : flow === 'change-email'
            ? '更换邮箱'
            : '申请注销账号'
  return (
    <>
      <Header title="账号与隐私" back="/me" />
      <main className="page stack">
        <Section title="登录账号">
          <p>{username || '未设置'}</p>
          <small className="muted">用户名用于登录，可在登录页使用用户名或邮箱。</small>
        </Section>
        <Section title="登录邮箱">
          <p>{email || '未绑定'}</p>
          <button
            className="link-button accent"
            onClick={() => {
              setOld(blankProof)
              setNext(blankProof)
              setFlow(email ? 'change-email' : 'bind-email')
            }}
          >
            {email ? '更换邮箱' : '绑定邮箱'}
          </button>
          {!email && <p className="muted">绑定邮箱后可用于安全验证，手机号仍可继续使用。</p>}
        </Section>
        <Section title="手机号">
          <p>{phone ? phone.replace(/^\+86/, '').replace(/(\d{3})\d{4}(\d{4})$/, '$1****$2') : '未绑定'}</p>
          <button
            className="link-button accent"
            onClick={() => {
              setOld(blankProof)
              setNext(blankProof)
              setFlow(phone ? 'change' : 'bind-phone')
            }}
          >
            {phone ? '更换手机号' : '绑定手机号'}
          </button>
        </Section>
        <Section title="账号操作">
          <div className="inline wrap">
            <button
              className="button"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await student.getJson('/auth/logout', { method: 'POST' })
                  student.set(null)
                  navigate('/', { replace: true })
                })
              }
            >
              退出登录
            </button>
            <button
              className="button danger"
              onClick={() => {
                setOld(blankProof)
                setConfirmed(false)
                setFlow('deletion')
              }}
            >
              申请注销
            </button>
          </div>
          <Failure error={action.error} />
        </Section>
        {flow && (
          <Modal title={title} onClose={() => setFlow(undefined)}>
            <div className="form-grid">
              <ChallengeFields
                key={flow}
                channel={flowChannel}
                purpose={
                  flow === 'change' || flow === 'change-email'
                    ? 'change_old'
                    : flow === 'deletion'
                      ? 'deletion'
                      : 'bind'
                }
                proof={old}
                onChange={setOld}
                label={
                  flow === 'change'
                    ? '当前绑定手机号'
                    : flow === 'change-email'
                      ? '当前登录邮箱'
                      : flow === 'deletion' && deletionChannel === 'email'
                      ? '登录邮箱'
                      : flow === 'bind-email'
                        ? '邮箱'
                        : '手机号'
                }
              />
              {flow === 'change' ? (
                <ChallengeFields channel="phone" purpose="change_new" proof={next} onChange={setNext} label="新手机号" />
              ) : null}
              {flow === 'change-email' ? (
                <ChallengeFields channel="email" purpose="change_new" proof={next} onChange={setNext} label="新邮箱" />
              ) : null}
              {flow === 'deletion' ? (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  确认注销，提交后账号将立即冻结并进入清理流程
                </label>
              ) : null}
              <Failure error={action.error} />
              <button
                className={'button ' + (flow === 'deletion' ? 'danger' : 'primary')}
                disabled={
                  !validProof(flowChannel, old) ||
                  (flow === 'change'
                    ? !validProof('phone', next)
                    : flow === 'change-email'
                      ? !validProof('email', next)
                      : flow === 'deletion' && !confirmed) ||
                  action.busy
                }
                onClick={() =>
                  void action.run(async () => {
                    if (flow === 'bind-email') {
                      await student.getJson('/me/email-bind', {
                        method: 'POST',
                        body: { email: old.contact, code: old.code, challenge_id: old.challenge_id },
                      })
                      setFlow(undefined)
                      reload()
                      return
                    }
                    if (flow === 'bind-phone') {
                      await student.getJson('/me/phone-bind', {
                        method: 'POST',
                        body: { phone: old.contact, code: old.code, challenge_id: old.challenge_id },
                      })
                      setFlow(undefined)
                      reload()
                      return
                    }
                    if (flow === 'change-email') {
                      await student.getJson('/me/email-change', {
                        method: 'POST',
                        body: {
                          old: { email: old.contact, code: old.code, challenge_id: old.challenge_id },
                          new: { email: next.contact, code: next.code, challenge_id: next.challenge_id },
                        },
                      })
                      student.set(null)
                      navigate('/login', { replace: true })
                      return
                    }
                    await student.getJson(
                      flow === 'change' ? '/me/phone-change' : '/me/deletion-request',
                      {
                        method: 'POST',
                        body:
                          flow === 'change'
                            ? {
                                old: { phone: old.contact, code: old.code, challenge_id: old.challenge_id },
                                new: { phone: next.contact, code: next.code, challenge_id: next.challenge_id },
                              }
                            : deletionChannel === 'email'
                              ? { email: old.contact, code: old.code, challenge_id: old.challenge_id, confirmed }
                              : { phone: old.contact, code: old.code, challenge_id: old.challenge_id, confirmed },
                      },
                    )
                    student.set(null)
                    navigate(flow === 'change' ? '/login' : '/', { replace: true })
                  })
                }
              >
                {flow === 'deletion'
                  ? '确认注销'
                  : flow === 'change' || flow === 'change-email'
                    ? '确认换绑'
                    : '确认绑定'}
              </button>
            </div>
          </Modal>
        )}
      </main>
    </>
  )
}

export function Help() {
  const state = useResource<{ review_hours: string; appeal_help: string }>('/help')
  const session = useSession()
  return (
    <>
      <Header title="帮助与反馈" back="/me" />
      <main className="page stack">
        <Failure error={state.error} retry={state.reload} />
        {state.loading && <Skeleton count={1} />}
        {state.data && (
          <Section title="审核与申诉">
            <p>审核时段 {state.data.review_hours || '请关注站内消息'}</p>
            {state.data.appeal_help && <p>{state.data.appeal_help}</p>}
          </Section>
        )}
        <Section title="常见问题">
          <p>公开招募可直接浏览。发布或加入队伍需要通过校园认证。</p>
          <p>加入后可在招募详情查看发起人设置的联系方式，活动结束或取消后会关闭联系入口。</p>
        </Section>
        <Link className="button" to={session ? '/me/appeals' : '/account-appeal'}>
          {session ? '查看我的申诉' : '账号受限申诉'}
        </Link>
      </main>
    </>
  )
}

type Appeal = { id: string; status: string; resolution?: string; message?: string }
export function AccountAppeal() {
  const [channel, setChannel] = useState<Channel>('email')
  const [proof, setProof] = useState(blankProof)
  const [statusMode, setStatusMode] = useState(false)
  const [result, setResult] = useState<Appeal>()
  const action = useAction()
  const contactKey = channel === 'email' ? 'email' : 'phone'
  return (
    <>
      <Header title="账号受限申诉" back="/login" />
      <main className="page stack">
        <Section>
          <button
            className="link-button accent"
            onClick={() => {
              setStatusMode((value) => !value)
              setProof(blankProof)
              setResult(undefined)
            }}
          >
            {statusMode ? '提交申诉' : '查询申诉进度'}
          </button>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              const data = new FormData(event.currentTarget)
              void action.run(async () => {
                const id = String(data.get('id') || '')
                const identity = { [contactKey]: proof.contact, code: proof.code, challenge_id: proof.challenge_id }
                const response = await student.getJson<Appeal>(
                  '/auth/account-appeals' + (statusMode ? '/' + id + '/status' : ''),
                  {
                    method: 'POST',
                    body: statusMode ? identity : { ...identity, message: data.get('message') },
                  },
                )
                setResult(response)
                setProof(blankProof)
              })
            }}
          >
            <ChallengeFields key={channel} channel={channel} purpose="appeal" proof={proof} onChange={setProof} />
            <button
              className="link-button"
              type="button"
              onClick={() => {
                setChannel(channel === 'email' ? 'phone' : 'email')
                setProof(blankProof)
                action.clear()
              }}
            >
              {channel === 'email' ? '使用手机号申诉' : '使用邮箱申诉'}
            </button>
            {statusMode ? (
              <Field label="申诉编号" required>
                <input name="id" inputMode="numeric" pattern="[0-9]+" required />
              </Field>
            ) : (
              <Field label="申诉说明" required>
                <textarea name="message" rows={4} minLength={10} maxLength={500} required />
              </Field>
            )}
            <Failure error={action.error} />
            <button className="button primary" disabled={!validProof(channel, proof) || action.busy}>
              {statusMode ? '查询进度' : '提交申诉'}
            </button>
          </form>
        </Section>
        {result && (
          <Section title="申诉记录">
            <p>
              编号 {result.id} · {statusNames[result.status] || result.status}
            </p>
            {result.resolution && <p>{result.resolution}</p>}
          </Section>
        )}
      </main>
    </>
  )
}

export function Appeals() {
  const [params] = useSearchParams()
  const [offset, setOffset] = useState(0)
  const records = useResource<Appeal[]>(query('/me/appeals', { limit: 20, offset }))
  const action = useAction()
  const [done, setDone] = useState(false)
  const object_id = params.get('object_id')
  const object_type = params.get('object_type')
  return (
    <>
      <Header title="我的申诉" back="/me/help" />
      <main className="page stack">
        {object_id && object_type && !done && (
          <Section title="提交申诉">
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault()
                const message = new FormData(event.currentTarget).get('message')
                void action.run(async () => {
                  await student.getJson('/appeals', {
                    method: 'POST',
                    body: { object_id, object_type, message },
                  })
                  setDone(true)
                  records.reload()
                })
              }}
            >
              <Field label="申诉说明" required>
                <textarea name="message" rows={4} minLength={10} maxLength={500} required />
              </Field>
              <Failure error={action.error} />
              <button className="button primary" disabled={action.busy}>
                提交申诉
              </button>
            </form>
          </Section>
        )}
        <Failure error={records.error} retry={records.reload} />
        {records.loading && <Skeleton count={1} />}
        {records.data && !records.data.length && <Empty title="暂无申诉记录" />}
        {records.data?.map((item) => (
          <Section key={item.id} title={statusNames[item.status] || item.status}>
            <p>{item.message}</p>
            {item.resolution && <p>{item.resolution}</p>}
          </Section>
        ))}
        <Pager offset={offset} count={records.data?.length || 0} setOffset={setOffset} />
      </main>
    </>
  )
}

export function Pager({
  offset,
  count,
  setOffset,
}: {
  offset: number
  count: number
  setOffset: (value: number) => void
}) {
  if (!offset && count < 20) return null
  return (
    <div className="spread" aria-label="分页">
      <button className="button" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 20))}>
        上一页
      </button>
      <small>第 {offset / 20 + 1} 页</small>
      <button className="button" disabled={count < 20} onClick={() => setOffset(offset + 20)}>
        下一页
      </button>
    </div>
  )
}
