import React, { useMemo, useState } from 'react'
import { formatINR } from '../utils/formatters'

const PRESET_SCENARIOS = [
  {
    label: '₹2L Inventory Restock',
    subject: 'inventory restock',
    amount: '200000',
    frequency: 'one_time',
  },
  {
    label: 'New Hire (₹35k/mo)',
    subject: 'a new hire',
    amount: '35000',
    frequency: 'monthly',
  },
  {
    label: 'Equipment Upgrade (₹1.5L)',
    subject: 'equipment upgrade',
    amount: '150000',
    frequency: 'one_time',
  },
]

function parseAmountValue(raw) {
  const cleaned = String(raw ?? '').replace(/[₹,\s]/g, '')
  const val = Number(cleaned)
  return Number.isFinite(val) && val > 0 ? val : 0
}

function buildScenarioQuestion(subject, amount, frequency) {
  const formattedAmount = amount > 0 ? formatINR(amount) : '₹0'
  if (frequency === 'monthly') {
    return subject
      ? `Can I afford a recurring monthly expense of ${formattedAmount}/month for ${subject}?`
      : `Can I afford a recurring monthly expense of ${formattedAmount}/month?`
  }
  return subject
    ? `Can I afford a one-time purchase of ${formattedAmount} for ${subject}?`
    : `Can I afford a one-time outlay of ${formattedAmount}?`
}

function parseOptionalNonNegative(raw) {
  const cleaned = String(raw ?? '').replace(/[₹,\s]/g, '').trim()
  if (!cleaned) return null
  const val = Number(cleaned)
  return Number.isFinite(val) && val >= 0 ? val : null
}

