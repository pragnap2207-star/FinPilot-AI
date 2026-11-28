# FinPilot AI

**Autonomous Financial Intelligence for Indian Small Businesses**

FinPilot AI helps small business owners, shopkeepers, retailers, and startups in India analyze financial ledgers, monitor cash flow, detect unusual transactions, simulate spending decisions, and ask grounded business finance questions using Google Gemini.

---

## Key Features

- **Executive Financial Dashboard**: Real-time KPIs in Indian Rupees (`₹` / `en-IN` formatting) for Total Inflow, Total Outflow, Cumulative Period Net Cash Flow, and Net Margin.
- **CSV Ledger Import & Validation**: Drag-and-drop parser supporting Indian `DD/MM/YYYY` dates, single `amount` + `type` (`credit`/`debit`) columns, or split `credit` / `debit` columns, with a downloadable CSV template and sample row preview.
- **Cash Flow & Expense Analytics**: Interactive monthly Inflow vs. Outflow bar chart and category-wise expense distribution.
- **Decision Simulator**: Models one-time outlays and recurring monthly commitments against baseline monthly net cash flow, with optional verified bank balance and existing obligations inputs for cash runway and affordability checks.
- **Risk & Unusual Transaction Alerts**: Separates confirmed ledger facts (negative monthly cash flow, high expense concentration) from potential anomalies (statistical outflow spikes, potential duplicate debits).
- **AI Financial Assistant (Google Gemini)**: Grounded Q&A via FastAPI and the official `google-genai` SDK, separating **Calculated Facts** from **AI Recommendations**.

---

## Architecture

- **Frontend (`frontend/`)**: React 18 + Vite, custom SVG visualizations, deterministic client-side CSV parsing and decision simulation.
- **Backend (`backend/`)**: Python + FastAPI exposing `/health` and `POST /api/assistant`, reading `GEMINI_API_KEY` and `GEMINI_MODEL` securely from `backend/.env`.
- **Documentation**: See [Design.md](Design.md) for architecture notes.

---

## Prerequisites

- **Node.js** 18+ and **npm**
- **Python** 3.10+ and **pip**
- A **Google Gemini API key** from Google AI Studio

---

## Local Setup

### 1. Configure Environment Variables

Copy `.env.example` to `backend/.env` and add your Gemini API key:

```powershell
copy .env.example backend\.env
```

Edit `backend/.env`:

```env
GEMINI_API_KEY=your-actual-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

> **Security note:** Never commit `backend/.env` or real API keys to GitHub.

### 2. Start the Backend (FastAPI)

```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

Verify the backend is running at `http://127.0.0.1:8000/health`.

### 3. Start the Frontend (React + Vite)

In a separate terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.
