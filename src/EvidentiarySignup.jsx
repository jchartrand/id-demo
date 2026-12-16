import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { formatOrcid, orcidChecksumOk, saveAccount } from './account.js'

// Account registration for Evidentiary. Every check here is simulated for the demo:
// codes are shown in on-page notifications, and nothing is sent or stored outside this browser.

const STEPS = [
  { id: 'account', label: 'Create account', blurb: 'Name, email and password' },
  { id: 'contact', label: 'Phone & recovery', blurb: 'Mobile number and second email' },
  { id: 'mfa', label: 'Two-factor authentication', blurb: 'Authenticator app or passkey' },
  { id: 'orcid', label: 'ORCID iD', blurb: 'Your scholarly identity' },
  { id: 'liveness', label: 'Liveness check', blurb: 'Prove you are a real person' },
  { id: 'document', label: 'Identity document', blurb: 'Government-issued photo ID' },
  { id: 'review', label: 'Review & finish', blurb: 'Your assurance level' },
]

const EMAIL_RE = /^\S+@\S+\.\S+$/
const COUNTRIES = [
  { id: 'CA', flag: '🇨🇦', dial: '+1' },
  { id: 'US', flag: '🇺🇸', dial: '+1' },
  { id: 'GB', flag: '🇬🇧', dial: '+44' },
  { id: 'FR', flag: '🇫🇷', dial: '+33' },
  { id: 'AU', flag: '🇦🇺', dial: '+61' },
]
const dialFor = (id) => COUNTRIES.find((c) => c.id === id)?.dial ?? ''
const randomCode = () => String(Math.floor(100000 + Math.random() * 900000))

// The simulated email/SMS notification is shown beside the code field it belongs to.
const ToastContext = createContext({ toast: null, closeToast: () => {} })