export default function DecisionSimulator({ summary }) {
  const [scenarioSubject, setScenarioSubject] = useState('inventory restock')
  const [isCustomQuestion, setIsCustomQuestion] = useState(false)
  const [question, setQuestion] = useState(() =>
    buildScenarioQuestion('inventory restock', 200000, 'one_time')
  )
  const [amountInput, setAmountInput] = useState('200000')
  const [frequency, setFrequency] = useState('one_time')
  const [bankBalanceInput, setBankBalanceInput] = useState('')
  const [obligationsInput, setObligationsInput] = useState('')
  const [simulated, setSimulated] = useState(null)

  const hasData = Boolean(summary)

  const parsedAmount = useMemo(() => parseAmountValue(amountInput), [amountInput])

  const runSimulation = (e) => {
    e.preventDefault()
    if (!hasData || parsedAmount <= 0) return

    const cumulativeNetCashFlow = summary.netCashFlow
    const avgMonthlyOutflow = summary.avgMonthlyOutflow
    const avgMonthlyNet = summary.avgMonthlyNet
    const monthCount = summary.monthCount || 1

    const verifiedBankBalance = parseOptionalNonNegative(bankBalanceInput)
    const existingObligations = parseOptionalNonNegative(obligationsInput) ?? 0
    const hasVerifiedBalance = verifiedBankBalance !== null

    const isRecurring = frequency === 'monthly'
    const projectedMonthlyOutflow = isRecurring
      ? avgMonthlyOutflow + parsedAmount
      : avgMonthlyOutflow
    const projectedMonthlyNet = isRecurring ? avgMonthlyNet - parsedAmount : avgMonthlyNet

    const effectiveAvailableCash = hasVerifiedBalance
      ? verifiedBankBalance - existingObligations
      : null

    const postDecisionBankCash = hasVerifiedBalance
      ? isRecurring
        ? effectiveAvailableCash
        : effectiveAvailableCash - parsedAmount
      : null

    let runwayDisplay = 'Unavailable'
    let runwayNote =
      'Requires verified available bank balance; cumulative CSV net cash flow is not a bank balance.'

    if (hasVerifiedBalance) {
      if (postDecisionBankCash <= 0) {
        runwayDisplay = '0.0 mo'
        runwayNote =
          'Available cash after obligations and this decision would be zero or negative.'
      } else if (projectedMonthlyNet >= 0) {
        runwayDisplay = 'Cash-Flow Positive'
        runwayNote = `Projected monthly net is +${formatINR(projectedMonthlyNet, {
          precise: true,
        })}/mo (inflows cover outflows on average).`
      } else {
        const monthlyBurn = Math.abs(projectedMonthlyNet)
        const months = postDecisionBankCash / monthlyBurn
        runwayDisplay = `${months.toFixed(1)} mo`
        runwayNote = `Based on ${formatINR(postDecisionBankCash, {
          precise: true,
        })} available cash ÷ ${formatINR(monthlyBurn, { precise: true })}/mo net burn.`
      }
    }

    let verdict = 'Unverified (Bank Balance Needed)'
    let verdictTone = 'caution'
    let rationale =
      'Monthly cash-flow impact is calculated from your CSV records, but true affordability cannot be confirmed without your actual available bank balance and existing obligations.'

    if (!hasVerifiedBalance) {
      if (isRecurring && projectedMonthlyNet < 0) {
        verdict = 'Cash-Flow Deficit Risk'
        verdictTone = 'negative'
        rationale = `Adding ${formatINR(parsedAmount)}/mo would push projected monthly net cash flow negative to ${formatINR(
          projectedMonthlyNet,
          { precise: true }
        )}/mo. Enter your actual bank balance to compute remaining runway.`
      } else if (!isRecurring && parsedAmount > cumulativeNetCashFlow) {
        verdict = 'Unverified — Exceeds Period Net'
        verdictTone = 'caution'
        rationale = `This one-time outlay (${formatINR(
          parsedAmount
        )}) exceeds your ${monthCount}-month cumulative CSV net cash flow (${formatINR(
          cumulativeNetCashFlow
        )}). Enter your actual bank balance to verify affordability.`
      }
    } else if (postDecisionBankCash < 0) {
      verdict = 'High Risk (Insufficient Cash)'
      verdictTone = 'negative'
      rationale = `After deducting existing obligations (${formatINR(
        existingObligations
      )})${isRecurring ? '' : ` and this one-time outlay (${formatINR(parsedAmount)})`}, available cash is negative (${formatINR(
        postDecisionBankCash,
        { precise: true }
      )}).`
    } else if (isRecurring && projectedMonthlyNet < 0) {
      const months = postDecisionBankCash / Math.abs(projectedMonthlyNet)
      verdict = months < 3 ? 'High Risk (Cash Burn)' : 'Caution (Monthly Deficit)'
      verdictTone = months < 3 ? 'negative' : 'caution'
      rationale = `This recurring expense turns projected monthly net negative (${formatINR(
        projectedMonthlyNet,
        { precise: true }
      )}/mo), giving an estimated ${months.toFixed(1)} months of runway from your entered balance.`
    } else if (postDecisionBankCash < projectedMonthlyOutflow) {
      verdict = 'Caution (Thin Cash Buffer)'
      verdictTone = 'caution'
      rationale = `Remaining available cash (${formatINR(
        postDecisionBankCash
      )}) is less than one month of projected gross outflows (${formatINR(
        projectedMonthlyOutflow,
        { precise: true }
      )}).`
    } else {
      verdict = 'Likely Affordable (Entered Balance)'
      verdictTone = 'positive'
      rationale = `Based on your entered bank balance (${formatINR(
        verifiedBankBalance
      )}) and obligations (${formatINR(
        existingObligations
      )}), cash remains positive with healthy operating flow.`
    }

    const calculations = [
      `CSV baseline (${monthCount} mo): Avg. monthly net = ${formatINR(cumulativeNetCashFlow, {
        precise: true,
      })} ÷ ${monthCount} = ${formatINR(avgMonthlyNet, { precise: true })}/mo.`,
      isRecurring
        ? `Recurring monthly impact: ${formatINR(avgMonthlyNet, {
            precise: true,
          })} − ${formatINR(parsedAmount, { precise: true })}/mo = ${formatINR(
            projectedMonthlyNet,
            { precise: true }
          )}/mo projected monthly net.`
        : `One-time outlay impact: Monthly recurring net remains ${formatINR(avgMonthlyNet, {
            precise: true,
          })}/mo; one-time spend is ${formatINR(parsedAmount, { precise: true })}.`,
      hasVerifiedBalance
        ? `Entered bank balance (${formatINR(verifiedBankBalance)}) − existing obligations (${formatINR(
            existingObligations
          )})${!isRecurring ? ` − one-time outlay (${formatINR(parsedAmount)})` : ''} = ${formatINR(
            postDecisionBankCash,
            { precise: true }
          )}.`
        : 'Actual bank balance not provided: cumulative CSV net cash flow is shown for reference only and is not treated as an available bank balance.',
    ]

    setSimulated({
      question: question.trim() || 'Financial decision impact',
      amount: parsedAmount,
      isRecurring,
      hasVerifiedBalance,
      verifiedBankBalance,
      effectiveAvailableCash,
      cumulativeNetCashFlow,
      avgMonthlyNet,
      projectedMonthlyNet,
      postDecisionBankCash,
      runwayDisplay,
      runwayNote,
      verdict,
      verdictTone,
      rationale,
      calculations,
    })
  }

  const maxBarRef = simulated
    ? Math.max(Math.abs(simulated.avgMonthlyNet), Math.abs(simulated.projectedMonthlyNet), 1)
    : 1

  return (
    <section className="panel" aria-label="Decision Simulator">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Decision Simulator</h2>
          <p className="panel-subtitle">
            Model one-time outlays or recurring monthly commitments against your CSV cash flow and optional bank balance.
          </p>
        </div>
      </div>

      <div className="preset-row">
        {PRESET_SCENARIOS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="chip-btn"
            onClick={() => {
              setScenarioSubject(preset.subject)
              setIsCustomQuestion(false)
              setAmountInput(preset.amount)
              setFrequency(preset.frequency)
              setQuestion(
                buildScenarioQuestion(
                  preset.subject,
                  parseAmountValue(preset.amount),
                  preset.frequency
                )
              )
              setSimulated(null)
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form className="sim-form" onSubmit={runSimulation}>
        <div className="form-field">
          <label htmlFor="sim-question">Decision Scenario</label>
          <input
            id="sim-question"
            type="text"
            value={question}
            onChange={(e) => {
              setIsCustomQuestion(true)
              setScenarioSubject('')
              setQuestion(e.target.value)
            }}
            placeholder="e.g., Can I afford a one-time purchase of ₹2,00,000?"
          />
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="sim-amount">Amount (₹)</label>
            <input
              id="sim-amount"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => {
                const nextRaw = e.target.value
                setAmountInput(nextRaw)
                if (!isCustomQuestion) {
                  setQuestion(
                    buildScenarioQuestion(
                      scenarioSubject,
                      parseAmountValue(nextRaw),
                      frequency
                    )
                  )
                }
              }}
              placeholder="e.g. 35000"
            />
          </div>

          <div className="form-field">
            <label>Spend Frequency</label>
            <div className="segmented-control" role="group" aria-label="Spend Frequency">
              <button
                type="button"
                className={`seg-btn ${frequency === 'one_time' ? 'seg-btn--active' : ''}`}
                onClick={() => {
                  setFrequency('one_time')
                  if (!isCustomQuestion) {
                    setQuestion(
                      buildScenarioQuestion(scenarioSubject, parsedAmount, 'one_time')
                    )
                  }
                  setSimulated(null)
                }}
              >
                One-Time
              </button>
              <button
                type="button"
                className={`seg-btn ${frequency === 'monthly' ? 'seg-btn--active' : ''}`}
                onClick={() => {
                  setFrequency('monthly')
                  if (!isCustomQuestion) {
                    setQuestion(
                      buildScenarioQuestion(scenarioSubject, parsedAmount, 'monthly')
                    )
                  }
                  setSimulated(null)
                }}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="form-field form-field--submit">
            <button
              type="submit"
              className="btn btn--primary"
              disabled={!hasData || parsedAmount <= 0}
              title={
                !hasData
                  ? 'Import a CSV ledger first to run simulations'
                  : parsedAmount <= 0
                    ? 'Enter an amount greater than ₹0'
                    : 'Run financial impact simulation'
              }
            >
              Run Simulation
            </button>
          </div>
        </div>

        {parsedAmount <= 0 && (
          <div className="field-error" role="alert">
            Enter a valid amount greater than ₹0 (e.g. 35000 or 35,000).
          </div>
        )}

        <div className="optional-box">
          <div className="optional-box-title">
            Optional: Verify True Affordability &amp; Cash Runway
          </div>
          <div className="form-row form-row--two">
            <div className="form-field">
              <label htmlFor="sim-bank-balance">Available Bank Balance (₹)</label>
              <input
                id="sim-bank-balance"
                type="text"
                inputMode="decimal"
                value={bankBalanceInput}
                onChange={(e) => setBankBalanceInput(e.target.value)}
                placeholder="Actual cash in bank"
              />
            </div>

            <div className="form-field">
              <label htmlFor="sim-obligations">Existing Obligations / Payables (₹)</label>
              <input
                id="sim-obligations"
                type="text"
                inputMode="decimal"
                value={obligationsInput}
                onChange={(e) => setObligationsInput(e.target.value)}
                placeholder="Upcoming GST, rent, EMIs"
              />
            </div>
          </div>
        </div>
      </form>

      {!hasData ? (
        <div className="empty-state">
          <div className="empty-state-title">Import CSV records to run simulations</div>
          <p className="empty-state-desc">
            FinPilot never invents financial figures. Import your ledger so the simulator can compute real monthly cash-flow impact.
          </p>
        </div>
      ) : simulated ? (
        <div className={`sim-result sim-result--${simulated.verdictTone}`}>
          <div className="sim-result-header">
            <span className={`verdict-pill verdict-pill--${simulated.verdictTone}`}>
              {simulated.verdict}
            </span>
            <span className="sim-tag">
              {simulated.isRecurring ? 'Monthly Recurring' : 'One-Time Outlay'}
            </span>
            <span className="sim-result-question">{simulated.question}</span>
          </div>
          <p className="sim-rationale">{simulated.rationale}</p>

          <div className="sim-compare">
            <div className="sim-compare-title">Monthly Net Cash Flow: Before vs. After</div>
            <div className="compare-row">
              <span className="compare-label">Baseline Avg.</span>
              <div className="compare-track">
                <div
                  className={`compare-bar ${
                    simulated.avgMonthlyNet >= 0 ? 'compare-bar--pos' : 'compare-bar--neg'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(4, (Math.abs(simulated.avgMonthlyNet) / maxBarRef) * 100))}%`,
                  }}
                />
              </div>
              <span className="compare-val">
                {formatINR(simulated.avgMonthlyNet, { precise: true })}/mo
              </span>
            </div>
            <div className="compare-row">
              <span className="compare-label">Projected</span>
              <div className="compare-track">
                <div
                  className={`compare-bar ${
                    simulated.projectedMonthlyNet >= 0 ? 'compare-bar--teal' : 'compare-bar--neg'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(4, (Math.abs(simulated.projectedMonthlyNet) / maxBarRef) * 100))}%`,
                  }}
                />
              </div>
              <span className="compare-val">
                {formatINR(simulated.projectedMonthlyNet, { precise: true })}/mo
              </span>
            </div>
          </div>

          <div className="sim-metrics">
            <div className="sim-metric">
              <span className="sim-metric-label">Avg. Monthly Net (Baseline)</span>
              <span
                className={`sim-metric-val ${
                  simulated.avgMonthlyNet >= 0 ? 'text-pos' : 'text-neg'
                }`}
              >
                {formatINR(simulated.avgMonthlyNet, { precise: true })}/mo
              </span>
            </div>

            <div className="sim-metric">
              <span className="sim-metric-label">Projected Monthly Net</span>
              <span
                className={`sim-metric-val ${
                  simulated.projectedMonthlyNet >= 0 ? 'text-pos' : 'text-neg'
                }`}
              >
                {formatINR(simulated.projectedMonthlyNet, { precise: true })}/mo
              </span>
            </div>

            <div className="sim-metric">
              <span className="sim-metric-label">
                {simulated.hasVerifiedBalance
                  ? 'Post-Decision Bank Cash'
                  : 'Cumulative CSV Net (Reference Only)'}
              </span>
              <span
                className={`sim-metric-val ${
                  simulated.hasVerifiedBalance
                    ? simulated.postDecisionBankCash >= 0
                      ? 'text-pos'
                      : 'text-neg'
                    : ''
                }`}
              >
                {simulated.hasVerifiedBalance
                  ? formatINR(simulated.postDecisionBankCash, { precise: true })
                  : formatINR(simulated.cumulativeNetCashFlow)}
              </span>
            </div>

            <div className="sim-metric">
              <span className="sim-metric-label">Cash Runway</span>
              <span className="sim-metric-val">{simulated.runwayDisplay}</span>
            </div>
          </div>

          <div className="sim-assumptions">
            <div className="sim-assumptions-title">Assumptions &amp; Calculation Breakdown</div>
            <ul className="sim-assumptions-list">
              {simulated.calculations.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
              <li>{simulated.runwayNote}</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="muted small">
          Click <strong>Run Simulation</strong> to evaluate this decision against your baseline
          monthly net of <strong>{formatINR(summary.avgMonthlyNet, { precise: true })}/mo</strong>.
        </div>
      )}
    </section>
  )
}
