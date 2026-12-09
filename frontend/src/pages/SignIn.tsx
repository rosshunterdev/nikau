import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { DEMO_LOGINS, demoPassword } from '../lib/demo'
import DemoBanner from '../components/DemoBanner'
import logo from '../assets/nikau-lockup-stacked.svg'
import './SignIn.css'

type Props = { notice?: string }

// Set only in the public demo build, so the one-click buttons show nowhere else
const DEMO_PASSWORD = demoPassword()

export default function SignIn({ notice }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState<string | null>(null) // email of the demo login in progress
  const [error, setError] = useState<string | null>(null)
  const [demoError, setDemoError] = useState<string | null>(null) // shown under the demo buttons, not the form
  const busy = loading || demoLoading !== null

  async function handleDemo(demoEmail: string) {
    if (!DEMO_PASSWORD) return
    setError(null)
    setDemoError(null)
    setDemoLoading(demoEmail)
    const { error } = await supabase.auth.signInWithPassword({ email: demoEmail, password: DEMO_PASSWORD })
    setDemoLoading(null)
    if (error) setDemoError("Can't open the demo right now. Please try again.")
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault() // stop the browser reloading the page
    setError(null)
    setDemoError(null)

    if (!email.trim()) return setError('Enter your work email.')
    if (!password) return setError('Enter your password.')

    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)

    if (error) {
      // 400 = wrong email or password. Don't say which one, so attackers can't find real emails.
      setError(error.status === 400
        ? 'Email or password is incorrect.'
        : "Can't sign in right now. Please try again.")
    }
    // On success there's nothing to do here: App notices the new session and moves on.
  }

  const message = error ?? notice

  return (
    <main className="signin">
      <DemoBanner />
      <form className="signin-card" onSubmit={handleSubmit} noValidate>
        <div className="signin-header">
        <p className="signin-brand" lang="mi">
          <img src={logo} alt="Nīkau" width={72} height={90} />
        </p>
        <h1>Staff sign in</h1>
        <p className="signin-tereo" lang="mi">Takiuru</p>
        <p className="signin-sub">Find community activities that fit your clients</p>
      </div>

        {DEMO_PASSWORD && (
          <>
            <div className="signin-demo" role="group" aria-label="Try the demo">
              {DEMO_LOGINS.map((login) => (
                <button
                  key={login.email}
                  type="button"
                  className="signin-demo-button"
                  onClick={() => handleDemo(login.email)}
                  disabled={busy}
                >
                  {demoLoading === login.email ? 'Signing in…' : login.label}
                </button>
              ))}
              {demoError && <p className="signin-error" role="alert">{demoError}</p>}
            </div>
            <p className="signin-or">or sign in with email</p>
          </>
        )}

        <label htmlFor="email">Work email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="name@provider.org.nz"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label htmlFor="password">Password</label>
        <div className="signin-password">
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="signin-eye"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

        {message && <p className="signin-error" role="alert">{message}</p>}

        <button type="submit" className="signin-submit" disabled={busy}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="signin-help">For new accounts or a password reset, contact your administrator.</p>
      </form>
    </main>
  )
}
