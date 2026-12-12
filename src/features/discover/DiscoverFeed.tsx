import { type CSSProperties, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { student } from '../../shared/api'
import { useAction, useResource } from '../../shared/hooks'
import { type Recruitment } from '../../shared/model'
import { Empty, Failure, Skeleton } from '../../shared/ui/Feedback'
import { TeamCard } from '../recruitment/TeamCard'

type Feed = { items: Recruitment[]; next_cursor?: string }
const feedExitDuration = 140

export function DiscoverFeed({ path, clear }: { path: string; clear: () => void }) {
  const [selection, setSelection] = useState<{ path: string; previous?: string }>({ path })
  if (selection.path !== path) setSelection({ path, previous: selection.path })

  useEffect(() => {
    if (!selection.previous) return

    const timer = window.setTimeout(() => {
      setSelection((current) => (current === selection ? { path: selection.path } : current))
    }, feedExitDuration)
    return () => window.clearTimeout(timer)
  }, [selection])

  const paths = selection.previous ? [selection.previous, selection.path] : [selection.path]

  return (
    <div
      className="discover-feed"
      style={{ '--feed-exit-duration': feedExitDuration + 'ms' } as CSSProperties}
    >
      {paths.map((feedPath) => {
        const exiting = feedPath !== selection.path
        return (
          <div key={feedPath} className={exiting ? 'discover-feed-exit' : undefined} inert={exiting}>
            <FeedList path={feedPath} clear={clear} />
          </div>
        )
      })}
    </div>
  )
}

function FeedList({ path, clear }: { path: string; clear: () => void }) {
  const first = useResource<Feed>(path)
  const [pages, setPages] = useState<Feed[]>([])
  const action = useAction()
  const rows = [...(first.data?.items || []), ...pages.flatMap((page) => page.items || [])]
  const next = (pages.at(-1) || first.data)?.next_cursor
  if (first.loading) {
    return (
      <div key="loading" className="discover-feed-loading">
        <Skeleton />
      </div>
    )
  }

  return (
    <div key="results" className="stack discover-feed-results">
      <Failure error={first.error} retry={first.reload} />
      {first.data && rows.length === 0 && (
        <Empty
          title="暂时没有符合条件的组队"
          text="调整搜索词、范围或筛选条件，看看其他招募。"
          action={
            <div className="inline" style={{ justifyContent: 'center' }}>
              <button className="button" onClick={clear}>
                清除筛选
              </button>
              <Link className="button primary" to="/publish">
                发布招募
              </Link>
            </div>
          }
        />
      )}
      {Array.from(new Map(rows.map((team) => [team.id, team])).values()).map((team) => (
        <TeamCard key={team.id} team={team} />
      ))}
      <Failure error={action.error} />
      {next && (
        <button
          className="button"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              const page = await student.getJson<Feed>(
                path + (path.includes('?') ? '&' : '?') + 'cursor=' + encodeURIComponent(next),
              )
              setPages((previous) => [...previous, page])
            })
          }
        >
          {action.busy ? '加载中…' : '加载更多'}
        </button>
      )}
    </div>
  )
}
