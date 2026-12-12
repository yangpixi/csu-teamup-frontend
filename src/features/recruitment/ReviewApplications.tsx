import { applicationReason } from '../../shared/errorMessages'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { query } from '../../shared/api'
import { useAction, useCommand, useResource } from '../../shared/hooks'
import { statusNames, type Application, type Recruitment } from '../../shared/model'
import { Empty, Failure, Skeleton } from '../../shared/ui/Feedback'
import { Field } from '../../shared/ui/Field'
import { Header, Section } from '../../shared/ui/Layout'
import { Avatar } from '../../shared/ui/Media'
import { Pager } from '../../shared/ui/Pager'
import { ReasonModal } from '../../shared/ui/ReasonModal'
import { When } from '../../shared/ui/When'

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
            {item.reason && <small>{applicationReason(item.status, item.reason)}</small>}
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
