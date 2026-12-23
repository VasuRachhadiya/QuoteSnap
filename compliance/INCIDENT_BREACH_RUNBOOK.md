# Incident & Data Breach Response Runbook — QuoteSnap

Because **QuoteSnap** is 100% offline-first with no backend database or user accounts, traditional server breaches do not apply to on-device IndexedDB data. This runbook covers:
- Compromised web hosting / static bundle supply-chain incident
- Compromised third-party SDK (`@capacitor-community/admob`, `jsPDF`, billing plugin)
- Compromised developer signing keystore / Play Console / support mailbox
- Vulnerability reported via the Grievance channel

---

## 1. Mandatory Reporting Deadlines

| Jurisdiction / Body | Window | Trigger |
| --- | --- | --- |
| **India CERT-In** (`incident@cert-in.org.in`) | **Within 6 hours** of noticing/being brought to notice | Cyber security incident affecting app infrastructure, signing keys, hosting, or malicious bundle delivery |
| **India Data Protection Board (DPDP Act 2023)** | **Promptly / within 72 hours** (detailed report) | Any personal data breach (e.g., grievance email mailbox compromise or unauthorized collection introduced via rogue code/SDK) |
| **EU Supervisory Authority (GDPR Art. 33)** | **Within 72 hours** | Breach likely to risk rights and freedoms of EU users |
| **Affected Users (DPDP / GDPR Art. 34)** | **Without undue delay** | High risk to user data, billing safety, or device integrity |

---

## 2. Step-by-Step Response Checklist

### Phase 1 — Contain (0–1 hour)
1. Assign Incident Commander (`grievanceOfficerName` in `src/compliance/compliance.config.ts`).
2. Freeze deployments, halt CI/CD tokens, and revoke compromised Play Console / GitHub / hosting / AdMob credentials immediately.
3. If a malicious web bundle or SDK version shipped:
   - Roll back static hosting to the last verified clean build.
   - Halt rollout / unpublish affected APK/AAB track in Google Play Console.
4. Preserve unmodified logs, commit SHA, build hashes, and Play Console release metadata (minimum **180–365 days** for CERT-In / audit retention).

### Phase 2 — Assess & Notify CERT-In (1–6 hours)
1. Identify affected versions, platform (`Web` / `Android`), affected SDKs, data categories exposed (if any), and estimated user count.
2. Submit initial **6-hour report to CERT-In** (`incident@cert-in.org.in`) including:
   - Entity name (`legalEntityName`), contact phone/email
   - Incident timestamp (UTC & IST), affected app ID (`com.vasuar.quotesnap`)
   - Nature of incident, immediate containment steps taken

### Phase 3 — Remediate & Notify Regulators / Users (6–72 hours)
1. Ship patched web build and emergency Android update (increment `versionCode`).
2. Submit **72-hour notification** to the **Data Protection Board of India** and applicable EU Supervisory Authority if personal data exposure occurred.
3. Post a plain-language notice in-app / on `publicBaseUrl/privacy-policy` and email affected reporters/users using the template below.
4. Verify no raw PII, secrets, or tokens remain in logs (`src/compliance/piiMask.ts`).

### Phase 4 — Post-Incident Review (Within 7 days)
1. Complete root-cause analysis and update dependency lockfiles / `npm audit` checks.
2. Rotate all signing/API keys not yet rotated and document preventive controls.

---

## 3. User Notification Email Template

```text
Subject: Important Security Notice regarding QuoteSnap ([VERSION])

Hello,

We are writing to inform you of a security incident affecting QuoteSnap ([VERSION])
detected on [DATE] at [TIME UTC].

What happened:
[Brief, plain-language factual summary.]

What data was affected:
[Be exact: e.g., QuoteSnap stores your quotes, photos, and signatures locally on your
device with no developer servers. Specify whether any email, web asset, or SDK data
was actually impacted.]

What we have done:
- Contained the issue on [DATE/TIME] and rolled back/released patched version [NEW_VERSION].
- Rotated affected credentials and notified relevant authorities (CERT-In / DPB / DPA as required).

What you should do:
- Update QuoteSnap to version [NEW_VERSION] immediately.
- [Any extra step, e.g., review recent backups or avoid opening untrusted links.]

Questions or complaints:
Contact our Grievance Officer, [grievanceOfficerName], at [grievanceOfficerEmail].
```
