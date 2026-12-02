import Header from './components/layout/Header'
import DashboardOverview from './features/dashboard/DashboardOverview'
import WebsiteList from './features/websites/WebsiteList'

function App() {
  return (
    <main>
      <Header />

      <section>
        <h2>Dashboard</h2>
        <p>Track availability, response times and failures.</p>
      </section>

      <DashboardOverview />
      <WebsiteList />
    </main>
  )
}

export default App