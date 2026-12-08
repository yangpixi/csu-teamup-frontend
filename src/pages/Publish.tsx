import { useEffect, useRef, useState } from 'react'
import {
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
  type NavigateOptions,
} from 'react-router'
import { student } from '../api'
import { useAction, useCommand, useResource } from '../hooks'
import {
  categoryNames,
  categoryOrder,
  contactNames,
  dateLabel,
  feeNames,
  timeLabel,
  validContacts,
  visibilityNames,
  type Category,
  type Contact,
  type Draft,
  type Me,
  type RecruitInput,
  type Recruitment,
} from '../model'
import { Empty, Failure, Field, Header, ImageUpload, Modal, Section, SecureImage, Skeleton } from '../ui'
import { safePath } from '../navigation'
import { TeamFacts } from './TeamFacts'

const blank: RecruitInput = {
  category: '',
  title: '',
  description: '',
  requirements: '',
  time_type: 'FIXED',
  start_at: null,
  end_at: null,
  deadline: undefined,
  time_note: '',
  location_type: 'OFFLINE',
  location: '',
  capacity: 2,
  external_count: 0,
  visibility: 'SCHOOL',
  join_mode: 'APPLICATION',
  fee_type: 'FREE',
  fee_note: '',
  asset_ids: [],
  tags: [],
  extra: {},
  contacts: [{ type: 'WECHAT', value: '' }],
}
const extraLabels: Record<string, Record<string, string>> = {
  COMPETITION: { name: '赛事名称', role: '角色', skills: '技能', goal: '参赛目标', commitment: '投入时间' },
  SPORT: { sport: '运动项目', level: '水平', equipment: '装备' },
  INTEREST: { interest: '兴趣方向', experience: '经验', equipment: '装备' },
  GAME: { game: '游戏', platform: '平台', level: '段位', style: '玩法', voice: '语音要求' },
  STUDY: { subject: '学科', goal: '学习目标', frequency: '频率' },
  OTHER: { requirements: '补充要求' },
}
const timeTypes = { FIXED: '指定时间', RECURRING: '周期活动', FLEXIBLE: '时间协商' }
const locations = { OFFLINE: '线下', ONLINE: '线上' }
const joinModes = { APPLICATION: '申请审核', DIRECT: '直接加入' }
const length = (value: string) => [...value.trim()].length
const toApiDate = (value: string) => (value ? new Date(value + '+08:00').toISOString() : null)
function toInputDate(value?: string | null) {
  if (!value || value.startsWith('0001-')) return ''
  return new Date(Date.parse(value) + 8 * 3600000).toISOString().slice(0, 16)
}
const list = (value: string) =>
  value
    .split(/[、，,]/u)
    .map((entry) => entry.trim())
    .filter(Boolean)

export function ContactFields({
  contacts,
  onChange,
  onPendingChange,
}: {
  contacts: Contact[]
  onChange: (value: Contact[]) => void
  onPendingChange?: (delta: number) => void
}) {
  const [uploading, setUploading] = useState(0)
  function update(index: number, contact: Contact) {
    onChange(contacts.map((current, position) => (position === index ? contact : current)))
  }
  return (
    <div className="stack">
      {contacts.map((contact, index) => (
        <div className="contact-row form-grid" key={index}>
          <div className="spread">
            <h3>联系入口 {index + 1}</h3>
            {contacts.length > 1 && (
              <button
                type="button"
                className="link-button"
                disabled={uploading > 0}
                onClick={() => onChange(contacts.filter((_, position) => position !== index))}
              >
                移除
              </button>
            )}
          </div>
          <Options
            label="联系类型"
            disabled={uploading > 0}
            value={contact.type}
            options={contactNames}
            update={(type) => update(index, { type })}
          />
          {contact.type.endsWith('_QR') ? (
            <ImageUpload
              purpose="CONTACT"
              label="联系二维码"
              ids={contact.asset_id ? [contact.asset_id] : []}
              max={1}
              disabled={uploading > 0}
              onPendingChange={(delta) => {
                setUploading((count) => count + delta)
                onPendingChange?.(delta)
              }}
              onChange={(ids) => update(index, { ...contact, asset_id: ids[0] })}
            />
          ) : (
            <Field label={contactNames[contact.type]}>
              <input
                maxLength={100}
                disabled={uploading > 0}
                value={contact.value || ''}
                onChange={(event) => update(index, { ...contact, value: event.target.value })}
              />
            </Field>
          )}
          <Field label="备注（选填）">
            <input
              maxLength={100}
              disabled={uploading > 0}
              value={contact.note || ''}
              onChange={(event) => update(index, { ...contact, note: event.target.value })}
            />
          </Field>
        </div>
      ))}
      {contacts.length < 3 && (
        <button
          type="button"
          className="button"
          disabled={uploading > 0}
          onClick={() => onChange([...contacts, { type: 'WECHAT' }])}
        >
          添加联系入口
        </button>
      )}
    </div>
  )
}

