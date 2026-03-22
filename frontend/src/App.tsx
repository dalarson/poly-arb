import { useState } from 'react'
import { BotDataProvider, useBotData } from './hooks/useBotData'
import { StatusBar } from './components/StatusBar'
import { PortfolioSummary } from './components/PortfolioSummary'
import { EquityCurve } from './components/EquityCurve'
import { StatsCards } from './components/StatsCards'
import { PositionsTable } from './components/PositionsTable'
import { TradesTable } from './components/TradesTable'
import { OpportunitiesTable } from './components/OpportunitiesTable'
import { LogsPanel } from './components/LogsPanel'

type Tab = 'dashboard' | 'logs';

function ErrorBadge() {
  const { logs } = useBotData();
  const errorCount = logs.filter((l) => l.level === 'error').length;
  if (errorCount === 0) return null;
  return (
    <span className="ml-1.5 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold bg-red-600 text-white rounded-full">
      {errorCount}
    </span>
  );
}

function Dashboard() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">🎯 Polymarket Arbitrage Dashboard</h1>
          <nav className="flex gap-1 bg-gray-800 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'logs'
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Logs
              <ErrorBadge />
            </button>
          </nav>
        </header>

        <StatusBar />

        {activeTab === 'dashboard' && (
          <>
            <PortfolioSummary />
            <EquityCurve />
            <StatsCards />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <PositionsTable />
              <OpportunitiesTable />
            </div>
            <TradesTable />
          </>
        )}

        {activeTab === 'logs' && <LogsPanel />}
      </div>
    </div>
  );
}

function App() {
  return (
    <BotDataProvider>
      <Dashboard />
    </BotDataProvider>
  )
}

export default App
