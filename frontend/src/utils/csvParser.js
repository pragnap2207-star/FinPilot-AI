/**
 * RFC-4180 compatible CSV line parser supporting quoted fields and escaped quotes.
 */
function parseCsvRows(text) {
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < normalized.length; i += 1) {
    const char = normalized[i]
    const next = normalized[i + 1]

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"'
        i += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ',') {
      row.push(field.trim())
      field = ''
    } else if (char === '\n') {
      row.push(field.trim())
      if (row.some((cell) => cell !== '')) {
        rows.push(row)
      }
      row = []
      field = ''
    } else {
      field += char
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim())
    if (row.some((cell) => cell !== '')) {
      rows.push(row)
    }
  }

  return rows
}

function parseNumericAmount(raw) {
  if (raw === null || raw === undefined) return NaN
  const cleaned = String(raw)
    .replace(/[₹,\s]/g, '')
    .replace(/^\((.*)\)$/, '-$1')
  if (!cleaned) return NaN
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : NaN
}

function parseFlexibleDate(raw) {
  if (!raw) return null
  const trimmed = String(raw).trim()

  // Handle DD/MM/YYYY or DD-MM-YYYY common in Indian bank statements
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (dmyMatch) {
    const day = Number(dmyMatch[1])
    const month = Number(dmyMatch[2])
    let year = Number(dmyMatch[3])
    if (year < 100) year += 2000
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dt = new Date(Date.UTC(year, month - 1, day))
      if (!Number.isNaN(dt.getTime())) return dt
    }
  }

  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function findColumnIndex(headers, candidates) {
  const lower = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''))
  for (const candidate of candidates) {
    const idx = lower.indexOf(candidate)
    if (idx !== -1) return idx
  }
  return lower.findIndex((h) => candidates.some((c) => h.includes(c)))
}

/**
 * Parse a financial CSV string into normalized transactions, KPIs, charts, and risk alerts.
 */
