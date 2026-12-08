import { useState, type FormEvent, type ReactNode } from 'react'
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import { admin, ApiError, query } from '../api'
import { useAction, useAdminSession, usePageTransition, useResource } from '../hooks'
import {
  categoryNames,
  contactNames,
  statusNames,
  type Category,
  type Contact,
  type Entry,
  type RecruitInput,
} from '../model'
import { Empty, Failure, Field, Icon, Modal, Section, SecureImage, Skeleton, When } from '../ui'
import { Pager } from './Account'
import { ReasonModal } from './Recruitment'
import { TeamFacts } from './TeamFacts'
import '../admin.css'

const nav = [
  ['', '工作概览'],
  ['verification-requests', '校园认证'],
  ['recruitments', '招募管理'],
  ['users', '用户管理'],
  ['reports', '举报工单'],
  ['appeals', '申诉处理'],
  ['dictionary', '学校与分类'],
  ['school-suggestions', '补录申请'],
  ['audit', '审计记录'],
  ['policy', '运营配置'],
  ['admins', '管理员'],
  ['jobs', '清理任务'],
]

export default function Admin() {
  const session = useAdminSession()
  if (!session) return <AdminLogin />
  if (session.must_change_password) return <AdminPassword first />
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="password" element={<AdminPassword />} />
        <Route
          path="verification-requests"
          element={<AdminList key="verify" kind="verification-requests" />}
        />
        <Route path="verification-requests/:id" element={<VerificationReview />} />
        <Route path="recruitments" element={<AdminList key="recruit" kind="recruitments" />} />
        <Route path="recruitments/:id" element={<RecruitmentReview />} />
        <Route path="users" element={<AdminList key="users" kind="users" />} />
        <Route path="reports" element={<AdminList key="reports" kind="reports" />} />
        <Route path="reports/:id" element={<ReportReview />} />
        <Route path="appeals" element={<AdminList key="appeals" kind="appeals" />} />
        <Route
          path="school-suggestions"
          element={<AdminList key="school-suggestions" kind="school-suggestions" />}
        />
        <Route path="audit" element={<AdminList key="audit" kind="audit" />} />
        <Route path="jobs" element={<AdminList key="jobs" kind="jobs" />} />
        <Route path="admins" element={<AdminList key="admins" kind="admins" />} />
        <Route path="admins/:id" element={<AdminRoles />} />
        <Route path="dictionary" element={<Dictionary />} />
        <Route path="policy" element={<Policy />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  )
}

function AdminLayout() {
  const { pathname } = useLocation()
  const page = usePageTransition<HTMLElement>(pathname)
  const navigate = useNavigate()
  const action = useAction()
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand">
          <span className="avatar">
            <Icon name="shield" size={19} />
          </span>{' '}
          校园找队友 · 运营
        </Link>
        <nav aria-label="运营导航">
          {nav.map(([path, label]) => (
            <NavLink key={path} end={!path} to={'/admin' + (path ? '/' + path : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-session">
          <Link to="/admin/password">修改密码</Link>
          <button
            className="link-button"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await admin.getJson('/auth/logout', { method: 'POST' })
                admin.set(null)
                navigate('/admin', { replace: true })
              })
            }
          >
            退出
          </button>
        </div>
        <Failure error={action.error} />
      </aside>
      <main ref={page} className="admin-main stack">
        <Outlet />
      </main>
    </div>
  )
}
function AdminLogin() {
  const navigate = useNavigate()
  const action = useAction()
  return (
    <main className="admin-auth">
      <Section title="运营后台登录">
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault()
            const data = Object.fromEntries(new FormData(event.currentTarget))
            void action.run(async () => {
              await admin.login('/auth/login', data)
              navigate('/admin', { replace: true })
            })
          }}
        >
          <Field label="管理员账号" required>
            <input name="username" autoComplete="username" required maxLength={64} />
          </Field>
          <Field label="密码" required>
            <input name="password" type="password" autoComplete="current-password" required />
          </Field>
          <Failure error={action.error} />
          <button className="button primary" disabled={action.busy}>
            登录后台
          </button>
          <Link className="link-button" to="/">
            返回学生端
          </Link>
        </form>
      </Section>
    </main>
  )
}
function AdminPassword({ first }: { first?: boolean }) {
  const navigate = useNavigate()
  const action = useAction()
  const form = (
    <Section title={first ? '首次登录，请更换初始密码' : '修改密码'}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const { current_password, new_password, confirmation } = Object.fromEntries(
            new FormData(e.currentTarget),
          )
          void action.run(async () => {
            if (confirmation !== new_password) throw new Error('两次输入的新密码不一致')
            await admin.getJson('/auth/password', {
              method: 'POST',
              body: { current_password, new_password },
            })
            admin.set(null)
            navigate('/admin', { replace: true })
          })
        }}
      >
        <Field label="当前密码" required>
          <input name="current_password" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="新密码（至少 12 字符）" required>
          <input
            name="new_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
          />
        </Field>
        <Field label="确认新密码" required>
          <input
            name="confirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
          />
        </Field>
        <Failure error={action.error} />
        <button className="button primary" disabled={action.busy}>
          更新密码并重新登录
        </button>
      </form>
    </Section>
  )
  return first ? <main className="admin-auth">{form}</main> : form
}
function AdminTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="spread admin-heading">
      <h1>{title}</h1>
      {children}
    </header>
  )
}

