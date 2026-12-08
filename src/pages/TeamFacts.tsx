import { categoryNames, dateLabel, feeNames, timeLabel, visibilityNames, type RecruitInput } from '../model'

type Facts = Omit<RecruitInput, 'contacts'>
export function TeamFacts({ team, confirmed }: { team: Facts; confirmed: number }) {
  const facts = [
    ['活动时间', timeLabel(team)],
    ['活动地点', team.location || (team.location_type === 'ONLINE' ? '线上' : '')],
    ['招募截止', dateLabel(team.deadline)],
    ['队伍人数', confirmed + ' / ' + team.capacity + ' 人'],
    ['加入方式', team.join_mode === 'DIRECT' ? '直接加入' : '申请审核'],
    [
      '活动费用',
      [feeNames[team.fee_type], team.fee_type !== 'FREE' ? team.fee_note : ''].filter(Boolean).join(' · '),
    ],
    ['参与要求', team.requirements],
  ]
  return (
    <div className="stack">
      <div className="inline wrap">
        {[categoryNames[team.category], visibilityNames[team.visibility], ...(team.tags || [])]
          .filter(Boolean)
          .map((tag, index) => (
            <span className={'badge ' + (index === 0 ? 'blue' : '')} key={index}>
              {tag}
            </span>
          ))}
      </div>
      <p className="article">{team.description}</p>
      <dl style={{ margin: 0 }}>
        {facts
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="data-line">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  )
}
