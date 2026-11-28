import React, { useCallback, useEffect, useState } from 'react'
import Sidebar from './components/Sidebar'
import KpiCards from './components/KpiCards'
import CsvUpload from './components/CsvUpload'
import CashFlowChart from './components/CashFlowChart'
import RiskAlerts from './components/RiskAlerts'
import DecisionSimulator from './components/DecisionSimulator'
import AiAssistant from './components/AiAssistant'
import { MenuIcon } from './components/Icons'
import { parseFinancialCsv } from './utils/csvParser'
import { checkBackendHealth } from './services/api'
import './App.css'

const SECTION_META = {
  overview: {
    title: 'Executive Overview',
    subtitle: 'Real-time cash flow, risk alerts, decision simulation & AI advisory',
  },
  upload: {
    title: 'Financial Data Import',
    subtitle: 'Import bank statements or accounting ledgers (.csv)',
  },
  cashflow: {
    title: 'Cash Flow & Expense Analytics',
    subtitle: 'Monthly inflow vs. outflow trends and expense distribution in INR',
  },
  simulator: {
    title: 'Decision Simulator',
    subtitle: 'Test one-time outlays and recurring commitments before committing cash',
  },
  alerts: {
    title: 'Risk & Unusual Transaction Alerts',
    subtitle: 'Confirmed ledger facts and statistical anomalies',
  },
  assistant: {
    title: 'AI Financial Assistant',
    subtitle: 'Grounded business finance Q&A powered by Google Gemini',
  },
}

export default function App() {
  const [activeSection, setActiveSection] = useState('overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dataset, setDataset] = useState(null)
  const [uploadError, setUploadError] = useState('')
  const [uploadProgress, setUploadProgress] = useState(0)
  const [health, setHealth] = useState({
    online: false,
    status: 'checking',
    geminiConfigured: false,
    geminiModel: null,
    latencyMs: null,
  })

  const refreshHealth = useCallback(async () => {
    const res = await checkBackendHealth()
    setHealth(res)
  }, [])

  useEffect(() => {
    refreshHealth()
  }, [refreshHealth])

  const handleFileSelected = async (file) => {
    setUploadError('')
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadError('Please select a valid .csv file.')
      return
    }
    try {
      setUploadProgress(25)
      const text = await file.text()
      setUploadProgress(65)
      const parsed = parseFinancialCsv(text)
      if (!parsed.ok) {
        setUploadProgress(0)
        setUploadError(parsed.error)
        return
      }
      setUploadProgress(100)
      setDataset({
        ...parsed,
        fileName: file.name,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      })
    } catch {
      setUploadProgress(0)
      setUploadError('Unable to read the selected CSV file.')
    }
  }

  const handleClearDataset = () => {
    setDataset(null)
    setUploadError('')
    setUploadProgress(0)
  }

  const showSection = (id) => activeSection === 'overview' || activeSection === id
  const meta = SECTION_META[activeSection] || SECTION_META.overview

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        health={health}
        onRefreshHealth={refreshHealth}
        alertCount={dataset?.alerts?.length || 0}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <MenuIcon size={18} />
            </button>
            <div>
              <h1 className="page-title">{meta.title}</h1>
              <p className="page-subtitle">{meta.subtitle}</p>
            </div>
          </div>

          <div className="topbar-right">
            <div className={`dataset-badge ${dataset ? 'dataset-badge--loaded' : ''}`}>
              {dataset
                ? `${dataset.summary.transactionCount} txns • ${dataset.fileName}`
                : 'No Ledger Loaded'}
            </div>
            {!dataset && activeSection !== 'upload' && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setActiveSection('upload')}
              >
                Import CSV
              </button>
            )}
          </div>
        </header>

        <main className="main-content">
          <KpiCards summary={dataset?.summary || null} />

          {showSection('upload') && (
            <CsvUpload
              dataset={dataset}
              uploadError={uploadError}
              uploadProgress={uploadProgress}
              onFileSelected={handleFileSelected}
              onClearDataset={handleClearDataset}
              compact={activeSection === 'overview'}
            />
          )}

          {showSection('cashflow') && (
            <CashFlowChart
              monthlyCashFlow={dataset?.monthlyCashFlow || []}
              expenseByCategory={dataset?.expenseByCategory || []}
            />
          )}

          {(showSection('simulator') || showSection('alerts')) && (
            <div className={activeSection === 'overview' ? 'two-col-grid' : 'single-col'}>
              {showSection('simulator') && (
                <DecisionSimulator summary={dataset?.summary || null} />
              )}
              {showSection('alerts') && (
                <RiskAlerts
                  alerts={dataset?.alerts || []}
                  hasData={Boolean(dataset)}
                />
              )}
            </div>
          )}

          {showSection('assistant') && (
            <AiAssistant
              dataset={dataset}
              backendOnline={health.online}
              geminiConfigured={health.geminiConfigured}
            />
          )}
        </main>
      </div>
    </div>
  )
}