const metrics: Record<string, string> = {
  pending_verifications: '待审认证',
  overdue_verifications: '超时待审',
  open_reports: '待处理举报',
  deletion_requests: '待注销账号',
  active_recruitments: '可加入招募',
  asset_cleanup_failures: '附件清理失败',
}
type Stats = {
  category?: {
    category: string
    published: number
    eligible_7d: number
    grouped_7d: number
    cancelled: number
    no_response: number
    voluntary_exits: number
  }[]
  first_response?: Distribution
  application_wait?: Distribution
  pending_applications?: { count: number; oldest_seconds?: number }
  verification_wait?: { count: number; oldest_seconds?: number }
  verification_decisions?: { reviewed: number; rejected: number }
  contact_usage_7d?: { eligible: number; used: number }
  application_acceptance_7d?: { eligible: number; accepted: number }
  organizer_reuse_30d?: { eligible: number; reused: number }
}
type Distribution = { sample: number; median_seconds?: number; p90_seconds?: number }
function Overview() {
  const counts = useResource<Record<string, number>>('/overview', admin, 30000)
  const stats = useResource<Stats>('/stats', admin)
  return (
    <>
      <AdminTitle title="工作概览" />
      <Failure error={counts.error} retry={counts.reload} />
      {counts.loading && <Skeleton />}
      {counts.data && (
        <div className="admin-metrics">
          {Object.entries(metrics).map(([key, label]) => (
            <Section key={key}>
              <small>{label}</small>
              <strong>{counts.data?.[key] ?? '—'}</strong>
            </Section>
          ))}
        </div>
      )}
      <Failure error={stats.error} retry={stats.reload} />
      {stats.data && (
        <>
          <Section title="各类别招募数据">
            <Table headings={['分类', '发布', '7 日成队 / 样本', '取消', '未获响应', '主动退出']}>
              {stats.data.category?.map((item) => (
                <tr key={item.category}>
                  <td>{categoryNames[item.category] || item.category}</td>
                  <td>{item.published}</td>
                  <td>
                    {item.grouped_7d} / {item.eligible_7d}
                  </td>
                  <td>{item.cancelled}</td>
                  <td>{item.no_response}</td>
                  <td>{item.voluntary_exits}</td>
                </tr>
              ))}
            </Table>
          </Section>
          <Section title="转化与处理时长">
            <Table headings={['指标', '结果']}>
              <tr>
                <td>7 日内查看或复制联系方式</td>
                <td>
                  {stats.data.contact_usage_7d?.used} / {stats.data.contact_usage_7d?.eligible}
                </td>
              </tr>
              <tr>
                <td>7 日申请通过</td>
                <td>
                  {stats.data.application_acceptance_7d?.accepted} /{' '}
                  {stats.data.application_acceptance_7d?.eligible}
                </td>
              </tr>
              <tr>
                <td>30 日内再次发起</td>
                <td>
                  {stats.data.organizer_reuse_30d?.reused} / {stats.data.organizer_reuse_30d?.eligible}
                </td>
              </tr>
              <tr>
                <td>认证退回 / 处理总数</td>
                <td>
                  {stats.data.verification_decisions?.rejected} /{' '}
                  {stats.data.verification_decisions?.reviewed}
                </td>
              </tr>
              {(
                [
                  ['首次响应', stats.data.first_response],
                  ['申请等待', stats.data.application_wait],
                ] as [string, Distribution | undefined][]
              ).map(([label, data]) => (
                <tr key={label}>
                  <td>{label}</td>
                  <td>
                    中位数 {duration(data?.median_seconds)} / P90 {duration(data?.p90_seconds)} /{' '}
                    {data?.sample || 0} 个样本
                  </td>
                </tr>
              ))}
              <tr>
                <td>待处理加入申请</td>
                <td>
                  {stats.data.pending_applications?.count || 0} 条，最长{' '}
                  {duration(stats.data.pending_applications?.oldest_seconds)}
                </td>
              </tr>
              <tr>
                <td>待处理校园认证</td>
                <td>
                  {stats.data.verification_wait?.count || 0} 条，最长{' '}
                  {duration(stats.data.verification_wait?.oldest_seconds)}
                </td>
              </tr>
            </Table>
          </Section>
        </>
      )}
    </>
  )
}
function duration(seconds?: number) {
  return seconds == null
    ? '—'
    : seconds >= 3600
      ? (seconds / 3600).toFixed(1) + ' 小时'
      : Math.round(seconds / 60) + ' 分钟'
}

