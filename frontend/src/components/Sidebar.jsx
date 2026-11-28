import React from 'react'
import {
  AlertIcon,
  ChartIcon,
  OverviewIcon,
  RefreshIcon,
  SimulatorIcon,
  SparklesIcon,
  UploadIcon,
} from './Icons'

const NAV_ITEMS = [
  { id: 'overview', label: 'Executive Overview', Icon: OverviewIcon, badge: null },
  { id: 'upload', label: 'Data Import', Icon: UploadIcon, badge: 'CSV' },
  { id: 'cashflow', label: 'Cash Flow & Expenses', Icon: ChartIcon, badge: null },
  { id: 'simulator', label: 'Decision Simulator', Icon: SimulatorIcon, badge: null },
  { id: 'alerts', label: 'Risk & Alerts', Icon: AlertIcon, badge: 'alerts' },
  { id: 'assistant', label: 'AI Assistant', Icon: SparklesIcon, badge: 'Gemini' },
]

export default function Sidebar({
  activeSection,
  onSelectSection,
  health,
  onRefreshHealth,
  alertCount,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
          </div>
          <div className="brand-copy">
            <div className="brand-title">FinPilot AI</div>
            <div className="brand-subtitle">India SMB Intelligence</div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary Navigation">
          <div className="nav-group-label">Platform</div>
          {NAV_ITEMS.map(({ id, label, Icon, badge }) => {
            const isActive = activeSection === id
            let badgeNode = null
            if (badge === 'alerts' && alertCount > 0) {
              badgeNode = <span className="nav-badge nav-badge--alert">{alertCount}</span>
            } else if (badge && badge !== 'alerts') {
              badgeNode = <span className="nav-badge">{badge}</span>
            }

            return (
              <button
                key={id}
                type="button"
                className={`nav-item ${isActive ? 'nav-item--active' : ''}`}
                onClick={() => {
                  onSelectSection(id)
                  onCloseMobile()
                }}
              >
                <span className="nav-item-left">
                  <Icon size={16} />
                  <span>{label}</span>
                </span>
                {badgeNode}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="health-card">
            <div className="health-header">
              <span className="health-label">System Status</span>
              <button
                type="button"
                className="health-refresh"
                onClick={onRefreshHealth}
                title="Re-check backend /health"
              >
                <RefreshIcon size={12} />
                <span>Sync</span>
              </button>
            </div>

            <div className="health-row">
              <span
                className={`status-dot ${
                  health.online ? 'status-dot--online' : 'status-dot--offline'
                }`}
              />
              <span className="health-text">
                {health.online
                  ? `FastAPI Online (${health.latencyMs ?? 0}ms)`
                  : 'FastAPI Offline'}
              </span>
            </div>

            {health.online && (
              <div className="health-subrow">
                <span
                  className={`status-dot ${
                    health.geminiConfigured ? 'status-dot--online' : 'status-dot--warn'
                  }`}
                />
                <span className="health-subtext">
                  {health.geminiConfigured
                    ? `Gemini: ${health.geminiModel || 'Ready'}`
                    : 'Gemini key not set'}
                </span>
              </div>
            )}
          </div>

          <div className="sidebar-meta">Reporting Currency: INR (₹)</div>
        </div>
      </aside>
    </>
  )
}