// Browsers offer to generate a password only for type="password" fields. To keep Safari's
// "Use Strong Password" (which crashes Safari 27 on some forms) out of the way, the field is a
// text input masked with CSS, and the page makes its own offer instead.
const CAN_MASK = typeof CSS !== 'undefined' && CSS.supports?.('-webkit-text-security', 'disc')
function strongPassword() {
  const lower = 'abcdefghijkmnopqrstuvwxyz', upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits = '23456789'
  const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const pick = (set) => set[rand(set.length)]
  const chars = Array.from({ length: 18 }, () => pick(lower))
  chars[rand(18)] = pick(upper)
  let i; do { i = rand(18) } while (/[A-Z]/.test(chars[i])); chars[i] = pick(digits)
  const groups = [chars.slice(0, 6), chars.slice(6, 12), chars.slice(12)].map((g) => g.join(''))
  return groups.join('-')
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Simple behavioural signals, the kind of passive data bot-detection services weigh.
const signals = { pointer: 0, keys: 0, start: Date.now() }
if (typeof window !== 'undefined') {
  window.addEventListener('pointermove', () => signals.pointer++, { passive: true })
  window.addEventListener('keydown', () => signals.keys++, { passive: true })
}

export default function EvidentiarySignup() {
  const [step, setStep] = useState(0)
  const [maxStep, setMaxStep] = useState(0)
  const [data, setData] = useState({
    givenName: '', familyName: '', email: '', password: '', humanChecked: false,
    agree: false, emailVerified: false,
    country: 'CA', phone: '', phoneVerified: false, email2: '', email2Verified: false,
    mfaMethod: 'app', mfaDone: false, recoverySaved: false,
    orcid: '', orcidConnected: false, affiliation: '',
    livenessDone: false, livenessScore: null,
    docType: '', docFront: null, docBack: null, docVerified: false, faceMatch: null,
  })
  const [toast, setToast] = useState(null)
  const [created, setCreated] = useState(false)

  const update = useCallback((patch) => setData((d) => ({ ...d, ...patch })), [])
  const closeToast = useCallback(() => setToast(null), [])

  function sendCode(channel, to) {
    const code = randomCode()
    setToast({ channel, to, code, id: Date.now() })
    return code
  }

  function next() {
    setToast(null)
    const n = step + 1
    setStep(n)
    setMaxStep((m) => Math.max(m, n))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function back() {
    setToast(null)
    setStep((s) => s - 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function finish() {
    saveAccount({
      givenName: data.givenName.trim(),
      familyName: data.familyName.trim(),
      email: data.email.trim(),
      email2: data.email2.trim() || null,
      phone: `${dialFor(data.country)} ${data.phone}`,
      orcid: data.orcid,
      affiliation: data.affiliation.trim(),
      mfa: data.mfaMethod,
      createdAt: new Date().toISOString(),
    })
    setCreated(true)
    window.scrollTo({ top: 0 })
  }

  const props = { data, update, sendCode, next, back }
  const current = STEPS[step].id

  return (
    <ToastContext.Provider value={{ toast, closeToast }}>
    <div className="su-page">
      <header className="su-header">
        <div className="su-header-inner">
          <Logo />
          <span className="su-header-note">Create your account</span>
        </div>
      </header>

      {created ? (
        <Created email={data.email} />
      ) : (
        <div className="su-layout">
          <aside className="su-steps" aria-label="Registration steps">
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.id} className={`${i === step ? 'current' : ''} ${i < maxStep || (i < step) ? 'done' : ''}`}>
                  <button type="button" disabled={i > maxStep} onClick={() => setStep(i)}>
                    <span className="su-step-dot">{i < maxStep && i !== step ? '✓' : i + 1}</span>
                    <span>
                      <span className="su-step-label">{s.label}</span>
                      <span className="su-step-blurb">{s.blurb}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="su-privacy">
              <strong>Demo only.</strong> Codes appear as on-screen notifications. Nothing you enter is
              sent anywhere; the camera image never leaves this page.
            </p>
          </aside>

          <main className="su-card">
            <div className="su-progress" aria-hidden="true">
              <div style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
            </div>
            <p className="su-step-count">Step {step + 1} of {STEPS.length}</p>
            {current === 'account' && <AccountStep {...props} />}
            {current === 'contact' && <ContactStep {...props} />}
            {current === 'mfa' && <MfaStep {...props} />}
            {current === 'orcid' && <OrcidStep {...props} />}
            {current === 'liveness' && <LivenessStep {...props} />}
            {current === 'document' && <DocumentStep {...props} />}
            {current === 'review' && <ReviewStep {...props} onFinish={finish} />}
          </main>
        </div>
      )}

    </div>
    </ToastContext.Provider>
  )
}

/* ---------- Step 1: account ---------- */

function AccountStep({ data, update, sendCode, next }) {
  const [phase, setPhase] = useState(data.emailVerified ? 'done' : 'form')
  const [code, setCode] = useState(null)
  const strength = passwordStrength(data.password)
  const ready =
    data.givenName.trim() && data.familyName.trim() && EMAIL_RE.test(data.email) &&
    strength.score >= 3 && data.humanChecked && data.agree

  if (phase === 'verify') {
    return (
      <>
        <h1>Verify your email</h1>
        <p className="su-lead">
          We sent a 6-digit code to <strong>{data.email}</strong>. Enter it below to confirm the address
          belongs to you.
        </p>
        <CodeEntry
          expected={code}
          onResend={() => setCode(sendCode('email', data.email))}
          onVerified={() => { update({ emailVerified: true }); next() }}
        />
        <div className="su-actions">
          <button type="button" className="su-btn su-btn-secondary" onClick={() => setPhase('form')}>Back</button>
        </div>
      </>
    )
  }

  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      if (!ready) return
      if (data.emailVerified) return next()
      setCode(sendCode('email', data.email))
      setPhase('verify')
    }} noValidate id="signup" name="signup" method="post" action="#">
      <h1>Welcome to Evidentiary.</h1>
      <p className="su-lead">
        Evidentiary lets you prove who you are once, then share verified details, such as your name,
        affiliation and ORCID iD, with the journals and services you choose. Setting up an account takes
        about five minutes, and you'll need your phone and a photo ID.
      </p>

      <div className="su-grid-2">
        <TextField label="Given name" id="given-name" name="given-name" autoComplete="given-name"
          value={data.givenName} onChange={(v) => update({ givenName: v })} autoFocus />
        <TextField label="Family name" id="family-name" name="family-name" autoComplete="family-name"
          value={data.familyName} onChange={(v) => update({ familyName: v })} />
      </div>
      <TextField label="Email" type="email" id="email" name="email" autoComplete="email"
        value={data.email} hint="This will be your username."
        onChange={(v) => update({ email: v, emailVerified: false })} />
      <PasswordField value={data.password} onChange={(v) => update({ password: v })} />
      {data.password && (
        <div className={`su-strength s${strength.score}`}>
          <div className="su-strength-bar"><span /><span /><span /><span /></div>
          <span>{strength.label}</span>
        </div>
      )}
      <p className="su-hint">Use at least 12 characters with a mix of letters, numbers and symbols.</p>

      <HumanCheck checked={data.humanChecked} onChecked={() => update({ humanChecked: true })} />

      <label className="su-check">
        <input type="checkbox" checked={data.agree} onChange={(e) => update({ agree: e.target.checked })} />
        <span>I agree to the Evidentiary terms of service and privacy notice.</span>
      </label>

      <div className="su-actions">
        <span />
        <button type="submit" className="su-btn su-btn-primary" disabled={!ready}>
          {data.emailVerified ? 'Continue' : 'Verify email'}
        </button>
      </div>
    </form>
  )
}

function PasswordField({ value, onChange }) {
  const [show, setShow] = useState(false)
  const [offer, setOffer] = useState(null) // the suggested password while the prompt is open
  const [declined, setDeclined] = useState(false)
  const [supplied, setSupplied] = useState(false)
  const masked = !show

  function maybeOffer() {
    if (!value && !declined) setOffer((o) => o ?? strongPassword())
  }
  function accept() {
    onChange(offer)
    setSupplied(true)
    setOffer(null)
  }
  function decline() {
    setDeclined(true)
    setOffer(null)
  }

  return (
    <div className="su-field su-pw-field">
      <label className="su-label" htmlFor="account-secret">Password</label>
      <span className="su-password">
        <input
          className={`su-input ${masked && CAN_MASK ? 'su-masked' : ''}`}
          id="account-secret"
          name="account-secret"
          type={masked && !CAN_MASK ? 'password' : 'text'}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
          aria-describedby={offer ? 'pw-offer' : undefined}
          value={value}
          onFocus={maybeOffer}
          onBlur={() => setOffer(null)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOffer(null) }}
          onChange={(e) => { onChange(e.target.value); setOffer(null); setSupplied(false) }}
        />
        <button type="button" className="su-show" onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
          {show ? 'Hide' : 'Show'}
        </button>
      </span>
      {offer && (
        // onMouseDown keeps focus in the field, so the blur handler doesn't close the prompt first.
        <div className="su-pw-offer" id="pw-offer" role="group" aria-label="Suggested password"
          onMouseDown={(e) => e.preventDefault()}>
          <div className="su-pw-offer-head">🔑 Use supplied strong password?</div>
          <code className="su-pw-offer-value">{offer}</code>
          <div className="su-pw-offer-actions">
            <button type="button" className="su-btn su-btn-primary su-btn-sm" onClick={accept}>
              Use strong password
            </button>
            <button type="button" className="su-btn su-btn-secondary su-btn-sm" onClick={decline}>
              Choose my own
            </button>
          </div>
        </div>
      )}
      {supplied && value && (
        <p className="su-hint su-pw-supplied">
          ✓ Strong password added. Select <strong>Show</strong> to see it, and keep a copy somewhere safe.
        </p>
      )}
    </div>
  )
}

