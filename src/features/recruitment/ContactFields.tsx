import { useState } from 'react'
import { contactNames, type Contact } from '../../shared/model'
import { Field } from '../../shared/ui/Field'
import { ImageUpload } from '../../shared/ui/ImageUpload'
import { Options } from '../publish/Options'

export function ContactFields({
  contacts,
  onChange,
  onPendingChange,
}: {
  contacts: Contact[]
  onChange: (value: Contact[]) => void
  onPendingChange?: (delta: number) => void
}) {
  const [uploading, setUploading] = useState(0)
  function update(index: number, contact: Contact) {
    onChange(contacts.map((current, position) => (position === index ? contact : current)))
  }
  return (
    <div className="stack">
      {contacts.map((contact, index) => (
        <div className="contact-row form-grid" key={index}>
          <div className="spread">
            <h3>联系入口 {index + 1}</h3>
            {contacts.length > 1 && (
              <button
                type="button"
                className="link-button"
                disabled={uploading > 0}
                onClick={() => onChange(contacts.filter((_, position) => position !== index))}
              >
                移除
              </button>
            )}
          </div>
          <Options
            label="联系类型"
            disabled={uploading > 0}
            value={contact.type}
            options={contactNames}
            update={(type) => update(index, { type })}
          />
          {contact.type.endsWith('_QR') ? (
            <ImageUpload
              purpose="CONTACT"
              label="联系二维码"
              ids={contact.asset_id ? [contact.asset_id] : []}
              max={1}
              disabled={uploading > 0}
              onPendingChange={(delta) => {
                setUploading((count) => count + delta)
                onPendingChange?.(delta)
              }}
              onChange={(ids) => update(index, { ...contact, asset_id: ids[0] })}
            />
          ) : (
            <Field label={contactNames[contact.type]}>
              <input
                maxLength={100}
                disabled={uploading > 0}
                value={contact.value || ''}
                onChange={(event) => update(index, { ...contact, value: event.target.value })}
              />
            </Field>
          )}
          <Field label="备注（选填）">
            <input
              maxLength={100}
              disabled={uploading > 0}
              value={contact.note || ''}
              onChange={(event) => update(index, { ...contact, note: event.target.value })}
            />
          </Field>
        </div>
      ))}
      {contacts.length < 3 && (
        <button
          type="button"
          className="button"
          disabled={uploading > 0}
          onClick={() => onChange([...contacts, { type: 'WECHAT' }])}
        >
          添加联系入口
        </button>
      )}
    </div>
  )
}
