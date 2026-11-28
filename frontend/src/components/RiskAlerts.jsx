import React, { useMemo, useState } from 'react'
import { formatINR } from '../utils/formatters'

const SEVERITY_LABEL = {
  high: 'High Risk',
  medium: 'Attention',
  info: 'Concentration',
}

const CONFIRMED_FACT_TYPES = new Set(['Negative Monthly Cash Flow', 'Expense Concentration'])

export default function RiskAlerts({ alerts, hasData }) {
  const [filter, setFilter] = useState('all')

  const filteredAlerts = useMemo(() => {
    if (filter === 'all') return alerts
    return alerts.filter((a) => a.severity === filter)
  }, [alerts, filter])

  return (
    <section className="panel" aria-label="Risk and Unusual Transaction Alerts">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Risk &amp; Unusual Transaction Alerts</h2>
          <p className="panel-subtitle">
            Separates confirmed ledger facts from statistical anomalies requiring your review.
          </p>
        </div>
        {hasData && (
          <span className="count-badge">
            {alerts.length} {alerts.length === 1 ? 'Alert' : 'Alerts'}
          </span>
        )}
      </div>

      {!hasData ? (
        <div className="empty-state">
          <div className="empty-state-title">Awaiting transaction data</div>
          <p className="empty-state-desc">
            Import a CSV ledger to scan debits and monthly balances for outflow spikes, duplicate charges, and deficit months.
          </p>
        </div>
      ) : alerts.length === 0 ? (
        <div className="empty-state empty-state--ok">
          <div className="empty-state-title">No anomalies or deficits detected</div>
          <p className="empty-state-desc">
            Your uploaded ledger shows no statistical outflow spikes, duplicate debits, or negative cash-flow months.
          </p>
        </div>
      ) : (
        <>
          <div className="filter-tabs" role="tablist" aria-label="Filter alerts by severity">
            {[
              { id: 'all', label: `All (${alerts.length})` },
              { id: 'high', label: `High (${alerts.filter((a) => a.severity === 'high').length})` },
              { id: 'medium', label: `Attention (${alerts.filter((a) => a.severity === 'medium').length})` },
              { id: 'info', label: `Info (${alerts.filter((a) => a.severity === 'info').length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                className={`filter-tab ${filter === tab.id ? 'filter-tab--active' : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="alerts-list">
            {filteredAlerts.length === 0 ? (
              <div className="muted small">No alerts match this severity filter.</div>
            ) : (
              filteredAlerts.map((alert) => {
                const isFact = CONFIRMED_FACT_TYPES.has(alert.type)
                return (
                  <article key={alert.id} className={`alert-item alert-item--${alert.severity}`}>
                    <div className="alert-top">
                      <span className={`severity-pill severity-pill--${alert.severity}`}>
                        {SEVERITY_LABEL[alert.severity] || 'Notice'}
                      </span>
                      <span className={`fact-pill ${isFact ? 'fact-pill--confirmed' : 'fact-pill--anomaly'}`}>
                        {isFact ? 'Confirmed Fact' : 'Potential Anomaly'}
                      </span>
                      <span className="alert-type">{alert.type}</span>
                      {alert.amount !== null && alert.amount !== undefined && (
                        <span className="alert-amount">{formatINR(alert.amount)}</span>
                      )}
                    </div>
                    <div className="alert-title">{alert.title}</div>
                    <p className="alert-detail">{alert.detail}</p>
                  </article>
                )
              })
            )}
          </div>
        </>
      )}
    </section>
  )
}