function passwordStrength(pw) {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++
  return { score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score] }
}

function HumanCheck({ checked, onChecked }) {
  const [state, setState] = useState(checked ? 'done' : 'idle')
  async function run() {
    if (state !== 'idle') return
    setState('checking')
    await sleep(1600)
    setState('done')
    onChecked()
  }
  return (
    <div className={`su-human ${state}`}>
      <button type="button" className="su-human-box" onClick={run} aria-pressed={state === 'done'}
        aria-label="Confirm you are human">
        {state === 'checking' ? <span className="su-mini-spin" /> : state === 'done' ? '✓' : ''}
      </button>
      <div className="su-human-text">
        <strong>{state === 'done' ? 'Verified human' : state === 'checking' ? 'Checking…' : "Confirm you're human"}</strong>
        <span>
          {state === 'checking'
            ? 'Analysing browser integrity and interaction signals'
            : 'No puzzles: we check device and interaction signals in the background.'}
        </span>
      </div>
      <span className="su-human-brand">Evidentiary<br />Shield</span>
    </div>
  )
}

/* ---------- Step 2: phone & recovery email ---------- */

function ContactStep({ data, update, sendCode, next, back }) {
  const phoneDigits = data.phone.replace(/\D/g, '')
  const fullPhone = `${dialFor(data.country)} ${data.phone}`
  const email2Valid = EMAIL_RE.test(data.email2) && data.email2.trim().toLowerCase() !== data.email.trim().toLowerCase()
  const ready = data.phoneVerified && (data.email2.trim() === '' || data.email2Verified)
  return (
    <>
      <h1>Phone & recovery email</h1>
      <p className="su-lead">
        A verified mobile number shows a real person is behind this account and lets us reach you if
        something looks wrong. A second email helps you recover the account if you lose access.
      </p>

      <fieldset className="su-fieldset">
        <legend>Mobile phone <span className="su-req">required</span></legend>
        <VerifyTarget
          verified={data.phoneVerified}
          verifiedText={`${fullPhone} verified`}
          canSend={phoneDigits.length >= 10}
          onSend={() => sendCode('sms', fullPhone)}
          onVerified={() => update({ phoneVerified: true })}
          onChangeTarget={() => update({ phoneVerified: false })}
          sendLabel="Text me a code"
        >
          <div className="su-phone">
            <select value={data.country} onChange={(e) => update({ country: e.target.value, phoneVerified: false })}
              aria-label="Country code">
              {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c.flag} {c.dial}</option>)}
            </select>
            <input type="tel" autoComplete="tel-national" placeholder="613 555 0142" value={data.phone}
              aria-label="Mobile number" onChange={(e) => update({ phone: e.target.value })} />
          </div>
        </VerifyTarget>
      </fieldset>

      <fieldset className="su-fieldset">
        <legend>Second email <span className="su-opt">optional, recommended</span></legend>
        <VerifyTarget
          verified={data.email2Verified}
          verifiedText={`${data.email2} verified`}
          canSend={email2Valid}
          onSend={() => sendCode('email', data.email2)}
          onVerified={() => update({ email2Verified: true })}
          onChangeTarget={() => update({ email2Verified: false })}
          sendLabel="Send code"
        >
          <input type="email" className="su-input" placeholder="e.g. a personal address" value={data.email2}
            aria-label="Second email" onChange={(e) => update({ email2: e.target.value })} />
          {data.email2 && data.email2.trim().toLowerCase() === data.email.trim().toLowerCase() && (
            <span className="su-error">Use a different address from your primary email.</span>
          )}
        </VerifyTarget>
      </fieldset>

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={back}>Back</button>
        <button type="button" className="su-btn su-btn-primary" disabled={!ready} onClick={next}>Continue</button>
      </div>
    </>
  )
}

function VerifyTarget({ verified, verifiedText, canSend, onSend, onVerified, onChangeTarget, sendLabel, children }) {
  const [code, setCode] = useState(null)
  if (verified) {
    return (
      <div className="su-verified-row">
        <span className="su-ok-dot">✓</span> {verifiedText}
        <button type="button" className="su-link" onClick={() => { setCode(null); onChangeTarget() }}>Change</button>
      </div>
    )
  }
  return (
    <>
      <div className="su-send-row">
        <div className="su-send-input">{children}</div>
        <button type="button" className="su-btn su-btn-secondary" disabled={!canSend}
          onClick={() => setCode(onSend())}>
          {code ? 'Resend' : sendLabel}
        </button>
      </div>
      {code && <CodeEntry expected={code} compact onVerified={onVerified} />}
    </>
  )
}

