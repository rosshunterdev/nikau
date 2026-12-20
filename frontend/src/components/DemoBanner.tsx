import { Info } from 'lucide-react'
import { isDemoMode } from '../lib/demo'
import './DemoBanner.css'

// Top of every page in the public demo (SCRUM-166). Shows nothing in other builds.
export default function DemoBanner() {
  if (!isDemoMode()) return null

  return (
    <div className="demo-banner" role="note" aria-label="Demo notice">
      <Info size={20} aria-hidden="true" />
      <p>Demo with fictional data. Don't enter real personal information. Data resets nightly.</p>
    </div>
  )
}
