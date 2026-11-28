# FinPilot AI Design Document

## Overview
FinPilot AI is a modular financial intelligence platform for small businesses in India. It consists of a **React** frontend built with **Vite** and a **FastAPI** backend. Future integration with **Google Gemini** will provide AI‑driven analysis.

## Architecture
- **Frontend (React + Vite)**
  - Dark navy theme with accent colors for a professional fintech look.
  - Responsive dashboard layout.
  - Communicates with backend via REST API.
- **Backend (FastAPI)**
  - Exposes health‑check endpoint `/health`.
  - Loads configuration from environment variables (`.env`).
  - Will integrate Google Gemini SDK using `GEMINI_API_KEY`.
- **Deployment**
  - Containerised for Google Cloud Run.
  - Environment variables injected at runtime.

## Future Modules
- Data ingestion & preprocessing (Pandas).
- Gemini AI request/response handling.
- Financial risk analysis and forecasting.
- Authentication & authorization.
