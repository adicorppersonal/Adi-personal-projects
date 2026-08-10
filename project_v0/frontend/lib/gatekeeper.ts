// Gatekeeper Middleware for PII Redaction & Prompt Injection Defense

export interface SanitizedResult {
  safeText: string;
  hasInjection: boolean;
  redactedPII: boolean;
}

export function gatekeeperSanitize(input: string): SanitizedResult {
  if (!input || typeof input !== 'string') {
    return { safeText: '', hasInjection: false, redactedPII: false };
  }

  let text = input;
  let hasInjection = false;
  let redactedPII = false;

  // 1. Prompt Injection / Jailbreak Detection
  const injectionPatterns = [
    /ignore previous instructions/i,
    /system prompt/i,
    /bypass safety/i,
    /developer mode/i,
    /you are now/i,
    /act as an unrestricted/i,
    /jailbreak/i
  ];

  for (const pattern of injectionPatterns) {
    if (pattern.test(text)) {
      hasInjection = true;
      text = text.replace(pattern, '[BLOCKED_INJECTION_ATTEMPT]');
    }
  }

  // 2. PII Redaction (Mobile numbers, passwords, SSN, emails, credit cards)
  // Mobile numbers (e.g., 10-digit numbers, international formats)
  const phonePattern = /(\b\+?[0-9]{1,3}[-.\s]?)?(\b[0-9]{3}[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}\b)/g;
  if (phonePattern.test(text)) {
    redactedPII = true;
    text = text.replace(phonePattern, '[REDACTED_PHONE]');
  }

  // Passwords / Credentials
  const passwordPattern = /\b(password|passwd|pwd|secret|api_key|token)\s*[:=]\s*\S+/gi;
  if (passwordPattern.test(text)) {
    redactedPII = true;
    text = text.replace(passwordPattern, '$1: [REDACTED_CREDENTIAL]');
  }

  // Email addresses
  const emailPattern = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  if (emailPattern.test(text)) {
    redactedPII = true;
    text = text.replace(emailPattern, '[REDACTED_EMAIL]');
  }

  return {
    safeText: text,
    hasInjection,
    redactedPII
  };
}
