import StatCard from '../../components/ui/StatCard'
import { MOCK_DASHBOARD_STATS } from './mockDashboardStats'
import './DashboardOverview.css'

function DashboardOverview({ stats = MOCK_DASHBOARD_STATS }) {
  const summaryCards = [
    {
      id: 'total',
      label: 'Total Websites',
      value: stats.totalWebsites,
      subtitle: 'Sample placeholder count',
      status: 'neutral',
    },
    {
      id: 'up',
      label: 'UP',
      value: stats.up,
      subtitle: 'Responding normally',
      status: 'up',
    },
    {
      id: 'slow',
      label: 'SLOW',
      value: stats.slow,
      subtitle: 'High response latency',
      status: 'slow',
    },
    {
      id: 'down',
      label: 'DOWN',
      value: stats.down,
      subtitle: 'Unreachable or failing',
      status: 'down',
    },
  ]

  return (
    <section className="dashboard-overview" aria-label="Website status summary">
      <div className="dashboard-overview__grid">
        {summaryCards.map((card) => (
          <StatCard
            key={card.id}
            label={card.label}
            value={card.value}
            subtitle={card.subtitle}
            status={card.status}
          />
        ))}
      </div>
    </section>
  )
}

export default DashboardOverview