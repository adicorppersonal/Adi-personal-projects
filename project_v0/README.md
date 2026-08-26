# customer.ai

An enterprise-grade, intelligent customer support and ticketing system built with a Next.js frontend/backend architecture, SQLite persistence, and a dedicated FastAPI Gemini LLM microservice.

---

## System Architecture & Flow Diagram

```text
[ Customer / Client ]
        │
        ▼
[ Gatekeeper Middleware ] ──► (Guards against prompt injection, SQLi, XSS & redacts PII)
        │
        ▼
[ Next.js API Routes (/api/tickets) ]
        │
        ├─► SQLite Database (ticket_database, past_conversations) [Sanitized Data Only]
        │
        ├─► 1. Hybrid Match Check (Direct + Gemini Semantic Contextual Match via FastAPI)
        │     ├── Match Found ──► Return Past Resolution Immediately
        │     └── No Match ───► 2. Immediate Agentic LLM Triage & Online Resource Synthesis
        │                           │
        │                           ▼
        │                 [ FastAPI Gemini LLM Microservice ]
        │                 - Synthesizes technical documentation & online resources
        │                 - Performs sentiment analysis ("calm" vs "concerning")
        │                 - Returns step-by-step troubleshooting guidance
        │
        └─► 3. Interactive Support Loop & Priority SLA Counter Check
              │
              ├── User clicks "Mark Issue as Resolved" ──► [ Summarize via Gemini & Archive to past_conversations ]
              │
              ├── User types follow-up message ──────────► [ Retrigger Triage Flow with Updated Context ]
              │
              └── Threshold / Sentiment Triggered ──────► [ Live Human Representative Handoff ]
                    (High: 3 max, Medium: 5 max; counter freezes once attempts exhausted)
```

---

## Gatekeeper Middleware & PII Privacy Protection

To ensure strict data privacy and security:
1. **Prompt Injection, SQLi & XSS Defense**: Incoming user prompts are scanned and sanitized against prompt injection, jailbreaks, SQL injection patterns, and script injections before reaching the database or Gemini LLM service.
2. **PII Redaction**: Personal information such as mobile numbers, passwords, API keys, and email addresses are automatically redacted (`[REDACTED_PHONE]`, `[REDACTED_CREDENTIAL]`, etc.) during agentic AI processing and SQLite storage.
3. **Human Representative Exception**: PII redaction and restrictions are lifted **only** when a ticket is escalated and the customer is connected directly with a live human customer representative.

---

## Core Features & SLA Policies

1. **Priority-Based Routing & SLAs**:
   - **Low Priority**: Triaged at a slower pace; escalated to a human representative **only** if customer sentiment is angry or concerning (calm tone remains with agent).
   - **Medium Priority**: 48–72 hour SLA; escalates to a human representative after **5 agentic answer attempts** OR when the user clicks connect, **whichever occurs first**.
   - **High / Urgent Priority**: Closed ASAP; escalates to a human representative after **3 agentic answer attempts** OR when the user clicks connect, **whichever occurs first**.
   - **Agentic Reply Count Freeze**: Once agentic answer attempts are exhausted (or handoff/resolution is reached), the agentic reply counter freezes and is not incremented for subsequent messages.

2. **Hybrid Historical Matching**:
   - When a new ticket is ingested, the system queries past conversations using both **direct matching** (exact/keyword query) and **contextual/semantic matching** (evaluated via Gemini AI). If a match is found, past resolution details are returned immediately.

3. **Immediate Agentic Triage & Online Resource Synthesis**:
   - If no historical match is found, the system immediately performs AI agentic triage on ticket creation.
   - Gemini synthesizes relevant technical documentation, standard online troubleshooting resources, and best practices to present step-by-step guidance to the user.

4. **Interactive Resolution Loop & Retriggering**:
   - Users are provided interactive controls: **`✅ Mark Issue as Resolved`** or **`Connect to Representative`**.
   - If the user finds a resolution, the conversation transcript is summarized via `/llm/summarize` and archived to `past_conversations` to seed knowledge for future users.
   - If the user's issue is not resolved, sending a reply **re-triggers the triage flow** with updated conversation history, enabling Gemini to provide alternative troubleshooting steps.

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
- **Backend (LLM Service)**: Python, FastAPI, Google Generative AI (Gemini)
- **Containerization**: Docker & Docker Compose

---

## Getting Started & Local Development

### Prerequisites
- **Python**: 3.10 or higher
- **Node.js**: 20.x or higher
- **Gemini API Key**: A valid Google Generative AI API Key

---

### Configuration (`.env`)
Create a `.env` file at the root and in the `backend/` directory with your Gemini API key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

---

### Running Manually Without Containers

#### Step 1: Create the Database Directory
```bash
mkdir -p database
```

#### Step 2: Start the FastAPI Gemini LLM Backend Service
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
