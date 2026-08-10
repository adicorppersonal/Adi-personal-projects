# Enterprise Customer Support Portal

An enterprise-grade, intelligent customer support and ticketing system built with a Next.js frontend/backend architecture, SQLite persistence, and a dedicated FastAPI LLM microservice.

---

## Architecture & System Overview

The system features a clean separation of concerns:
- **Next.js App & API Routes (`frontend/`)**: Handles client-side rendering, session management, SQLite database operations (`past_conversations`, `past_tickets`, `ticket_database`), ticket ingestion, reply counting, and SLA escalation workflows.
- **FastAPI LLM Service (`backend/`)**: Dedicated microservice handling AI/LLM tasks including hybrid historical matching, agentic answer generation, response consolidation, and real-time customer sentiment analysis.

---

## Core Features & SLA Policies

1. **Priority-Based Routing & SLAs**:
   - **Low Priority**: Triaged at a slower pace; escalated to a human representative **only** if customer sentiment is angry or concerning (calm tone remains with agent).
   - **Medium Priority**: 48–72 hour SLA; escalates to a human representative after **5 agentic answer attempts** OR when the user clicks connect, **whichever occurs first**.
   - **High / Urgent Priority**: Closed ASAP; escalates to a human representative after **3 agentic answer attempts** OR when the user clicks connect, **whichever occurs first**.

2. **Hybrid Historical Matching**:
   - When a new ticket is ingested, the system queries past conversations using both **direct matching** (exact/keyword query) and **contextual/semantic matching** (evaluated via the FastAPI LLM service). If a match is found, past resolution details are returned immediately.

3. **Agentic Triage & Sentiment Analysis**:
   - Automated LLM initial responses combined with real-time sentiment detection (`calm` vs `concerning`/`angry`).

4. **Human Representative Handoff**:
   - Seamless escalation path upon SLA threshold breach, concerning sentiment trigger, or explicit user request.

---

## Database Schemas (SQLite)

Stored in `database/support.db`:
- **`past_conversations`**: `user_id`, `issue_reported`, `ticket_id`, `creation_date`, `resolved_date`, `resolution`
- **`past_tickets`**: `ticket_id`, `resolutions`, `resolved_date`, `creation_date`
- **`ticket_database`**: `user_id`, `issue_reported`, `ticket_id`, `summary_of_conversation`, `resolved_yes_no`, `resolved_date`, `priority`, `agentic_replies`, `count_of_replies`

---

## Technology Stack

- **Frontend**: Next.js (React), Tailwind CSS, TypeScript
- **Backend (App)**: Next.js API Routes, SQLite (`sqlite3`)
- **Backend (LLM Service)**: Python, FastAPI, Uvicorn
- **Containerization**: Docker & Docker Compose

---

## Getting Started & Local Development

### Prerequisites
- Python 3.10+
- Node.js 20+
- Docker & Docker Compose (optional for containerized setup)

### Running with Docker Compose (Recommended)
```bash
docker-compose up --build
```

### Manual Setup

1. **Start FastAPI LLM Service**:
   ```bash
   cd backend
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```

2. **Start Next.js Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.
