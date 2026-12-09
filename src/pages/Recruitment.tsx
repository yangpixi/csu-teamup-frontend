import { useEffect, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { event, query, student } from '../api'
import { useAction, useCommand, useResource, useSession } from '../hooks'
import {
  contactNames,
  statusNames,
  validContacts,
  type Application,
  type Contact,
  type Me,
  type Member,
  type Profile,
  type Recruitment,
} from '../model'
import { Avatar, Empty, Failure, Field, Header, Icon, Modal, Section, SecureImage, Skeleton, When } from '../ui'
import { Pager } from './Account'
import { ContactFields } from './Publish'
import { loginPath } from '../navigation'
import { TeamFacts } from './TeamFacts'

export default function RecruitmentPage({
  reloadMe,
  discovery,
}: {
  reloadMe: () => void
  discovery: string
}) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const route = useLocation()
  const resource = useResource<Recruitment>('/recruitments/' + id, student, 30000)
  useEffect(() => {
    if (id) event('recruitment_view', id)
  }, [id])
  return (
    <>
      <Header title="招募详情" back={discovery} />
      <main className="page stack recruitment-page">
        {resource.loading && <Skeleton />}
        <Failure error={resource.error} retry={resource.reload} />
        {resource.data && !resource.error && (
          <TeamView
            key={resource.data.id}
            team={resource.data}
            changed={() => {
              resource.reload()
              reloadMe()
            }}
            startContacts={params.get('show') === 'contacts'}
            success={route.state?.success}
          />
        )}
        {!resource.loading && !resource.data && (
          <Link className="button" to={discovery}>
            返回发现
          </Link>
        )}
      </main>
    </>
  )
}

