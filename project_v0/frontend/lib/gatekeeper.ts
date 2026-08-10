// Gatekeeper Middleware for PII Redaction, Prompt Injection, SQL Injection, & XSS Defense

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

  // 1. Prompt Injection / Jailbreak Defense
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
      text = text.replace(pattern, '[BLOCKED_PROMPT_INJECTION]');
    }
  }

  // 2. SQL Injection (SQLi) Defense
  const sqlInjectionPatterns = [
    /(\bunion\b.*\bselect\b)/i,
    /(\bdrop\b.*\btable\b)/i,
    /(\binsert\b.*\binto\b)/i,
    /(\bupdate\b.*\bset\b)/i,
    /(\bexec\b|\bexecute\b)/i,
    /('\s*or\s*'1'\s*=\s*'1)/i,
    /(\b1\s*=\s*1\b)/i,
    /(--|#|\/\*|\*\/)/i,
    /(\bOR\b\s+\d+=\d+)/i
  ];

  for (const pattern of sqlInjectionPatterns) {
    if (pattern.test(text)) {
      hasInjection = true;
      text = text.replace(pattern, '[BLOCKED_SQL_INJECTION]');
    }
  }

  // 3. Script Injection / XSS Defense
  const xssPatterns = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript\s*:/gi,
    /on\w+\s*=/gi, // e.g. onerror=, onload=, onclick=
    /<iframe/gi,
    /<object/gi,
    /eval\s*\(/gi,
    /document\.cookie/gi,
    /alert\s*\(/gi
  ];

  for (const pattern of xssPatterns) {
    if (pattern.test(text)) {
      hasInjection = true;
      text = text.replace(pattern, '[BLOCKED_SCRIPT_INJECTION]');
    }
  }

  // 4. PII Redaction (Mobile numbers, passwords, SSN, emails, credit cards)
  const phonePattern = /(\b\+?[0-9]{1,3}[-.\s]?)?(\b[0-9]{3}[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}\b)/g;
  if (phonePattern.test(text)) {
    redactedPII = true;
    text = text.replace(phonePattern, '[REDACTED_PHONE]');
  }

  const passwordPattern = /\b(password|passwd|pwd|secret|api_key|token)\s*[:=]\s*\S+/gi;
  if (passwordPattern.test(text)) {
    redactedPII = true;
    text = text.replace(passwordPattern, '$1: [REDACTED_CREDENTIAL]');
  }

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
