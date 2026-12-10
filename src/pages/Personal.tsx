import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { event, query, student } from '../api'
import { useAction, useCommand, useResource, useSession, useCampusLabel } from '../hooks'
import {
  statusNames,
  type Application,
  type Draft,
  type Me,
  type Notification,
  type Recruitment,
} from '../model'
import {
  Avatar,
  Empty,
  Failure,
  Field,
  Header,
  Icon,
  ImageUpload,
  MenuRow,
  Section,
  SecureImage,
  Segments,
  Skeleton,
  TeamCard,
  When,
} from '../ui'
import { Pager } from './Account'
import { loginPath } from '../navigation'
import { ReasonModal } from './Recruitment'

const noticeNames: Record<string, string> = {
  APPLICATION_PENDING: '收到新的加入申请',
  APPLICATION_ACCEPTED: '你的申请已通过',
  APPLICATION_REJECTED: '你的申请未通过',
  APPLICATION_INVALIDATED: '你的申请已失效',
  APPLICATION_WITHDRAWN: '加入申请已撤回',
  DIRECT_JOIN: '有新成员加入',
  VERIFICATION_APPROVED: '校园身份已审核通过',
  VERIFICATION_REJECTED: '校园认证未通过',
  VERIFICATION_REVOKED: '校园认证已撤销',
  VERIFICATION_EXPIRED: '校园认证已到期',
  RECRUITMENT_CHANGED: '招募条件有更新',
  RECRUITMENT_PAUSE: '招募已暂停',
  RECRUITMENT_RESUME: '招募已恢复',
  RECRUITMENT_CLOSE: '招募已关闭',
  RECRUITMENT_END: '活动已结束',
  RECRUITMENT_CANCEL: '活动已取消',
  RECRUITMENT_HIDDEN: '招募已下架',
  RECRUITMENT_RESTORED: '招募内容已恢复',
  MEMBER_REMOVED_BY_ADMIN: '成员关系已更新',
  MEMBER_REMOVED: '你已被移出队伍',
  MEMBER_LEFT: '有成员退出队伍',
  TRANSFER_PENDING: '收到负责人转让邀请',
  TRANSFER_ACCEPTED: '负责人转让成功',
  TRANSFER_REJECTED: '负责人转让被拒绝',
  TRANSFER_WITHDRAWN: '负责人转让已撤回',
  CONTACTS_CHANGED: '队伍联系入口已更新',
  REPORT_RESOLVED: '举报已有处理结果',
  APPEAL_RESOLVED: '申诉已有处理结果',
  SCHOOL_SUGGESTION_RESOLVED: '学校补录已有处理结果',
}
function noticeTarget(item: Notification): { path: string; caption: string } {
  const team =
    item.recruitment_id && item.recruitment_id !== '0' ? '/recruitments/' + item.recruitment_id : ''
  if (item.type === 'APPLICATION_PENDING' && team)
    return { path: query(team + '/applications', { focus: item.reference_id }), caption: '查看申请' }
  if (item.type === 'APPLICATION_ACCEPTED' && team)
    return { path: team + '?show=contacts', caption: '查看队伍状态' }
  if (item.type.startsWith('TRANSFER_'))
    return { path: '/transfers/' + item.reference_id, caption: '查看转让' }
  if (item.type.startsWith('VERIFICATION_')) return { path: '/me/verification', caption: '查看认证' }
  if (item.type.startsWith('REPORT_'))
    return { path: '/me/reports/' + item.reference_id, caption: '查看举报' }
  if (item.type.startsWith('APPEAL_')) return { path: '/me/appeals', caption: '查看申诉' }
  if (item.type.startsWith('APPLICATION_')) return { path: '/me/applications', caption: '查看申请状态' }
  return { path: team || '/me/help', caption: team ? '查看招募' : '查看详情' }
}

