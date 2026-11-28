const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

/**
 * Check FastAPI backend health endpoint (/health).
 */
export async function checkBackendHealth() {
  const startedAt = performance.now()
  try {
    const res = await fetch(`${API_BASE}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
    const latencyMs = Math.round(performance.now() - startedAt)
    if (!res.ok) {
      return { online: false, status: `HTTP ${res.status}`, latencyMs }
    }
    const data = await res.json()
    return {
      online: data?.status === 'ok',
      status: data?.status || 'unknown',
      geminiConfigured: Boolean(data?.gemini_configured),
      latencyMs,
    }
  } catch {
    return { online: false, status: 'unreachable', geminiConfigured: false, latencyMs: null }
  }
}

function selectRelevantTransactions(transactions = []) {
  if (!transactions.length) return []

  const recent = transactions.slice(-12)
  const largestOutflows = [...transactions]
    .filter((t) => t.amount < 0)
    .sort((a, b) => a.amount - b.amount)
    .slice(0, 8)

  const seen = new Set()
  const combined = []
  for (const txn of [...recent, ...largestOutflows]) {
    if (seen.has(txn.id)) continue
    seen.add(txn.id)
    combined.push({
      date: txn.date,
      description: txn.description,
      category: txn.category,
      amount: txn.amount,
      direction: txn.direction,
    })
  }
  return combined.slice(0, 20)
}

/**
 * Send a financial question + full uploaded financial context to POST /api/assistant.
 * Never fabricates responses when the backend or Gemini API is unavailable.
 */
export async function askFinancialAssistant({
  question,
  summary,
  monthlyCashFlow = [],
  expenseByCategory = [],
  alerts = [],
  transactions = [],
}) {
  try {
    const res = await fetch(`${API_BASE}/api/assistant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        question,
        context: summary
          ? {
              summary,
              monthlyCashFlow: monthlyCashFlow.slice(-24),
              expenseByCategory: expenseByCategory.slice(0, 10),
              alerts: alerts.slice(0, 10).map((a) => ({
                severity: a.severity,
                type: a.type,
                title: a.title,
                detail: a.detail,
                amount: a.amount ?? null,
                date: a.date ?? null,
              })),
              recentTransactions: selectRelevantTransactions(transactions),
            }
          : null,
      }),
    })

    if (res.status === 404) {
      return {
        ok: false,
        needsBackendConfig: true,
        error:
          'Backend AI endpoint (/api/assistant) was not found. Ensure the updated FastAPI backend is running.',
      }
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      const detail = Array.isArray(errData?.detail)
        ? errData.detail.map((d) => d.msg).join('; ')
        : errData?.detail
      return {
        ok: false,
        needsBackendConfig: res.status === 503,
        error: detail || `Backend returned HTTP ${res.status}.`,
      }
    }

    const data = await res.json()
    return {
      ok: true,
      answer: data.answer,
      model: data.model || null,
      hasFinancialContext: Boolean(data.has_financial_context),
    }
  } catch {
    return {
      ok: false,
      needsBackendConfig: true,
      error:
        'Cannot reach FastAPI backend. Ensure uvicorn is running on port 8000 and check your network connection.',
    }
  }
}
