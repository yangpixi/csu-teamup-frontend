import { useParams, useSearchParams } from 'react-router'
import { useResource } from '../../shared/hooks'
import { type Draft, type Me, type Recruitment } from '../../shared/model'
import { Empty, Failure, Skeleton } from '../../shared/ui/Feedback'
import { Header } from '../../shared/ui/Layout'
import { Editor } from './Editor'

export default function Publish({ me, reloadMe }: { me?: Me; reloadMe: () => void }) {
  const [params] = useSearchParams()
  const { id } = useParams()
  const draftId = params.get('draft')
  const drafts = useResource<Draft[]>(draftId && !id ? '/me/drafts' : null)
  const source = useResource<Recruitment>(id ? '/recruitments/' + id : null)
  const draft = drafts.data?.find((item) => item.id === draftId)
  if (drafts.loading || source.loading)
    return (
      <>
        <Header title="发布招募" back="/" />
        <main className="page">
          <Skeleton />
        </main>
      </>
    )
  if (drafts.error || source.error || (id && !source.data?.capabilities.can_edit) || (draftId && !draft)) {
    return (
      <>
        <Header title="招募编辑" back={id ? '/recruitments/' + id : '/me/drafts'} />
        <main className="page">
          <Failure error={drafts.error || source.error} retry={id ? source.reload : drafts.reload} />
          <Empty title="当前招募或草稿无法编辑" />
        </main>
      </>
    )
  }
  return (
    <Editor key={id || draftId || 'new'} draft={draft} source={source.data} me={me} reloadMe={reloadMe} />
  )
}
