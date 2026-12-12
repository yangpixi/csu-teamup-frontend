import { useState } from 'react'
import { useParams } from 'react-router'
import { useAction, useCommand, useResource } from '../../shared/hooks'
import { statusNames, type Contact, type Me, validContacts } from '../../shared/model'
import { Failure, Skeleton } from '../../shared/ui/Feedback'
import { Header, Section } from '../../shared/ui/Layout'
import { When } from '../../shared/ui/When'
import { ContactFields } from './ContactFields'
import { type Transfer } from './Members'

export function TransferPage({ me }: { me?: Me }) {
  const { id } = useParams()
  const state = useResource<Transfer>('/transfers/' + id)
  const [contacts, setContacts] = useState<Contact[]>([{ type: 'WECHAT' }])
  const [uploads, setUploads] = useState(0)
  const action = useAction()
  const command = useCommand()
  const data = state.data
  const pending = data?.status === 'PENDING'
  const receiver = data?.to_user === me?.account.id
  const submit = (kind: string) =>
    void action.run(async () => {
      await command('/transfers/' + id + '/' + kind, {
        version: data?.version,
        contacts: kind === 'accept' ? contacts : undefined,
      })
      state.reload()
    })
  return (
    <>
      <Header title="负责人转让" back={data ? '/recruitments/' + data.recruitment_id : '/messages'} />
      <main className="page stack">
        <Failure error={state.error} retry={state.reload} />
        <Failure error={action.error} />
        {state.loading && <Skeleton count={1} />}
        {data && (
          <Section className="stack">
            <p>当前状态 · {statusNames[data.status] || data.status}</p>
            <p>
              邀请有效期至 <When date={data.expires_at} />
            </p>
            {pending && receiver && (
              <>
                <ContactFields
                  contacts={contacts}
                  onChange={setContacts}
                  onPendingChange={(delta) => setUploads((count) => count + delta)}
                />
                <div className="inline wrap">
                  <button
                    className="button primary"
                    disabled={action.busy || uploads > 0 || !validContacts(contacts)}
                    onClick={() => submit('accept')}
                  >
                    接收并更新联系入口
                  </button>
                  <button className="button" disabled={action.busy} onClick={() => submit('reject')}>
                    拒绝
                  </button>
                </div>
              </>
            )}
            {pending && me?.account.id === data.from_user && (
              <button className="button danger" disabled={action.busy} onClick={() => submit('withdraw')}>
                撤回转让邀请
              </button>
            )}
          </Section>
        )}
      </main>
    </>
  )
}