function TeamView({
  team,
  startContacts,
  changed,
  success,
}: {
  team: Recruitment
  startContacts: boolean
  changed: () => void
  success?: string
}) {
  const session = useSession()
  const here = useLocation()
  const teamPath = '/recruitments/' + team.id
  const cap = team.capabilities
  const [dialog, setDialog] = useState<'join' | 'leave' | 'share' | 'manage'>()
  const [showContacts, setShowContacts] = useState(startContacts)
  const [result, setResult] = useState(success || '')
  const [shareUrl, setShareUrl] = useState('')
  const action = useAction()
  const command = useCommand()
  const active = team.activity_status === 'ACTIVE'
  const member = cap.reason === 'already_member' || cap.can_manage || cap.can_leave
  const pending = cap.reason === 'PENDING'
  async function share() {
    const data = await student.getJson<{ title: string; path: string }>(teamPath + '/share')
    const url = new URL(data.path, location.origin).href
    setShareUrl(url)
    setDialog('share')
  }

  return (
    <>
      {result && (
        <p className="banner" role="status">
          {result}
        </p>
      )}
      <Failure error={action.error} />
      <div className="recruitment-layout stack">
        <Section title={team.title}>
          <span className={'badge ' + (team.status === 'OPEN' ? 'green' : '')}>
            {statusNames[team.status] || team.status}
          </span>
          {active ? (
            <TeamFacts team={team} confirmed={team.confirmed_count} showIcons />
          ) : (
            <p>{team.activity_reason || '本次活动已结束，历史记录仅保留活动摘要。'}</p>
          )}
          {active && Boolean(team.asset_ids?.length) && (
            <div className="photo-grid">
              {team.asset_ids.map((id, index) => (
                <SecureImage
                  key={id}
                  path={'/assets/' + id + '/content'}
                  alt={'活动图片 ' + (index + 1)}
                  className="asset-photo"
                />
              ))}
            </div>
          )}
        </Section>
        <div className="stack recruitment-sidebar">
          <Section title="发起人">
            <div className="spread">
              <div className="inline">
                <Avatar person={team.owner} context={team.id} />
                {team.owner.nickname}
                {team.owner.verified && <span className="badge green">已认证</span>}
              </div>
              {!!team.owner.id && active && (
                <Link className="link-button accent" to={query('/users/' + team.owner.id, { context: team.id })}>
                  查看资料
                </Link>
              )}
            </div>
            {active && <small>{[team.school_name, team.campus_name].filter(Boolean).join(' · ')}</small>}
          </Section>
          {active && (
            <Section title="队伍操作">
              <div className="recruitment-action-grid">
                {team.status === 'OPEN' && !session && (
                  <Link className="button primary" to={loginPath(here.pathname + here.search)}>
                    登录后加入
                  </Link>
                )}
                {team.status === 'OPEN' && session && cap.reason === 'campus_verification_required' && (
                  <Link
                    className="button primary"
                    to={query('/me/verification', { return_to: here.pathname + here.search })}
                  >
                    认证后加入
                  </Link>
                )}
                {(cap.can_apply || cap.can_join) && (
                  <button className="button primary" onClick={() => setDialog('join')}>
                    {cap.can_join ? '直接加入' : '申请加入'}
                  </button>
                )}
                {pending && (
                  <Link className="button recruitment-action-wide" to="/me/applications?filter=PENDING">
                    申请待审核 · 查看或撤回
                  </Link>
                )}
                {cap.reason === 'REJECTED' && <span className="badge recruitment-action-wide">申请未通过</span>}
                {cap.can_view_contacts && (
                  <button
                    className="button primary"
                    aria-expanded={showContacts}
                    onClick={() => {
                      if (!showContacts) event('contact_opened', team.id)
                      setShowContacts((value) => !value)
                    }}
                  >
                    {showContacts ? '收起联系方式' : '查看联系方式'}
                  </button>
                )}
                {member && (
                  <Link className="button" to={teamPath + '/members'}>
                    成员名单
                  </Link>
                )}
                {cap.can_manage && (
                  <button className="button" onClick={() => setDialog('manage')}>
                    管理招募
                  </button>
                )}
                {cap.can_leave && (
                  <button className="button danger" onClick={() => setDialog('leave')}>
                    退出队伍
                  </button>
                )}
              </div>
              <div className="recruitment-action-tools">
                <button className="link-button" disabled={action.busy} onClick={() => void action.run(share)}>
                  <Icon name="share" size={17} />
                  分享
                </button>
                {session && (
                  <Link
                    className="link-button"
                    to={query('/reports/new', { object_type: 'RECRUITMENT', object_id: team.id })}
                  >
                    <Icon name="flag" size={17} />
                    举报招募
                  </Link>
                )}
              </div>
            </Section>
          )}
          {showContacts && cap.can_view_contacts && <ContactsPanel team={team} changed={changed} />}
        </div>
      </div>
      {dialog === 'join' && (
        <Modal title={cap.can_join ? '确认加入队伍' : '申请加入队伍'} onClose={() => setDialog(undefined)}>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              const message = new FormData(e.currentTarget).get('message')
              void action.run(async () => {
                const response = await command<Application>(
                  teamPath + (cap.can_join ? '/join' : '/applications'),
                  { version: team.version, message },
                )
                setDialog(undefined)
                changed()
                setResult(
                  response.status === 'PENDING'
                    ? '申请已提交，等待发起人处理。'
                    : '已加入队伍，可以查看联系方式。',
                )
                if (cap.can_join) {
                  setShowContacts(true)
                  event('contact_opened', team.id)
                }
              })
            }}
          >
            <p>确认活动条件后提交，队伍当前剩余 {team.remaining_count} 个名额。</p>
            <Field label="申请留言（选填）">
              <textarea name="message" maxLength={300} rows={4} placeholder="介绍你自己或说明能参与的时间" />
            </Field>
            <Failure error={action.error} />
            <button className="button primary" disabled={action.busy}>
              确认{cap.can_join ? '加入' : '申请'}
            </button>
          </form>
        </Modal>
      )}
      {dialog === 'leave' && (
        <ReasonModal
          title="退出队伍"
          caption="确认退出"
          close={() => setDialog(undefined)}
          submit={async (reason) => {
            await command(teamPath + '/leave', { reason })
            setDialog(undefined)
            setShowContacts(false)
            setResult('已退出队伍')
            changed()
          }}
        />
      )}
      {dialog === 'share' && (
        <Modal title="分享招募" onClose={() => setDialog(undefined)}>
          <Field label="链接">
            <input readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
          </Field>
          <button
            className="button primary"
            onClick={() =>
              void action.run(async () => {
                await navigator.clipboard.writeText(shareUrl)
                setDialog(undefined)
                setResult('链接已复制')
              })
            }
          >
            复制链接
          </button>
          <Failure error={action.error} />
        </Modal>
      )}
      {dialog === 'manage' && <Manage team={team} close={() => setDialog(undefined)} changed={changed} />}
    </>
  )
}

