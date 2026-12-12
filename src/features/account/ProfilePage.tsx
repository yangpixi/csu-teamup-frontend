import { useState } from 'react'
import { student } from '../../shared/api'
import { useAction } from '../../shared/hooks'
import { type Me, type Profile } from '../../shared/model'
import { Failure, Skeleton } from '../../shared/ui/Feedback'
import { Field } from '../../shared/ui/Field'
import { ImageUpload } from '../../shared/ui/ImageUpload'
import { Header, Section } from '../../shared/ui/Layout'

export function ProfilePage({ me, reload }: { me?: Me; reload: () => void }) {
  return (
    <>
      <Header title="个人资料" back="/me" />
      <main className="page">
        {me ? (
          <ProfileForm key={me.account.id} profile={me.account} reload={reload} />
        ) : (
          <Skeleton count={1} />
        )}
      </main>
    </>
  )
}
function ProfileForm({ profile, reload }: { profile: Profile; reload: () => void }) {
  const [avatar, setAvatar] = useState(
    profile.avatar_id && profile.avatar_id !== '0' ? [profile.avatar_id] : [],
  )
  const [done, setDone] = useState(false)
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  return (
    <Section>
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const items = (key: string) =>
            String(data.get(key) || '')
              .split(/[、，,]/u)
              .map((item) => item.trim())
              .filter(Boolean)
          void action.run(async () => {
            setDone(false)
            const interests = items('interests')
            const skills = items('skills')
            for (const [label, tags] of [['兴趣', interests], ['技能', skills]] as const) {
              if (tags.length > 5) throw new Error(label + '最多填写 5 项，当前有 ' + tags.length + ' 项。')
              const long = tags.find((tag) => Array.from(tag).length > 15)
              if (long) throw new Error(label + '「' + long.slice(0, 15) + '…」超过 15 字，请缩短后再保存。')
            }
            await student.getJson('/me', {
              method: 'PATCH',
              body: {
                nickname: data.get('nickname'),
                bio: data.get('bio'),
                interests,
                skills,
                avatar_id: avatar[0] || '0',
              },
            })
            reload()
            setDone(true)
          })
        }}
      >
        <ImageUpload
          purpose="AVATAR"
          ids={avatar}
          onChange={setAvatar}
          onPendingChange={(delta) => setUploads((count) => count + delta)}
          label="头像（不超过 5 MB）"
          max={1}
        />
        <Field required label="昵称">
          <input name="nickname" minLength={2} maxLength={20} required defaultValue={profile.nickname} />
        </Field>
        <Field label="个人介绍">
          <textarea name="bio" rows={4} maxLength={200} defaultValue={profile.bio} />
        </Field>
        <Field label="兴趣（用顿号分隔）">
          <input name="interests" defaultValue={profile.interests?.join('、')} />
        </Field>
        <Field label="技能（用顿号分隔）">
          <input name="skills" defaultValue={profile.skills?.join('、')} />
        </Field>
        <Failure error={action.error} />
        {done && (
          <p className="banner" role="status">
            个人资料已保存
          </p>
        )}
        <button className="button primary" disabled={action.busy || uploads > 0}>
          保存资料
        </button>
      </form>
    </Section>
  )
}