function CodeEntry({ expected, onVerified, onResend, compact }) {
  const { toast, closeToast } = useContext(ToastContext)
  const shown = toast && toast.code === expected ? toast : null
  const boxRef = useRef(null)
  useEffect(() => {
    if (shown) boxRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [shown?.id])
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const verifyRef = useRef(null)
  const [filled, setFilled] = useState(0)
  // After "Fill in code", move focus to Verify once it is enabled, so Enter submits.
  useEffect(() => { if (filled) verifyRef.current?.focus() }, [filled])
  async function verify(e) {
    e?.preventDefault()
    setBusy(true)
    await sleep(500)
    setBusy(false)
    if (value === expected) onVerified()
    else setError("That code isn't right. Check the notification and try again.")
  }
  return (
    <div className="su-code-box" ref={boxRef}>
    {shown && <Toast key={shown.id} toast={shown} onClose={closeToast}
      onUse={() => { setValue(shown.code); setError(null); setFilled((n) => n + 1) }} />}
    <div className={`su-code ${compact ? 'compact' : ''}`}>
      <input
        className="su-code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="••••••"
        aria-label="6-digit code"
        value={value}
        autoFocus
        onChange={(e) => { setValue(e.target.value.replace(/\D/g, '')); setError(null) }}
        onKeyDown={(e) => { if (e.key === 'Enter' && value.length === 6) verify(e) }}
      />
      <button type="button" ref={verifyRef} className="su-btn su-btn-primary" disabled={value.length !== 6 || busy} onClick={verify}>
        {busy ? 'Checking…' : 'Verify'}
      </button>
      {onResend && <button type="button" className="su-link" onClick={onResend}>Resend code</button>}
      {error && <span className="su-error su-code-error">{error}</span>}
    </div>
    </div>
  )
}

/* ---------- Step 3: two-factor ---------- */

const RECOVERY_CODES = Array.from({ length: 8 }, () =>
  Math.random().toString(36).slice(2, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase())

function MfaStep({ data, update, next, back }) {
  const [passkeyState, setPasskeyState] = useState(data.mfaDone && data.mfaMethod === 'passkey' ? 'done' : 'idle')
  const [totp, setTotp] = useState('')

  async function createPasskey() {
    setPasskeyState('waiting')
    await sleep(1800)
    setPasskeyState('done')
    update({ mfaDone: true })
  }

  function downloadCodes() {
    const blob = new Blob(
      [`Evidentiary recovery codes for ${data.email}\n\n${RECOVERY_CODES.join('\n')}\n\nEach code can be used once.\n`],
      { type: 'text/plain' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'evidentiary-recovery-codes.txt'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <>
      <h1>Two-factor authentication</h1>
      <p className="su-lead">
        A second factor means a stolen password alone can't open your account. Choose how you'd like to
        confirm it's you when you sign in.
      </p>

      <div className="su-choice-grid" role="radiogroup">
        {[
          { id: 'app', title: 'Authenticator app', text: 'Use a 6-digit code from an app such as 1Password, Authy or Google Authenticator.', tag: 'Recommended' },
          { id: 'passkey', title: 'Passkey', text: "Use your device's fingerprint, face or screen lock. Phishing-resistant." },
        ].map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={data.mfaMethod === o.id}
            className={`su-choice ${data.mfaMethod === o.id ? 'selected' : ''}`}
            onClick={() => { update({ mfaMethod: o.id, mfaDone: false }); setPasskeyState('idle'); setTotp('') }}>
            <span className="su-choice-title">{o.title}{o.tag && <span className="su-tag">{o.tag}</span>}</span>
            <span className="su-choice-text">{o.text}</span>
          </button>
        ))}
      </div>

      {data.mfaMethod === 'app' ? (
        <div className="su-panel">
          {data.mfaDone ? (
            <div className="su-verified-row"><span className="su-ok-dot">✓</span> Authenticator app connected</div>
          ) : (
            <div className="su-totp">
              <FakeQr />
              <div>
                <ol className="su-totp-steps">
                  <li>Open your authenticator app and add a new account.</li>
                  <li>Scan the QR code, or enter this key: <code>JBSW Y3DP EHPK 3PXP</code></li>
                  <li>Enter the 6-digit code the app shows.</li>
                </ol>
                <div className="su-code compact">
                  <input className="su-code-input" inputMode="numeric" maxLength={6} placeholder="••••••"
                    aria-label="Authenticator code" value={totp}
                    onChange={(e) => setTotp(e.target.value.replace(/\D/g, ''))} />
                  <button type="button" className="su-btn su-btn-primary" disabled={totp.length !== 6}
                    onClick={() => update({ mfaDone: true })}>Verify</button>
                </div>
                <p className="su-demo-note">Demo: any 6 digits will work.</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="su-panel">
          {passkeyState === 'done' ? (
            <div className="su-verified-row"><span className="su-ok-dot">✓</span> Passkey created on this device</div>
          ) : passkeyState === 'waiting' ? (
            <div className="su-waiting"><span className="su-mini-spin" /> Follow your device's prompt to create a passkey…</div>
          ) : (
            <button type="button" className="su-btn su-btn-primary" onClick={createPasskey}>Create a passkey</button>
          )}
        </div>
      )}

      {data.mfaDone && (
        <div className="su-panel su-recovery">
          <h2>Save your recovery codes</h2>
          <p>If you lose your second factor, each of these codes lets you sign in once. Keep them somewhere safe.</p>
          <div className="su-codes">{RECOVERY_CODES.map((c) => <code key={c}>{c}</code>)}</div>
          <button type="button" className="su-btn su-btn-secondary" onClick={downloadCodes}>Download codes</button>
          <label className="su-check">
            <input type="checkbox" checked={data.recoverySaved}
              onChange={(e) => update({ recoverySaved: e.target.checked })} />
            <span>I've saved my recovery codes</span>
          </label>
        </div>
      )}

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={back}>Back</button>
        <button type="button" className="su-btn su-btn-primary" disabled={!data.mfaDone || !data.recoverySaved}
          onClick={next}>Continue</button>
      </div>
    </>
  )
}

function FakeQr() {
  const n = 25
  let seed = 7
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  const finder = (x, y) => {
    const inBox = (ox, oy) => {
      const dx = x - ox, dy = y - oy
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null
      return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
    }
    return inBox(0, 0) ?? inBox(n - 7, 0) ?? inBox(0, n - 7)
  }
  const cells = []
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = finder(x, y)
      const near = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)
      const on = f !== null ? f : !near && rand() > 0.5
      if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)
    }
  }
  return (
    <svg className="su-qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="QR code for authenticator app">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      <g fill="#10231e">{cells}</g>
    </svg>
  )
}

