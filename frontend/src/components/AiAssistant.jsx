import React, { useState } from 'react'
import { askFinancialAssistant } from '../services/api'
import { SendIcon, SparklesIcon } from './Icons'

const SUGGESTED_PROMPTS = [
  'Where can I cut 10% of monthly operating expenses?',
  'Is my cash flow healthy enough for GST & vendor payments next month?',
  'Which expense category is driving the most outflow and what should I watch?',
]

function renderInlineBold(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    return <React.Fragment key={i}>{part}</React.Fragment>
  })
}

function FormattedAssistantReply({ text }) {
  const lines = String(text || '').split('\n')

  return (
    <div className="ai-formatted">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim()
        if (!line) return <div key={idx} className="ai-spacer" />

        const lower = line.toLowerCase()
        if (
          lower.includes('calculated facts') ||
          lower.includes('ai recommendations') ||
          /^#{1,3}\s/.test(line)
        ) {
          const cleanHeading = line.replace(/^#{1,3}\s*/, '').replace(/\*\*/g, '')
          const isFacts = lower.includes('calculated facts')
          return (
            <div
              key={idx}
              className={`ai-section-heading ${
                isFacts ? 'ai-section-heading--facts' : 'ai-section-heading--advisory'
              }`}
            >
              {cleanHeading}
            </div>
          )
        }

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div key={idx} className="ai-bullet">
              <span className="ai-bullet-dot" aria-hidden="true">
                •
              </span>
              <span>{renderInlineBold(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          )
        }

        return (
          <p key={idx} className="ai-paragraph">
            {renderInlineBold(line)}
          </p>
        )
      })}
    </div>
  )
}

export default function AiAssistant({ dataset, backendOnline, geminiConfigured }) {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)

  const sendQuestion = async (questionText) => {
    const trimmed = questionText.trim()
    if (!trimmed || loading) return

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    const result = await askFinancialAssistant({
      question: trimmed,
      summary: dataset?.summary || null,
      monthlyCashFlow: dataset?.monthlyCashFlow || [],
      expenseByCategory: dataset?.expenseByCategory || [],
      alerts: dataset?.alerts || [],
      transactions: dataset?.transactions || [],
    })

    if (result.ok) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.answer,
          model: result.model,
          hasContext: result.hasFinancialContext,
        },
      ])
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: 'system',
          text: result.error,
        },
      ])
    }

    setLoading(false)
  }

  return (
    <section className="panel panel--assistant" aria-label="AI Financial Assistant">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">AI Financial Assistant</h2>
          <p className="panel-subtitle">
            Grounded Q&amp;A powered by Google Gemini. Calculated ledger facts are separated from advisory recommendations.
          </p>
        </div>
        <div className="panel-actions">
          {messages.length > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setMessages([])}
              disabled={loading}
            >
              Clear Chat
            </button>
          )}
          <span
            className={`conn-pill ${
              backendOnline && geminiConfigured
                ? 'conn-pill--on'
                : backendOnline
                  ? 'conn-pill--warn'
                  : 'conn-pill--off'
            }`}
          >
            {backendOnline && geminiConfigured
              ? 'Gemini Ready'
              : backendOnline
                ? 'API Key Needed'
                : 'Backend Offline'}
          </span>
        </div>
      </div>

      <div className="preset-row">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="chip-btn"
            onClick={() => sendQuestion(prompt)}
            disabled={loading}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="chat-thread" aria-live="polite">
        {messages.length === 0 ? (
          <div className="empty-state empty-state--compact">
            <div className="empty-state-icon">
              <SparklesIcon size={18} />
            </div>
            <div className="empty-state-title">Ask FinPilot AI</div>
            <p className="empty-state-desc">
              {dataset
                ? `Connected to ${dataset.summary.transactionCount} imported transactions (${dataset.fileName}). Select a prompt above or ask your own question.`
                : 'Import a CSV ledger first for grounded analysis, or ask a general Indian SMB finance question.'}
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`chat-msg chat-msg--${msg.role}`}>
              <div className="chat-role">
                <span>
                  {msg.role === 'user'
                    ? 'You'
                    : msg.role === 'assistant'
                      ? 'FinPilot AI'
                      : 'System Notice'}
                </span>
                {msg.role === 'assistant' && msg.model && (
                  <span className="model-tag">{msg.model}</span>
                )}
              </div>
              <div className="chat-bubble">
                {msg.role === 'assistant' ? (
                  <FormattedAssistantReply text={msg.text} />
                ) : (
                  msg.text
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="chat-msg chat-msg--loading">
            <div className="chat-role">FinPilot AI</div>
            <div className="chat-loading-row">
              <span className="pulse-dot" />
              <span>Analyzing your financial context with Gemini...</span>
            </div>
          </div>
        )}
      </div>

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault()
          sendQuestion(input)
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about cash runway, vendor spend, GST readiness, or working capital..."
          disabled={loading}
        />
        <button type="submit" className="btn btn--primary" disabled={loading || !input.trim()}>
          <SendIcon size={15} />
          <span>{loading ? 'Analyzing...' : 'Ask AI'}</span>
        </button>
      </form>
    </section>
  )
}