function Table({ headings, children }: { headings: string[]; children: ReactNode }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th scope="col" key={heading}>
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

type BasicRow = Record<string, string | number | boolean | null | undefined>
type ListRow = BasicRow & { id: string }
type ListKind =
  | 'verification-requests'
  | 'recruitments'
  | 'users'
  | 'reports'
  | 'appeals'
  | 'school-suggestions'
  | 'audit'
  | 'jobs'
  | 'admins'
const listConfig: Record<
  ListKind,
  { fields: [string, string][]; statuses?: Record<string, string>; defaultStatus?: string }
> = {
  'verification-requests': {
    fields: [
      ['id', '申请单'],
      ['school_id', '学校'],
      ['campus_id', '校区'],
      ['status', '状态'],
      ['created_at', '提交时间'],
      ['review_by', '处理期限'],
    ],
    statuses: { PENDING: '待审核', APPROVED: '已通过', REJECTED: '已退回', WITHDRAWN: '已撤回' },
    defaultStatus: 'PENDING',
  },
  recruitments: {
    fields: [
      ['title', '招募标题'],
      ['category', '分类'],
      ['school_name', '学校'],
      ['activity_status', '活动状态'],
      ['recruit_status', '招募状态'],
      ['moderation_status', '治理状态'],
    ],
    statuses: {
      '': '全部',
      OPEN: '招募中',
      PAUSED: '已暂停',
      CLOSED: '已关闭',
      HIDDEN: '已下架',
      ENDED: '已结束',
      CANCELLED: '已取消',
    },
  },
  users: {
    fields: [
      ['id', '用户编号'],
      ['nickname', '昵称'],
      ['phone', '脱敏手机号'],
      ['verified', '校园认证'],
      ['status', '账号状态'],
    ],
    statuses: {
      '': '全部',
      ACTIVE: '正常',
      DISABLED: '已禁用',
      DELETION_PENDING: '待注销',
      DELETED: '已注销',
    },
  },
  reports: {
    fields: [
      ['id', '工单编号'],
      ['object_type', '类别'],
      ['object_id', '对象编号'],
      ['reason', '举报理由'],
      ['status', '处理状态'],
      ['created_at', '提交时间'],
    ],
    statuses: { '': '全部', OPEN: '待处理', IN_REVIEW: '处理中', RESOLVED: '已处理', DISMISSED: '不成立' },
  },
  appeals: {
    fields: [
      ['id', '申诉编号'],
      ['object_type', '类别'],
      ['object_id', '对象编号'],
      ['status', '处理状态'],
      ['message', '说明'],
      ['resolution', '处理结论'],
    ],
    statuses: { '': '全部', OPEN: '待处理', RESOLVED: '已处理' },
  },
  'school-suggestions': {
    fields: [
      ['school', '学校'],
      ['campus', '校区'],
      ['city', '城市'],
      ['status', '处理状态'],
      ['resolution', '处理结论'],
    ],
  },
  audit: {
    fields: [
      ['created_at', '时间'],
      ['admin_id', '操作人'],
      ['action', '动作'],
      ['object_id', '对象'],
      ['reason', '原因'],
    ],
  },
  jobs: {
    fields: [
      ['id', '附件编号'],
      ['purpose', '用途'],
      ['attempts', '失败次数'],
      ['retry_at', '计划重试'],
    ],
  },
  admins: {
    fields: [
      ['id', '管理员编号'],
      ['username', '账号'],
      ['status', '状态'],
      ['must_change_password', '需重设密码'],
    ],
  },
}
const labels: Record<string, string> = {
  HIDDEN: '已下架',
  NORMAL: '正常',
  ACTIVE: '正常',
  DISABLED: '已禁用',
  DELETION_PENDING: '待注销',
  DELETED: '已注销',
  RECRUITMENT: '招募',
  VERIFICATION: '校园认证',
  PHONE_CHANGE: '手机号换绑',
  USER: '用户',
  CONTACT: '联系入口',
  FRAUD: '虚假信息',
  HARASSMENT: '骚扰',
  FEES: '收费争议',
  PRIVACY: '隐私泄露',
  OTHER: '其他',
}

function cell(key: string, value: BasicRow[string], kind: ListKind) {
  if (value == null || value === '') return '—'
  if (key.endsWith('_at') || ['review_by'].includes(key)) return <When date={String(value)} />
  if (key === 'category') return categoryNames[String(value)] || value
  if (key.includes('status') || ['object_type', 'reason'].includes(key)) {
    const label =
      kind === 'reports' && value === 'OPEN'
        ? '待处理'
        : key === 'activity_status' && value === 'ACTIVE'
          ? '进行中'
          : listConfig[kind].statuses?.[String(value)] || labels[String(value)] || statusNames[String(value)]
    if (label) return label
  }
  return typeof value === 'boolean' ? (value ? '是' : '否') : value
}
type RowAction = {
  path: string
  label: string
  required?: boolean
  property?: string
  method?: string
  body?: unknown
}
function AdminList({ kind }: { kind: ListKind }) {
  const [openedAt] = useState(() => Date.now())
  const config = listConfig[kind]
  const title = nav.find(([path]) => path === kind)?.[1] || '清理任务'
  const [status, setStatus] = useState(config.defaultStatus || '')
  const [offset, setOffset] = useState(0)
  const [params, setParams] = useState<Record<string, string>>({})
  const [myAudit, setMyAudit] = useState(true)
  const [choice, setChoice] = useState<RowAction>()
  const [creating, setCreating] = useState(false)
  const cities = useResource<Entry[]>(kind === 'recruitments' ? '/cities?limit=50' : null, admin)
  const schools = useResource<Entry[]>(
    ['recruitments', 'verification-requests'].includes(kind) ? '/schools?limit=50' : null,
    admin,
  )
  const path = kind === 'jobs' ? '/jobs/assets' : kind === 'audit' && myAudit ? '/audit/mine' : '/' + kind
  const state = useResource<(ListRow | { recruitment: ListRow })[]>(
    query(path, { status, offset, limit: 20, ...params, actor_id: myAudit ? undefined : params.actor_id }),
    admin,
  )
  const rows = (state.data || []).map((item) =>
    'recruitment' in item && typeof item.recruitment === 'object' && item.recruitment
      ? item.recruitment
      : (item as ListRow),
  )
  const detail = ['verification-requests', 'recruitments', 'reports', 'admins'].includes(kind)
  function actions(row: ListRow): RowAction[] {
    const base = '/' + kind + '/' + row.id
    if (kind === 'users')
      return [
        ...(row.status === 'ACTIVE'
          ? [
              { path: base + '/disable', label: '禁用', required: true },
              { path: base + '/revoke-sessions', label: '撤销会话' },
            ]
          : []),
        ...(row.status === 'DISABLED' ? [{ path: base + '/restore', label: '恢复' }] : []),
        ...(row.status === 'DELETION_PENDING'
          ? [{ path: base + '/complete-deletion', label: '标记完成注销' }]
          : []),
      ]
    if (kind === 'appeals' || kind === 'school-suggestions')
      return row.status === 'RESOLVED'
        ? []
        : [{ path: base + '/resolve', label: '填写结论', property: 'resolution', required: true }]
    if (kind === 'jobs') return [{ path: '/jobs/assets/' + row.id + '/retry', label: '重试清理' }]
    if (kind === 'admins')
      return [
        {
          path: base,
          label: row.status === 'ACTIVE' ? '停用' : '启用',
          method: 'PATCH',
          body: { enabled: row.status !== 'ACTIVE' },
        },
      ]
    return []
  }
  return (
    <>
      <AdminTitle title={title}>
        {kind === 'admins' && (
          <button className="button primary" onClick={() => setCreating(true)}>
            新增管理员
          </button>
        )}
      </AdminTitle>
      <Section>
        <form
          className="admin-filter"
          key={kind + myAudit}
          onSubmit={(event) => {
            event.preventDefault()
            setParams(
              Object.fromEntries(
                Array.from(new FormData(event.currentTarget), ([key, value]) => [key, String(value).trim()]),
              ),
            )
            setOffset(0)
          }}
        >
          {config.statuses && (
            <Field label="状态">
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setOffset(0)
                }}
              >
                {Object.entries(config.statuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {kind === 'recruitments' && (
            <>
              <Field label="分类">
                <select name="category">
                  <option value="">全部分类</option>
                  {Object.entries(categoryNames).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="学校">
                <select name="school_id">
                  <option value="">全部学校</option>
                  {schools.data?.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="城市">
                <select name="city_id">
                  <option value="">全部城市</option>
                  {cities.data?.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </Field>
              <button className="button">查询</button>
            </>
          )}
          {kind === 'audit' && (
            <>
              <Field label="可查询范围">
                <select
                  value={myAudit ? 'mine' : 'all'}
                  onChange={(e) => {
                    setMyAudit(e.target.value === 'mine')
                    setOffset(0)
                    setParams({})
                  }}
                >
                  <option value="mine">本人操作</option>
                  <option value="all">全局审计</option>
                </select>
              </Field>
              {!myAudit && (
                <Field label="操作人编号">
                  <input name="actor_id" inputMode="numeric" pattern="[0-9]*" />
                </Field>
              )}
              <Field label="对象编号">
                <input name="object_id" inputMode="numeric" pattern="[0-9]*" />
              </Field>
              <Field label="动作">
                <input name="action" />
              </Field>
              <button className="button">查询</button>
            </>
          )}
          {!config.statuses && !['audit', 'recruitments'].includes(kind) && (
            <button type="button" className="button" onClick={state.reload}>
              刷新
            </button>
          )}
        </form>
        <Failure error={state.error} retry={state.reload} />
        {state.loading && <Skeleton count={1} />}
        {state.data && !rows.length && <Empty title="暂无符合条件的记录" />}
        {rows.length > 0 && (
          <Table headings={[...config.fields.map(([, caption]) => caption), '操作']}>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={
                  kind === 'verification-requests' &&
                  row.status === 'PENDING' &&
                  openedAt - Date.parse(String(row.created_at)) > 86400000
                    ? 'overdue'
                    : ''
                }
              >
                {config.fields.map(([key]) => (
                  <td key={key}>
                    {(key === 'school_id'
                      ? schools.data?.find((item) => item.id === row[key])?.name
                      : undefined) || cell(key, row[key], kind)}
                  </td>
                ))}
                <td>
                  <div className="inline wrap">
                    {detail && (
                      <Link className="link-button accent" to={'/admin/' + kind + '/' + row.id}>
                        查看
                      </Link>
                    )}
                    {actions(row).map((item) => (
                      <button key={item.path} className="link-button accent" onClick={() => setChoice(item)}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
        <Pager offset={offset} count={rows.length} setOffset={setOffset} />
      </Section>
      {choice && (
        <ReasonModal
          title={choice.label}
          caption="确认提交"
          close={() => setChoice(undefined)}
          required={choice.required}
          submit={async (reason) => {
            await admin.getJson(choice.path, {
              method: choice.method || 'POST',
              body: choice.body || { [choice.property || 'reason']: reason },
            })
            setChoice(undefined)
            state.reload()
          }}
        />
      )}
      {creating && (
        <CreateAdmin
          close={() => setCreating(false)}
          done={() => {
            setCreating(false)
            state.reload()
          }}
        />
      )}
    </>
  )
}

function CreateAdmin({ close, done }: { close: () => void; done: () => void }) {
  const action = useAction()
  return (
    <Modal title="新增管理员" onClose={close}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const body = Object.fromEntries(new FormData(e.currentTarget))
          void action.run(async () => {
            await admin.getJson('/admins', { method: 'POST', body })
            done()
          })
        }}
      >
        <Field label="管理员用户名" required>
          <input name="username" required minLength={3} maxLength={64} />
        </Field>
        <Field label="临时密码" required>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
          />
        </Field>
        <Failure error={action.error} />
        <button className="button primary" disabled={action.busy}>
          创建
        </button>
      </form>
    </Modal>
  )
}

function AdminRoles() {
  const { id } = useParams()
  const base = '/admins/' + id + '/roles'
  const source = useResource<{ assigned: { role: string }[] | null; definitions: Record<string, string[]> }>(
    base,
    admin,
  )
  const action = useAction()
  return (
    <>
      <AdminTitle title="管理员角色">
        <Link className="button" to="/admin/admins">
          返回列表
        </Link>
      </AdminTitle>
      <Failure error={source.error} retry={source.reload} />
      <Failure error={action.error} />
      {source.loading && <Skeleton count={1} />}
      {source.data && (
        <Section>
          <Table headings={['角色', '权限', '操作']}>
            {Object.entries(source.data.definitions).map(([role, permissions]) => {
              const assigned = source.data?.assigned?.some((item) => item.role === role)
              return (
                <tr key={role}>
                  <td>{role}</td>
                  <td>{permissions.join('、')}</td>
                  <td>
                    <button
                      className={'button ' + (assigned ? 'danger' : '')}
                      disabled={action.busy}
                      onClick={() => {
                        if (window.confirm((assigned ? '撤销 ' : '授予 ') + role + ' 角色？'))
                          void action.run(async () => {
                            await admin.getJson(base + '/' + role, { method: assigned ? 'DELETE' : 'PUT' })
                            source.reload()
                          })
                      }}
                    >
                      {assigned ? '撤销角色' : '授予角色'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </Table>
        </Section>
      )}
    </>
  )
}

type ReviewData = {
  verification: {
    id: string
    user_id: string
    school_id: string
    campus_id: string
    status: string
    version: number
    reason?: string
    review_by?: string
    created_at: string
  }
  document: { name: string; student_no: string; note: string }
  asset_ids: string[]
}
function VerificationReview() {
  const { id } = useParams()
  const base = '/verification-requests/' + id
  const source = useResource<ReviewData>(base, admin)
  const action = useAction()
  const [materials, setMaterials] = useState(false)
  const [decision, setDecision] = useState<'approve' | 'reject' | 'revoke'>()
  const data = source.data
  const schools = useResource<Entry[]>('/schools?limit=50')
  const campuses = useResource<Entry[]>(data ? '/schools/' + data.verification.school_id + '/campuses' : null)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const until = String(form.get('valid_until') || '')
    void action.run(async () => {
      await admin.getJson(
        decision === 'revoke'
          ? '/users/' + data?.verification.user_id + '/revoke-verification'
          : base + '/' + decision,
        {
          method: 'POST',
          body: {
            version: data?.verification.version,
            reason: String(form.get('reason') || '').trim(),
            valid_until: until ? new Date(until + 'T23:59:59+08:00').toISOString() : undefined,
          },
        },
      )
      setDecision(undefined)
      setMaterials(false)
      source.reload()
    })
  }
  return (
    <>
      <AdminTitle title="校园认证审核">
        <Link className="button" to="/admin/verification-requests">
          返回列表
        </Link>
      </AdminTitle>
      <Failure error={source.error} retry={source.reload} />
      {source.loading && <Skeleton />}
      {data && !source.error && (
        <Section className="stack">
          <div className="spread">
            <h2>申请单 {data.verification.id}</h2>
            <span className="badge">{statusNames[data.verification.status] || data.verification.status}</span>
          </div>
          <p>
            学校{' '}
            {schools.data?.find((item) => item.id === data.verification.school_id)?.name ||
              data.verification.school_id}{' '}
            ·{' '}
            {campuses.data?.find((item) => item.id === data.verification.campus_id)?.name ||
              data.verification.campus_id}
          </p>
          <p>
            提交时间 <When date={data.verification.created_at} /> · 处理期限{' '}
            <When date={data.verification.review_by} />
          </p>
          <p>
            真实姓名 {data.document.name} · 学号 {data.document.student_no}
          </p>
          {data.document.note && <p>补充说明 {data.document.note}</p>}
          {data.verification.reason && <p>处理原因 {data.verification.reason}</p>}
          <div className="inline wrap">
            {Boolean(data.asset_ids?.length) && (
              <button className="button" onClick={() => setMaterials((value) => !value)}>
                {materials ? '收起认证材料' : '查看带水印的认证材料'}
              </button>
            )}
            {data.verification.status === 'PENDING' && (
              <>
                <button className="button primary" onClick={() => setDecision('approve')}>
                  通过审核
                </button>
                <button className="button danger" onClick={() => setDecision('reject')}>
                  退回材料
                </button>
              </>
            )}
            {data.verification.status === 'APPROVED' && (
              <button className="button danger" onClick={() => setDecision('revoke')}>
                撤销用户认证
              </button>
            )}
          </div>
          {materials && (
            <div className="photo-grid">
              {data.asset_ids.map((asset) => (
                <SecureImage
                  key={asset}
                  api={admin}
                  path={base + '/assets/' + asset}
                  alt="带水印的认证材料"
                  className="asset-photo"
                />
              ))}
            </div>
          )}
        </Section>
      )}
      {decision && (
        <Modal
          title={
            decision === 'approve' ? '确认通过审核' : decision === 'reject' ? '退回认证材料' : '撤销用户认证'
          }
          onClose={() => setDecision(undefined)}
        >
          <form className="form-grid" onSubmit={submit}>
            {decision === 'approve' && (
              <Field label="有效期至（选填）">
                <input type="date" name="valid_until" />
              </Field>
            )}
            <Field label="处理说明" required={decision !== 'approve'}>
              <textarea name="reason" rows={3} maxLength={300} required={decision !== 'approve'} />
            </Field>
            <Failure error={action.error} />
            <button className="button primary" disabled={action.busy}>
              确认提交
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}

type AdminRecruitment = Omit<RecruitInput, 'contacts'> & {
  id: string
  member_count: number
  moderation_status: string
  school_name: string
  campus_name: string
  owner_id: string
}
function RecruitmentReview() {
  const { id } = useParams()
  const base = '/recruitments/' + id
  const state = useResource<{
    recruitment: AdminRecruitment
    moderation_reason?: string
    contact_types: string[]
    asset_ids?: string[]
  }>(base, admin)
  const [choosing, setChoosing] = useState(false)
  const data = state.data
  const team = data?.recruitment
  const hidden = team?.moderation_status === 'HIDDEN'
  return (
    <>
      <AdminTitle title="招募内容巡检">
        <Link className="button" to="/admin/recruitments">
          返回列表
        </Link>
      </AdminTitle>
      <Failure error={state.error} retry={state.reload} />
      {state.loading && <Skeleton />}
      {team && (
        <Section title={team.title} className="stack">
          <p>
            {team.school_name} · {team.campus_name} · 发起人 {team.owner_id}
          </p>
          <TeamFacts team={team} confirmed={team.member_count + team.external_count} />
          {data.contact_types?.length ? (
            <p className="muted">
              联系类型 {data.contact_types.map((type) => contactNames[type] || type).join('、')}
            </p>
          ) : null}
          {data.moderation_reason && <p>下架原因 {data.moderation_reason}</p>}
          <div className="photo-grid">
            {(data.asset_ids || team.asset_ids || []).map((asset) => (
              <SecureImage
                key={asset}
                api={admin}
                path={base + '/assets/' + asset}
                alt="招募图片"
                className="asset-photo"
              />
            ))}
          </div>
          <button className={'button ' + (hidden ? 'primary' : 'danger')} onClick={() => setChoosing(true)}>
            {hidden ? '恢复招募' : '下架招募'}
          </button>
        </Section>
      )}
      {choosing && (
        <ReasonModal
          title={hidden ? '恢复招募' : '下架招募'}
          caption="确认提交"
          required={!hidden}
          close={() => setChoosing(false)}
          submit={async (reason) => {
            await admin.getJson(base + (hidden ? '/restore' : '/hide'), { method: 'POST', body: { reason } })
            setChoosing(false)
            state.reload()
          }}
        />
      )}
    </>
  )
}

function ReportReview() {
  const { id } = useParams()
  const base = '/reports/' + id
  const state = useResource<{ report: ListRow; asset_ids: string[] }>(base, admin)
  const [reviewContact, setReviewContact] = useState(false)
  const [status, setStatus] = useState<string>()
  const contact = useResource<Contact[]>(reviewContact ? base + '/contact' : null, admin)
  const action = useAction()
  const item = state.data?.report
  const open = item?.status === 'OPEN' || item?.status === 'IN_REVIEW'
  return (
    <>
      <AdminTitle title="举报工单详情">
        <Link className="button" to="/admin/reports">
          返回列表
        </Link>
      </AdminTitle>
      <Failure error={state.error} retry={state.reload} />
      {state.loading && <Skeleton />}
      {item && (
        <Section className="stack">
          <div className="spread">
            <h2>工单 {item.id}</h2>
            <span className="badge">{cell('status', item.status, 'reports')}</span>
          </div>
          <p>
            举报理由 {cell('reason', item.reason, 'reports')} ·{' '}
            {cell('object_type', item.object_type, 'reports')} {item.object_id}
          </p>
          <p className="article">{item.description}</p>
          {item.resolution && <p>处理结论 {item.resolution}</p>}
          <div className="photo-grid">
            {state.data?.asset_ids?.map((asset) => (
              <SecureImage
                key={asset}
                api={admin}
                path={base + '/assets/' + asset}
                alt="举报证据"
                className="asset-photo"
              />
            ))}
          </div>
          {open && (
            <div className="inline wrap">
              {item.status === 'OPEN' && (
                <button className="button" onClick={() => setStatus('IN_REVIEW')}>
                  开始处理
                </button>
              )}
              <button className="button primary" onClick={() => setStatus('RESOLVED')}>
                结案
              </button>
              <button className="button danger" onClick={() => setStatus('DISMISSED')}>
                标记不成立
              </button>
              {item.object_type === 'CONTACT' && (
                <button className="button" onClick={() => setReviewContact((value) => !value)}>
                  {reviewContact ? '收起联系证据' : '专项查看联系证据'}
                </button>
              )}
            </div>
          )}
          {open && reviewContact && (
            <>
              <Failure error={contact.error} retry={contact.reload} />
              {contact.loading && <Skeleton count={1} />}
              {!contact.error &&
                contact.data?.map((entry, index) => (
                  <div className="contact-row stack" key={index}>
                    <p>
                      {contactNames[entry.type]} {entry.value}
                    </p>
                    {entry.asset_id && (
                      <SecureImage
                        api={admin}
                        path={base + '/contact/assets/' + entry.asset_id}
                        className="asset-photo"
                        alt="涉事联系二维码"
                      />
                    )}
                  </div>
                ))}
            </>
          )}
        </Section>
      )}
      {status && (
        <Modal title="提交工单处理结果" onClose={() => setStatus(undefined)}>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              const resolution = String(new FormData(e.currentTarget).get('resolution') || '').trim()
              void action.run(async () => {
                if (status !== 'IN_REVIEW' && !resolution) throw new Error('请填写结案说明')
                await admin.getJson(base + '/decision', { method: 'POST', body: { status, resolution } })
                setStatus(undefined)
                setReviewContact(false)
                state.reload()
              })
            }}
          >
            <Field label="处理结论" required={status !== 'IN_REVIEW'}>
              <textarea name="resolution" maxLength={500} rows={4} required={status !== 'IN_REVIEW'} />
            </Field>
            <Failure error={action.error} />
            <button className="button primary" disabled={action.busy}>
              确认提交
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}

type DictionaryKind = 'cities' | 'schools' | 'campuses' | 'categories'
const dictionaries: Record<DictionaryKind, string> = {
  cities: '城市',
  schools: '学校',
  campuses: '校区',
  categories: '分类',
}
type DictionaryEntry = Partial<Entry> & Partial<Category>
function Dictionary() {
  const [kind, setKind] = useState<DictionaryKind>('cities')
  const [school, setSchool] = useState('')
  const [keyword, setKeyword] = useState('')
  const [offset, setOffset] = useState(0)
  const [edit, setEdit] = useState<DictionaryEntry>()
  const schools = useResource<Entry[]>(kind === 'campuses' ? '/schools?limit=50' : null, admin)
  const cities = useResource<Entry[]>(kind === 'campuses' ? '/cities?limit=50' : null, admin)
  const paginated = kind === 'schools' || kind === 'cities'
  const path =
    kind === 'campuses'
      ? school
        ? '/schools/' + school + '/campuses'
        : null
      : query('/' + kind, { offset, limit: 20, q: kind === 'schools' ? keyword : '' })
  const entries = useResource<DictionaryEntry[]>(path, admin)
  return (
    <>
      <AdminTitle title="学校与分类">
        {kind !== 'categories' && (
          <button
            className="button primary"
            disabled={kind === 'campuses' && !school}
            onClick={() => setEdit({ enabled: true })}
          >
            新增{dictionaries[kind]}
          </button>
        )}
      </AdminTitle>
      <Section>
        <div className="admin-filter">
          <Field label="字典">
            <select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as DictionaryKind)
                setOffset(0)
                setEdit(undefined)
              }}
            >
              {Object.entries(dictionaries).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {kind === 'campuses' && (
            <Field label="学校">
              <select value={school} onChange={(e) => setSchool(e.target.value)}>
                <option value="">选择学校</option>
                {schools.data?.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {kind === 'schools' && (
            <Field label="搜索学校">
              <input
                type="search"
                value={keyword}
                maxLength={50}
                onChange={(e) => {
                  setKeyword(e.target.value)
                  setOffset(0)
                }}
              />
            </Field>
          )}
        </div>
        <Failure
          error={entries.error || schools.error || cities.error}
          retry={() => {
            entries.reload()
            schools.reload()
            cities.reload()
          }}
        />
        {entries.loading && <Skeleton count={1} />}
        {path && entries.data?.length === 0 && <Empty title="暂无字典记录" />}
        {kind === 'campuses' && !school && <Empty title="请选择学校查看校区" />}
        {!!entries.data?.length && (
          <Table headings={['名称', ...(kind === 'campuses' ? ['归属城市'] : []), '状态', '操作']}>
            {entries.data.map((entry) => (
              <tr key={entry.id || entry.code}>
                <td>{entry.name}</td>
                {kind === 'campuses' && (
                  <td>{cities.data?.find((city) => city.id === entry.city_id)?.name || entry.city_id}</td>
                )}
                <td>{entry.enabled ? '已启用' : '已停用'}</td>
                <td>
                  <button className="link-button accent" onClick={() => setEdit(entry)}>
                    编辑
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
        {paginated && <Pager offset={offset} count={entries.data?.length || 0} setOffset={setOffset} />}
      </Section>
      {edit && (
        <EditDictionary
          close={() => setEdit(undefined)}
          complete={() => {
            setEdit(undefined)
            entries.reload()
            schools.reload()
            cities.reload()
          }}
          entry={edit}
          kind={kind}
          school={school}
          cities={cities.data || []}
        />
      )}
    </>
  )
}

function EditDictionary({
  kind,
  school,
  entry,
  cities,
  close,
  complete,
}: {
  kind: DictionaryKind
  school: string
  entry: DictionaryEntry
  cities: Entry[]
  close: () => void
  complete: () => void
}) {
  const [city, setCity] = useState(entry.city_id || '')
  const [confirmed, setConfirmed] = useState(false)
  const isCampus = kind === 'campuses'
  const changed = Boolean(isCampus && entry.id && city !== entry.city_id)
  const impact = useResource<{ active_identity_snapshots: number; recruitment_snapshots: number }>(
    changed ? '/campuses/' + entry.id + '/impact' : null,
    admin,
  )
  const action = useAction()
  const key = entry.id || entry.code
  return (
    <Modal title={(key ? '编辑' : '新增') + dictionaries[kind]} onClose={close}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          void action.run(async () => {
            await admin.getJson('/' + kind + (key ? '/' + key : ''), {
              method: key ? 'PATCH' : 'POST',
              body: {
                name: String(data.get('name') || '').trim(),
                enabled: data.has('enabled'),
                school_id: isCampus ? school : undefined,
                city_id: isCampus ? city : undefined,
                confirm_city_change: changed && confirmed,
              },
            })
            complete()
          })
        }}
      >
        <Field label="名称" required>
          <input name="name" defaultValue={entry.name} required maxLength={100} />
        </Field>
        {isCampus && (
          <Field label="归属城市" required>
            <select
              value={city}
              required
              onChange={(e) => {
                setCity(e.target.value)
                setConfirmed(false)
              }}
            >
              <option value="">选择城市</option>
              {cities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <label className="check-label">
          <input name="enabled" type="checkbox" defaultChecked={entry.enabled} />
          启用
        </label>
        {changed && (
          <>
            <Failure error={impact.error} retry={impact.reload} />
            {impact.loading && <p>正在查询归属变更影响…</p>}
            {impact.data && (
              <label className="check-label">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                已确认影响范围：{impact.data.active_identity_snapshots} 条有效身份归属和{' '}
                {impact.data.recruitment_snapshots} 条招募历史归属。
              </label>
            )}
          </>
        )}
        <Failure error={action.error} />
        <button
          className="button primary"
          disabled={action.busy || (changed && (!confirmed || !impact.data))}
        >
          保存字典
        </button>
      </form>
    </Modal>
  )
}

type PolicyData = {
  version: number
  verification_months: number
  review_timeout_days: number
  max_capacity: number
  review_hours: string
  appeal_help: string
}
function Policy() {
  const state = useResource<PolicyData>('/policy', admin)
  const action = useAction()
  const [done, setDone] = useState(false)
  const data = state.data
  return (
    <>
      <AdminTitle title="运营配置" />
      <Failure error={state.error} retry={state.reload} />
      {state.loading && <Skeleton />}
      {data && (
        <Section>
          <form
            className="form-grid"
            key={data.version}
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              const number = (name: string) => Number(form.get(name))
              void action.run(async () => {
                await admin.getJson('/policy', {
                  method: 'PUT',
                  body: {
                    version: data.version,
                    verification_months: number('verification_months'),
                    review_timeout_days: number('review_timeout_days'),
                    max_capacity: number('max_capacity'),
                    review_hours: form.get('review_hours'),
                    appeal_help: form.get('appeal_help'),
                  },
                })
                setDone(true)
                state.reload()
              })
            }}
          >
            <p className="muted">当前版本 {data.version}。认证期限、审核时限和容量变更用于之后创建的记录。</p>
            <div className="columns">
              <Field label="认证有效月数" required>
                <input
                  type="number"
                  name="verification_months"
                  required
                  min={1}
                  max={24}
                  defaultValue={data.verification_months}
                />
              </Field>
              <Field label="审核超时天数" required>
                <input
                  type="number"
                  name="review_timeout_days"
                  required
                  min={1}
                  max={30}
                  defaultValue={data.review_timeout_days}
                />
              </Field>
            </div>
            <Field label="队伍默认容量上限" required>
              <input
                type="number"
                name="max_capacity"
                required
                min={2}
                max={100}
                defaultValue={data.max_capacity}
              />
            </Field>
            <Field label="审核时段" required>
              <input name="review_hours" maxLength={200} required defaultValue={data.review_hours} />
            </Field>
            <Field label="申诉帮助" required>
              <textarea
                name="appeal_help"
                maxLength={1000}
                rows={4}
                required
                defaultValue={data.appeal_help}
              />
            </Field>
            <Failure
              error={action.error}
              retry={
                action.error instanceof ApiError && action.error.status === 409 ? state.reload : undefined
              }
            />
            {done && (
              <p className="banner" role="status">
                运营配置已保存。
              </p>
            )}
            <button className="button primary" disabled={action.busy}>
              保存配置
            </button>
          </form>
        </Section>
      )}
    </>
  )
}