/* ---------- Step 4: ORCID ---------- */

function OrcidStep({ data, update, next, back }) {
  const [state, setState] = useState(data.orcidConnected ? 'done' : 'idle')
  const complete = data.orcid.length === 19
  const valid = complete && orcidChecksumOk(data.orcid)

  async function connect() {
    setState('connecting')
    await sleep(1400)
    setState('done')
    update({ orcidConnected: true })
  }

  return (
    <>
      <h1>Link your ORCID iD</h1>
      <p className="su-lead">
        Your ORCID iD is your persistent identifier as a researcher. Linking it lets Evidentiary vouch
        for your scholarly identity when journals ask, so you won't need to type it again.
      </p>

      {state === 'done' ? (
        <div className="su-panel su-orcid-linked">
          <div className="su-verified-row"><span className="su-ok-dot">✓</span> ORCID iD authenticated</div>
          <dl className="su-dl">
            <dt>ORCID iD</dt><dd><code>{data.orcid}</code></dd>
            <dt>Name on record</dt><dd>{data.givenName} {data.familyName} <span className="su-match">matches your account</span></dd>
          </dl>
          <button type="button" className="su-link" onClick={() => { setState('idle'); update({ orcidConnected: false }) }}>
            Use a different iD
          </button>
        </div>
      ) : (
        <div className="su-panel">
          <label className="su-field">
            <span className="su-label">ORCID iD</span>
            <input className="su-input su-mono" placeholder="0000-0000-0000-0000" value={data.orcid} inputMode="text"
              onChange={(e) => update({ orcid: formatOrcid(e.target.value) })} disabled={state === 'connecting'} />
            {complete && !valid ? (
              <span className="su-error">That iD's check digit doesn't match. Please check it for typos.</span>
            ) : (
              <span className="su-hint">16 characters, e.g. 0000-0002-1825-0097. We check the final check digit as you type.</span>
            )}
          </label>
          <button type="button" className="su-btn su-btn-orcid" disabled={!valid || state === 'connecting'} onClick={connect}>
            <OrcidMark /> {state === 'connecting' ? 'Waiting for ORCID authorization…' : 'Authenticate with ORCID'}
          </button>
          <p className="su-hint">
            In a live system you'd sign in to ORCID and approve access, proving the iD is yours. This demo
            simulates that step.
          </p>
        </div>
      )}

      <label className="su-field">
        <span className="su-label">Current affiliation <span className="su-opt">optional</span></span>
        <input className="su-input" placeholder="e.g. University of Ottawa" value={data.affiliation}
          onChange={(e) => update({ affiliation: e.target.value })} />
      </label>

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={back}>Back</button>
        <button type="button" className="su-btn su-btn-primary" disabled={!data.orcidConnected} onClick={next}>Continue</button>
      </div>
    </>
  )
}

function OrcidMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 256 256" aria-hidden="true">
      <circle cx="128" cy="128" r="128" fill="#A6CE39" />
      <g fill="#fff">
        <rect x="70" y="105" width="18" height="96" />
        <circle cx="79" cy="78" r="11" />
        <path d="M108 105h45c38 0 56 27 56 48 0 25-19 48-56 48h-45zm18 80h25c30 0 40-19 40-32 0-17-11-32-40-32h-25z" />
      </g>
    </svg>
  )
}

/* ---------- Step 5: liveness ---------- */

const LIVENESS_PROMPTS = [
  'Centre your face in the oval',
  'Slowly turn your head to the left',
  'Now slowly turn to the right',
  'Blink twice',
  'Smile',
  'Hold still…',
]

