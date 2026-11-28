import React, { useState } from 'react'
import { formatINR } from '../utils/formatters'

export default function CashFlowChart({ monthlyCashFlow, expenseByCategory }) {
  const [hoveredMonth, setHoveredMonth] = useState(null)

  const hasData = monthlyCashFlow && monthlyCashFlow.length > 0

  if (!hasData) {
    return (
      <section className="panel" aria-label="Cash Flow and Expense Visualizations">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Cash Flow &amp; Expense Analytics</h2>
            <p className="panel-subtitle">
              Monthly inflow vs. outflow trends and category-wise spend distribution.
            </p>
          </div>
        </div>
        <div className="empty-state">
          <div className="empty-state-title">No financial records loaded</div>
          <p className="empty-state-desc">
            Import a CSV ledger to visualize monthly cash flow trends, net surplus/deficit, and expense concentration in ₹.
          </p>
        </div>
      </section>
    )
  }

  const maxMonthlyVal = Math.max(
    ...monthlyCashFlow.flatMap((m) => [m.inflow, m.outflow]),
    1
  )

  const padLeft = 64
  const padRight = 20
  const padTop = 18
  const plotHeight = 180
  const chartBottom = padTop + plotHeight
  const svgHeight = chartBottom + 34

  const groupWidth = Math.max(54, Math.min(82, Math.floor(520 / monthlyCashFlow.length)))
  const svgWidth = Math.max(460, padLeft + monthlyCashFlow.length * groupWidth + padRight)

  const yTicks = [0, 0.25, 0.5, 0.75, 1]
  const topCategories = (expenseByCategory || []).slice(0, 6)

  const activeMonth = hoveredMonth || monthlyCashFlow[monthlyCashFlow.length - 1]

  return (
    <section className="panel" aria-label="Cash Flow and Expense Visualizations">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Cash Flow &amp; Expense Analytics</h2>
          <p className="panel-subtitle">
            Deterministic monthly cash flow across {monthlyCashFlow.length}{' '}
            {monthlyCashFlow.length === 1 ? 'month' : 'months'} of uploaded records.
          </p>
        </div>
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--inflow" /> Inflow
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-swatch--outflow" /> Outflow
          </span>
        </div>
      </div>

      <div className="viz-grid">
        <div className="viz-card">
          <div className="viz-card-head">
            <span className="viz-card-title">Monthly Inflow vs. Outflow</span>
            {activeMonth && (
              <span className="viz-readout-pill">
                <strong>{activeMonth.label}:</strong>{' '}
                <span className="text-pos">+{formatINR(activeMonth.inflow, { compact: true })}</span>
                {' / '}
                <span className="text-sky">-{formatINR(activeMonth.outflow, { compact: true })}</span>
                {' • Net '}
                <span className={activeMonth.net >= 0 ? 'text-pos' : 'text-neg'}>
                  {formatINR(activeMonth.net)}
                </span>
              </span>
            )}
          </div>

          <div className="svg-scroll">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="cashflow-svg"
              role="img"
              aria-label="Monthly inflow and outflow bar chart"
            >
              {yTicks.map((ratio) => {
                const y = chartBottom - ratio * plotHeight
                const tickVal = maxMonthlyVal * ratio
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke={ratio === 0 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(148, 163, 184, 0.1)'}
                      strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#64748b"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {ratio === 0 ? '₹0' : formatINR(tickVal, { compact: true })}
                    </text>
                  </g>
                )
              })}

              {monthlyCashFlow.map((m, idx) => {
                const xBase = padLeft + 12 + idx * groupWidth
                const barW = Math.min(20, Math.floor((groupWidth - 20) / 2))
                const inH = Math.max(2, (m.inflow / maxMonthlyVal) * plotHeight)
                const outH = Math.max(2, (m.outflow / maxMonthlyVal) * plotHeight)
                const isSelected = activeMonth && activeMonth.monthKey === m.monthKey

                return (
                  <g
                    key={m.monthKey}
                    className="chart-bar-group"
                    onMouseEnter={() => setHoveredMonth(m)}
                    onMouseLeave={() => setHoveredMonth(null)}
                  >
                    <rect
                      x={xBase - 4}
                      y={padTop}
                      width={barW * 2 + 12}
                      height={plotHeight}
                      rx="4"
                      fill={isSelected ? 'rgba(148, 163, 184, 0.06)' : 'transparent'}
                    />
                    <rect
                      x={xBase}
                      y={chartBottom - inH}
                      width={barW}
                      height={inH}
                      rx="3"
                      fill="#10b981"
                      opacity={hoveredMonth && !isSelected ? 0.45 : 0.92}
                    />
                    <rect
                      x={xBase + barW + 4}
                      y={chartBottom - outH}
                      width={barW}
                      height={outH}
                      rx="3"
                      fill="#38bdf8"
                      opacity={hoveredMonth && !isSelected ? 0.45 : 0.85}
                    />
                    <text
                      x={xBase + barW + 2}
                      y={chartBottom + 18}
                      textAnchor="middle"
                      fill={isSelected ? '#f1f5f9' : '#94a3b8'}
                      fontSize="11"
                      fontWeight={isSelected ? '600' : '400'}
                    >
                      {m.label}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </div>

        <div className="viz-card">
          <div className="viz-card-head">
            <span className="viz-card-title">Expense Distribution</span>
            <span className="muted small">Top {topCategories.length} heads</span>
          </div>
          {topCategories.length === 0 ? (
            <div className="muted small">No outflow transactions found in this dataset.</div>
          ) : (
            <div className="category-list">
              {topCategories.map((cat) => (
                <div key={cat.category} className="category-row">
                  <div className="category-meta">
                    <span className="category-name">
                      {cat.category}{' '}
                      <span className="category-count">({cat.count})</span>
                    </span>
                    <span className="category-amount">
                      {formatINR(cat.amount)}{' '}
                      <span className="category-share">{cat.share.toFixed(1)}%</span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, Math.max(3, cat.share))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
