import { Link } from 'react-router'
import { categoryNames, statusNames, timeLabel, type Recruitment, visibilityNames } from '../../shared/model'
import { Icon } from '../../shared/ui/Icon'
import { Avatar } from '../../shared/ui/Media'

export function TeamCard({ team }: { team: Recruitment }) {
  return (
    <Link className="panel team-card" to={'/recruitments/' + team.id}>
      <div className="spread">
        <div className="inline">
          <span className="badge blue">{categoryNames[team.category] || team.category}</span>
          {team.visibility && <span className="badge">{visibilityNames[team.visibility]}</span>}
        </div>
        <span className={'badge ' + (team.status === 'OPEN' ? 'green' : '')}>
          {team.status === 'OPEN'
            ? '缺' + team.remaining_count + '人'
            : statusNames[team.status] || team.status}
        </span>
      </div>
      <h2>{team.title}</h2>
      {team.time_type && (
        <div className="team-meta">
          <Icon name="calendar" size={16} />
          <span>
            {timeLabel(team)} · {team.location_type === 'ONLINE' ? '线上' : team.location || '线下'}
          </span>
        </div>
      )}
      <div className="spread team-foot">
        <div className="inline">
          <Avatar person={team.owner} context={team.id} />
          {team.owner.nickname}
          {team.owner.verified && <span>· 已认证</span>}
        </div>
        <strong>
          {team.confirmed_count}/{team.capacity}人
        </strong>
      </div>
    </Link>
  )
}
