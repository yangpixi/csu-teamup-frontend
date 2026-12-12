import { useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router'
import { AccountAppeal, Appeals } from '../features/account/Appeals'
import { Help } from '../features/account/Help'
import { Login } from '../features/account/Login'
import { ProfilePage } from '../features/account/ProfilePage'
import { PublicProfile } from '../features/account/PublicProfile'
import { Settings } from '../features/account/Settings'
import { SuggestionResult } from '../features/account/SuggestionResult'
import { VerificationPage } from '../features/account/VerificationPage'
import { ChatRoute } from '../features/chat/ChatPage'
import { useChatConnection, useChatUnread } from '../features/chat/useChatConnection'
import Discover from '../features/discover/Discover'
import { Drafts } from '../features/personal/Drafts'
import { Messages } from '../features/personal/Messages'
import { MyApplications } from '../features/personal/MyApplications'
import { MyHome } from '../features/personal/MyHome'
import { MyTeams } from '../features/personal/MyTeams'
import { ReportForm, Reports } from '../features/personal/Reports'
import Publish from '../features/publish/Publish'
import { Members } from '../features/recruitment/Members'
import RecruitmentPage from '../features/recruitment/RecruitmentPage'
import { ReviewApplications } from '../features/recruitment/ReviewApplications'
import { TransferPage } from '../features/recruitment/TransferPage'
import { student } from '../shared/api'
import { usePageTransition, useResource, useSession } from '../shared/hooks'
import { type Me } from '../shared/model'
import { Empty, Failure } from '../shared/ui/Feedback'
import { Icon } from '../shared/ui/Icon'
import { Header } from '../shared/ui/Layout'
import { RequireStudent } from '../shared/ui/RequireStudent'

const tabs = [
    ['/', '发现', 'discover'],
    ['/messages', '消息', 'bell'],
    ['/me', '我的', 'user'],
]

export function StudentApp() {
    const location = useLocation()
    const session = useSession()
    const signedIn = Boolean(session)
    useChatConnection(signedIn)
    const chatUnread = useChatUnread(signedIn)
    const me = useResource<Me>(session ? '/me' : null, student, 30000)
    const unread = useResource<{ count: number }>(
        session ? '/notifications/unread-count' : null,
        student,
        30000,
    )
    const [paths, setPaths] = useState<Record<string, string>>({})
    const scrolls = useRef<Record<string, number>>({})
    const shell = useRef<HTMLDivElement>(null)
    const {pathname, search} = location
    const page = usePageTransition<HTMLDivElement>(pathname)
    const primary = tabs.some(([path]) => path === pathname)
    if (primary && paths[pathname] !== pathname + search) setPaths({...paths, [pathname]: pathname + search})
    useLayoutEffect(() => {
        const original = history.scrollRestoration
        history.scrollRestoration = 'manual'
        return () => {
            history.scrollRestoration = original
        }
    }, [])
    useLayoutEffect(() => {
        const offset = primary ? scrolls.current[pathname] || 0 : 0
        window.scrollTo(0, offset)
        if (!primary) return

        let waitingForContent = window.scrollY < offset
        const observer = new ResizeObserver(() => {
            if (waitingForContent && document.documentElement.scrollHeight - window.innerHeight >= offset) {
                waitingForContent = false
                observer.disconnect()
                window.scrollTo(0, offset)
            }
        })
        const root = shell.current
        if (waitingForContent && root) observer.observe(root)

        const capture = () => {
            if (!waitingForContent) scrolls.current[pathname] = window.scrollY
        }
        const interrupt = () => {
            waitingForContent = false
            observer.disconnect()
        }
        root?.addEventListener('click', capture, true)
        window.addEventListener('scroll', capture, {passive: true})
        window.addEventListener('wheel', interrupt, {passive: true})
        window.addEventListener('touchmove', interrupt, {passive: true})
        return () => {
            observer.disconnect()
            root?.removeEventListener('click', capture, true)
            window.removeEventListener('scroll', capture)
            window.removeEventListener('wheel', interrupt)
            window.removeEventListener('touchmove', interrupt)
        }
    }, [pathname, primary])
    const discovery = paths['/'] || '/'
    const reload = () => {
        me.reload()
        unread.reload()
        chatUnread.reload()
    }
    const pending = me.data ? me.data.pending_applications + me.data.pending_transfers : undefined
    const badge = (unread.data?.count || 0) + (chatUnread.unread?.messages || 0)

    return (
        <div ref={shell} className="app-shell">
            <div className={'student-navigation' + (primary ? '' : ' student-navigation-secondary')}>
                <div className="student-navigation-inner">
                    <Link className="student-brand" to={discovery}>
                        <Icon name="discover" size={23}/>
                        校园找队友
                    </Link>
                    <nav className="bottom-nav" aria-label="主导航">
                        {tabs.map(([path, label, icon]) => (
                            <NavLink to={paths[path] || path} key={path}>
                                <span className="nav-icon">
                                    <Icon name={icon} size={21}/>
                                    {icon === 'bell' && !!badge && (
                                        <span className="nav-count" aria-label={badge + ' 条未读'}>
                                            {badge > 99 ? '99+' : badge}
                                        </span>
                                    )}
                                </span>
                                {label}
                            </NavLink>
                        ))}
                    </nav>
                    <Link className="button primary student-publish" to="/publish" state={{from: discovery}}>
                        <Icon name="plus" size={18}/>
                        发布招募
                    </Link>
                </div>
            </div>
            <div ref={page}>
                <Discover me={me.data} active={pathname === '/'} savedSearch={discovery.split('?')[1] || ''}/>
                <Routes>
                    <Route index element={null}/>
                    <Route path="/discover" element={<Navigate to={discovery} replace/>}/>
                    <Route path="/recruitments/new" element={<Navigate to="/publish" replace/>}/>
                    <Route path="/notifications" element={<Navigate to={'/messages' + search} replace/>}/>
                    <Route path="/verification" element={<Navigate to={'/me/verification' + search} replace/>}/>
                    <Route
                        path="/messages"
                        element={
                            <Messages
                                unread={unread.data?.count}
                                pending={pending}
                                chatUnread={chatUnread.unread?.messages}
                                reload={reload}
                            />
                        }
                    />
                    <Route
                        path="/messages/:id"
                        element={
                            <RequireStudent>
                                <ChatRoute me={me.data}/>
                            </RequireStudent>
                        }
                    />
                    <Route path="/me" element={<MyHome me={me.data} error={me.error} reload={reload}/>}/>
                    <Route path="/login" element={<Login/>}/>
                    <Route path="/account-appeal" element={<AccountAppeal/>}/>
                    <Route path="/me/help" element={<Help/>}/>
                    <Route
                        path="/publish"
                        element={
                            <RequireStudent>
                                <Publish me={me.data} reloadMe={reload}/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/recruitments/:id"
                        element={<RecruitmentPage reloadMe={reload} discovery={discovery} me={me.data}/>}
                    />
                    <Route
                        path="/recruitments/:id/edit"
                        element={
                            <RequireStudent>
                                <Publish me={me.data} reloadMe={reload}/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/recruitments/:id/applications"
                        element={
                            <RequireStudent>
                                <ReviewApplications reload={reload}/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/recruitments/:id/members"
                        element={
                            <RequireStudent>
                                <Members/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/transfers/:id"
                        element={
                            <RequireStudent>
                                <TransferPage me={me.data}/>
                            </RequireStudent>
                        }
                    />
                    <Route path="/me/school-suggestions/:id" element={<RequireStudent><SuggestionResult/></RequireStudent>}/>
                    <Route path="/users/:id" element={<PublicProfile/>}/>
                    <Route
                        path="/me/verification"
                        element={
                            <RequireStudent>
                                <VerificationPage reloadMe={reload}/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/profile"
                        element={
                            <RequireStudent>
                                {me.error ? (
                                    <>
                                        <Header title="个人资料" back="/me"/>
                                        <main className="page">
                                            <Failure error={me.error} retry={me.reload}/>
                                        </main>
                                    </>
                                ) : (
                                    <ProfilePage me={me.data} reload={reload}/>
                                )}
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/settings"
                        element={
                            <RequireStudent>
                                <Settings
                                    username={me.data?.account.username}
                                    email={me.data?.account.email}
                                    phone={me.data?.account.phone}
                                    reload={reload}
                                />
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/owned"
                        element={
                            <RequireStudent>
                                <MyTeams key="owned" relation="owned"/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/joined"
                        element={
                            <RequireStudent>
                                <MyTeams key="joined" relation="joined"/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/applications"
                        element={
                            <RequireStudent>
                                <MyApplications reload={reload}/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/drafts"
                        element={
                            <RequireStudent>
                                <Drafts/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/reports"
                        element={
                            <RequireStudent>
                                <Reports/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/reports/:id"
                        element={
                            <RequireStudent>
                                <Reports/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/reports/new"
                        element={
                            <RequireStudent>
                                <ReportForm/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="/me/appeals"
                        element={
                            <RequireStudent>
                                <Appeals/>
                            </RequireStudent>
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <>
                                <Header title="页面无法访问"/>
                                <main className="page">
                                    <Empty
                                        title="没有找到这个页面"
                                        action={
                                            <Link className="button" to={discovery}>
                                                返回发现
                                            </Link>
                                        }
                                    />
                                </main>
                            </>
                        }
                    />
                </Routes>
            </div>
        </div>
    )
}
