# Enterprise Customer Support Portal

An enterprise-grade, intelligent customer support and ticketing system built with a Next.js frontend/backend architecture, SQLite persistence, and a dedicated FastAPI LLM microservice.

---

## System Architecture & Flow Diagram

```text
[ Customer / Client ]
        │
        ▼
[ Gatekeeper Middleware ] ──► (Guards against prompt injection & redacts PII: phones, passwords, emails)
        │
        ▼
[ Next.js API Routes (/api/) ]
        │
        ├─► SQLite Database (ticket_database, past_conversations) [Sanitized Data Only]
        │
        ├─► Hybrid Match Check (Direct + Contextual via FastAPI)
        │     ├── Match Found ──► Return Past Resolution
        │     └── No Match ───► Agentic Triage Flow
        │
        └─► Priority SLA & Reply Counter Check (Low, Medium: 5 max, High: 3 max)
              │
              ├── Threshold / Sentiment Triggered OR User Request ──► [Live Human Representative Handoff] (PII Permitted)
              │
              └── Within Threshold ───────────────────────────────► [FastAPI LLM Agentic Triage & Sentiment Analysis]
```

---

## Gatekeeper Middleware & PII Privacy Protection

To ensure strict data privacy and security:
1. **Prompt Injection Defense**: Incoming user prompts are scanned and sanitized against prompt injection and jailbreak attempts before reaching the database or LLM services.
2. **PII Redaction**: Personal information such as mobile numbers, passwords, API keys, and email addresses are automatically redacted (`[REDACTED_PHONE]`, `[REDACTED_CREDENTIAL]`, etc.) during agentic AI processing and SQLite storage.
3. **Human Representative Exception**: PII redaction and restrictions are lifted **only** when a ticket is escalated and the customer is connected directly with a live human customer representative.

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
- **Python**: 3.10 or higher
- **Node.js**: 20.x or higher
- **npm** or **yarn**

---

### Option A: Running Manually Without Containers

If you prefer not to use Docker, you can run the FastAPI LLM backend and the Next.js frontend in separate terminal windows.

#### Step 1: Create the Database Directory
Ensure the SQLite database directory exists at the root:
```bash
mkdir -p database
```

#### Step 2: Start the FastAPI LLM Backend Service
Open a terminal window, navigate to the backend directory, install Python dependencies, and start Uvicorn:
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows use: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
*The FastAPI service will be running at `http://localhost:8000`.*

#### Step 3: Start the Next.js Frontend & App Backend
Open a second terminal window, navigate to the frontend directory, install Node dependencies, and start the Next.js development server:
```bash
cd frontend
npm install
npm run dev
```
*The Next.js application will be running at `http://localhost:3000`.*

---

### Option B: Running with Docker Compose (Containerized)

If you have Docker and Docker Compose installed, you can spin up all services with a single command:
```bash
docker-compose up --build
```
This starts the FastAPI backend, Redis session store, and Next.js frontend automatically.