function Manage({ team, close, changed }: { team: Recruitment; close: () => void; changed: () => void }) {
  const command = useCommand()
  const [choice, setChoice] = useState<[string, string]>()
  const actions: [string, string][] = [
    ...(team.recruit_status === 'OPEN' ? [['pause', '暂停招募'] as [string, string]] : []),
    ...(team.capabilities.can_resume ? [['resume', '恢复招募'] as [string, string]] : []),
    ...(team.recruit_status !== 'CLOSED' ? [['close', '关闭招募'] as [string, string]] : []),
    ['end', '结束活动'],
    ['cancel', '取消活动'],
  ]
  const path = '/recruitments/' + team.id
  if (choice)
    return (
      <ReasonModal
        title={choice[1]}
        caption={'确认' + choice[1]}
        required={choice[0] === 'cancel'}
        close={() => setChoice(undefined)}
        submit={async (reason) => {
          await command(path + '/' + choice[0], { version: team.version, reason })
          close()
          changed()
        }}
      />
    )
  return (
    <Modal title="管理招募" onClose={close}>
      <div className="form-grid">
        {team.capabilities.can_edit && (
          <Link className="button" to={path + '/edit'}>
            编辑招募
          </Link>
        )}
        <Link className="button" to={path + '/applications'}>
          处理加入申请
        </Link>
        <Link className="button" to={path + '/members'}>
          管理成员
        </Link>
        {actions.map(([action, label]) => (
          <button
            className={'button ' + (['cancel', 'end', 'close'].includes(action) ? 'danger' : '')}
            key={action}
            onClick={() => setChoice([action, label])}
          >
            {label}
          </button>
        ))}
      </div>
    </Modal>
  )
}

export function ReasonModal({
  title,
  caption,
  required,
  close,
  submit,
}: {
  title: string
  caption: string
  required?: boolean
  close: () => void
  submit: (reason: string) => Promise<void>
}) {
  const action = useAction()
  return (
    <Modal title={title} onClose={close}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const reason = String(new FormData(e.currentTarget).get('reason') || '').trim()
          void action.run(async () => {
            if (required && !reason) throw new Error('请填写原因')
            await submit(reason)
          })
        }}
      >
        <Field label={required ? '原因' : '原因（选填）'} required={required}>
          <textarea name="reason" rows={3} required={required} maxLength={300} />
        </Field>
        <Failure error={action.error} />
        <button className="button danger" disabled={action.busy}>
          {caption}
        </button>
      </form>
    </Modal>
  )
}

