import {
  categoryNames,
  dateLabel,
  feeNames,
  timeLabel,
  type RecruitInput,
  visibilityNames,
} from '../../shared/model'
import { Icon } from '../../shared/ui/Icon'

type Facts = Omit<RecruitInput, 'contacts'>
export function TeamFacts({
  team,
  confirmed,
  showIcons = false,
}: {
  team: Facts
  confirmed: number
  showIcons?: boolean
}) {
  const facts = [
    ['活动时间', timeLabel(team), 'calendar'],
    ['活动地点', team.location || (team.location_type === 'ONLINE' ? '线上' : ''), 'pin'],
    ['招募截止', dateLabel(team.deadline), 'clock'],
    ['队伍人数', confirmed + ' / ' + team.capacity + ' 人', 'users'],
    ['加入方式', team.join_mode === 'DIRECT' ? '直接加入' : '申请审核', 'shield'],
    [
      '活动费用',
      [feeNames[team.fee_type], team.fee_type !== 'FREE' ? team.fee_note : ''].filter(Boolean).join(' · '),
      'wallet',
    ],
    ['参与要求', team.requirements, 'clipboard'],
  ] as const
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
      <dl className={showIcons ? 'team-facts-with-icons' : undefined} style={{ margin: 0 }}>
        {facts
          .filter(([, value]) => value)
          .map(([label, value, icon]) => (
            <div key={label} className="data-line">
              <dt>
                {showIcons && (
                  <span className="team-fact-icon">
                    <Icon name={icon} size={16} />
                  </span>
                )}
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  )
}