function LivenessStep({ data, update, next, back }) {
  const [state, setState] = useState(data.livenessDone ? 'done' : 'intro') // intro | running | done
  const [prompt, setPrompt] = useState(0)
  const [camera, setCamera] = useState(null) // null | 'on' | 'off'
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }
  useEffect(() => stopCamera, [])

  async function start(useCamera) {
    setPrompt(0)
    setState('running')
    if (useCamera) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
        streamRef.current = stream
        setCamera('on')
        requestAnimationFrame(() => { if (videoRef.current) videoRef.current.srcObject = stream })
      } catch {
        setCamera('off')
      }
    } else {
      setCamera('off')
    }
  }

  useEffect(() => {
    if (state !== 'running') return
    if (prompt >= LIVENESS_PROMPTS.length) {
      stopCamera()
      const score = (97 + Math.random() * 2.6).toFixed(1)
      update({ livenessDone: true, livenessScore: score })
      setState('done')
      return
    }
    const t = setTimeout(() => setPrompt((p) => p + 1), prompt === 0 ? 2200 : 1800)
    return () => clearTimeout(t)
  }, [state, prompt, update])

  const progress = Math.min(prompt / LIVENESS_PROMPTS.length, 1)

  return (
    <>
      <h1>Liveness check</h1>
      <p className="su-lead">
        A short video selfie shows you're a real person who is present right now, not a photo, a
        recording or a deepfake. We'll also use it to match your face to your photo ID in the next step.
      </p>

      {state === 'intro' && (
        <div className="su-panel su-liveness-intro">
          <ul className="su-tips">
            <li>Find good, even lighting, and avoid bright light behind you</li>
            <li>Remove sunglasses, hats or masks</li>
            <li>Follow the on-screen prompts. It takes about 15 seconds.</li>
          </ul>
          <div className="su-row">
            <button type="button" className="su-btn su-btn-primary" onClick={() => start(true)}>Start with camera</button>
            <button type="button" className="su-btn su-btn-secondary" onClick={() => start(false)}>Simulate without camera</button>
          </div>
          <p className="su-hint">Demo: your camera image is shown only on this page. Nothing is recorded or uploaded.</p>
        </div>
      )}

      {state === 'running' && (
        <div className="su-liveness">
          <div className="su-oval-wrap">
            {camera === 'on' ? (
              <video ref={videoRef} className="su-video" autoPlay playsInline muted />
            ) : (
              <div className="su-video su-silhouette" aria-hidden="true">
                <svg viewBox="0 0 100 120"><circle cx="50" cy="45" r="22" /><path d="M10 120c4-26 20-38 40-38s36 12 40 38z" /></svg>
              </div>
            )}
            <svg className="su-oval-ring" viewBox="0 0 220 280" aria-hidden="true">
              <ellipse cx="110" cy="140" rx="100" ry="130" className="track" />
              <ellipse cx="110" cy="140" rx="100" ry="130" className="fill"
                style={{ strokeDashoffset: 732 * (1 - progress) }} />
            </svg>
          </div>
          <p className="su-liveness-prompt" role="status" aria-live="polite">
            {LIVENESS_PROMPTS[Math.min(prompt, LIVENESS_PROMPTS.length - 1)]}
          </p>
          {camera === 'off' && <p className="su-hint">Camera not in use: simulating the check.</p>}
        </div>
      )}

      {state === 'done' && (
        <div className="su-panel">
          <div className="su-verified-row"><span className="su-ok-dot">✓</span> Liveness confirmed</div>
          <ul className="su-checklist">
            <li>✓ Real, live person detected (confidence {data.livenessScore}%)</li>
            <li>✓ No signs of a printed photo, screen replay or mask</li>
            <li>✓ No signs of a deepfake or injected video stream</li>
          </ul>
          <button type="button" className="su-link" onClick={() => { update({ livenessDone: false }); setState('intro') }}>
            Redo the check
          </button>
        </div>
      )}

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={() => { stopCamera(); back() }}>Back</button>
        <button type="button" className="su-btn su-btn-primary" disabled={!data.livenessDone} onClick={next}>Continue</button>
      </div>
    </>
  )
}

/* ---------- Step 6: identity document ---------- */

const DOC_TYPES = [
  { id: 'passport', label: 'Passport', sides: ['Photo page'] },
  { id: 'licence', label: "Driver's licence", sides: ['Front', 'Back'] },
  { id: 'idcard', label: 'National or provincial ID card', sides: ['Front', 'Back'] },
]

const DOC_CHECKS = [
  'Detecting document edges and glare',
  'Reading the machine-readable zone and barcode',
  'Checking security features (hologram, microprint, fonts)',
  'Looking for signs of tampering or digital editing',
  'Confirming the document has not expired',
  'Matching the name to your account',
  'Comparing the ID photo to your liveness selfie',
]

