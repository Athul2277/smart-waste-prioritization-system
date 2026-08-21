# Smart Waste Prioritization System

## Overview
This project combines the existing Phase 1 AI detection and prioritization pipeline with a FastAPI backend and a Vite + React frontend for report submission, cleaner workflows, and admin analytics.

## Project structure
```text
app/                 # FastAPI backend, AI pipeline, DB models, routers
frontend/            # React + TypeScript UI
requirements.txt     # Python dependencies
frontend/package.json # frontend dependencies
.env.example         # environment template
```

## Backend
The backend preserves the existing Phase 1 AI modules in [app/detection.py](app/detection.py) and [app/priority.py](app/priority.py). The API layer wraps them for report submission and analytics.

## Frontend
The frontend uses Vite + React + TypeScript with Tailwind styling and offers:
- citizen report submission
- report history
- cleaner dashboard and report details
- admin analytics and report queue

## Environment variables
Copy [.env.example](.env.example) to `.env` and adjust values as needed.

```bash
cp .env.example .env
```

## Run locally
### Backend
```bash
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Deployment notes
- Backend: expose port `8000` and set `DATABASE_URL` to a persistent storage location.
- Frontend: build with `npm run build` and serve the generated `dist/` output.
- For production, point `VITE_API_URL` to the deployed backend URL.

## Verification completed
The following checks were run successfully:
- frontend build via `npm run build`
- backend import via `python -c "from app.main import app; print('backend-import-ok')"`
- backend startup via `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`

## Model note
The Phase 1 detection model remains the same community checkpoint used previously. If a richer model is available later, update `WASTE_MODEL_PATH` in `.env` and keep the rest of the pipeline intact.
