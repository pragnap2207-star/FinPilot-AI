from pathlib import Path
from typing import Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

try:
    from google import genai
    from google.genai import errors as genai_errors
    from google.genai import types as genai_types
except ImportError:
    genai = None
    genai_errors = None
    genai_types = None


BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"


class Settings(BaseSettings):
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = DEFAULT_GEMINI_MODEL

    model_config = SettingsConfigDict(
        env_file=str(ENV_PATH),
        env_file_encoding="utf-8",
        extra="ignore",
    )


def get_settings() -> Settings:
    if ENV_PATH.exists():
        load_dotenv(ENV_PATH, override=True)
    loaded = Settings()
    loaded.GEMINI_API_KEY = (loaded.GEMINI_API_KEY or "").strip()
    loaded.GEMINI_MODEL = (loaded.GEMINI_MODEL or "").strip() or DEFAULT_GEMINI_MODEL
    return loaded

SYSTEM_INSTRUCTION = """You are FinPilot AI, a financial decision-support assistant for small businesses in India.
Follow these strict financial safety rules in every response:
1. Clearly separate your response into two sections when financial data is provided:
   - **Calculated Facts (from uploaded records)**: Cite only exact figures, dates, categories, and alerts present in the provided JSON context. Use Indian Rupee (₹) formatting.
   - **AI Recommendations (Advisory)**: Provide practical, explainable suggestions based on those facts.
2. Never invent, estimate, or fill in missing financial figures, transactions, or balances. If information is missing or no ledger is uploaded, state that clearly.
3. Never claim certainty about future cash flows, revenues, or business outcomes. Frame any forward-looking commentary as conditional scenarios or considerations.
4. Never execute, initiate, or claim to execute financial transactions, transfers, or payments.
5. Keep responses concise, structured, and directly relevant to the user's question."""


class FinancialSummary(BaseModel):
    transactionCount: int = 0
    totalInflow: float = 0.0
    totalOutflow: float = 0.0
    netCashFlow: float = 0.0
    avgMonthlyInflow: float = 0.0
    avgMonthlyOutflow: float = 0.0
    avgMonthlyNet: float = 0.0
    monthCount: int = 0
    startDate: Optional[str] = None
    endDate: Optional[str] = None
    topExpenseCategory: Optional[str] = None


class MonthlyCashFlowItem(BaseModel):
    monthKey: str
    label: str
    inflow: float
    outflow: float
    net: float


class ExpenseCategoryItem(BaseModel):
    category: str
    amount: float
    share: float
    count: int = 0


class RiskAlertItem(BaseModel):
    severity: str
    type: str
    title: str
    detail: str
    amount: Optional[float] = None
    date: Optional[str] = None


class TransactionSummaryItem(BaseModel):
    date: str
    description: str
    category: str
    amount: float
    direction: str


class FinancialContext(BaseModel):
    summary: Optional[FinancialSummary] = None
    monthlyCashFlow: list[MonthlyCashFlowItem] = Field(default_factory=list)
    expenseByCategory: list[ExpenseCategoryItem] = Field(default_factory=list)
    alerts: list[RiskAlertItem] = Field(default_factory=list)
    recentTransactions: list[TransactionSummaryItem] = Field(default_factory=list)


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    context: Optional[FinancialContext] = None

    @field_validator("question")
    @classmethod
    def strip_question(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Question cannot be empty.")
        return cleaned


class AssistantResponse(BaseModel):
    answer: str
    model: str
    has_financial_context: bool


def _is_key_configured(api_key: str) -> bool:
    cleaned = (api_key or "").strip()
    return bool(cleaned) and cleaned != "your-gemini-api-key-here"


def _build_prompt(question: str, context: Optional[FinancialContext]) -> str:
    if context is None or context.summary is None:
        return (
            "No financial ledger has been uploaded by the user yet.\n"
            f"User question: {question}\n\n"
            "Answer generally if possible, and clearly note that no uploaded financial records are available for business-specific calculations."
        )

    context_json = context.model_dump_json(indent=2)
    return (
        "Uploaded business financial context (INR):\n"
        f"{context_json}\n\n"
        f"User question: {question}"
    )


app = FastAPI(title="FinPilot AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, Any]:
    current_settings = get_settings()
    return {
        "status": "ok",
        "gemini_configured": _is_key_configured(current_settings.GEMINI_API_KEY),
        "gemini_model": current_settings.GEMINI_MODEL,
    }


@app.post("/api/assistant", response_model=AssistantResponse)
def financial_assistant(payload: AssistantRequest) -> AssistantResponse:
    if genai is None or genai_types is None:
        raise HTTPException(
            status_code=503,
            detail="Google Gen AI SDK (google-genai) is not installed on the backend. Run: pip install -r requirements.txt",
        )

    current_settings = get_settings()

    if not _is_key_configured(current_settings.GEMINI_API_KEY):
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env. Add a valid key and restart the backend.",
        )

    prompt = _build_prompt(payload.question, payload.context)
    has_context = payload.context is not None and payload.context.summary is not None
    model_name = current_settings.GEMINI_MODEL

    try:
        client = genai.Client(api_key=current_settings.GEMINI_API_KEY)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=genai_types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.2,
            ),
        )
    except Exception as exc:
        status_code = getattr(exc, "code", None)
        if status_code == 429 or "RESOURCE_EXHAUSTED" in str(exc) or "quota" in str(exc).lower():
            raise HTTPException(
                status_code=429,
                detail="Gemini API quota exceeded or rate limit reached. Please retry shortly or check your API quota.",
            ) from exc
        if status_code in (401, 403) or "API_KEY_INVALID" in str(exc) or "permission" in str(exc).lower():
            raise HTTPException(
                status_code=503,
                detail="Gemini API authentication failed. Verify GEMINI_API_KEY in backend/.env.",
            ) from exc
        if status_code == 404 or "not found" in str(exc).lower():
            raise HTTPException(
                status_code=502,
                detail=f"Configured Gemini model '{model_name}' is unavailable.",
            ) from exc
        raise HTTPException(
            status_code=502,
            detail="Unable to get a response from Gemini API due to an upstream or network error.",
        ) from exc

    answer_text = (getattr(response, "text", None) or "").strip()
    if not answer_text:
        raise HTTPException(
            status_code=502,
            detail="Gemini returned an empty response. Please try rephrasing your question.",
        )

    return AssistantResponse(
        answer=answer_text,
        model=model_name,
        has_financial_context=has_context,
    )


STATIC_DIR = BASE_DIR / "static"
if not STATIC_DIR.exists():
    STATIC_DIR = BASE_DIR.parent / "frontend" / "dist"

if STATIC_DIR.exists():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path == "health" or full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")

        static_root = STATIC_DIR.resolve()
        if full_path:
            candidate = (STATIC_DIR / full_path).resolve()
            if candidate.is_file() and candidate.is_relative_to(static_root):
                return FileResponse(candidate)

        return FileResponse(STATIC_DIR / "index.html")
