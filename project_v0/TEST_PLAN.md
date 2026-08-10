# customer.ai - Performance Test Plan & Benchmarks

This document outlines the test cases, performance benchmarks, and testing methodology for both the FastAPI LLM backend and the Next.js frontend of **customer.ai**.

---

## 1. Test Objectives
- Measure and verify response times under concurrent load.
- Ensure the Gatekeeper middleware executes with minimal latency overhead (< 5ms per payload).
- Validate FastAPI endpoints (`/llm/hybrid-match`, `/llm/triage`, `/llm/summarize`) meet SLA thresholds (< 1.5s response time for LLM calls, < 100ms for direct DB/hybrid matching).
- Verify Next.js frontend rendering performance and API route responsiveness.

---

## 2. Test Cases

| Test ID | Component | Test Scenario | Target Metric / SLA | Priority |
| :--- | :--- | :--- | :--- | :--- |
| **TC-BE-01** | Backend | Gatekeeper PII Redaction & Injection Defense throughput | > 10,000 strings/sec | High |
| **TC-BE-02** | Backend | Hybrid Historical Matching latency under concurrent requests | Avg < 150ms for 50 concurrent reqs | High |
| **TC-BE-03** | Backend | Agentic Triage (`/llm/triage`) latency with Gemini API | Avg < 1.2s per LLM call | High |
| **TC-BE-04** | Backend | Database SQLite connection pooling & read/write throughput | > 500 transactions/sec | Medium |
| **TC-FE-01** | Frontend | Next.js API route `/api/tickets` response time | < 300ms roundtrip | High |
| **TC-FE-02** | Frontend | Zustand state update & re-render performance | < 16ms per state mutation (60 FPS) | Medium |
| **TC-FE-03** | Frontend | Parallax scroll listener performance overhead | < 2ms execution time per scroll event | Low |

---

## 3. Automated Performance Test Suite

- **Backend Benchmarks**: Executed via Python `pytest` and concurrent async test runners (`backend/test_performance.py`).
- **Frontend Benchmarks**: Executed via performance timing scripts (`frontend/tests/performance.test.ts`).
