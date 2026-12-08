// Screenshot every screen at three sizes, as a coordinator and a support worker (D-01).
// A baseline for design work: run it before and after a change and compare.
//
// Needs: local Supabase (seed data), the Core API and the frontend dev server running.
// Usage, from frontend/:
//   npm run screenshots -- --out "C:/path/outside/the/repo" [--base http://localhost:5173]
// Images go to <out>/<user>/<size>/<nn-screen>.png. Keep them out of the repo.
//
// Shots are full page, so pinned parts (the desktop sidebar, the phone bottom nav) show
// where they sit on the first screen, not on every scroll position. That's not a bug.
// For tidy data, run `supabase db reset` first: the API's database tests leave test clients.
//
// /clients/<id>/find is never opened: it makes a paid AI call. Capture it by hand.
// Uses the installed Google Chrome; set PW_CHANNEL=chromium to use Playwright's own browser.

import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => {
    if (arg.startsWith('--')) pairs.push([arg.slice(2), all[i + 1]])
    return pairs
  }, []),
)
if (!args.out) {
  console.error('Give an output folder outside the repo: --out "C:/somewhere"')
  process.exit(1)
}
const base = args.base ?? 'http://localhost:5173'
const out = path.resolve(args.out)

// Refuse a folder inside the repo, so images can't be committed by accident
const repo = fileURLToPath(new URL('../..', import.meta.url))
const fromRepo = path.relative(repo, out)
const outside =
  fromRepo === '..' || fromRepo.startsWith(`..${path.sep}`) || path.isAbsolute(fromRepo)
if (!outside) {
  console.error(`--out is inside the repo (${out}). Pick a folder outside it.`)
  process.exit(1)
}

// Fixed ids from supabase/seed.sql
const SAM = 'c0000000-0000-0000-0000-000000000001'
const ACTIVITY = 'e1000000-0000-0000-0000-000000000004' // Board games afternoon

// Seed logins (README: local test data only)
const USERS = [
  { name: 'cora', email: 'cora@test.nikau', role: 'coordinator' },
  { name: 'will', email: 'will@test.nikau', role: 'support worker' },
]
const PASSWORD = process.env.SEED_PASSWORD ?? 'password123'

const SIZES = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'phone-390', width: 390, height: 844 },
]

const SCREENS = [
  ['01-clients', '/clients'],
  ['02-client-profile', `/clients/${SAM}`],
  ['03-client-edit', `/clients/${SAM}/edit`],
  ['04-client-new', '/clients/new'],
  ['05-activities', '/activities'],
  ['06-activity-detail', `/activities/${ACTIVITY}`],
  ['07-activity-edit', `/activities/${ACTIVITY}/edit`],
  ['08-activity-new', '/activities/new'],
  ['09-saved-leads', '/leads'],
  ['10-providers', '/providers'],
  ['11-provider-new', '/providers/new'],
  ['12-matching-log', '/matching-log'],
]

const problems = []

function watch(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${label}: console error: ${msg.text()}`)
  })
  page.on('pageerror', (err) => problems.push(`${label}: page error: ${err.message}`))
  page.on('response', (res) => {
    if (res.status() >= 400) problems.push(`${label}: ${res.status()} ${res.url()}`)
  })
}

async function shoot(page, file) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(500) // let loading text settle
  await mkdir(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file, fullPage: true })
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
let count = 0

try {
  // Sign-in page: the same for everyone
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: size })
    watch(page, `sign-in ${size.name}`)
    await page.goto(`${base}/`)
    await page.locator('#email').waitFor()
    await shoot(page, path.join(out, 'signed-out', size.name, '00-sign-in.png'))
    count++
    await page.close()
  }

  for (const user of USERS) {
    const context = await browser.newContext({ viewport: SIZES[0] })
    const page = await context.newPage()

    await page.goto(`${base}/`)
    await page.fill('#email', user.email)
    await page.fill('#password', PASSWORD)
    await page.click('button[type="submit"]')
    await page.getByRole('button', { name: /sign out/i }).waitFor({ timeout: 15000 })
    console.log(`Signed in as ${user.email} (${user.role})`)

    for (const size of SIZES) {
      await page.setViewportSize(size)
      for (const [name, route] of SCREENS) {
        const label = `${user.name} ${size.name} ${route}`
        watch(page, label)
        await page.goto(`${base}${route}`)
        await shoot(page, path.join(out, user.name, size.name, `${name}.png`))
        page.removeAllListeners('console')
        page.removeAllListeners('pageerror')
        page.removeAllListeners('response')
        count++
      }
    }
    await context.close()
  }
} finally {
  await browser.close()
}

console.log(`\n${count} screenshots in ${out}`)
if (problems.length) {
  console.log(`\n${problems.length} problems seen:`)
  for (const p of problems) console.log(`- ${p}`)
  process.exitCode = 1
} else {
  console.log('No console errors or failed requests.')
}