export function Messages({
  unread,
  pending,
  reload,
}: {
  unread?: number
  pending?: number
  reload: () => void
}) {
  const session = useSession()
  const [params, setParams] = useSearchParams()
  const filter = ['unread', 'pending'].includes(params.get('filter') || '') ? params.get('filter')! : 'all'
  const requestedOffset = Number(params.get('offset'))
  const offset = Number.isSafeInteger(requestedOffset) ? Math.max(0, requestedOffset) : 0
  const notices = useResource<Notification[]>(
    session ? query('/notifications', { filter, offset, limit: 20 }) : null,
    student,
    30000,
  )
  const navigate = useNavigate()
  const action = useAction()
  return (
    <>
      <Header
        title="消息"
        subtitle={<p className="subtitle">申请和组队进展，都在这里</p>}
        right={
          session && (
            <button
              className="link-button accent"
              disabled={action.busy || unread === 0}
              onClick={() =>
                void action.run(async () => {
                  await student.getJson('/notifications/read-all', { method: 'POST' })
                  notices.reload()
                  reload()
                })
              }
            >
              全部已读
            </button>
          )
        }
      />
      <main className="page tab-page stack">
        {!session ? (
          <Empty
            title="登录后查看消息"
            action={
              <Link className="button primary" to={loginPath('/messages')}>
                邮箱登录
              </Link>
            }
          />
        ) : (
          <>
            <Segments
              label="消息筛选"
              value={filter}
              options={[
                ['all', '全部'],
                ['unread', '未读' + (unread ? ' ' + unread : '')],
                ['pending', '待处理' + (pending ? ' ' + pending : '')],
              ]}
              onChange={(value) => setParams({ filter: value }, { replace: true })}
            />
            <Failure error={notices.error} retry={notices.reload} />
            <Failure error={action.error} />
            {notices.loading && <Skeleton />}
            {notices.data && !notices.data.length && (
              <Empty
                title={
                  filter === 'pending' ? '暂无待处理事项' : filter === 'unread' ? '没有未读消息' : '暂无消息'
                }
                action={
                  <Link className="button" to="/">
                    去发现看看
                  </Link>
                }
              />
            )}
            {notices.data?.map((item) => {
              const kind = item.type.toUpperCase()
              const target = noticeTarget({ ...item, type: kind })
              return (
                <Section key={item.id}>
                  <div className="spread notice-title">
                    <div className="inline">
                      <span
                        className={'avatar ' + (kind.startsWith('VERIFICATION') ? 'verification-icon' : '')}
                      >
                        <Icon
                          name={
                            kind.startsWith('VERIFICATION')
                              ? 'shield'
                              : kind.includes('ACCEPTED')
                                ? 'check'
                                : kind.startsWith('APPLICATION')
                                  ? 'user'
                                  : 'bell'
                          }
                          size={18}
                        />
                      </span>
                      <div>
                        <h2>{noticeNames[kind] || '收到一条站内通知'}</h2>
                        <small>
                          <When date={item.created_at} />
                        </small>
                      </div>
                    </div>
                    {item.action_pending && <span className="badge orange">待处理</span>}
                  </div>
                  {item.recruitment_id && item.recruitment_id !== '0' && (
                    <NoticeTeam id={item.recruitment_id} />
                  )}
                  <div className="spread notice-body">
                    <small>
                      {!item.read_at && (
                        <>
                          <i className="unread-dot" /> 未读
                        </>
                      )}
                    </small>
                    <button
                      className="button"
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(async () => {
                          if (!item.read_at)
                            await student.getJson('/notifications/' + item.id + '/read', { method: 'POST' })
                          reload()
                          notices.reload()
                          event('notification_opened', item.id)
                          navigate(target.path)
                        })
                      }
                    >
                      {target.caption}
                    </button>
                  </div>
                </Section>
              )
            })}
            <Pager
              offset={offset}
              count={notices.data?.length || 0}
              setOffset={(value) => setParams({ filter, offset: String(value) }, { replace: true })}
            />
          </>
        )}
      </main>
    </>
  )
}

function NoticeTeam({ id }: { id: string }) {
  const team = useResource<Recruitment>('/recruitments/' + id)
  return team.data && !team.error ? <p className="notice-team muted">{team.data.title}</p> : null
}

