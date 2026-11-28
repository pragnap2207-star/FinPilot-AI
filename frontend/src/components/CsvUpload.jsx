import React, { useRef, useState } from 'react'
import { downloadCsvTemplate } from '../utils/csvParser'
import { formatDateIN, formatINR } from '../utils/formatters'
import { CheckCircleIcon, DownloadIcon, UploadIcon } from './Icons'

export default function CsvUpload({
  dataset,
  uploadError,
  uploadProgress,
  onFileSelected,
  onClearDataset,
  compact = false,
}) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const handleFiles = (files) => {
    const file = files?.[0]
    if (!file) return
    onFileSelected(file)
  }

  const isUploading = uploadProgress > 0 && uploadProgress < 100
  const previewRows = dataset?.transactions?.slice(0, 5) || []

  return (
    <section className="panel" aria-label="Financial Data Import">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Financial Ledger Import</h2>
          <p className="panel-subtitle">
            Import bank statements or accounting exports (.csv) for deterministic cash flow &amp; risk analysis.
          </p>
        </div>
        <div className="panel-actions">
          <button type="button" className="btn btn--ghost" onClick={downloadCsvTemplate}>
            <DownloadIcon size={14} />
            <span>CSV Template</span>
          </button>
          {dataset && (
            <button type="button" className="btn btn--danger-ghost" onClick={onClearDataset}>
              Clear Ledger
            </button>
          )}
        </div>
      </div>

      <div
        className={`dropzone ${dragging ? 'dropzone--active' : ''} ${
          dataset && compact ? 'dropzone--compact' : ''
        }`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <div className="dropzone-icon" aria-hidden="true">
          <UploadIcon size={18} />
        </div>
        <div className="dropzone-text">
          <strong>{dataset ? 'Replace CSV ledger' : 'Click to upload CSV'}</strong> or drag and drop
          your statement here
        </div>
        <div className="dropzone-hint">
          Auto-detects <code>date</code>, <code>description</code>, <code>category</code>,{' '}
          <code>type</code> (credit/debit) &amp; <code>amount</code>, or split{' '}
          <code>credit</code> / <code>debit</code> columns.
        </div>
      </div>

      {isUploading && (
        <div className="upload-progress" aria-live="polite">
          <div className="upload-progress-meta">
            <span>Parsing financial records...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
      )}

      {uploadError && (
        <div className="banner banner--error" role="alert">
          <strong>Import Error:</strong> {uploadError}
        </div>
      )}

      {dataset && (
        <div className="import-success-block">
          <div className="import-success-header">
            <div className="import-success-badge">
              <CheckCircleIcon size={15} />
              <span>Ledger Imported Successfully</span>
            </div>
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? 'Hide Sample Rows' : `Preview Rows (${previewRows.length})`}
            </button>
          </div>

          <div className="dataset-summary">
            <div className="dataset-pill">
              <span className="pill-key">File</span>
              <span className="pill-val">
                {dataset.fileName}
                {dataset.fileSizeKb ? ` (${dataset.fileSizeKb} KB)` : ''}
              </span>
            </div>
            <div className="dataset-pill">
              <span className="pill-key">Parsed</span>
              <span className="pill-val">
                {dataset.summary.transactionCount} rows
                {dataset.skippedRows > 0 ? ` • ${dataset.skippedRows} skipped` : ''}
              </span>
            </div>
            <div className="dataset-pill">
              <span className="pill-key">Date Range</span>
              <span className="pill-val">
                {formatDateIN(dataset.summary.startDate)} – {formatDateIN(dataset.summary.endDate)}
              </span>
            </div>
            <div className="dataset-pill">
              <span className="pill-key">Columns Mapped</span>
              <span className="pill-val">
                {dataset.detectedColumns.date} / {dataset.detectedColumns.amount}
              </span>
            </div>
          </div>

          {showPreview && previewRows.length > 0 && (
            <div className="table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th className="num-col">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((txn) => (
                    <tr key={txn.id}>
                      <td className="mono-cell">{formatDateIN(txn.date)}</td>
                      <td>{txn.description}</td>
                      <td>
                        <span className="cat-chip">{txn.category}</span>
                      </td>
                      <td
                        className={`num-col mono-cell ${
                          txn.amount >= 0 ? 'text-pos' : 'text-neg'
                        }`}
                      >
                        {txn.amount >= 0 ? '+' : ''}
                        {formatINR(txn.amount, { precise: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
