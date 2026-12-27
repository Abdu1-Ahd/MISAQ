import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RouteGuard } from './RouteGuard'
import { AppShell } from './AppShell'
import { DesktopLayout } from './DesktopLayout'
import { LoadingState, StatusScreen, ButtonLink } from '../components'
import { useScreenChange } from './useScreenChange'

// Route-level lazy boundaries keep optional features out of the initial shell chunk (plan §15.2).
const SignInScreen = lazy(() => import('../features/auth/SignInScreen'))
const SignUpScreen = lazy(() => import('../features/auth/SignUpScreen'))
const HomeScreen = lazy(() => import('../features/dashboard/HomeScreen'))
const ProfileScreen = lazy(() => import('../features/profile/ProfileScreen'))
const CreateKametiScreen = lazy(() => import('../features/kameti-create/CreateKametiScreen'))
const JoinCodeScreen = lazy(() => import('../features/kameti-join/JoinCodeScreen'))
const JoinKametiScreen = lazy(() => import('../features/kameti-join/JoinKametiScreen'))
const JoinLayout = lazy(() => import('../features/kameti-join/JoinLayout'))
const ManagerKametiScreen = lazy(() => import('../features/kameti-manager-view/ManagerKametiScreen'))
const MembersScreen = lazy(() => import('../features/kameti-manager-view/MembersScreen'))
const StartScreen = lazy(() => import('../features/kameti-manager-view/StartScreen'))
const PaymentsScreen = lazy(() => import('../features/kameti-manager-view/PaymentsScreen'))
const HistoryScreen = lazy(() => import('../features/kameti-manager-view/HistoryScreen'))
const EditKametiScreen = lazy(() => import('../features/kameti-manager-view/EditKametiScreen'))
const InviteScreen = lazy(() => import('../features/kameti-manager-view/InviteScreen'))
const ContributorKametiScreen = lazy(() => import('../features/kameti-contributor-view/ContributorKametiScreen'))
const TurnsScreen = lazy(() => import('../features/kameti-contributor-view/TurnsScreen'))

const page = (Screen: LazyExoticComponent<ComponentType>) => (
  <Suspense fallback={<LoadingState />}>
    <Screen />
  </Suspense>
)

type RouteList = [string, LazyExoticComponent<ComponentType>][]

const routes: RouteList = [
  ['/profile', ProfileScreen],
  ['/kameti/create', CreateKametiScreen],
  // Circle screens lay out phone and computer themselves.
  ['/dashboard', HomeScreen],
  ['/kameti/:id/turns', TurnsScreen],
  ['/kameti/:id/manager', ManagerKametiScreen],
  ['/kameti/:id/members', MembersScreen],
  ['/kameti/:id/invite', InviteScreen],
  ['/kameti/:id/start', StartScreen],
  ['/kameti/:id/payments', PaymentsScreen],
  ['/kameti/:id/history', HistoryScreen],
  ['/kameti/:id/edit', EditKametiScreen],
]

/** Desktop: code entry beside the invite preview (JoinLayout); phones: one screen at a time. */
const joinRoutes: RouteList = [
  ['/join', JoinCodeScreen],
  ['/join/:id', JoinKametiScreen],
]

/** The member's screen, still the older design: under a top bar on desktop (DesktopLayout). */
const olderRoutes: RouteList = [['/kameti/:id/contributor', ContributorKametiScreen]]

export function AppRouter() {
  useScreenChange()
  return (
    <Routes>
      <Route path="/sign-in" element={page(SignInScreen)} />
      <Route path="/sign-up" element={page(SignUpScreen)} />
      <Route path="/onboarding" element={<Navigate to="/sign-up" replace />} />
      <Route element={<RouteGuard><AppShell /></RouteGuard>}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        {routes.map(([path, Screen]) => (
          <Route key={path} path={path} element={page(Screen)} />
        ))}
        <Route element={page(JoinLayout)}>
          {joinRoutes.map(([path, Screen]) => (
            <Route key={path} path={path} element={page(Screen)} />
          ))}
        </Route>
        <Route element={<DesktopLayout />}>
          {olderRoutes.map(([path, Screen]) => (
            <Route key={path} path={path} element={page(Screen)} />
          ))}
        </Route>
        <Route path="/archive" element={<Navigate to="/dashboard?archive=1" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function NotFound() {
  return (
    <StatusScreen
      title="Page not found"
      message="This page doesn't exist or has moved."
      action={
        <ButtonLink to="/dashboard" className="w-full">Go home</ButtonLink>
      }
    />
  )
}