function DocumentStep({ data, update, next, back }) {
  const [checking, setChecking] = useState(-1)
  const type = DOC_TYPES.find((d) => d.id === data.docType)
  const sideKeys = ['docFront', 'docBack']
  const haveImages = type && type.sides.every((_, i) => data[sideKeys[i]])

  async function verify() {
    for (let i = 0; i < DOC_CHECKS.length; i++) {
      setChecking(i)
      await sleep(650)
    }
    setChecking(DOC_CHECKS.length)
    update({ docVerified: true, faceMatch: (95 + Math.random() * 4).toFixed(1) })
  }

  return (
    <>
      <h1>Verify a photo ID</h1>
      <p className="su-lead">
        Checking a government-issued photo ID confirms you are who you say you are. We read the document,
        check it's genuine, and match its photo to your liveness selfie.
      </p>

      {data.docVerified ? (
        <div className="su-panel">
          <div className="su-verified-row"><span className="su-ok-dot">✓</span> {type?.label} verified</div>
          <ul className="su-checklist">
            <li>✓ Document is authentic and unexpired</li>
            <li>✓ Name matches: {data.givenName} {data.familyName}</li>
            <li>✓ Face match with liveness selfie: {data.faceMatch}%</li>
          </ul>
          <p className="su-hint">The document images are discarded after verification. Only the result is kept.</p>
        </div>
      ) : checking >= 0 ? (
        <div className="su-panel">
          <ul className="su-progress-list">
            {DOC_CHECKS.map((c, i) => (
              <li key={c} className={i < checking ? 'ok' : i === checking ? 'active' : ''}>
                <span className="su-pl-icon">{i < checking ? '✓' : i === checking ? <span className="su-mini-spin" /> : ''}</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="su-choice-grid three" role="radiogroup" aria-label="Document type">
            {DOC_TYPES.map((d) => (
              <button key={d.id} type="button" role="radio" aria-checked={data.docType === d.id}
                className={`su-choice ${data.docType === d.id ? 'selected' : ''}`}
                onClick={() => update({ docType: d.id, docFront: null, docBack: null })}>
                <span className="su-choice-title">{d.label}</span>
              </button>
            ))}
          </div>

          {type && (
            <div className="su-doc-sides">
              {type.sides.map((side, i) => (
                <DocCapture key={side} side={side} value={data[sideKeys[i]]} name={`${data.givenName} ${data.familyName}`}
                  docLabel={type.label} back={i === 1}
                  onChange={(v) => update({ [sideKeys[i]]: v })} />
              ))}
            </div>
          )}
        </>
      )}

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={back} disabled={checking >= 0 && !data.docVerified}>Back</button>
        {data.docVerified ? (
          <button type="button" className="su-btn su-btn-primary" onClick={next}>Continue</button>
        ) : (
          <button type="button" className="su-btn su-btn-primary" disabled={!haveImages || checking >= 0} onClick={verify}>
            {checking >= 0 ? 'Verifying…' : 'Verify document'}
          </button>
        )}
      </div>
    </>
  )
}

function DocCapture({ side, value, onChange, name, docLabel, back }) {
  return (
    <div className="su-doc">
      <span className="su-label">{side}</span>
      {value ? (
        <div className="su-doc-preview">
          {value === 'sample' ? <SampleId name={name} docLabel={docLabel} back={back} /> : <img src={value} alt={`${side} of document`} />}
          <button type="button" className="su-link" onClick={() => onChange(null)}>Retake</button>
        </div>
      ) : (
        <div className="su-doc-drop">
          <label className="su-btn su-btn-secondary su-file">
            Upload or take photo
            <input type="file" accept="image/*" capture="environment"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) onChange(URL.createObjectURL(f)) }} />
          </label>
          <button type="button" className="su-link" onClick={() => onChange('sample')}>Use a sample document</button>
        </div>
      )}
    </div>
  )
}

function SampleId({ name, docLabel, back }) {
  return (
    <svg className="su-sample-id" viewBox="0 0 340 214" role="img" aria-label={`Sample ${docLabel}, ${back ? 'back' : 'front'}`}>
      <defs>
        <linearGradient id="idg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#dcebe6" /><stop offset="1" stopColor="#b9d4cb" /></linearGradient>
      </defs>
      <rect width="340" height="214" rx="14" fill="url(#idg)" />
      <text x="170" y="120" textAnchor="middle" fontSize="38" fontWeight="700" fill="#0f5c4c" opacity=".12" transform="rotate(-18 170 107)">SPECIMEN</text>
      {back ? (
        <>
          <rect x="0" y="26" width="340" height="34" fill="#10231e" />
          {Array.from({ length: 46 }, (_, i) => <rect key={i} x={20 + i * 6.5} y="96" width={i % 3 ? 2 : 4} height="46" fill="#10231e" />)}
          <text x="20" y="176" fontFamily="monospace" fontSize="11" fill="#10231e">IDSPC&lt;&lt;SAMPLE&lt;DOCUMENT&lt;&lt;&lt;&lt;&lt;&lt;</text>
          <text x="20" y="192" fontFamily="monospace" fontSize="11" fill="#10231e">0000000000&lt;0SPC9001014&lt;&lt;&lt;&lt;</text>
        </>
      ) : (
        <>
          <text x="20" y="32" fontSize="13" fontWeight="700" fill="#10231e">SAMPLE {docLabel.toUpperCase()}</text>
          <text x="20" y="48" fontSize="9" fill="#3d544e">Demonstration document, not valid for identification</text>
          <rect x="20" y="62" width="86" height="108" rx="6" fill="#f4f8f6" stroke="#8fb3a7" />
          <circle cx="63" cy="100" r="20" fill="#8fb3a7" />
          <path d="M30 170c4-22 16-32 33-32s29 10 33 32z" fill="#8fb3a7" />
          <text x="122" y="78" fontSize="9" fill="#3d544e">NAME</text>
          <text x="122" y="93" fontSize="14" fontWeight="700" fill="#10231e">{(name.trim() || 'Sample Person').toUpperCase().slice(0, 22)}</text>
          <text x="122" y="116" fontSize="9" fill="#3d544e">DATE OF BIRTH</text>
          <text x="122" y="130" fontSize="12" fill="#10231e">1990-01-01</text>
          <text x="226" y="116" fontSize="9" fill="#3d544e">EXPIRES</text>
          <text x="226" y="130" fontSize="12" fill="#10231e">2031-12-31</text>
          <text x="122" y="153" fontSize="9" fill="#3d544e">DOCUMENT NO.</text>
          <text x="122" y="167" fontSize="12" fontFamily="monospace" fill="#10231e">SPC-0000-000</text>
          <circle cx="300" cy="180" r="18" fill="none" stroke="#0f5c4c" strokeWidth="2" opacity=".35" />
        </>
      )}
    </svg>
  )
}

/* ---------- Step 7: review ---------- */