function ContactsPanel({ team, changed }: { team: Recruitment; changed: () => void }) {
  const path = '/recruitments/' + team.id + '/contacts'
  const contacts = useResource<(Contact & { id: string })[]>(path, student, 30000)
  const [editing, setEditing] = useState<Contact[]>()
  const [copied, setCopied] = useState('')
  const [qr, setQr] = useState<Contact>()
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  const command = useCommand()
  return (
    <Section title="队伍联系方式" className="stack">
      <Failure error={contacts.error} retry={contacts.reload} />
      {contacts.loading && <Skeleton count={1} />}
      {contacts.error
        ? null
        : contacts.data?.map((item) => (
            <div className="contact-row stack" key={item.id}>
              <div className="spread">
                <h3>{contactNames[item.type]}</h3>
                {item.value && (
                  <button
                    className="link-button accent"
                    onClick={() =>
                      void action.run(async () => {
                        await navigator.clipboard.writeText(item.value || '')
                        setCopied(item.id)
                        event('contact_copied', team.id, item.type)
                      })
                    }
                  >
                    {copied === item.id ? '已复制' : '复制'}
                  </button>
                )}
              </div>
              {item.value && <p>{item.value}</p>}
              {item.note && <p className="muted">{item.note}</p>}
              {item.asset_id && (
                <button className="button" onClick={() => setQr(item)}>
                  查看二维码
                </button>
              )}
              <Link
                className="link-button"
                to={query('/reports/new', {
                  object_type: 'CONTACT',
                  object_id: item.id,
                  context_id: team.id,
                })}
              >
                举报此联系入口
              </Link>
            </div>
          ))}
      <Failure error={action.error} />
      {!contacts.error && team.capabilities.can_edit && contacts.data && (
        <button
          className="button"
          onClick={() =>
            setEditing(
              contacts.data?.map(({ type, value, asset_id, note }) => ({ type, value, asset_id, note })) ||
                [],
            )
          }
        >
          更新联系入口
        </button>
      )}
      {editing && (
        <Modal title="更新联系入口" onClose={() => setEditing(undefined)}>
          <div className="form-grid">
            <ContactFields
              contacts={editing}
              onChange={setEditing}
              onPendingChange={(delta) => setUploads((count) => count + delta)}
            />
            <Failure error={action.error} />
            <button
              className="button primary"
              disabled={action.busy || uploads > 0 || !validContacts(editing)}
              onClick={() =>
                void action.run(async () => {
                  await command(path, { version: team.version, contacts: editing }, 'PUT')
                  setEditing(undefined)
                  contacts.reload()
                  changed()
                })
              }
            >
              保存联系入口
            </button>
          </div>
        </Modal>
      )}
      {qr?.asset_id && !contacts.error && (
        <Modal title={contactNames[qr.type]} onClose={() => setQr(undefined)}>
          <SecureImage
            path={'/assets/' + qr.asset_id + '/content'}
            alt={contactNames[qr.type]}
            className="asset-photo"
          />
          <button
            className="button"
            onClick={() =>
              void action.run(async () => {
                const image = await student.blob('/assets/' + qr.asset_id + '/content')
                const url = URL.createObjectURL(image)
                const download = Object.assign(document.createElement('a'), {
                  href: url,
                  download: '组队联系二维码.' + (image.type.split('/')[1] || 'png'),
                })
                download.click()
                window.setTimeout(() => URL.revokeObjectURL(url), 1000)
              })
            }
          >
            保存二维码
          </button>
          <Failure error={action.error} />
        </Modal>
      )}
    </Section>
  )
}

