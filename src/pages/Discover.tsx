import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { event, query, student } from '../api'
import { useAction, useResource } from '../hooks'
import { categoryOrder, type Category, type Entry, type Me, type Recruitment } from '../model'
import { Empty, Failure, Field, Header, Icon, Modal, Segments, Skeleton, TeamCard } from '../ui'
import { locateCity } from '../location'

type Feed = { items: Recruitment[]; next_cursor?: string }
const feedExitDuration = 140
const filters = ['time', 'location_type', 'join_mode', 'include_full']
const scopes: [string, string][] = [
  ['school', '本校'],
  ['city', '本市'],
  ['all', '全部'],
]

export default function Discover({
  me,
  active,
  savedSearch,
}: {
  me?: Me
  active: boolean
  savedSearch: string
}) {
  const [current, setSearch] = useSearchParams()
  const params = active ? current : new URLSearchParams(savedSearch)
  const [panel, setPanel] = useState<'location' | 'filter'>()
  const [locatedCity, setLocatedCity] = useState<Entry | null>()
  const identity = me?.verification.verified ? me.verification.identity : undefined
  const requestedScope = params.get('scope')
  const campusId = identity ? params.get('campus_id') || undefined : undefined
  const selectedCityId = params.get('city_id') || undefined
  const category = params.get('category') || ''
  const keyword = params.get('q') || ''
  const school = useResource<Entry[]>('/schools')
  const campus = useResource<Entry[]>(identity ? '/schools/' + identity.school_id + '/campuses' : null)
  const cities = useResource<Entry[]>('/cities')
  const categories = useResource<Category[]>('/categories')
  const campusInfo = campus.data?.find((item) => item.id === campusId)
  const schoolInfo = school.data?.find((item) => item.id === identity?.school_id)
  const cityId = selectedCityId || locatedCity?.id || identity?.city_id
  const cityInfo = locatedCity?.id === cityId ? locatedCity : cities.data?.find((item) => item.id === cityId)
  const defaultScope = selectedCityId && !requestedScope ? 'city' : 'all'
  const scope = requestedScope === 'school' && identity ? 'school'
    : requestedScope === 'city' && cityId ? 'city'
      : defaultScope
  const useLocation = !requestedScope && !selectedCityId
  const preferredCity = useLocation ? locatedCity : null
  const choices = categoryOrder.flatMap((code) =>
    (categories.data || []).filter((item) => item.code === code && item.enabled),
  )
  const feedScope = query('/recruitments', {
    scope,
    school_id: scope === 'school' ? identity?.school_id : undefined,
    campus_id: scope === 'school' ? campusInfo?.id : undefined,
    city_id: scope === 'city' ? cityId : undefined,
    preferred_city_id: preferredCity?.id,
    q: keyword,
    ...Object.fromEntries(filters.map((key) => [key, params.get(key) || undefined])),
  })
  const feedPath = category ? feedScope + '&category=' + encodeURIComponent(category) : feedScope
  useEffect(() => {
    if (active) event('discovery_view')
  }, [active])
  useEffect(() => {
    if (!active || !useLocation) return
    let subscribed = true
    const showAll = window.setTimeout(() => setLocatedCity((city) => city ?? null), 8000)
    void locateCity().then((city) => {
      window.clearTimeout(showAll)
      if (subscribed) setLocatedCity(city ?? null)
    })
    return () => {
      subscribed = false
      window.clearTimeout(showAll)
    }
  }, [active, useLocation])

  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setSearch(next, { replace: true })
  }

  return (
    <div hidden={!active} className="discover-page">
      <div className="discover-header">
        <Header
          title="校园找队友"
          right={
            <Link
              className="button primary discover-publish"
              to="/publish"
              state={{ from: '/' + (params.size ? '?' + params.toString() : '') }}
            >
              <Icon name="plus" size={18} />
              发布
            </Link>
          }
          subtitle={
            <button className="link-button school-picker" onClick={() => setPanel('location')}>
              <Icon name="pin" size={16} />
              {(scope === 'school' ? [schoolInfo?.name, campusInfo?.name].filter(Boolean).join(' · ')
                : scope === 'city' ? cityInfo?.name : preferredCity?.name) || '选择浏览地区'}
              <Icon name="down" size={14} />
            </button>
          }
        />
      </div>
      <div className="discover-top discover-controls">
        <Segments
          options={identity ? scopes : scopes.filter(([value]) => value !== 'school')}
          value={scope}
          onChange={(value) => {
            if (value === 'city' && !cityId) setPanel('location')
            else update({ scope: value, city_id: value === 'city' ? cityId || '' : '' })
          }}
          label="浏览范围"
        />
        <form
          className="search-box"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            update({ q: String(new FormData(e.currentTarget).get('q') || '').trim() })
          }}
        >
          <Icon name="search" size={19} />
          <input
            key={keyword}
            name="q"
            type="search"
            aria-label="搜索活动、关键词"
            placeholder="搜索活动、关键词"
            defaultValue={keyword}
            maxLength={50}
          />
          {keyword && (
            <button className="link-button" type="button" onClick={() => update({ q: '' })}>
              清除
            </button>
          )}
          <button className="button discover-search-submit" type="submit">
            搜索
          </button>
        </form>
        <Segments
          className="categories"
          options={[['', '全部'], ...choices.map((item): [string, string] => [item.code, item.name])]}
          value={category}
          onChange={(value) => update({ category: value })}
          label="招募分类"
        />
        <Failure error={categories.error} retry={categories.reload} />
      </div>
      <main className="page tab-page">
        <div className="toolbar">
          <h2>{scope === 'school' ? '本校正在招募' : scope === 'city' ? '本市正在招募' : '正在招募'}</h2>
          <div className="inline">
            {preferredCity && <small>同城优先</small>}
            <button type="button" className="link-button" onClick={() => setPanel('filter')}>
              <Icon name="filter" size={17} />
              筛选{filters.some((key) => params.has(key)) && ' · 已启用'}
            </button>
          </div>
        </div>
        {!identity && requestedScope === 'school' && (
          <p className="banner">
            完成校园认证后即可查看本校招募。
          </p>
        )}
        {useLocation && locatedCity === undefined ? <Skeleton /> : (
          <DiscoverFeed
            key={feedScope + ':' + (identity?.school_id || '')}
            path={feedPath}
            clear={() =>
              update({ q: '', category: '', ...Object.fromEntries(filters.map((key) => [key, ''])) })
            }
          />
        )}
      </main>
      {active && panel === 'location' && (
        <Modal title="选择浏览地区" onClose={() => setPanel(undefined)}>
          <LocationChoice
            cities={cities}
            campuses={campus}
            schoolName={identity ? schoolInfo?.name || '本校' : undefined}
            scope={scope}
            campusId={campusId}
            cityId={cityId}
            onPick={(nextScope, id) => {
              update({ scope: nextScope, school_id: '', campus_id: nextScope === 'school' ? id : '', city_id: nextScope === 'city' ? id : '' })
              setPanel(undefined)
            }}
          />
        </Modal>
      )}
      {active && panel === 'filter' && (
        <Modal
          title="筛选招募"
          className="discover-filter-sheet"
          onClose={() => setPanel(undefined)}
          onBackdropClick={() => {
            if (window.matchMedia('(width < 720px)').matches) setPanel(undefined)
          }}
        >
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              update(Object.fromEntries(filters.map((key) => [key, String(data.get(key) || '')])))
              setPanel(undefined)
            }}
          >
            <Field label="活动时间">
              <select name="time" defaultValue={params.get('time') || ''}>
                <option value="">不限</option>
                <option value="today">今天</option>
                <option value="week">未来一周</option>
                <option value="recurring">周期或待协商</option>
              </select>
            </Field>
            <Field label="活动地点">
              <select name="location_type" defaultValue={params.get('location_type') || ''}>
                <option value="">不限</option>
                <option value="ONLINE">线上</option>
                <option value="OFFLINE">线下</option>
              </select>
            </Field>
            <Field label="加入方式">
              <select name="join_mode" defaultValue={params.get('join_mode') || ''}>
                <option value="">不限</option>
                <option value="APPLICATION">申请审核</option>
                <option value="DIRECT">直接加入</option>
              </select>
            </Field>
            <label className="check-label">
              <input
                type="checkbox"
                name="include_full"
                value="true"
                defaultChecked={params.get('include_full') === 'true'}
              />
              包含已招满的队伍
            </label>
            <div className="dialog-actions">
              <button
                className="button"
                type="button"
                onClick={() => {
                  update(Object.fromEntries(filters.map((key) => [key, ''])))
                  setPanel(undefined)
                }}
              >
                重置
              </button>
              <button className="button primary">应用筛选</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function DiscoverFeed({ path, clear }: { path: string; clear: () => void }) {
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

export function SchoolFields({
  schoolId,
  campusId,
  onSchool,
  onCampus,
  required,
}: {
  schoolId: string
  campusId: string
  onSchool: (value: string) => void
  onCampus: (value: string) => void
  required?: boolean
}) {
  const [keyword, setKeyword] = useState('')
  const [recent, setRecent] = useState<Entry>()
  const schools = useResource<Entry[]>(query('/schools', { q: keyword }))
  const selected = useResource<Entry[]>(schoolId && keyword ? '/schools' : null)
  const campuses = useResource<Entry[]>(schoolId ? '/schools/' + schoolId + '/campuses' : null)
  const visible = [...(schools.data || [])]
  const saved = recent?.id === schoolId ? recent : selected.data?.find((item) => item.id === schoolId)
  if (saved && !visible.some((item) => item.id === saved.id)) visible.unshift(saved)
  return (
    <>
      <Field label="搜索学校">
        <span className="search-box">
          <Icon name="search" size={17} />
          <input
            type="search"
            maxLength={50}
            aria-label="搜索学校"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="输入学校名称"
          />
        </span>
      </Field>
      <div className="columns">
        <Field required={required} label="学校">
          <select
            required={required}
            value={schoolId}
            onChange={(e) => {
              setRecent(visible.find((item) => item.id === e.target.value))
              onSchool(e.target.value)
            }}
          >
            <option value="">请选择学校</option>
            {visible.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        <Field required={required} label="校区">
          <select
            required={required}
            disabled={!schoolId || campuses.loading}
            value={campusId}
            onChange={(e) => onCampus(e.target.value)}
          >
            <option value="">{required ? '请选择校区' : '全部校区'}</option>
            {(campuses.data || []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Failure
        error={schools.error || selected.error}
        retry={() => {
          schools.reload()
          selected.reload()
        }}
      />
      <Failure error={campuses.error} retry={campuses.reload} />
    </>
  )
}

function LocationChoice({
  cities,
  campuses,
  schoolName,
  scope,
  campusId,
  cityId,
  onPick,
}: {
  cities: ReturnType<typeof useResource<Entry[]>>
  campuses: ReturnType<typeof useResource<Entry[]>>
  schoolName?: string
  scope: string
  campusId?: string
  cityId?: string
  onPick: (scope: string, id: string) => void
}) {
  const initial = scope === 'city' && cityId ? 'city:' + cityId
    : scope === 'school' ? 'school:' + (campusId || '') : 'all:'
  return (
    <form className="form-grid" onSubmit={(e) => {
      e.preventDefault()
      const value = String(new FormData(e.currentTarget).get('location'))
      const [scope, id] = value.split(':')
      onPick(scope, id)
    }}>
      <Field label="浏览地区">
        <select name="location" defaultValue={initial}>
          <option value="all:">全部地区</option>
          {schoolName && (
            <optgroup label={schoolName}>
              <option value="school:">全部校区</option>
              {campuses.data?.map((campus) => (
                <option key={campus.id} value={'school:' + campus.id}>{campus.name}</option>
              ))}
            </optgroup>
          )}
          <optgroup label="城市">
            {cities.data?.map((city) => (
              <option key={city.id} value={'city:' + city.id}>{city.name}</option>
            ))}
          </optgroup>
        </select>
      </Field>
      <Failure error={cities.error} retry={cities.reload} />
      <Failure error={campuses.error} retry={campuses.reload} />
      <button className="button primary">应用范围</button>
    </form>
  )
}