export function Options({
  label,
  options,
  value,
  update,
  disabled,
}: {
  label: string
  options: Record<string, string>
  value: string
  update: (value: string) => void
  disabled?: boolean
}) {
  return (
    <Field label={label}>
      <select value={value} disabled={disabled} onChange={(event) => update(event.target.value)}>
        {Object.entries(options).map(([key, text]) => (
          <option value={key} key={key}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  )
}

export default function Publish({ me, reloadMe }: { me?: Me; reloadMe: () => void }) {
  const [params] = useSearchParams()
  const { id } = useParams()
  const draftId = params.get('draft')
  const drafts = useResource<Draft[]>(draftId && !id ? '/me/drafts' : null)
  const source = useResource<Recruitment>(id ? '/recruitments/' + id : null)
  const draft = drafts.data?.find((item) => item.id === draftId)
  if (drafts.loading || source.loading)
    return (
      <>
        <Header title="发布招募" back="/" />
        <main className="page">
          <Skeleton />
        </main>
      </>
    )
  if (drafts.error || source.error || (id && !source.data?.capabilities.can_edit) || (draftId && !draft)) {
    return (
      <>
        <Header title="招募编辑" back={id ? '/recruitments/' + id : '/me/drafts'} />
        <main className="page">
          <Failure error={drafts.error || source.error} retry={id ? source.reload : drafts.reload} />
          <Empty title="当前招募或草稿无法编辑" />
        </main>
      </>
    )
  }
  return (
    <Editor key={id || draftId || 'new'} draft={draft} source={source.data} me={me} reloadMe={reloadMe} />
  )
}

function Editor({
  draft,
  source,
  me,
  reloadMe,
}: {
  draft?: Draft
  source?: Recruitment
  me?: Me
  reloadMe: () => void
}) {
  const navigate = useNavigate()
  const here = useLocation()
  const allowNavigation = useRef(false)
  const categories = useResource<Category[]>('/categories')
  const [form, setForm] = useState<RecruitInput>(() => {
    const original = draft?.payload || source
    if (!original) return blank
    return {
      ...blank,
      ...Object.fromEntries(
        Object.keys(blank)
          .filter((key) => key in original)
          .map((key) => [key, original[key as keyof typeof original]]),
      ),
      deadline: original.deadline && !original.deadline.startsWith('0001-') ? original.deadline : undefined,
      time_type: original.time_type || blank.time_type,
      location_type: original.location_type || blank.location_type,
      join_mode: original.join_mode || blank.join_mode,
      visibility: original.visibility || blank.visibility,
      fee_type: original.fee_type || blank.fee_type,
      capacity: original.capacity || blank.capacity,
      contacts: draft?.payload.contacts?.length ? draft.payload.contacts : blank.contacts,
      tags: original.tags || [],
      extra: original.extra || {},
      asset_ids: original.asset_ids || [],
    }
  })
  const [tags, setTags] = useState(form.tags.join('、'))
  const [saved, setSaved] = useState(draft)
  const [baseline, setBaseline] = useState(() => JSON.stringify(form))
  const [preview, setPreview] = useState(false)
  const [uploads, setUploads] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [info, setInfo] = useState('')
  const action = useAction()
  const command = useCommand()
  const payload: RecruitInput = { ...form, tags: list(tags) }
  const dirty = JSON.stringify(payload) !== baseline
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || uploads > 0) &&
      !allowNavigation.current &&
      currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search,
  )
  const title = source ? '编辑招募' : '发布招募'
  const back = source
    ? '/recruitments/' + source.id
    : saved
      ? '/me/drafts'
      : safePath(here.state?.from || null)
  useEffect(() => {
    if (!dirty && !uploads) return
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty, uploads])

  function update<K extends keyof RecruitInput>(key: K, value: RecruitInput[K]) {
    setForm((previous) => ({ ...previous, [key]: value, ...(key === 'category' ? { extra: {} } : {}) }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
    setInfo('')
  }

  async function save() {
    const result = await student.getJson<Draft>(saved ? '/me/drafts/' + saved.id : '/me/drafts', {
      method: saved ? 'PATCH' : 'POST',
      body: { version: saved?.version || 0, payload },
    })
    setSaved(result)
    setBaseline(JSON.stringify(payload))
    setInfo('草稿已保存')
    return result
  }

  function navigateAfterSave(path: string, options?: NavigateOptions) {
    allowNavigation.current = true
    void navigate(path, options)
    allowNavigation.current = false
  }

  function openPreview(now: number) {
    const problems: Record<string, string> = {}
    if (
      !form.category ||
      (!source && !categories.data?.some((item) => item.code === form.category && item.enabled))
    )
      problems.category = '请选择招募分类'
    if (length(form.title) < 4 || length(form.title) > 40) problems.title = '标题须为 4–40 字'
    if (length(form.description) < 10 || length(form.description) > 2000)
      problems.description = '活动说明须为 10–2000 字'
    const privateValues = form.contacts.flatMap((item) =>
      item.value?.trim() && item.value.trim().length >= 5 ? [item.value.trim().toLowerCase()] : [],
    )
    for (const field of [
      'title',
      'description',
      'requirements',
      'location',
      'time_note',
      'fee_note',
    ] as const) {
      const text = form[field].toLowerCase()
      if (/(?:^|\D)1[3-9]\d{9}(?:$|\D)/u.test(text) || privateValues.some((value) => text.includes(value)))
        problems[field] ||= '请把联系信息填写在受控联系入口'
    }
    if (form.time_type === 'FIXED' && (!form.start_at || !form.end_at || form.start_at >= form.end_at))
      problems.start_at = '请填写起止时间，结束须晚于开始'
    if (form.time_type !== 'FIXED' && length(form.time_note) < (form.time_type === 'FLEXIBLE' ? 10 : 1))
      problems.time_note = '请填写时间说明，协商活动至少 10 字'
    if (form.location_type === 'OFFLINE' && length(form.location) < 2)
      problems.location = '请填写公共活动地点（至少 2 字）'
    if (
      !Number.isInteger(form.capacity) ||
      !Number.isInteger(form.external_count) ||
      form.capacity < 2 ||
      form.capacity > 100 ||
      form.external_count < 0 ||
      (source
        ? form.capacity < source.confirmed_count - source.external_count + form.external_count
        : form.capacity <= 1 + form.external_count)
    )
      problems.capacity = '请核对总人数、已有队友与可招募名额'
    const start = form.start_at && form.time_type !== 'FLEXIBLE' ? Date.parse(form.start_at) : undefined
    const limit = (source ? Date.parse(source.published_at) : now) + 90 * 86400000
    const deadline = form.deadline ? Date.parse(form.deadline) : start || now + 7 * 86400000
    if (
      (deadline <= now && form.deadline !== source?.deadline) ||
      deadline > limit ||
      (start && deadline > start)
    )
      problems.deadline = '截止时间须在有效期内，且不能晚于活动开始'
    if (form.fee_type !== 'FREE' && !form.fee_note.trim()) problems.fee_note = '请说明费用项目及预估金额'
    if (!source && !validContacts(form.contacts))
      problems.contacts = '请填写至少一个完整的联系入口，或删除未填的入口'
    if (payload.tags.length > 5 || payload.tags.some((tag) => length(tag) > 15))
      problems.tags = '最多 5 个标签，每个不超过 15 字'
    setErrors(problems)
    if (Object.keys(problems).length) {
      const field = document.getElementById('field-' + Object.keys(problems)[0])
      field?.closest('details')?.setAttribute('open', '')
      field?.scrollIntoView({ block: 'center' })
      field?.querySelector<HTMLElement>('input, textarea, select, button')?.focus({ preventScroll: true })
      return
    }
    if (!me?.verification.verified) {
      setInfo('请先完成校园认证，草稿可以继续保存。')
      window.scrollTo(0, 0)
      return
    }
    setPreview(true)
    window.scrollTo(0, 0)
  }

  const normalized: RecruitInput = {
    ...payload,
    location: payload.location.trim() || '线上',
    start_at: form.time_type === 'FLEXIBLE' ? null : form.start_at,
    end_at: form.time_type === 'FIXED' ? form.end_at : null,
    time_note: form.time_type === 'FIXED' ? '' : form.time_note.trim(),
    fee_note: form.fee_type === 'FREE' ? '' : form.fee_note.trim(),
  }
  const diffs = source
    ? [
        ['活动时间', timeLabel(source), timeLabel(normalized)],
        ['活动地点', source.location, normalized.location],
        ['招募截止', dateLabel(source.deadline), dateLabel(normalized.deadline)],
        ['队伍总人数', String(source.capacity), String(normalized.capacity)],
        ['已有队友人数', String(source.external_count), String(normalized.external_count)],
        [
          '费用',
          [feeNames[source.fee_type], source.fee_note].filter(Boolean).join(' · '),
          [feeNames[normalized.fee_type], normalized.fee_note].filter(Boolean).join(' · '),
        ],
        ['参与要求', source.requirements, normalized.requirements],
        ['可见范围', visibilityNames[source.visibility], visibilityNames[normalized.visibility]],
      ].filter(([, before, after]) => before !== after)
    : []
  async function publish() {
    const path = source ? '/recruitments/' + source.id : '/recruitments'
    const result = await command<{ id: string }>(
      path,
      {
        ...normalized,
        contacts: source ? undefined : normalized.contacts,
        version: source?.version,
        confirm_changes: source ? true : undefined,
        draft_id: saved?.id,
        draft_version: saved?.version,
      },
      source ? 'PATCH' : 'POST',
    )
    reloadMe()
    navigateAfterSave('/recruitments/' + result.id, {
      replace: true,
      state: { success: source ? '招募已更新' : '招募已发布' },
    })
  }
  const text = (
    key: 'title' | 'description' | 'time_note' | 'location' | 'fee_note' | 'requirements',
    label: string,
    maxLength: number,
    multiline = false,
    required = false,
  ) => {
    const props = {
      value: form[key],
      maxLength,
      'aria-invalid': Boolean(errors[key]),
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update(key, event.target.value),
    }
    return (
      <div id={'field-' + key}>
        <Field label={label} error={errors[key]} required={required}>
          {multiline ? <textarea rows={4} {...props} /> : <input {...props} />}
        </Field>
      </div>
    )
  }
  const date = (key: 'start_at' | 'end_at' | 'deadline', label: string, required = false) => (
    <div id={'field-' + key}>
      <Field label={label} error={errors[key]} required={required}>
        <input
          type="datetime-local"
          value={toInputDate(form[key])}
          onChange={(event) => {
            const value = toApiDate(event.target.value)
            if (key === 'deadline') update(key, value || undefined)
            else update(key, value)
          }}
        />
      </Field>
    </div>
  )

  return (
    <>
      <Header
        title={preview ? '招募预览' : title}
        onBack={() => {
          if (!action.busy) {
            if (preview) setPreview(false)
            else void navigate(back)
          }
        }}
        right={
          !preview && !source ? (
            <button
              type="button"
              className="link-button"
              disabled={action.busy}
              onClick={() => void navigate('/me/drafts')}
            >
              草稿箱
            </button>
          ) : undefined
        }
      />
      <main className="page stack action-pad">
        {!me?.verification.verified && (
          <div className="banner">
            {info || '完成校园认证后即可发布招募，当前可以保存草稿。'}{' '}
            <button
              className="link-button accent"
              disabled={action.busy || uploads > 0}
              onClick={() =>
                void action.run(async () => {
                  const record = dirty || !saved ? await save() : saved
                  reloadMe()
                  navigateAfterSave(
                    '/me/verification?return_to=' + encodeURIComponent('/publish?draft=' + record.id),
                  )
                })
              }
            >
              去认证
            </button>
          </div>
        )}
        {me?.verification.verified && info && (
          <p className="banner" role="status">
            {info}
          </p>
        )}
        <Failure error={action.error} />
        {preview ? (
          <>
            <Section title={form.title}>
              <TeamFacts
                team={normalized}
                confirmed={
                  source
                    ? source.confirmed_count - source.external_count + form.external_count
                    : 1 + form.external_count
                }
              />
            </Section>
            {form.asset_ids.length > 0 && (
              <Section title="活动图片">
                <div className="photo-grid">
                  {form.asset_ids.map((id, index) => (
                    <SecureImage
                      key={id}
                      path={'/assets/' + id + '/content'}
                      alt={'活动图片 ' + (index + 1)}
                      className="asset-photo"
                    />
                  ))}
                </div>
              </Section>
            )}
            {diffs.length > 0 && (
              <Section title="变更内容">
                <dl className="stack">
                  {diffs.map(([label, before, after]) => (
                    <div className="data-line" key={label}>
                      <dt>{label}</dt>
                      <dd>
                        <p>原先 {before || '未填写'}</p>
                        <p>更新为 {after || '未填写'}</p>
                      </dd>
                    </div>
                  ))}
                </dl>
              </Section>
            )}
            <p className="banner">
              {source
                ? '确认后将更新招募。关键条件变更可能使待处理申请失效，并通知受影响的成员。'
                : '联系方式仅对有查看权限的当前成员开放。确认后将发布招募。'}
            </p>
          </>
        ) : (
          <div className="stack publish-sections">
            <Section title="这次想找谁" className="form-grid">
              <fieldset id="field-category">
                <legend>招募分类 *</legend>
                <div className="choice-grid">
                  {categoryOrder
                    .filter(
                      (code) =>
                        categories.data?.some((category) => category.code === code && category.enabled) ||
                        source?.category === code,
                    )
                    .map((code) => (
                      <button
                        type="button"
                        onClick={() => update('category', code)}
                        disabled={Boolean(source)}
                        aria-pressed={form.category === code}
                        key={code}
                      >
                        {categories.data?.find((item) => item.code === code)?.name || categoryNames[code]}
                      </button>
                    ))}
                </div>
                {errors.category && <small className="field-error">{errors.category}</small>}
                <Failure error={categories.error} retry={categories.reload} />
              </fieldset>
              {text('title', '招募标题', 40, false, true)}
              {text('description', '活动说明', 2000, true, true)}
              <small>{length(form.description)}/2000</small>
              <ImageUpload
                label="活动图片（最多 3 张，每张 10 MB）"
                ids={form.asset_ids}
                purpose="RECRUITMENT"
                onPendingChange={(delta) => setUploads((count) => count + delta)}
                onChange={(ids) => update('asset_ids', ids)}
              />
            </Section>
            <Section title="何时、在哪见" className="form-grid">
              <Options
                label="活动时间"
                value={form.time_type}
                options={timeTypes}
                update={(value) => update('time_type', value)}
              />
              {form.time_type === 'FIXED' ? (
                <div className="columns">
                  {date('start_at', '开始时间 *')}
                  {date('end_at', '结束时间 *')}
                </div>
              ) : (
                text('time_note', '时间说明', 100, false, true)
              )}
              {form.time_type === 'RECURRING' && date('start_at', '首次活动（选填）')}
              <Options
                label="活动地点"
                value={form.location_type}
                options={locations}
                update={(value) => update('location_type', value)}
              />
              {text(
                'location',
                form.location_type === 'ONLINE' ? '线上平台（选填）' : '公共活动地点',
                100,
                false,
                form.location_type === 'OFFLINE',
              )}
              <small>活动时间统一使用北京时间。</small>
            </Section>
            <Section title="招募规则" className="form-grid">
              <div className="columns" id="field-capacity">
                <Field label="队伍总人数（含发起人）" required error={errors.capacity}>
                  <input
                    type="number"
                    min={2}
                    max={100}
                    value={form.capacity || ''}
                    onChange={(e) => update('capacity', Number(e.target.value))}
                  />
                </Field>
                <Field label="已有队友（不含发起人）">
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={form.external_count}
                    onChange={(e) => update('external_count', Number(e.target.value))}
                  />
                </Field>
              </div>
              <p className="banner">
                已有{' '}
                {source
                  ? source.confirmed_count - source.external_count + form.external_count
                  : 1 + form.external_count}{' '}
                人，
                {Math.max(
                  0,
                  form.capacity -
                    (source ? source.confirmed_count - source.external_count : 1) -
                    form.external_count,
                )}{' '}
                个空位
              </p>
              {date('deadline', '招募截止（选填）')}
              <Options
                label="加入方式"
                value={form.join_mode}
                options={joinModes}
                disabled={Boolean(source)}
                update={(value) => update('join_mode', value)}
              />
              <Options
                label="费用"
                value={form.fee_type}
                options={feeNames}
                update={(value) => update('fee_type', value)}
              />
              {form.fee_type !== 'FREE' && text('fee_note', '费用项目及金额', 200, false, true)}
              {text('requirements', '参与要求（选填）', 500, true)}
            </Section>
            <Section title={source ? '可见范围' : '可见范围与联系'} className="form-grid">
              <Options
                label="可见范围"
                value={form.visibility}
                options={visibilityNames}
                update={(value) => update('visibility', value)}
              />
              {!source && (
                <div id="field-contacts" className="form-grid">
                  <p className="muted">联系方式仅当前有权限的成员可见，请避免把账号或二维码放进公开内容。</p>
                  <ContactFields
                    contacts={form.contacts}
                    onChange={(value) => update('contacts', value)}
                    onPendingChange={(delta) => setUploads((count) => count + delta)}
                  />
                  {errors.contacts && <small className="field-error">{errors.contacts}</small>}
                </div>
              )}
            </Section>
            <Section>
              <details>
                <summary>更多补充</summary>
                <div className="form-grid" style={{ marginTop: 12 }} id="field-tags">
                  <Field label="标签（用顿号或逗号分隔）" error={errors.tags}>
                    <input maxLength={90} value={tags} onChange={(e) => setTags(e.target.value)} />
                  </Field>
                  {Object.entries(extraLabels[form.category] || {}).map(([key, label]) => (
                    <Field key={key} label={label}>
                      <input
                        maxLength={200}
                        value={form.extra[key] || ''}
                        onChange={(e) => update('extra', { ...form.extra, [key]: e.target.value })}
                      />
                    </Field>
                  ))}
                </div>
              </details>
            </Section>
          </div>
        )}
      </main>
      <footer className="bottom-actions">
        {preview ? (
          <>
            <button type="button" className="button" disabled={action.busy} onClick={() => setPreview(false)}>
              返回编辑
            </button>
            <button
              type="button"
              className="button primary"
              disabled={action.busy || !me?.verification.verified}
              onClick={() => void action.run(publish)}
            >
              {action.busy ? '正在提交…' : source ? '确认更新' : '确认发布'}
            </button>
          </>
        ) : (
          <>
            {!source && (
              <button
                type="button"
                className="button"
                disabled={action.busy || uploads > 0}
                onClick={() =>
                  void action.run(async () => {
                    await save()
                  })
                }
              >
                保存草稿
              </button>
            )}
            <button
              type="button"
              className="button primary"
              disabled={action.busy || uploads > 0}
              onClick={() => openPreview(Date.now())}
            >
              {source ? '预览并更新' : '预览并发布'}
            </button>
          </>
        )}
      </footer>
      {blocker.state === 'blocked' && (
        <Modal title="离开招募编辑" onClose={blocker.reset}>
          <p>{uploads > 0 ? '图片仍在上传。' : '当前还有未保存的修改。'}</p>
          <Failure error={action.error} />
          <div className="inline wrap">
            <button type="button" className="button" onClick={blocker.reset}>
              继续编辑
            </button>
            <button type="button" className="button danger" disabled={action.busy} onClick={blocker.proceed}>
              放弃修改
            </button>
            {!source && (
              <button
                type="button"
                disabled={action.busy || uploads > 0}
                className="button primary"
                onClick={() =>
                  void action.run(async () => {
                    await save()
                    blocker.proceed()
                  })
                }
              >
                保存并离开
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