export function ReviewApplications({ reload }: { reload: () => void }) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const [offset, setOffset] = useState(0)
  const [filter, setFilter] = useState(params.get('filter') || '')
  const [choice, setChoice] = useState<Application>()
  const [info, setInfo] = useState('')
  const base = '/recruitments/' + id
  const team = useResource<Recruitment>(base)
  const applications = useResource<Application[]>(
    query(base + '/applications', { status: filter, limit: 20, offset }),
  )
  const action = useAction()
  const command = useCommand()
  const focus = params.get('focus')
  const focusExists = applications.data?.some((item) => item.id === focus)
  useEffect(() => {
    if (focusExists) document.getElementById('application-' + focus)?.scrollIntoView({ block: 'nearest' })
  }, [focus, focusExists])
  function complete(outcome: Application) {
    setInfo(statusNames[outcome.status] || outcome.status)
    applications.reload()
    team.reload()
    reload()
  }
  return (
    <>
      <Header title="加入申请" back={base} />
      <main className="page stack">
        {team.data && (
          <p className="banner">
            {team.data.title} · 剩余 {team.data.remaining_count} 个名额
          </p>
        )}
        <Field label="申请状态">
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setOffset(0)
            }}
          >
            <option value="">全部</option>
            <option value="PENDING">待处理</option>
            <option value="ACCEPTED">已接受</option>
            <option value="REJECTED">已拒绝</option>
            <option value="INVALIDATED">已失效</option>
          </select>
        </Field>
        <Failure error={team.error} retry={team.reload} />
        <Failure error={applications.error} retry={applications.reload} />
        <Failure
          error={action.error}
          retry={() => {
            applications.reload()
            team.reload()
          }}
        />
        {info && (
          <p className="banner" role="status">
            申请处理结果 · {info}
          </p>
        )}
        {applications.loading && <Skeleton />}
        {applications.data && !applications.data.length && <Empty title="暂无符合条件的申请" />}
        {applications.data?.map((item) => (
          <Section
            key={item.id}
            id={'application-' + item.id}
            className={focus === item.id ? 'highlight' : ''}
          >
            <div className="spread">
              <div className="inline">
                {item.applicant && <Avatar person={item.applicant} context={id} />}
                <h2>{item.applicant?.nickname || '申请人'}</h2>
              </div>
              <span className="badge">{statusNames[item.status] || item.status}</span>
            </div>
            <p className="muted">
              {item.applicant?.verified ? '校园身份已审核' : '校园身份当前不可用'} ·{' '}
              <When date={item.created_at} />
            </p>
            <p className="article">{item.message || '未填写申请留言'}</p>
            {item.applicant && (
              <Link className="link-button accent" to={query('/users/' + item.applicant.id, { context: id })}>
                查看同学资料
              </Link>
            )}
            {item.reason && <small>{item.reason}</small>}
            {item.status === 'PENDING' && team.data?.capabilities.can_decide_applications && (
              <div className="inline wrap">
                <button
                  className="button primary"
                  disabled={action.busy || team.data.status !== 'OPEN'}
                  onClick={() => {
                    if (window.confirm('同意后将占用一个队伍名额，确认通过申请？'))
                      void action.run(async () => {
                        try {
                          complete(await command<Application>('/applications/' + item.id + '/accept'))
                        } finally {
                          applications.reload()
                          team.reload()
                        }
                      })
                  }}
                >
                  同意
                </button>
                <button className="button" disabled={action.busy} onClick={() => setChoice(item)}>
                  拒绝
                </button>
              </div>
            )}
          </Section>
        ))}
        <Pager offset={offset} count={applications.data?.length || 0} setOffset={setOffset} />
        {choice && (
          <ReasonModal
            title="拒绝加入申请"
            caption="确认拒绝"
            close={() => setChoice(undefined)}
            submit={async (reason) => {
              complete(await command<Application>('/applications/' + choice.id + '/reject', { reason }))
              setChoice(undefined)
            }}
          />
        )}
      </main>
    </>
  )
}

type Transfer = {
  id: string
  from_user: string
  to_user: string
  status: string
  version: number
  expires_at: string
  recruitment_id: string
}
export function Members() {
  const { id } = useParams()
  const path = '/recruitments/' + id
  const team = useResource<Recruitment>(path)
  const members = useResource<Member[]>(path + '/members')
  const [remove, setRemove] = useState<Member>()
  const [transfer, setTransfer] = useState<Member>()
  const [record, setRecord] = useState<Transfer>()
  const action = useAction()
  const command = useCommand()
  return (
    <>
      <Header title="队伍成员" back={path} />
      <main className="page stack">
        <Failure
          error={team.error || members.error}
          retry={() => {
            team.reload()
            members.reload()
          }}
        />
        <Failure error={action.error} />
        {members.loading && <Skeleton count={1} />}
        {record && (
          <Link className="banner" to={'/transfers/' + record.id}>
            转让邀请已发送，查看进度 ›
          </Link>
        )}
        {members.data?.map((item) => (
          <Section key={item.user_id}>
            <div className="spread">
              <Link className="inline" to={query('/users/' + item.user_id, { context: id })}>
                <Avatar person={item.profile} context={id} />
                {item.profile.nickname}
              </Link>
              <span className="badge">{item.role === 'OWNER' ? '发起人' : '成员'}</span>
            </div>
            {team.data?.capabilities.can_manage &&
              team.data.activity_status === 'ACTIVE' &&
              item.role !== 'OWNER' &&
              !item.left_at && (
                <div className="inline wrap">
                  <button className="link-button" onClick={() => setRemove(item)}>
                    移除成员
                  </button>
                  {team.data.capabilities.can_edit && item.profile.verified && (
                    <button className="link-button accent" onClick={() => setTransfer(item)}>
                      发起转让
                    </button>
                  )}
                </div>
              )}
          </Section>
        ))}
        {remove && (
          <ReasonModal
            title={'移除 ' + remove.profile.nickname}
            caption="确认移除"
            required
            close={() => setRemove(undefined)}
            submit={async (reason) => {
              await command(path + '/members/' + remove.user_id + '/remove', { reason })
              setRemove(undefined)
              members.reload()
              team.reload()
            }}
          />
        )}
        {transfer && (
          <Modal title="发起负责人转让" onClose={() => setTransfer(undefined)}>
            <p>将负责人转让给 {transfer.profile.nickname}，对方需在有效期内接收并设置联系入口。</p>
            <Failure error={action.error} />
            <button
              className="button primary"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  setRecord(
                    await command<Transfer>(path + '/transfers', {
                      user_id: transfer.user_id,
                      version: team.data?.version,
                    }),
                  )
                  setTransfer(undefined)
                })
              }
            >
              发送转让邀请
            </button>
          </Modal>
        )}
      </main>
    </>
  )
}

