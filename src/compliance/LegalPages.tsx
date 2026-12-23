import { useState } from 'react'
import { ArrowLeft, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react'
import {
  COMPLIANCE_CONFIG,
  LEGAL_ROUTES,
  type LegalRoutePath,
} from './compliance.config.ts'
import { sanitizeForLog } from './piiMask.ts'

const GRIEVANCE_STORAGE_KEY = 'quotesnap_grievance_tickets_v1'

interface GrievanceTicket {
  ticketId: string
  category: string
  submittedAt: string
  name: string
  emailMasked: string
  summary: string
}

function loadTickets(): GrievanceTicket[] {
  try {
    const raw = localStorage.getItem(GRIEVANCE_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as GrievanceTicket[]) : []
  } catch {
    return []
  }
}

function saveTicket(ticket: GrievanceTicket): GrievanceTicket[] {
  const next = [ticket, ...loadTickets()].slice(0, 20)
  try {
    localStorage.setItem(GRIEVANCE_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage restriction
  }
  return next
}

interface LegalPageViewProps {
  path: LegalRoutePath
  onBack: () => void
  onNavigate: (path: LegalRoutePath) => void
  onOpenConsentSettings: () => void
}

export function LegalPageView({
  path,
  onBack,
  onNavigate,
  onOpenConsentSettings,
}: LegalPageViewProps) {
  const cfg = COMPLIANCE_CONFIG
  const currentTitle =
    LEGAL_ROUTES.find((r) => r.path === path)?.label ?? 'Legal & Privacy'

  // Grievance form state
  const [gName, setGName] = useState('')
  const [gEmail, setGEmail] = useState('')
  const [gCategory, setGCategory] = useState('DPDP Privacy Request')
  const [gMessage, setGMessage] = useState('')
  const [createdTicket, setCreatedTicket] = useState<GrievanceTicket | null>(null)
  const [tickets, setTickets] = useState<GrievanceTicket[]>(() => loadTickets())

  const handleSubmitGrievance = (e: React.FormEvent) => {
    e.preventDefault()
    if (!gName.trim() || !gEmail.trim() || !gMessage.trim()) return

    const year = new Date().getFullYear()
    const rand = String(Math.floor(1000 + Math.random() * 9000))
    const sanitized = sanitizeForLog({ email: gEmail })
    const ticket: GrievanceTicket = {
      ticketId: `GRV-${year}-${rand}`,
      category: gCategory,
      submittedAt: new Date().toISOString(),
      name: gName.trim(),
      emailMasked: String(sanitized.email ?? '***'),
      summary: gMessage.trim().slice(0, 240),
    }
    const updated = saveTicket(ticket)
    setTickets(updated)
    setCreatedTicket(ticket)
    setGName('')
    setGEmail('')
    setGMessage('')
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3.5 text-white">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to QuoteSnap"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-black">{currentTitle}</h1>
            <p className="truncate text-[11px] text-slate-300">
              {cfg.appName} • Policy v{cfg.policyVersion} • Effective {cfg.effectiveDate}
            </p>
          </div>
        </div>
        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
      </header>

      <main className="flex-1 space-y-6 px-5 py-6 text-sm leading-relaxed">
        {/* Route quick-switcher */}
        <nav
          aria-label="Legal documentation sections"
          className="flex flex-wrap gap-2"
        >
          {LEGAL_ROUTES.map((route) => {
            const active = route.path === path
            return (
              <button
                key={route.path}
                type="button"
                onClick={() => onNavigate(route.path)}
                className={`min-h-9 rounded-lg border px-3 text-xs font-bold transition-colors ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {route.label}
              </button>
            )
          })}
        </nav>

        {/* ===================== PRIVACY POLICY ===================== */}
        {path === '/privacy-policy' && (
          <article className="space-y-5">
            <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
              <p className="font-black">Offline-First Summary</p>
              <p className="mt-1">
                {cfg.appName}, offered by <strong>{cfg.legalEntityName}</strong> (
                {cfg.registeredLocation}), has no user accounts, no cloud database, and no
                developer-operated servers. All quotes, invoices, client info, photos,
                signatures, rate books, and company logos are stored strictly on your device.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">1. Scope &amp; Applicable Laws</h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                This notice aligns with the India Digital Personal Data Protection (DPDP)
                Act 2023 &amp; DPDP Rules 2025, EU GDPR &amp; ePrivacy Directive, US
                CCPA/CPRA (including Global Privacy Control signals), and Google Play
                Developer Policies.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">2. Data Categories &amp; Storage Inventory</h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                    <tr>
                      <th className="p-2.5 font-extrabold">Store / SDK</th>
                      <th className="p-2.5 font-extrabold">Category</th>
                      <th className="p-2.5 font-extrabold">Purpose</th>
                      <th className="p-2.5 font-extrabold">Retention</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {cfg.cookiesAndStorage.map((entry) => (
                      <tr key={entry.key}>
                        <td className="p-2.5 font-bold">{entry.key}</td>
                        <td className="p-2.5">{entry.category}</td>
                        <td className="p-2.5">{entry.purpose}</td>
                        <td className="p-2.5">{entry.retention}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">3. Android Permissions</h2>
              <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
                {cfg.androidPermissions.map((p) => (
                  <li key={p.name}>
                    <strong>{p.name}:</strong> {p.purpose}
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">
                4. Advertising &amp; Subscriptions
              </h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                On the Free tier of the Android app, Google AdMob may process limited
                device/advertising identifiers after affirmative opt-in consent. When
                personalized ad consent is declined or Global Privacy Control (GPC) is
                detected, personalized ads are disabled (Non-Personalized Ads only when
                contextual ads are permitted). Pro subscribers see zero ads and AdMob is
                disabled. Subscriptions and one-time unlocks use official store billing
                (Google Play Billing in production); QuoteSnap never collects or stores raw
                card numbers or CVV.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">5. Children&apos;s Privacy</h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {cfg.appName} is a commercial field-quoting utility intended for adult
                contractors and businesses. We do not knowingly collect personal data from
                children under 13 (COPPA), under 16 (GDPR), or under 18 (India DPDP Act).
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-black">6. Your Rights &amp; Controls</h2>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Because your business data resides locally on your device, you can export
                it anytime via <strong>Profile → Export JSON</strong>, edit records in-app,
                withdraw consent anytime, or erase everything permanently via{' '}
                <strong>Profile → Delete All Local Data</strong>. You also have the right
                to complain to the <strong>Data Protection Board of India</strong> (under
                DPDP Act 2023) or your local supervisory authority (GDPR/CCPA).
              </p>
              <button
                type="button"
                onClick={onOpenConsentSettings}
                className="mt-1 min-h-10 rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white dark:bg-emerald-600"
              >
                Open Privacy &amp; Consent Settings
              </button>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-sm font-black">7. Grievance Officer &amp; Contact</h2>
              <p className="mt-1">
                <strong>Name:</strong> {cfg.grievanceOfficerName}
              </p>
              <p>
                <strong>Email:</strong> {cfg.grievanceOfficerEmail}
              </p>
              <p>
                <strong>Support:</strong> {cfg.supportEmail}
              </p>
              <p>
                <strong>Location:</strong> {cfg.registeredLocation}
              </p>
              <p className="mt-2 text-slate-500">
                Public Policy URL: {cfg.publicBaseUrl}/privacy-policy
              </p>
            </section>
          </article>
        )}

        {/* ===================== TERMS OF SERVICE ===================== */}
        {path === '/terms' && (
          <article className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                1. Acceptance &amp; Service Description
              </h2>
              <p>
                By using {cfg.appName} (provided by <strong>{cfg.legalEntityName}</strong>),
                you agree to these Terms. {cfg.appName} is an offline-first quoting, rate
                book, and PDF invoice utility. You remain responsible for verifying tax
                rates, pricing accuracy, legal disclosures, and backups of local device data.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                2. Acceptable Use
              </h2>
              <p>
                You may not reverse engineer, tamper with licensing checks, distribute
                malicious files, or use {cfg.appName} to generate fraudulent invoices or
                violate applicable tax, consumer, or data protection laws.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                3. Subscriptions &amp; Billing
              </h2>
              <p>
                Pro subscriptions (Monthly, Yearly) and Lifetime Unlock are governed by
                Google Play Billing terms on Android. Prices are displayed upfront with no
                hidden fees or fake countdown urgency. Subscriptions may be managed or
                cancelled anytime via Google Play Store Subscriptions.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                4. Intellectual Property &amp; DMCA Takedown
              </h2>
              <p>
                All app code, branding, and UI assets remain owned by{' '}
                <strong>{cfg.legalEntityName}</strong>. You retain full ownership of the
                quotes, logos, and photos you store locally. Send copyright or DMCA
                notices to <strong>{cfg.supportEmail}</strong> with proof of ownership and
                specific material identification.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                5. Limitation of Liability &amp; Governing Law
              </h2>
              <p>
                {cfg.appName} is provided &quot;as is&quot; to the fullest extent permitted
                by law. {cfg.legalEntityName} is not liable for lost local data due to
                device damage, unbacked-up resets, or quoting errors. These Terms are
                governed by the laws of India, subject to mandatory consumer protections in
                your jurisdiction.
              </p>
            </section>
          </article>
        )}

        {/* ===================== COOKIES & STORAGE ===================== */}
        {path === '/cookies' && (
          <article className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <p>
              {cfg.appName} sets <strong>{cfg.firstPartyCookiesCount} first-party HTTP cookies</strong>.
              Below is the exact list of local storage databases, keys, and third-party
              SDKs detected in this build:
            </p>
            <div className="space-y-2.5">
              {cfg.cookiesAndStorage.map((entry) => (
                <div
                  key={entry.key}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-slate-900 dark:text-white">
                      {entry.key}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold dark:bg-slate-800">
                      {entry.mechanism} • {entry.category}
                    </span>
                  </div>
                  <p className="mt-1">{entry.purpose}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Retention: {entry.retention}
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenConsentSettings}
              className="min-h-11 rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white dark:bg-emerald-600"
            >
              Manage Consent Choices
            </button>
          </article>
        )}

        {/* ===================== GRIEVANCE REDRESSAL ===================== */}
        {path === '/grievance' && (
          <article className="space-y-5 text-xs">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Grievance Officer (India DPDP Act 2023 &amp; Consumer Rules)
              </h2>
              <div className="mt-2 space-y-1 text-slate-700 dark:text-slate-300">
                <p>
                  <strong>Officer:</strong> {cfg.grievanceOfficerName}
                </p>
                <p>
                  <strong>Email:</strong> {cfg.grievanceOfficerEmail}
                </p>
                <p>
                  <strong>Entity:</strong> {cfg.legalEntityName} ({cfg.registeredLocation})
                </p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="font-black text-emerald-700 dark:text-emerald-400">48 hrs</p>
                  <p className="text-slate-600 dark:text-slate-300">Acknowledgment</p>
                </div>
                <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="font-black text-emerald-700 dark:text-emerald-400">30 days</p>
                  <p className="text-slate-600 dark:text-slate-300">Consumer Rules</p>
                </div>
                <div className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="font-black text-emerald-700 dark:text-emerald-400">90 days</p>
                  <p className="text-slate-600 dark:text-slate-300">DPDP Maximum</p>
                </div>
              </div>
            </section>

            <form
              onSubmit={handleSubmitGrievance}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
            >
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Log a Grievance / Privacy Receipt
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Offline-first notice: Because {cfg.appName} has no backend server, this
                form creates a timestamped local Ticket ID receipt. Email your Ticket ID to{' '}
                <strong>{cfg.grievanceOfficerEmail}</strong> for formal submission.
              </p>

              <label className="block">
                <span className="mb-1 block font-bold">Full Name</span>
                <input
                  type="text"
                  required
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-bold">Email Address</span>
                <input
                  type="email"
                  required
                  value={gEmail}
                  onChange={(e) => setGEmail(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                />
              </label>

              <label className="block">
                <span className="mb-1 block font-bold">Category</span>
                <select
                  value={gCategory}
                  onChange={(e) => setGCategory(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 dark:border-slate-700 dark:bg-slate-800"
                >
                  <option>DPDP Privacy Request</option>
                  <option>Advertising / Consent Issue</option>
                  <option>Billing / Subscription Dispute</option>
                  <option>Consumer Protection Complaint</option>
                  <option>Security / Vulnerability Report</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block font-bold">Description</span>
                <textarea
                  rows={3}
                  required
                  value={gMessage}
                  onChange={(e) => setGMessage(e.target.value)}
                  placeholder="Describe your request or issue (do not include passwords or card numbers)…"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
                />
              </label>

              <button
                type="submit"
                className="min-h-12 w-full rounded-xl bg-emerald-600 font-extrabold text-white active:scale-[0.98]"
              >
                Generate Grievance Ticket ID
              </button>
            </form>

            {createdTicket && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400 bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-black">Ticket Created: {createdTicket.ticketId}</p>
                  <p className="mt-0.5">
                    Saved locally at {new Date(createdTicket.submittedAt).toLocaleString()}.
                    Please email this Ticket ID to{' '}
                    <strong>{cfg.grievanceOfficerEmail}</strong>.
                  </p>
                </div>
              </div>
            )}

            {tickets.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Recent Local Receipts ({tickets.length})
                </h3>
                {tickets.map((t) => (
                  <div
                    key={t.ticketId}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <div className="flex justify-between font-bold">
                      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                        {t.ticketId}
                      </span>
                      <span className="text-slate-500">
                        {new Date(t.submittedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-0.5 font-semibold">{t.category}</p>
                    <p className="text-[11px] text-slate-500">{t.emailMasked}</p>
                  </div>
                ))}
              </section>
            )}
          </article>
        )}

        {/* ===================== ACCESSIBILITY ===================== */}
        {path === '/accessibility' && (
          <article className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Accessibility Statement (WCAG 2.1 AA / ADA / EU EAA)
              </h2>
              <p>
                {cfg.appName} is designed to meet WCAG 2.1 Level AA principles with high
                contrast industrial palettes (minimum 4.5:1 text contrast in Light and Dark
                modes), large ≥44–48px touch targets, semantic landmarks (`header`, `main`,
                `nav`, `footer`), labeled form controls, `aria-label` attributes on icon-only
                controls, `alt` text on images, and visible keyboard focus outlines.
              </p>
            </section>
            <section className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Known Limitations &amp; Feedback
              </h2>
              <p>
                The HTML5 Canvas e-signature pad uses pointer/touch drawing; users who
                cannot draw a signature can enter their printed name and approve via email
                or SMS summary. Report accessibility barriers to{' '}
                <strong>{cfg.accessibilityEmail}</strong>.
              </p>
            </section>
          </article>
        )}

        {/* ===================== OPEN-SOURCE LICENSES ===================== */}
        {path === '/licenses' && (
          <article className="space-y-3 text-xs">
            <p className="text-slate-700 dark:text-slate-300">
              {cfg.appName} builds upon the following open-source packages (extracted from{' '}
              <code>package.json</code> / <code>node_modules</code>):
            </p>
            <div className="space-y-2">
              {cfg.openSourceLicenses.map((pkg) => (
                <div
                  key={pkg.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900 dark:text-white">
                      {pkg.name}{' '}
                      <span className="font-normal text-slate-500">v{pkg.version}</span>
                    </p>
                    {pkg.repository && (
                      <a
                        href={pkg.repository}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-emerald-700 underline dark:text-emerald-400"
                      >
                        Source
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    {pkg.license}
                  </span>
                </div>
              ))}
            </div>
          </article>
        )}
      </main>

      <footer className="safe-bottom border-t border-slate-200 bg-white px-5 py-4 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        {cfg.legalEntityName} • {cfg.appName} ({cfg.appId})
      </footer>
    </div>
  )
}
