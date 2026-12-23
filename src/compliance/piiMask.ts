/**
 * Security hygiene helper (DPDP Rule 6 / IT Act / CERT-In).
 * Use when logging diagnostics so raw PII or tokens never reach logs.
 */

export function maskEmail(email: string): string {
  const trimmed = email.trim()
  const at = trimmed.indexOf('@')
  if (at <= 1) return '***'
  const domain = trimmed.slice(at)
  return `${trimmed[0]}***${trimmed[at - 1]}${domain}`
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return '****'
  return `***-***-${digits.slice(-4)}`
}

export function maskToken(token: string): string {
  if (!token || token.length < 8) return '[REDACTED]'
  return `${token.slice(0, 3)}***${token.slice(-3)}`
}

export function sanitizeForLog(input: Record<string, unknown>): Record<string, unknown> {
  const piiKeys = /email|phone|mobile|token|secret|password|auth|address|signature/i
  const output: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (piiKeys.test(key)) {
      if (typeof value === 'string') {
        if (/email/i.test(key)) output[key] = maskEmail(value)
        else if (/phone|mobile/i.test(key)) output[key] = maskPhone(value)
        else if (/token|secret|password|auth/i.test(key)) output[key] = maskToken(value)
        else output[key] = '[REDACTED]'
      } else {
        output[key] = '[REDACTED]'
      }
    } else {
      output[key] = value
    }
  }
  return output
}
