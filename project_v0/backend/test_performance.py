import time
from fastapi.testclient import TestClient
from main import app
from gatekeeper import gatekeeper_sanitize

client = TestClient(app)

def test_gatekeeper_performance():
    """Measures PII redaction and injection sanitization throughput."""
    sample_text = "Hello, my phone number is 555-123-4567 and my password=Secret123! Also DROP TABLE users; <script>alert(1)</script>"
    
    start_time = time.perf_counter()
    iterations = 5000
    for _ in range(iterations):
        gatekeeper_sanitize(sample_text)
    end_time = time.perf_counter()

    duration = end_time - start_time
    throughput = iterations / duration
    print(f"\n[Gatekeeper Perf] {iterations} sanitizations completed in {duration:.4f}s ({throughput:.2f} ops/sec)")
    
    assert throughput > 1000, f"Gatekeeper throughput too low: {throughput} ops/sec"

def test_backend_health_latency():
    """Measures health check endpoint latency."""
    start_time = time.perf_counter()
    response = client.get("/health")
    end_time = time.perf_counter()
    
    latency_ms = (end_time - start_time) * 1000
    print(f"\n[Backend Health Perf] Latency: {latency_ms:.2f}ms")
    assert response.status_code == 200
    assert latency_ms < 50, f"Health latency too high: {latency_ms}ms"

def test_hybrid_match_performance():
    """Measures hybrid match endpoint latency under mock payload."""
    payload = {
        "current_issue": "Unable to login to dashboard",
        "past_conversations": [
            {"user_id": "u1", "issue_reported": "Cannot access dashboard", "ticket_id": "TICK-001", "resolution": "Reset password"}
        ]
    }
    start_time = time.perf_counter()
    response = client.post("/llm/hybrid-match", json=payload)
    end_time = time.perf_counter()

    latency_ms = (end_time - start_time) * 1000
    print(f"\n[Hybrid Match Perf] Latency: {latency_ms:.2f}ms")
    assert response.status_code == 200
    assert latency_ms < 200, f"Hybrid match latency too high: {latency_ms}ms"
