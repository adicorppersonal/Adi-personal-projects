import re

def gatekeeper_sanitize(text: str) -> dict:
    if not text or not isinstance(text, str):
        return {"safe_text": "", "has_injection": False, "redacted_pii": False}

    safe_text = text
    has_injection = False
    redacted_pii = False

    # 1. Prompt Injection Defense
    injection_patterns = [
        r"ignore previous instructions",
        r"system prompt",
        r"bypass safety",
        r"developer mode",
        r"you are now",
        r"act as an unrestricted",
        r"jailbreak"
    ]

    for pattern in injection_patterns:
        if re.search(pattern, safe_text, re.IGNORECASE):
            has_injection = True
            safe_text = re.sub(pattern, "[BLOCKED_INJECTION_ATTEMPT]", safe_text, flags=re.IGNORECASE)

    # 2. PII Redaction (Phones, passwords, emails)
    phone_pattern = r"(\b\+?[0-9]{1,3}[-.\s]?)?(\b[0-9]{3}[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}\b)"
    if re.search(phone_pattern, safe_text):
        redacted_pii = True
        safe_text = re.sub(phone_pattern, "[REDACTED_PHONE]", safe_text)

    pwd_pattern = r"\b(password|passwd|pwd|secret|api_key|token)\s*[:=]\s*\S+"
    if re.search(pwd_pattern, safe_text, re.IGNORECASE):
        redacted_pii = True
        safe_text = re.sub(pwd_pattern, r"\1: [REDACTED_CREDENTIAL]", safe_text, flags=re.IGNORECASE)

    email_pattern = r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b"
    if re.search(email_pattern, safe_text):
        redacted_pii = True
        safe_text = re.sub(email_pattern, "[REDACTED_EMAIL]", safe_text)

    return {
        "safe_text": safe_text,
        "has_injection": has_injection,
        "redacted_pii": redacted_pii
    }