export function MyHome({ me, error, reload }: { me?: Me; error?: Error; reload: () => void }) {
  const session = useSession()
  const school = useCampusLabel(me)
  const drafts = useResource<Draft[]>(session ? '/me/drafts' : null)
  const applications = useResource<Application[]>(session ? '/me/applications?status=PENDING&limit=50' : null)
  const status = me?.verification.status
  const badge = status === 'PENDING' ? '审核中' : statusNames[status || 'UNVERIFIED'] || '校园认证'
  const entries = [
    ['owned', '我发起的', me?.owned_count],
    ['joined', '我参与的', me?.joined_count],
    ['applications', '我的申请', applications.data?.length === 50 ? '50+' : applications.data?.length],
    ['drafts', '草稿箱', drafts.data?.length],
  ]
  return (
    <>
      <Header
        title="我的"
        right={
          session && (
            <Link className="icon-button" aria-label="账号与隐私" to="/me/settings">
              <Icon name="settings" />
            </Link>
          )
        }
      />
      <main className="page tab-page stack">
        {!session ? (
          <Empty
            title="登录后管理我的队伍"
            action={
              <Link className="button primary" to={loginPath('/me')}>
                邮箱登录
              </Link>
            }
          />
        ) : (
          <>
            <Failure
              error={error || drafts.error || applications.error}
              retry={() => {
                reload()
                drafts.reload()
                applications.reload()
              }}
            />
            {!me && !error && <Skeleton count={2} />}
            {me && (
              <>
                <Link className="panel profile-head" to="/me/profile">
                  <Avatar person={me.account} className="large" />
                  <div>
                    <h2>{me.account.nickname}</h2>
                    <span
                      className={
                        'badge ' + (me.verification.verified ? 'green' : status === 'PENDING' ? 'orange' : '')
                      }
                    >
                      {badge}
                    </span>
                    {school && <small>{school}</small>}
                    {me.verification.verified && (
                      <small>
                        有效期至 <When date={me.verification.identity?.valid_until} full />
                      </small>
                    )}
                  </div>
                  <Icon name="chevron" size={17} />
                </Link>
                <div className="panel stat-grid">
                  {entries.map(([key, label, count]) => (
                    <Link key={key} to={'/me/' + key}>
                      <strong>{count ?? '—'}</strong>
                      <small>{label}</small>
                    </Link>
                  ))}
                </div>
                {me.pending_applications + me.pending_transfers > 0 && (
                  <Link className="banner spread" to="/messages?filter=pending">
                    <span className="inline">
                      <Icon name="user" size={18} />
                      {[
                        me.pending_applications ? me.pending_applications + ' 条加入申请待处理' : '',
                        me.pending_transfers ? me.pending_transfers + ' 条转让待处理' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <Icon name="chevron" size={16} />
                  </Link>
                )}
              </>
            )}
            <h2 className="group-label">管理与设置</h2>
            <Section className="menu-panel">
              <MenuRow
                icon="shield"
                label="校园认证"
                hint={me?.verification.verified ? '已通过' : badge}
                to="/me/verification"
              />
              <MenuRow icon="edit" label="个人资料" hint="昵称、兴趣标签" to="/me/profile" />
              <MenuRow
                icon="lock"
                label="账号与隐私"
                hint={me?.account.email ? '邮箱、手机号、注销' : '邮箱未绑定 · 绑定后可用邮箱登录'}
                to="/me/settings"
              />
            </Section>
          </>
        )}
        <Section className="menu-panel">
          <MenuRow icon="help" label="帮助与反馈" to="/me/help" />
          {session && <MenuRow icon="flag" label="我的举报" to="/me/reports" />}
        </Section>
      </main>
    </>
  )
}

type History = {
  id: string
  status: string
  recruitment?: Recruitment
  reason?: string
  pending_count?: number
  membership?: { id: string; joined_at: string; left_at?: string; exit_reason?: string; removed?: boolean }
}
export function MyTeams({ relation }: { relation: 'owned' | 'joined' }) {
  const owned = relation === 'owned'
  const options: [string, string][] = owned
    ? [
        ['ACTIVE', '进行中'],
        ['ENDED', '已结束'],
        ['CANCELLED', '已取消'],
      ]
    : [
        ['current', '当前队伍'],
        ['history', '历史记录'],
      ]
  const [status, setStatus] = useState(options[0][0])
  const [offset, setOffset] = useState(0)
  const data = useResource<History[]>(query('/me/recruitments', { relation, status, limit: 20, offset }))
  return (
    <>
      <Header
        title={owned ? '我发起的' : '我参与的'}
        back="/me"
        right={
          owned && (
            <Link className="button" to="/publish">
              发布招募
            </Link>
          )
        }
      />
      <main className="page stack">
        <Segments
          options={options}
          value={status}
          onChange={(value) => {
            setStatus(value)
            setOffset(0)
          }}
          label="队伍状态"
        />
        <Failure error={data.error} retry={data.reload} />
        {data.loading && <Skeleton />}
        {data.data && !data.data.length && <Empty title="暂无队伍记录" />}
        {data.data?.map((item) => (
          <div className="stack" key={item.membership?.id || item.id}>
            {item.recruitment ? (
              <TeamCard team={item.recruitment} />
            ) : (
              <Section title={'队伍 · ' + (statusNames[item.status] || item.status)}>
                <p>{item.reason || '此招募当前无法访问。'}</p>
                {owned && item.status === 'HIDDEN' && (
                  <Link
                    className="button"
                    to={query('/me/appeals', { object_type: 'RECRUITMENT', object_id: item.id })}
                  >
                    提交下架申诉
                  </Link>
                )}
              </Section>
            )}
            {status === 'history' && item.membership && (
              <Section title="我的成员记录">
                <p>
                  加入时间 <When date={item.membership.joined_at} full />
                </p>
                {item.membership.left_at ? (
                  <p>
                    {item.membership.removed ? '已移除' : '已退出'} ·{' '}
                    <When date={item.membership.left_at} full />
                  </p>
                ) : (
                  item.recruitment && (
                    <Link className="button" to={'/recruitments/' + item.id + '/members'}>
                      查看历史成员名单
                    </Link>
                  )
                )}
                {item.membership.exit_reason && <p>{item.membership.exit_reason}</p>}
              </Section>
            )}
            {owned && item.recruitment && ['ENDED', 'CANCELLED'].includes(item.status) && (
              <Link className="button" to={'/recruitments/' + item.id + '/members'}>
                查看历史成员名单
              </Link>
            )}
            {!!item.pending_count && (
              <Link className="banner" to={'/recruitments/' + item.id + '/applications?filter=PENDING'}>
                {item.pending_count} 条申请待处理 ›
              </Link>
            )}
          </div>
        ))}
        <Pager offset={offset} count={data.data?.length || 0} setOffset={setOffset} />
      </main>
    </>
  )
}

export function MyApplications({ reload }: { reload: () => void }) {
  const [params] = useSearchParams()
  const [filter, setFilter] = useState(params.get('filter') || '')
  const [offset, setOffset] = useState(0)
  const data = useResource<(Application & { current_member: boolean; recruitment_status: string })[]>(
    query('/me/applications', { status: filter, limit: 20, offset }),
  )
  const [selected, setSelected] = useState<Application>()
  const command = useCommand()
  return (
    <>
      <Header title="我的申请" back="/me" />
      <main className="page stack">
        <Field label="申请状态">
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setOffset(0)
            }}
          >
            {[
              ['', '全部'],
              ['PENDING', '待处理'],
              ['ACCEPTED', '已通过'],
              ['REJECTED', '未通过'],
              ['WITHDRAWN', '已撤回'],
              ['INVALIDATED', '已失效'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Failure error={data.error} retry={data.reload} />
        {data.loading && <Skeleton />}
        {data.data && !data.data.length && <Empty title="暂无申请记录" />}
        {data.data?.map((item) => (
          <Section key={item.id} className="stack">
            <div className="spread">
              <h2>{statusNames[item.status] || item.status}</h2>
              <small>
                <When date={item.created_at} />
              </small>
            </div>
            {item.message && <p className="article">{item.message}</p>}
            {item.reason && <p>{item.reason}</p>}
            <div className="inline wrap">
              <Link
                className="button"
                to={'/recruitments/' + item.recruitment_id + (item.current_member ? '?show=contacts' : '')}
              >
                {item.current_member ? '前往队伍' : '查看招募'}
              </Link>
              {item.status === 'PENDING' && (
                <button className="button danger" onClick={() => setSelected(item)}>
                  撤回申请
                </button>
              )}
            </div>
          </Section>
        ))}
        <Pager offset={offset} count={data.data?.length || 0} setOffset={setOffset} />
        {selected && (
          <ReasonModal
            title="撤回加入申请"
            caption="确认撤回"
            close={() => setSelected(undefined)}
            submit={async (reason) => {
              await command('/applications/' + selected.id + '/withdraw', { reason })
              setSelected(undefined)
              data.reload()
              reload()
            }}
          />
        )}
      </main>
    </>
  )
}

export function Drafts() {
  const data = useResource<Draft[]>('/me/drafts')
  const action = useAction()
  return (
    <>
      <Header
        title="草稿箱"
        back="/me"
        right={
          <Link className="button primary" to="/publish">
            新建草稿
          </Link>
        }
      />
      <main className="page stack">
        <Failure error={data.error} retry={data.reload} />
        <Failure error={action.error} />
        {data.loading && <Skeleton />}
        {data.data && !data.data.length && <Empty title="暂无草稿" />}
        {data.data?.map((item) => (
          <Section key={item.id} title={item.payload.title || '未命名草稿'}>
            <p className="muted">
              上次更新 <When date={item.updated_at} />
            </p>
            <div className="inline">
              <Link className="button" to={query('/publish', { draft: item.id })}>
                继续编辑
              </Link>
              <button
                className="link-button"
                disabled={action.busy}
                onClick={() => {
                  if (window.confirm('删除这份草稿？'))
                    void action.run(async () => {
                      await student.getJson('/me/drafts/' + item.id, {
                        method: 'DELETE',
                        body: { version: item.version },
                      })
                      data.reload()
                    })
                }}
              >
                删除
              </button>
            </div>
          </Section>
        ))}
      </main>
    </>
  )
}

const reportReasons: Record<string, string> = {
  FRAUD: '虚假信息',
  HARASSMENT: '骚扰',
  FEES: '收费争议',
  PRIVACY: '隐私泄露',
  OTHER: '其他',
}
type Report = {
  id: string
  status: string
  reason: string
  description: string
  resolution?: string
  context_id?: string
  object_id: string
  object_type: string
  created_at: string
}
export function ReportForm() {
  const [params] = useSearchParams()
  const [ids, setIds] = useState<string[]>([])
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  const navigate = useNavigate()
  const type = params.get('object_type')
  const id = params.get('object_id')
  const context = params.get('context_id')
  const back = (type === 'RECRUITMENT' && id) || context ? '/recruitments/' + (context || id) : '/'
  return (
    <>
      <Header title="提交举报" back={back} />
      <main className="page stack">
        {!id || !/^\d+$/.test(id) || !['RECRUITMENT', 'USER', 'CONTACT'].includes(type || '') ? (
          <Empty title="请选择要举报的对象" />
        ) : (
          <Section>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault()
                const details = Object.fromEntries(new FormData(e.currentTarget))
                void action.run(async () => {
                  const report = await student.getJson<Report>('/reports', {
                    method: 'POST',
                    body: {
                      ...details,
                      object_type: type,
                      object_id: id,
                      context_id: context || '0',
                      asset_ids: ids,
                    },
                  })
                  navigate('/me/reports/' + report.id, { replace: true })
                })
              }}
            >
              <p className="muted">举报信息仅供具备权限的工作人员处理，请勿上传他人的证件或完整通讯录。</p>
              <Field label="举报理由" required>
                <select required name="reason" defaultValue="">
                  <option value="">选择举报理由</option>
                  {Object.entries(reportReasons).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="说明" required>
                <textarea name="description" minLength={10} maxLength={500} required rows={4} />
              </Field>
              <ImageUpload
                purpose="REPORT"
                label="证据图片（选填，最多 3 张）"
                ids={ids}
                onChange={setIds}
                onPendingChange={(delta) => setUploads((count) => count + delta)}
              />
              <Failure error={action.error} />
              <button className="button primary" disabled={action.busy || uploads > 0}>
                提交举报
              </button>
            </form>
          </Section>
        )}
      </main>
    </>
  )
}

export function Reports() {
  const { id } = useParams()
  const [offset, setOffset] = useState(0)
  const list = useResource<Report[]>(id ? null : query('/me/reports', { offset, limit: 20 }))
  const detail = useResource<{ report: Report; asset_ids: string[] }>(id ? '/me/reports/' + id : null)
  const report = detail.data?.report
  return (
    <>
      <Header title={id ? '举报详情' : '我的举报'} back={id ? '/me/reports' : '/me'} />
      <main className="page stack">
        <Failure error={detail.error || list.error} retry={id ? detail.reload : list.reload} />
        {(detail.loading || list.loading) && <Skeleton />}
        {list.data && !list.data.length && <Empty title="暂无举报记录" />}
        {list.data?.map((item) => (
          <Link className="panel" key={item.id} to={'/me/reports/' + item.id}>
            <div className="spread">
              <h2>{reportReasons[item.reason]}</h2>
              <span className="badge">
                {item.status === 'OPEN' ? '待处理' : statusNames[item.status] || item.status}
              </span>
            </div>
            <small>
              <When date={item.created_at} />
            </small>
          </Link>
        ))}
        {report && (
          <Section title={reportReasons[report.reason]} className="stack">
            <span className="badge">
              {report.status === 'OPEN' ? '待处理' : statusNames[report.status] || report.status}
            </span>
            <p className="article">{report.description}</p>
            {report.resolution && <p>处理结果 · {report.resolution}</p>}
            <div className="photo-grid">
              {detail.data?.asset_ids?.map((asset) => (
                <SecureImage
                  key={asset}
                  path={'/assets/' + asset + '/content'}
                  alt="举报证据"
                  className="asset-photo"
                />
              ))}
            </div>
          </Section>
        )}
        {!id && <Pager offset={offset} count={list.data?.length || 0} setOffset={setOffset} />}
      </main>
    </>
  )
}
