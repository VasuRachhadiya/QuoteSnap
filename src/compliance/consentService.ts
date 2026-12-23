import { COMPLIANCE_CONFIG } from './compliance.config.ts'

export interface ConsentPreferences {
  /** Always true — required for local offline app storage & core quoting */
  essential: true
  /** Optional UI convenience preferences (theme, margin visibility) */
  preferences: boolean
  /** Optional non-personalized advertising (AdMob Free tier contextual ads) */
  adsNonPersonalized: boolean
  /** Optional personalized advertising (AdMob Free tier interest-based ads) */
  adsPersonalized: boolean
}

export interface ConsentRecord {
  decided: boolean
  policyVersion: string
  gpcDetected: boolean
  timestampUtc: string | null
  source: 'default' | 'gpc_auto' | 'banner_accept_all' | 'banner_reject' | 'custom' | 'withdrawn'
  choices: ConsentPreferences
}

export const CONSENT_STORAGE_KEY = 'quotesnap_consent_v1'

type ConsentListener = (record: ConsentRecord) => void
const listeners = new Set<ConsentListener>()

export function detectGlobalPrivacyControl(): boolean {
  if (typeof navigator === 'undefined') return false
  return Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl)
}

export function getDefaultConsentChoices(): ConsentPreferences {
  // All optional toggles default strictly to OFF (DPDP / GDPR / ePrivacy)
  return {
    essential: true,
    preferences: false,
    adsNonPersonalized: false,
    adsPersonalized: false,
  }
}

export function createInitialConsentRecord(): ConsentRecord {
  const gpc = detectGlobalPrivacyControl()
  if (gpc) {
    return {
      decided: true,
      policyVersion: COMPLIANCE_CONFIG.policyVersion,
      gpcDetected: true,
      timestampUtc: new Date().toISOString(),
      source: 'gpc_auto',
      choices: {
        essential: true,
        preferences: false,
        adsNonPersonalized: false,
        adsPersonalized: false,
      },
    }
  }
  return {
    decided: false,
    policyVersion: COMPLIANCE_CONFIG.policyVersion,
    gpcDetected: false,
    timestampUtc: null,
    source: 'default',
    choices: getDefaultConsentChoices(),
  }
}

export function loadConsentRecord(): ConsentRecord {
  const gpc = detectGlobalPrivacyControl()
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY)
    if (!raw) return createInitialConsentRecord()
    const parsed = JSON.parse(raw) as Partial<ConsentRecord>
    if (parsed.policyVersion !== COMPLIANCE_CONFIG.policyVersion) {
      return createInitialConsentRecord()
    }
    const choices: ConsentPreferences = {
      essential: true,
      preferences: Boolean(parsed.choices?.preferences),
      adsNonPersonalized: Boolean(parsed.choices?.adsNonPersonalized),
      // CCPA GPC always overrides personalized ads / sharing opt-in
      adsPersonalized: gpc ? false : Boolean(parsed.choices?.adsPersonalized),
    }
    return {
      decided: Boolean(parsed.decided),
      policyVersion: COMPLIANCE_CONFIG.policyVersion,
      gpcDetected: gpc || Boolean(parsed.gpcDetected),
      timestampUtc:
        typeof parsed.timestampUtc === 'string' ? parsed.timestampUtc : null,
      source: parsed.source ?? 'default',
      choices,
    }
  } catch {
    return createInitialConsentRecord()
  }
}

function saveConsentRecord(record: ConsentRecord): ConsentRecord {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Keep functional in memory if storage blocked
  }
  for (const listener of listeners) {
    listener(record)
  }
  return record
}

export function subscribeConsent(listener: ConsentListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function acceptAllConsent(): ConsentRecord {
  const gpc = detectGlobalPrivacyControl()
  return saveConsentRecord({
    decided: true,
    policyVersion: COMPLIANCE_CONFIG.policyVersion,
    gpcDetected: gpc,
    timestampUtc: new Date().toISOString(),
    source: 'banner_accept_all',
    choices: {
      essential: true,
      preferences: true,
      adsNonPersonalized: true,
      // Honor GPC even if a user accidentally hits Accept All while GPC signal is broadcast
      adsPersonalized: !gpc,
    },
  })
}

export function rejectNonEssentialConsent(): ConsentRecord {
  return saveConsentRecord({
    decided: true,
    policyVersion: COMPLIANCE_CONFIG.policyVersion,
    gpcDetected: detectGlobalPrivacyControl(),
    timestampUtc: new Date().toISOString(),
    source: 'banner_reject',
    choices: getDefaultConsentChoices(),
  })
}

export function saveCustomConsent(
  partial: Omit<ConsentPreferences, 'essential'>,
): ConsentRecord {
  const gpc = detectGlobalPrivacyControl()
  return saveConsentRecord({
    decided: true,
    policyVersion: COMPLIANCE_CONFIG.policyVersion,
    gpcDetected: gpc,
    timestampUtc: new Date().toISOString(),
    source: 'custom',
    choices: {
      essential: true,
      preferences: Boolean(partial.preferences),
      adsNonPersonalized: Boolean(partial.adsNonPersonalized || partial.adsPersonalized),
      adsPersonalized: gpc ? false : Boolean(partial.adsPersonalized),
    },
  })
}

export function withdrawAllConsent(): ConsentRecord {
  return saveConsentRecord({
    decided: true,
    policyVersion: COMPLIANCE_CONFIG.policyVersion,
    gpcDetected: detectGlobalPrivacyControl(),
    timestampUtc: new Date().toISOString(),
    source: 'withdrawn',
    choices: getDefaultConsentChoices(),
  })
}

export function clearConsentStorage(): void {
  try {
    localStorage.removeItem(CONSENT_STORAGE_KEY)
  } catch {
    // Ignore
  }
}

/** Determine whether AdMob may initialize & what personalization mode is permitted */
export function getAdConsentMode(record: ConsentRecord): 'blocked' | 'npa' | 'personalized' {
  if (!record.decided) return 'blocked'
  if (record.gpcDetected) {
    return record.choices.adsNonPersonalized ? 'npa' : 'blocked'
  }
  if (record.choices.adsPersonalized) return 'personalized'
  if (record.choices.adsNonPersonalized) return 'npa'
  return 'blocked'
}