export function TransferPage({ me }: { me?: Me }) {
  const { id } = useParams()
  const state = useResource<Transfer>('/transfers/' + id)
  const [contacts, setContacts] = useState<Contact[]>([{ type: 'WECHAT' }])
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  const command = useCommand()
  const data = state.data
  const pending = data?.status === 'PENDING'
  const receiver = data?.to_user === me?.account.id
  const submit = (kind: string) =>
    void action.run(async () => {
      await command('/transfers/' + id + '/' + kind, {
        version: data?.version,
        contacts: kind === 'accept' ? contacts : undefined,
      })
      state.reload()
    })
  return (
    <>
      <Header title="负责人转让" back={data ? '/recruitments/' + data.recruitment_id : '/messages'} />
      <main className="page stack">
        <Failure error={state.error} retry={state.reload} />
        <Failure error={action.error} />
        {state.loading && <Skeleton count={1} />}
        {data && (
          <Section className="stack">
            <p>当前状态 · {statusNames[data.status] || data.status}</p>
            <p>
              邀请有效期至 <When date={data.expires_at} />
            </p>
            {pending && receiver && (
              <>
                <ContactFields
                  contacts={contacts}
                  onChange={setContacts}
                  onPendingChange={(delta) => setUploads((count) => count + delta)}
                />
                <div className="inline wrap">
                  <button
                    className="button primary"
                    disabled={action.busy || uploads > 0 || !validContacts(contacts)}
                    onClick={() => submit('accept')}
                  >
                    接收并更新联系入口
                  </button>
                  <button className="button" disabled={action.busy} onClick={() => submit('reject')}>
                    拒绝
                  </button>
                </div>
              </>
            )}
            {pending && me?.account.id === data.from_user && (
              <button className="button danger" disabled={action.busy} onClick={() => submit('withdraw')}>
                撤回转让邀请
              </button>
            )}
          </Section>
        )}
      </main>
    </>
  )
}

export function PublicProfile() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const context = params.get('context') || ''
  const resource = useResource<Profile>(query('/users/' + id + '/profile', { context }))
  const session = useSession()
  return (
    <>
      <Header title="同学资料" back={context ? '/recruitments/' + context : '/'} />
      <main className="page stack">
        <Failure error={resource.error} retry={resource.reload} />
        {resource.loading && <Skeleton />}
        {resource.data && (
          <Section className="stack">
            <div className="profile-head">
              <Avatar person={resource.data} context={context} className="large" />
              <div>
                <h2>{resource.data.nickname}</h2>
                {resource.data.verified && (
                  <span className="badge green">已认证 · {resource.data.school}</span>
                )}
              </div>
            </div>
            {resource.data.bio && <p>{resource.data.bio}</p>}
            <div className="inline wrap">
              {[...(resource.data.interests || []), ...(resource.data.skills || [])].map((label, index) => (
                <span className="badge" key={index}>
                  {label}
                </span>
              ))}
            </div>
            {session && (
              <Link
                className="link-button"
                to={query('/reports/new', { object_type: 'USER', object_id: id, context_id: context })}
              >
                举报用户
              </Link>
            )}
          </Section>
        )}
      </main>
    </>
  )
}
