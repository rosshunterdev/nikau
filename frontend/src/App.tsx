import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import SignIn from './pages/SignIn'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import ClientList from './pages/ClientList'
import ClientForm from './pages/ClientForm'
import ClientProfile from './pages/ClientProfile'
import FindActivitiesPage from './pages/FindActivitiesPage'
import AppLayout from './components/AppLayout'
import ProviderList from './pages/ProviderList'
import ProviderForm from './pages/ProviderForm'
import ActivityList from './pages/ActivityList'
import ActivityDetail from './pages/ActivityDetail'
import ActivityForm from './pages/ActivityForm'
import SavedLeads from './pages/SavedLeads'
import MatchingLog from './pages/MatchingLog'

// Shown while the session and profile load, in the same frame as Sign in
function Loading() {
  return (
    <main className="signin">
      <p role="status">Loading…</p>
    </main>
  )
}

type Profile = {
  user_id: string
  first_name: string
  last_name: string
  role: 'support_worker' | 'coordinator'
  is_active: boolean
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [checking, setChecking] = useState(true)
  const [notice, setNotice] = useState<string>()
  const [failedFor, setFailedFor] = useState<string>() // user id whose profile didn't load
  const [attempt, setAttempt] = useState(0) // bumped by "Try again" to reload the profile

  // 1. On page load, check for an existing session, then listen for sign-in and sign-out
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChecking(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => subscription.unsubscribe() // tidy up when the app closes
  }, [])

  // 2. When someone signs in, load their profile to get their role.
  // Depends on the user id, not the session: token refreshes and tab refocus
  // give a new session object for the same person, and shouldn't refetch.
  const userId = session?.user.id

  useEffect(() => {
    if (!userId) return // nothing to load; an old profile is ignored below
    supabase
      .from('profiles')
      .select('user_id, first_name, last_name, role, is_active')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        setFailedFor(undefined) // a new result replaces any earlier failure
        if (error) {
          // A failed request (often a network blip) keeps the session: offer Try again
          setFailedFor(userId)
        } else if (!data) {
          setNotice('No profile found for this account. Contact your admin.')
          supabase.auth.signOut()
        } else if (!data.is_active) {
          setNotice('Your account is inactive. Contact your admin.')
          supabase.auth.signOut()
        } else {
          setNotice(undefined)
          setProfile(data as Profile)
        }
      })
  }, [userId, attempt])

  // Only use the profile if it belongs to whoever is signed in right now
  const currentProfile =
    session && profile?.user_id === session.user.id ? profile : null

  if (checking) return <Loading />
  if (!session) return <SignIn notice={notice} />
  if (failedFor === session.user.id) {
    return (
      <main className="signin">
        <div className="signin-card">
          <p role="alert">Can't load your account. Check your connection and try again.</p>
          <button
            type="button"
            className="button-primary signin-submit"
            onClick={() => {
              setFailedFor(undefined)
              setAttempt((a) => a + 1)
            }}
          >
            Try again
          </button>
          {/* A way out if trying again keeps failing */}
          <button
            type="button"
            className="signin-signout"
            onClick={() => {
              setFailedFor(undefined)
              supabase.auth.signOut()
            }}
          >
            Sign out
          </button>
        </div>
      </main>
    )
  }
  if (!currentProfile) return <Loading />

  // Signed in: the sidebar layout, with whichever page matches the address inside it
  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <AppLayout
              name={`${currentProfile.first_name} ${currentProfile.last_name}`}
              role={currentProfile.role}
              onSignOut={() => supabase.auth.signOut()}
            />
          }
        >
          <Route path="/" element={<Navigate to="/clients" replace />} />
          <Route path="/clients" element={<ClientList />} />
          <Route path="/clients/new" element={<ClientForm />} />
          <Route path="/clients/:id" element={<ClientProfile />} />
          <Route path="/clients/:id/edit" element={<ClientForm />} />
          <Route path="/clients/:id/find" element={<FindActivitiesPage />} />
          <Route path="/activities" element={<ActivityList />} />
          <Route path="/activities/new" element={<ActivityForm />} />
          <Route path="/activities/:id" element={<ActivityDetail />} />
          <Route path="/activities/:id/edit" element={<ActivityForm />} />
          <Route path="/leads" element={<SavedLeads />} />
          <Route
            path="/providers"
            element={
              currentProfile.role === 'coordinator' ? <ProviderList /> : <p>Page not found.</p>
            }
          />
          <Route
            path="/providers/new"
            element={
              currentProfile.role === 'coordinator' ? <ProviderForm /> : <p>Page not found.</p>
            }
          />
          <Route
            path="/providers/:id"
            element={
              currentProfile.role === 'coordinator' ? <ProviderForm /> : <p>Page not found.</p>
            }
          />
          <Route
            path="/matching-log"
            element={
              currentProfile.role === 'coordinator'
                ? <MatchingLog/>
                : <p>Page not found.</p>
            }
          />
          {/* Anything else: keep last */}
          <Route path="*" element={<p>Page not found.</p>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
