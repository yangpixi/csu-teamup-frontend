import { useEffect, useState } from 'react'
import { student, type Api } from '../api'
import { useSession } from '../hooks'
import { type Profile } from '../model'
import { Modal } from './Modal'

export function SecureImage({
  path,
  alt,
  api = student,
  file,
  previewable = false,
  className,
}: {
  path: string
  alt: string
  file?: File
  previewable?: boolean
  api?: Api
  className?: string
}) {
  const session = useSession(api)
  const [preview, setPreview] = useState(false)
  const [result, setResult] = useState<{ path: string; signedIn: boolean; url?: string }>()
  const signedIn = Boolean(session)
  useEffect(() => {
    let disposed = false
    let url: string | undefined
    const source = file ? Promise.resolve(file) : api.blob(path)
    void source
      .then((blob) => {
        if (disposed) return
        url = URL.createObjectURL(blob)
        setResult({ path, signedIn, url })
      })
      .catch(() => {
        if (!disposed) setResult({ path, signedIn })
      })
    return () => {
      disposed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [api, path, signedIn, file])
  if (result?.path !== path || result.signedIn !== signedIn)
    return (
      <span className="muted" role="status">
        图片加载中
      </span>
    )
  if (!result.url) return <span className="muted">图片无法读取</span>
  const image = <img className={className} src={result.url} alt={alt} />
  if (!previewable) return image
  return (
    <>
      <button type="button" className="upload-preview" aria-label={'预览' + alt} onClick={() => setPreview(true)}>
        {image}
      </button>
      {preview && (
        <Modal title="图片预览" className="image-preview-dialog" onClose={() => setPreview(false)}>
          <img src={result.url} alt={alt} />
        </Modal>
      )}
    </>
  )
}
export function Avatar({
  person,
  context,
  className = '',
}: {
  person: Profile
  context?: string
  className?: string
}) {
  return (
    <span className={'avatar ' + className} aria-hidden="true">
      {person.avatar_id && person.avatar_id !== '0' ? (
        <SecureImage
          path={'/assets/' + person.avatar_id + '/content' + (context ? '?context=' + context : '')}
          alt=""
        />
      ) : (
        (person.nickname || '同').slice(0, 1)
      )}
    </span>
  )
}
