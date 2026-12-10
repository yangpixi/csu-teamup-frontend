type Tokens = {
  access_token: string
  refresh_token: string
  return_to?: string
  must_change_password?: boolean
}

const messages: Record<string, string> = {
  authentication_required: '请先登录',
  unauthorized: '登录已失效，请重新登录',
  forbidden: '当前账号没有操作权限',
  not_accessible: '这条内容目前无法访问',
  not_found: '这条内容目前无法访问',
  campus_verification_required: '请先完成校园认证',
  invalid_asset: '有附件已过期或无法使用，请移除后重新上传',
  image_too_large_after_processing: '图片处理后仍超出大小限制，请压缩后重试',
  invalid_image: '图片无法读取，请选择有效的 JPG 或 PNG 文件',
  invalid_fields: '请检查填写的内容',
  invalid_sms_code: '验证码错误或已失效，请核对或重新获取',
  invalid_email_code: '邮箱验证码错误或已失效，请核对或重新获取',
  invalid_credentials: '用户名/邮箱或密码错误',
  invalid_username: '用户名需为 3–20 位，以字母开头，仅含字母、数字或下划线',
  invalid_password: '密码需为 8–72 位',
  email_already_registered: '该邮箱已注册，请直接登录',
  username_unavailable: '该用户名已被使用，请换一个',
  already_exists: '该邮箱或用户名已被使用',
  sms_send_failed: '验证码发送失败，请稍后重新获取',
  email_send_failed: '邮箱验证码发送失败，请稍后重新获取',
  phone_already_bound: '该账号已绑定手机号',
  email_already_bound: '该账号已绑定邮箱',
  email_unavailable: '该邮箱当前无法绑定',
  account_restricted: '账号当前受限，可通过账号申诉查询或提交说明',
  phone_unavailable: '该手机号当前无法绑定',
  invalid_deadline: '请检查招募截止时间',
  recruitment_full: '名额已满，请刷新队伍状态',
  draft_limit_reached: '草稿箱已满，请先整理已有草稿',
  invalid_input: '请检查填写的内容',
  verification_pending: '已有校园认证申请在审核中',
  version_conflict: '内容刚刚发生变化，请刷新后重新操作',
  conflict: '当前状态已变化，请刷新后重试',
  state_conflict: '当前状态已变化，请刷新后重试',
  invalid_code: '验证码错误或已失效',
  rate_limited: '操作过于频繁，请稍后再试',
}

export class ApiError extends Error {
  status: number
  code: string
  retryAfter: number
  requestId?: string

  constructor(status: number, code: string, retryAfter = 0, requestId?: string) {
    super(
      messages[code] ||
        (
          {
            401: '请重新登录',
            403: '当前账号没有操作权限',
            404: '这条内容目前无法访问',
            409: '状态已变化，请刷新后重试',
            422: '请检查填写内容和当前操作条件',
            429: '操作过于频繁，请稍后再试',
            503: '服务暂时不可用，请稍后重试',
          } as Record<number, string>
        )[status] ||
        '服务请求失败，请重试',
    )
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.requestId = requestId
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal; key?: string; anonymous?: boolean }
const apiOrigin = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

function createApi(namespace: string, storageKey: string) {
  function read(): Tokens | null {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) || 'null') as Tokens | null
    } catch {
      return null
    }
  }

  let tokens = read()
  let refreshing: Promise<Tokens | null> | undefined
  const listeners = new Set<() => void>()
  function set(value: Tokens | null) {
    tokens = value
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value))
      else sessionStorage.removeItem(storageKey)
    } catch {
      /* Keep the session in memory when storage is unavailable. */
    }
    listeners.forEach((listener) => listener())
  }

  async function send(path: string, options: Options, token?: string) {
    const headers = new Headers()
    if (token) headers.set('Authorization', 'Bearer ' + token)
    if (options.key) headers.set('Idempotency-Key', options.key)
    const multipart = options.body instanceof FormData
    if (options.body !== undefined && !multipart) headers.set('Content-Type', 'application/json')
    try {
      return await fetch(apiOrigin + namespace + path, {
        method: options.method || 'GET',
        headers,
        cache: 'no-store',
        signal: options.signal,
        body: multipart ? (options.body as FormData) : JSON.stringify(options.body),
      })
    } catch (error) {
      if (options.signal?.aborted) throw error
      throw new Error('连接服务失败，请检查网络后重试', { cause: error })
    }
  }

  async function fail(response: Response): Promise<never> {
    const result = await response.json().catch(() => ({}))
    throw new ApiError(
      response.status,
      result.code || '',
      Number(response.headers.get('Retry-After')) || 0,
      result.request_id,
    )
  }

  function refresh(previous: Tokens) {
    if (tokens !== previous) return Promise.resolve(tokens)
    if (!refreshing) {
      refreshing = (async () => {
        const response = await send('/auth/refresh', {
          method: 'POST',
          body: { refresh_token: previous.refresh_token },
        })
        if (response.status === 401 || response.status === 403) {
          if (tokens === previous) set(null)
          return null
        }
        if (!response.ok) return fail(response)
        const renewed: Tokens = await response.json()
        if (tokens === previous) set(renewed)
        return tokens
      })().finally(() => {
        refreshing = undefined
      })
    }
    return refreshing
  }

  async function response(path: string, options: Options = {}) {
    const previous = options.anonymous ? null : tokens
    let result = await send(path, options, previous?.access_token)
    if (previous && result.status === 401) {
      const renewed = await refresh(previous)
      options.signal?.throwIfAborted()
      if (renewed) result = await send(path, options, renewed.access_token)
    }
    if (!result.ok) return fail(result)
    return result
  }

  return {
    set,
    get: () => tokens,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async getJson<T>(path: string, options?: Options): Promise<T> {
      const result = await response(path, options)
      return result.status === 204 ? (undefined as T) : result.json()
    },
    async blob(path: string, signal?: AbortSignal) {
      return (await response(path, { signal })).blob()
    },
    async login(path: string, body: unknown) {
      const next: Tokens = await (await response(path, { method: 'POST', body, anonymous: true })).json()
      set(next)
      return next
    },
  }
}

export const student = createApi('/api/v1', 'teamup.student')
export const admin = createApi('/admin/api/v1', 'teamup.admin')
export type Api = typeof student

export function query(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value))
  })
  return search.size ? path + '?' + search : path
}

export function newKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function event(type: string, reference_id = '0', channel?: string) {
  void student
    .getJson('/events/batch', {
      method: 'POST',
      body: { events: [{ id: newKey(), type, reference_id, channel }] },
    })
    .catch(() => {})
}

export async function upload(file: File, purpose: string, signal?: AbortSignal) {
  if (!['image/jpeg', 'image/png'].includes(file.type)) throw new Error('请选择 JPG 或 PNG 图片')
  if (file.size > (purpose === 'AVATAR' ? 5 : 10) * 1024 * 1024) throw new Error('图片超出大小限制')
  const body = new FormData()
  body.append('file', file)
  return student.getJson<{ id: string }>(query('/assets', { purpose }), { method: 'POST', body, signal })
}