export function parseFinancialCsv(csvText) {
  const rows = parseCsvRows(csvText)
  if (rows.length < 2) {
    return {
      ok: false,
      error: 'CSV must contain a header row and at least one transaction row.',
    }
  }

  const headers = rows[0]
  const dateIdx = findColumnIndex(headers, ['date', 'txndate', 'transactiondate', 'postingdate', 'valuedate'])
  const descIdx = findColumnIndex(headers, ['description', 'narration', 'particulars', 'merchant', 'details', 'memo'])
  const catIdx = findColumnIndex(headers, ['category', 'head', 'account', 'tag', 'group'])
  const typeIdx = findColumnIndex(headers, ['type', 'drcr', 'txntype', 'direction'])
  const amountIdx = findColumnIndex(headers, ['amount', 'value', 'txnamount', 'netamount'])
  const creditIdx = findColumnIndex(headers, ['credit', 'deposit', 'inflow', 'income', 'cr'])
  const debitIdx = findColumnIndex(headers, ['debit', 'withdrawal', 'outflow', 'expense', 'dr'])

  const hasSingleAmount = amountIdx !== -1
  const hasSplitAmounts = creditIdx !== -1 || debitIdx !== -1

  if (dateIdx === -1 || (!hasSingleAmount && !hasSplitAmounts)) {
    return {
      ok: false,
      error:
        'Could not detect required columns. Include at least "date" and "amount" (or "credit"/"debit") columns.',
    }
  }

  const transactions = []
  let skippedRows = 0

  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r]
    const dateObj = parseFlexibleDate(cells[dateIdx])
    if (!dateObj) {
      skippedRows += 1
      continue
    }

    let signedAmount = NaN
    if (hasSplitAmounts && !hasSingleAmount) {
      const creditVal = creditIdx !== -1 ? parseNumericAmount(cells[creditIdx]) : 0
      const debitVal = debitIdx !== -1 ? parseNumericAmount(cells[debitIdx]) : 0
      const c = Number.isFinite(creditVal) ? Math.abs(creditVal) : 0
      const d = Number.isFinite(debitVal) ? Math.abs(debitVal) : 0
      if (c === 0 && d === 0) {
        skippedRows += 1
        continue
      }
      signedAmount = c - d
    } else {
      const rawAmt = parseNumericAmount(cells[amountIdx])
      if (!Number.isFinite(rawAmt)) {
        skippedRows += 1
        continue
      }
      if (typeIdx !== -1) {
        const typeVal = String(cells[typeIdx] || '').toLowerCase()
        const isDebit =
          typeVal.includes('debit') ||
          typeVal === 'dr' ||
          typeVal.includes('expense') ||
          typeVal.includes('outflow') ||
          typeVal.includes('withdrawal')
        const isCredit =
          typeVal.includes('credit') ||
          typeVal === 'cr' ||
          typeVal.includes('income') ||
          typeVal.includes('inflow') ||
          typeVal.includes('deposit')
        if (isDebit) signedAmount = -Math.abs(rawAmt)
        else if (isCredit) signedAmount = Math.abs(rawAmt)
        else signedAmount = rawAmt
      } else {
        signedAmount = rawAmt
      }
    }

    const description = descIdx !== -1 && cells[descIdx] ? cells[descIdx] : 'Transaction'
    const category =
      catIdx !== -1 && cells[catIdx]
        ? cells[catIdx]
        : signedAmount >= 0
          ? 'Revenue'
          : 'Uncategorized'

    const isoDate = dateObj.toISOString().slice(0, 10)
    const monthKey = isoDate.slice(0, 7)

    transactions.push({
      id: `txn-${r}`,
      date: isoDate,
      monthKey,
      description,
      category,
      amount: signedAmount,
      direction: signedAmount >= 0 ? 'inflow' : 'outflow',
    })
  }

  if (transactions.length === 0) {
    return {
      ok: false,
      error: 'No valid transaction rows could be parsed. Check date and amount formats.',
    }
  }

  transactions.sort((a, b) => a.date.localeCompare(b.date))

  let totalInflow = 0
  let totalOutflow = 0
  const monthlyMap = new Map()
  const categoryMap = new Map()
  const outflows = []

  for (const txn of transactions) {
    if (!monthlyMap.has(txn.monthKey)) {
      const [yr, mo] = txn.monthKey.split('-').map(Number)
      const label = new Date(Date.UTC(yr, mo - 1, 1)).toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      })
      monthlyMap.set(txn.monthKey, { monthKey: txn.monthKey, label, inflow: 0, outflow: 0, net: 0 })
    }
    const mBucket = monthlyMap.get(txn.monthKey)

    if (txn.amount >= 0) {
      totalInflow += txn.amount
      mBucket.inflow += txn.amount
      mBucket.net += txn.amount
    } else {
      const absAmt = Math.abs(txn.amount)
      totalOutflow += absAmt
      mBucket.outflow += absAmt
      mBucket.net -= absAmt
      outflows.push({ ...txn, absAmount: absAmt })

      const existing = categoryMap.get(txn.category) || { category: txn.category, amount: 0, count: 0 }
      existing.amount += absAmt
      existing.count += 1
      categoryMap.set(txn.category, existing)
    }
  }

  const monthlyCashFlow = Array.from(monthlyMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  )

  const expenseByCategory = Array.from(categoryMap.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({
      ...item,
      share: totalOutflow > 0 ? (item.amount / totalOutflow) * 100 : 0,
    }))

  const monthCount = Math.max(monthlyCashFlow.length, 1)
  const netCashFlow = totalInflow - totalOutflow
  const avgMonthlyInflow = totalInflow / monthCount
  const avgMonthlyOutflow = totalOutflow / monthCount
  const avgMonthlyNet = netCashFlow / monthCount

  // Real statistical & rule-based risk/anomaly detection
  const alerts = detectAlerts({
    outflows,
    monthlyCashFlow,
    expenseByCategory,
    totalOutflow,
  })

  return {
    ok: true,
    transactions,
    skippedRows,
    detectedColumns: {
      date: headers[dateIdx],
      description: descIdx !== -1 ? headers[descIdx] : null,
      category: catIdx !== -1 ? headers[catIdx] : null,
      amount: hasSingleAmount
        ? headers[amountIdx]
        : `${creditIdx !== -1 ? headers[creditIdx] : ''}/${debitIdx !== -1 ? headers[debitIdx] : ''}`,
    },
    summary: {
      transactionCount: transactions.length,
      totalInflow,
      totalOutflow,
      netCashFlow,
      avgMonthlyInflow,
      avgMonthlyOutflow,
      avgMonthlyNet,
      monthCount,
      startDate: transactions[0].date,
      endDate: transactions[transactions.length - 1].date,
      topExpenseCategory: expenseByCategory[0]?.category || null,
    },
    monthlyCashFlow,
    expenseByCategory,
    alerts,
  }
}

