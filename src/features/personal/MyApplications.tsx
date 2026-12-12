import { applicationReason } from '../../shared/errorMessages'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { query } from '../../shared/api'
import { useCommand, useResource } from '../../shared/hooks'
import { statusNames, type Application } from '../../shared/model'
import { Empty, Failure, Skeleton } from '../../shared/ui/Feedback'
import { Field } from '../../shared/ui/Field'
import { Header, Section } from '../../shared/ui/Layout'
import { Pager } from '../../shared/ui/Pager'
import { ReasonModal } from '../../shared/ui/ReasonModal'
import { When } from '../../shared/ui/When'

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
            {item.reason && <p>{applicationReason(item.status, item.reason)}</p>}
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
