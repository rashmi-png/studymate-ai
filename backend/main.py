
import json
import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="StudyMate AI API", version="2.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5153",
        "http://127.0.0.1:5153",
        "https://studymate-ai-c2925.web.app",
        "https://studymate-ai-c2925.firebaseapp.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

FALLBACK_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
]


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=4000)


class GenerateRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=300)
    count: int = Field(default=5, ge=3, le=15)


def get_client():
    key = os.getenv("GEMINI_API_KEY")

    if not key:
        raise HTTPException(
            status_code=503,
            detail="AI is not configured. Add GEMINI_API_KEY to backend environment variables."
        )

    try:
        from google import genai
        return genai.Client(api_key=key)

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Could not initialise Gemini. Please check backend configuration."
        )


def generate_text(prompt: str) -> str:
    client = get_client()

    models_to_try = list(dict.fromkeys([MODEL] + FALLBACK_MODELS))
    errors = []

    for model in models_to_try:
        try:
            response = client.models.generate_content(
                model=model,
                contents=prompt
            )

            if response.text:
                return response.text

            errors.append(f"{model}: Empty response")

        except Exception as exc:
            errors.append(f"{model}: {str(exc)}")

    raise HTTPException(
        status_code=502,
        detail=(
            "All Gemini models are temporarily unavailable. "
            "Please try again later."
        )
    )


def extract_json(text: str):
    cleaned = text.strip()

    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]

        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]

    start = cleaned.find("{")
    end = cleaned.rfind("}")

    if start < 0 or end < start:
        raise HTTPException(
            status_code=502,
            detail="AI response was not valid JSON. Please try again."
        )

    try:
        return json.loads(cleaned[start:end + 1])

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=502,
            detail="AI response could not be read. Please try again."
        )


@app.get("/")
def health():
    return {
        "status": "ok",
        "message": "StudyMate AI API is running"
    }


@app.post("/api/chat")
def chat(payload: ChatRequest):
    prompt = (
        "You are StudyMate AI, a patient college tutor. "
        "Explain in beginner-friendly language, use short headings "
        "and simple examples. Break complex ideas into clear steps. "
        "Be honest when unsure. Do not claim to be a human.\n\n"
        f"Student question: {payload.question}"
    )

    return {"answer": generate_text(prompt)}


@app.post("/api/quiz")
def create_quiz(payload: GenerateRequest):
    prompt = f'''
Create {payload.count} beginner-to-intermediate multiple-choice
study questions about "{payload.topic}".

Return ONLY valid JSON, no markdown, in this exact shape:

{{"questions":[{{"question":"...","options":["A","B","C","D"],"answer":0,"explanation":"..."}}]}}

The answer must be a zero-based integer index.
Exactly four options per question.
Make questions educational, accurate, and non-repetitive.
'''

    data = extract_json(generate_text(prompt))
    questions = data.get("questions", [])

    if not questions:
        raise HTTPException(
            status_code=502,
            detail="No quiz questions were generated. Try again."
        )

    for q in questions:
        if (
            not isinstance(q.get("options"), list)
            or len(q["options"]) != 4
            or not isinstance(q.get("answer"), int)
            or q["answer"] not in range(4)
        ):
            raise HTTPException(
                status_code=502,
                detail="The quiz response had an invalid format. Please generate it again."
            )

    return {"questions": questions[:payload.count]}


@app.post("/api/flashcards")
def create_flashcards(payload: GenerateRequest):
    count = min(payload.count, 12)

    prompt = f'''
Create {count} useful study flashcards about "{payload.topic}"
for a college student.

Return ONLY valid JSON, no markdown, in this exact shape:

{{"cards":[{{"question":"A short clear question or term","answer":"A concise but helpful answer"}}]}}

Use accurate, beginner-friendly content.
Each answer should be understandable without outside context.
'''

    data = extract_json(generate_text(prompt))
    cards = data.get("cards", [])

    if not cards:
        raise HTTPException(
            status_code=502,
            detail="No flashcards were generated. Try again."
        )

    return {"cards": cards[:count]}
