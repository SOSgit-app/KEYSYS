import type { InventoryStats } from '@shared/types'

interface StatsBarProps {
  stats: InventoryStats
}

const statItems = [
  { key: 'totalRecords', label: 'Key Records', accent: 'blue' },
  { key: 'availableKeys', label: 'Available', accent: 'green' },
  { key: 'issuedKeys', label: 'Issued Out', accent: 'gold' },
  { key: 'activeCheckouts', label: 'Transactions', accent: 'steel' }
] as const

export function StatsBar({ stats }: StatsBarProps) {
  return (
    <section className="stats-bar" aria-label="Inventory statistics">
      {statItems.map(({ key, label, accent }) => (
        <article key={key} className={`stat-card stat-${accent}`}>
          <span className="stat-value">{stats[key].toLocaleString()}</span>
          <span className="stat-label">{label}</span>
        </article>
      ))}
    </section>
  )
}