function ReviewStep({ data, back, onFinish }) {
  const seconds = Math.round((Date.now() - signals.start) / 1000)
  const items = [
    ['Email verified', data.email],
    ['Second email verified', data.email2Verified ? data.email2 : null],
    ['Mobile phone verified', `${dialFor(data.country)} ${data.phone}`],
    ['Two-factor authentication', data.mfaMethod === 'app' ? 'Authenticator app' : 'Passkey'],
    ['ORCID iD authenticated', data.orcid],
    ['Liveness confirmed', `${data.livenessScore}% confidence`],
    ['Photo ID verified', `Face match ${data.faceMatch}%`],
    ['Human interaction signals', `${signals.pointer} pointer events, ${signals.keys} keystrokes over ${Math.floor(seconds / 60)}m ${seconds % 60}s`],
  ].filter(([, v]) => v)

  return (
    <>
      <h1>Review & finish</h1>
      <p className="su-lead">
        Here's what we've confirmed about you. When a journal asks, Evidentiary shares only the details
        you approve, along with how they were verified.
      </p>

      <div className="su-assurance">
        <div>
          <span className="su-assurance-level">IAL2</span>
          <span className="su-assurance-name">Identity assurance</span>
          <span className="su-assurance-text">Real-world identity verified with photo ID and liveness</span>
        </div>
        <div>
          <span className="su-assurance-level">AAL2</span>
          <span className="su-assurance-name">Sign-in assurance</span>
          <span className="su-assurance-text">Password plus a second factor</span>
        </div>
      </div>
      <p className="su-hint">Levels follow the NIST SP 800-63 digital identity guidelines.</p>

      <ul className="su-review">
        {items.map(([k, v]) => (
          <li key={k}><span className="su-ok-dot">✓</span><span className="su-review-k">{k}</span><span className="su-review-v">{v}</span></li>
        ))}
      </ul>

      <div className="su-panel su-share">
        <h2>Your verified profile</h2>
        <dl className="su-dl">
          <dt>Name</dt><dd>{data.givenName} {data.familyName}</dd>
          <dt>Email</dt><dd>{data.email}</dd>
          <dt>ORCID iD</dt><dd><code>{data.orcid}</code></dd>
          <dt>Affiliation</dt><dd>{data.affiliation || '—'}</dd>
        </dl>
      </div>

      <div className="su-actions">
        <button type="button" className="su-btn su-btn-secondary" onClick={back}>Back</button>
        <button type="button" className="su-btn su-btn-primary" onClick={onFinish}>Create my account</button>
      </div>
    </>
  )
}

function Created({ email }) {
  const [closeFailed, setCloseFailed] = useState(false)

  // Bring back the "Confirm your identity" window that opened this tab (its username is already
  // filled in), then close this tab. If that window is gone, open the sign-in page here instead.
  function go() {
    const signIn = window.opener
    if (signIn && !signIn.closed) {
      signIn.focus()
      window.close()
      setTimeout(() => setCloseFailed(true), 300)
    } else {
      window.location.href =
        `${import.meta.env.BASE_URL}evidentiary.html?username=${encodeURIComponent(email)}`
    }
  }

  return (
    <main className="su-card su-created">
      <div className="su-big-check" aria-hidden="true">✓</div>
      <h1>Your Evidentiary account is ready</h1>
      <p className="su-lead">
        Now go back to <strong>Confirm your identity</strong> and sign in as <strong>{email}</strong>
        {' '}to confirm your identity with the journal. We've filled in your username there.
      </p>
      <button type="button" className="su-btn su-btn-primary su-btn-go" onClick={go} autoFocus>
        Go →
      </button>
      {closeFailed && (
        <p className="su-hint">The sign-in window is open in another window or tab. You can close this tab.</p>
      )}
    </main>
  )
}

/* ---------- shared bits ---------- */

function TextField({ label, hint, error, onChange, ...rest }) {
  return (
    <label className="su-field">
      <span className="su-label">{label}</span>
      <input className="su-input" {...rest} onChange={(e) => onChange(e.target.value)} />
      {error ? <span className="su-error">{error}</span> : hint && <span className="su-hint">{hint}</span>}
    </label>
  )
}

function Toast({ toast, onClose, onUse }) {
  const sms = toast.channel === 'sms'
  return (
    <div className="su-toast" role="status" aria-live="polite">
      <div className="su-toast-head">
        <span className="su-toast-app">{sms ? '💬 Messages' : '✉️ Mail'}</span>
        <span>now</span>
        <button type="button" className="su-toast-x" onClick={onClose} aria-label="Dismiss">×</button>
      </div>
      <strong>{sms ? 'Evidentiary' : 'Evidentiary <no-reply@evidentiary.example>'}</strong>
      <p>
        Your Evidentiary verification code is <span className="su-toast-code">{toast.code}</span>.
        {sms ? ' Don\'t share it with anyone.' : ` It was requested for ${toast.to}.`}
      </p>
      {onUse && (
        <button type="button" className="su-btn su-btn-secondary su-btn-sm su-toast-use" onClick={onUse}>
          ↓ Fill in code
        </button>
      )}
      <span className="su-toast-demo">Simulated {sms ? 'text message' : 'email'}, for the demo</span>
    </div>
  )
}

function Logo() {
  return (
    <div className="cd-logo su-logo">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#0f5c4c" />
        <path d="M9 17.5l4.5 4.5L23 11" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span><strong>Evidentiary</strong></span>
    </div>
  )
}