function detectAlerts({ outflows, monthlyCashFlow, expenseByCategory, totalOutflow }) {
  const alerts = []

  // 1. Statistical outflow outliers (z-score >= 2.0 when >= 4 outflows)
  if (outflows.length >= 4) {
    const mean = outflows.reduce((sum, t) => sum + t.absAmount, 0) / outflows.length
    const variance =
      outflows.reduce((sum, t) => sum + (t.absAmount - mean) ** 2, 0) / outflows.length
    const stdDev = Math.sqrt(variance)

    if (stdDev > 0) {
      const threshold = mean + 2 * stdDev
      for (const txn of outflows) {
        if (txn.absAmount >= threshold) {
          alerts.push({
            id: `outlier-${txn.id}`,
            severity: 'high',
            type: 'Unusual Outflow Spike',
            title: `${txn.description} (${txn.category})`,
            detail: `Transaction of ₹${Math.round(txn.absAmount).toLocaleString('en-IN')} on ${txn.date} is significantly above your average debit of ₹${Math.round(mean).toLocaleString('en-IN')}.`,
            amount: txn.absAmount,
            date: txn.date,
          })
        }
      }
    }
  }

  // 2. Potential duplicate debits (same amount + normalized description within 3 days)
  for (let i = 0; i < outflows.length; i += 1) {
    for (let j = i + 1; j < outflows.length; j += 1) {
      const a = outflows[i]
      const b = outflows[j]
      if (
        Math.abs(a.absAmount - b.absAmount) < 0.01 &&
        a.description.toLowerCase() === b.description.toLowerCase()
      ) {
        const diffDays = Math.abs(new Date(b.date) - new Date(a.date)) / (1000 * 60 * 60 * 24)
        if (diffDays <= 3) {
          alerts.push({
            id: `dup-${a.id}-${b.id}`,
            severity: 'medium',
            type: 'Potential Duplicate Debit',
            title: `Repeated debit: ${a.description}`,
            detail: `Identical debit of ₹${Math.round(a.absAmount).toLocaleString('en-IN')} recorded on ${a.date} and ${b.date}.`,
            amount: a.absAmount,
            date: b.date,
          })
        }
      }
    }
  }

  // 3. Negative monthly net cash flow
  for (const m of monthlyCashFlow) {
    if (m.net < 0) {
      alerts.push({
        id: `neg-month-${m.monthKey}`,
        severity: 'high',
        type: 'Negative Monthly Cash Flow',
        title: `Cash deficit in ${m.label}`,
        detail: `Outflows exceeded inflows by ₹${Math.round(Math.abs(m.net)).toLocaleString('en-IN')} during ${m.label}.`,
        amount: Math.abs(m.net),
        date: m.monthKey,
      })
    }
  }

  // 4. High category concentration (> 45% of total outflow)
  if (totalOutflow > 0 && expenseByCategory.length > 1) {
    const top = expenseByCategory[0]
    if (top.share > 45) {
      alerts.push({
        id: `conc-${top.category}`,
        severity: 'info',
        type: 'Expense Concentration',
        title: `${top.category} accounts for ${top.share.toFixed(1)}% of outflows`,
        detail: `High dependency on a single expense head (₹${Math.round(top.amount).toLocaleString('en-IN')}).`,
        amount: top.amount,
        date: null,
      })
    }
  }

  return alerts
}

/**
 * Generate an empty CSV header template for users to download and populate.
 */
export function downloadCsvTemplate() {
  const header = 'date,description,category,type,amount\n'
  const blob = new Blob([header], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'finpilot_template.csv')
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
