// Public demo only (SCRUM-164, SCRUM-166). The graded and production builds leave
// VITE_DEMO_MODE unset, so the demo banner and one-click logins never show there.

type Env = Record<string, unknown>

// Read each variable by name: passing the whole import.meta.env would make Vite
// copy every VITE_ value into the bundle.
const BUILD_ENV: Env = {
  VITE_DEMO_MODE: import.meta.env.VITE_DEMO_MODE,
  VITE_DEMO_PASSWORD: import.meta.env.VITE_DEMO_PASSWORD,
}

// The two logins made by supabase/demo/reset.sql. The nightly reset puts the
// password back, so it's fine for it to sit in the demo build (decided 9 Dec).
export const DEMO_LOGINS = [
  { email: 'demo.worker@example.com', label: 'Try as a support worker' },
  { email: 'demo.coordinator@example.com', label: 'Try as a coordinator' },
] as const

export function isDemoMode(env: Env = BUILD_ENV) {
  return env.VITE_DEMO_MODE === 'true'
}

// The demo password, or null when this isn't a demo build or none was set
export function demoPassword(env: Env = BUILD_ENV) {
  const password = env.VITE_DEMO_PASSWORD
  if (!isDemoMode(env) || typeof password !== 'string' || !password) return null
  return password
}
