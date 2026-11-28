import React from 'react'
import { formatINR } from '../utils/formatters'

export default function KpiCards({ summary }) {
  const hasData = Boolean(summary)

  const netMarginPct =
    hasData && summary.totalInflow > 0
      ? ((summary.netCashFlow / summary.totalInflow) * 100).toFixed(1)
      : null

  const cards = [
    {
      label: 'Total Inflow',
      value: hasData ? formatINR(summary.totalInflow) : '—',
      sub: hasData
        ? `${formatINR(summary.avgMonthlyInflow, { compact: true })}/mo avg`
        : 'Import CSV to compute',
      tone: 'positive',
      tag: hasData ? `${summary.monthCount} mo` : 'No data',
    },
    {
      label: 'Total Outflow',
      value: hasData ? formatINR(summary.totalOutflow) : '—',
      sub: hasData
        ? `${formatINR(summary.avgMonthlyOutflow, { compact: true })}/mo avg`
        : 'Import CSV to compute',
      tone: 'neutral',
      tag: hasData ? `${summary.transactionCount} txns` : 'No data',
    },
    {
      label: 'Cumulative Period Net',
      value: hasData ? formatINR(summary.netCashFlow) : '—',
      sub: hasData
        ? `${formatINR(summary.avgMonthlyNet, { precise: true })}/mo avg (not bank balance)`
        : 'Period inflow minus outflow',
      tone: hasData ? (summary.netCashFlow >= 0 ? 'positive' : 'negative') : 'neutral',
      tag: hasData ? (summary.netCashFlow >= 0 ? 'Surplus' : 'Deficit') : 'Pending',
    },
    {
      label: 'Net Margin & Top Spend',
      value: hasData && netMarginPct !== null ? `${netMarginPct}%` : '—',
      sub:
        hasData && summary.topExpenseCategory
          ? `Top spend: ${summary.topExpenseCategory}`
          : 'Awaiting transaction ledger',
      tone: 'accent',
      tag: hasData ? 'Margin' : 'Pending',
    },
  ]

  return (
    <section className="kpi-grid" aria-label="Financial KPIs">
      {cards.map((card) => (
        <article key={card.label} className={`kpi-card kpi-card--${card.tone}`}>
          <div className="kpi-top">
            <span className="kpi-label">{card.label}</span>
            <span className="kpi-tag">{card.tag}</span>
          </div>
          <div className="kpi-value">{card.value}</div>
          <div className="kpi-sub">{card.sub}</div>
        </article>
      ))}
    </section>
  )
}
