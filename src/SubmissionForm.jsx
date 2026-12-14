import React, { useCallback, useEffect, useRef, useState } from 'react'
import CiviDensSignIn from './CiviDensSignIn.jsx'
import { MESSAGE_TYPE } from './identity.js'

const JOURNAL = 'Journal of Canadian Public Econometrics'

const ARTICLE_TYPES = [
  'Research Article',
  'Review Article',
  'Short Communication',
  'Methods Note',
  'Commentary',
]

const STEPS = [
  { id: 'files', label: 'Upload files' },
  { id: 'type', label: 'Article type' },
  { id: 'title', label: 'Title & abstract' },
  { id: 'authors', label: 'Authors' },
  { id: 'details', label: 'Additional information' },
  { id: 'review', label: 'Review & submit' },
]

const EMPTY = {
  files: [],
  articleType: '',
  title: '',
  runningTitle: '',
  abstract: '',
  keywords: '',
  givenName: '',
  familyName: '',
  email: '',
  affiliation: '',
  orcid: '',
  funding: '',
  conflict: '',
  dataAvailability: '',
  agreeEthics: false,
}

function wordCount(s) {
  return s.trim() ? s.trim().split(/\s+/).length : 0
}

export default function SubmissionForm() {
  const [form, setForm] = useState(EMPTY)
  const [verifiedBy, setVerifiedBy] = useState(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [popupPending, setPopupPending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [orcidFlash, setOrcidFlash] = useState(false)
  const popupRef = useRef(null)

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [key]: value }))
  }

  const applyIdentity = useCallback((identity) => {
    setForm((f) => ({ ...f, orcid: identity.orcid }))
    setVerifiedBy('CiviDens')
    setPopupPending(false)
    setDialogOpen(false)
    setOrcidFlash(true)
    setTimeout(() => setOrcidFlash(false), 1600)
  }, [])

  // Receive the result from the CiviDens popup window.
  useEffect(() => {
    function onMessage(e) {
      if (e.origin !== window.location.origin) return
      if (e.data?.type === MESSAGE_TYPE && e.data.identity) applyIdentity(e.data.identity)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [applyIdentity])

  // Notice if the user closes the popup without confirming.
  useEffect(() => {
    if (!popupPending) return
    const t = setInterval(() => {
      if (!popupRef.current || popupRef.current.closed) setPopupPending(false)
    }, 500)
    return () => clearInterval(t)
  }, [popupPending])

  function openCiviDens() {
    const w = 460
    const h = 660
    const left = window.screenX + (window.outerWidth - w) / 2
    const top = window.screenY + (window.outerHeight - h) / 2
    const popup = window.open(
      `${import.meta.env.BASE_URL}cividens.html`,
      'cividens',
      `popup=yes,width=${w},height=${h},left=${left},top=${top}`
    )
    if (popup) {
      popupRef.current = popup
      popup.focus()
      setPopupPending(true)
    } else {
      // Popup blocked: show the same sign-in screen in an in-page dialog.
      setDialogOpen(true)
    }
  }

  const complete = {
    files: form.files.length > 0,
    type: form.articleType !== '',
    title: form.title.trim() !== '' && form.abstract.trim() !== '',
    authors:
      form.givenName.trim() !== '' &&
      form.familyName.trim() !== '' &&
      /\S+@\S+\.\S+/.test(form.email) &&
      form.orcid !== '',
    details: form.conflict.trim() !== '' && form.agreeEthics,
  }
  const allComplete = Object.values(complete).every(Boolean)

  function handleSubmit(e) {
    e.preventDefault()
    if (allComplete) {
      setSubmitted(true)
      window.scrollTo({ top: 0 })
    } else {
      setShowErrors(true)
      const first = STEPS.find((s) => complete[s.id] === false)
      document.getElementById(first.id)?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const err = (cond) => showErrors && cond

  if (submitted) {
    return (
      <Shell>
        <main className="jr-confirm">
          <div className="jr-confirm-check" aria-hidden="true">✓</div>
          <h1>Submission received</h1>
          <p>
            Thank you, {form.givenName} {form.familyName}. Your manuscript
            <strong> “{form.title}”</strong> has been submitted to the <em>{JOURNAL}</em>.
          </p>
          <dl className="jr-summary">
            <dt>Manuscript ID</dt><dd>JCPE-2026-{String(Math.floor(1000 + Math.random() * 9000))}</dd>
            <dt>Article type</dt><dd>{form.articleType}</dd>
            <dt>ORCID iD</dt><dd>{form.orcid} <span className="jr-badge">Verified by {verifiedBy}</span></dd>
          </dl>
          <button className="jr-btn jr-btn-secondary" onClick={() => {
            setForm(EMPTY); setVerifiedBy(null); setSubmitted(false); setShowErrors(false)
          }}>
            Start a new submission
          </button>
        </main>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="jr-layout">
        <aside className="jr-steps" aria-label="Submission steps">
          <p className="jr-steps-heading">New submission</p>
          <ol>
            {STEPS.map((s, i) => {
              const done = complete[s.id]
              return (
                <li key={s.id} className={done ? 'done' : ''}>
                  <a href={`#${s.id}`}>
                    <span className="jr-step-num">{done ? '✓' : i + 1}</span>
                    {s.label}
                  </a>
                </li>
              )
            })}
          </ol>
          <p className="jr-steps-help">
            Need help? See the <a href="#guidelines">author guidelines</a>.
          </p>
        </aside>

        <form className="jr-main" onSubmit={handleSubmit} noValidate>
          <div className="jr-page-head">
            <h1>Submit your manuscript</h1>
            <p>
              Complete each section below. Fields marked <span className="jr-req">*</span> are required.
            </p>
          </div>

          {/* 1. Files */}
          <section id="files" className="jr-section">
            <h2><span>1</span> Upload files</h2>
            <p className="jr-hint">
              Upload your main manuscript document. Accepted formats: .docx, .tex, .pdf. Figures and
              supplementary files can be included in the same upload.
            </p>
            <label className={`jr-drop ${err(!complete.files) ? 'invalid' : ''}`}>
              <input
                type="file"
                multiple
                accept=".doc,.docx,.tex,.pdf,.zip,.png,.jpg,.tif"
                onChange={(e) => setForm((f) => ({ ...f, files: Array.from(e.target.files) }))}
              />
              <span className="jr-drop-icon" aria-hidden="true">⬆</span>
              <span><strong>Choose files</strong> or drag them here</span>
            </label>
            {form.files.length > 0 && (
              <ul className="jr-files">
                {form.files.map((f) => (
                  <li key={f.name}>
                    <span className="jr-file-icon" aria-hidden="true">📄</span>
                    {f.name}
                    <span className="jr-file-size">{(f.size / 1024).toFixed(0)} KB</span>
                  </li>
                ))}
              </ul>
            )}
            {err(!complete.files) && <p className="jr-error">Please upload your manuscript.</p>}
          </section>

          {/* 2. Article type */}
          <section id="type" className="jr-section">
            <h2><span>2</span> Article type</h2>
            <div className="jr-radio-grid">
              {ARTICLE_TYPES.map((t) => (
                <label key={t} className={`jr-radio ${form.articleType === t ? 'checked' : ''}`}>
                  <input type="radio" name="articleType" value={t}
                    checked={form.articleType === t} onChange={set('articleType')} />
                  {t}
                </label>
              ))}
            </div>
            {err(!complete.type) && <p className="jr-error">Please choose an article type.</p>}
          </section>

          {/* 3. Title & abstract */}
          <section id="title" className="jr-section">
            <h2><span>3</span> Title &amp; abstract</h2>
            <Field label="Full title" required invalid={err(!form.title.trim())}>
              <input type="text" value={form.title} onChange={set('title')} />
            </Field>
            <Field label="Running title" hint="Maximum 60 characters">
              <input type="text" maxLength={60} value={form.runningTitle} onChange={set('runningTitle')} />
            </Field>
            <Field label="Abstract" required invalid={err(!form.abstract.trim())}
              hint={`${wordCount(form.abstract)} / 250 words`}>
              <textarea rows={7} value={form.abstract} onChange={set('abstract')} />
            </Field>
            <Field label="Keywords" hint="Separate keywords with semicolons">
              <input type="text" value={form.keywords} onChange={set('keywords')}
                placeholder="e.g. fiscal policy; panel data; provincial transfers" />
            </Field>
          </section>

          {/* 4. Authors */}
          <section id="authors" className="jr-section">
            <h2><span>4</span> Authors</h2>
            <p className="jr-hint">
              Enter the details of the submitting (corresponding) author. Co-authors can be added
              after the submitting author's identity is confirmed.
            </p>
            <div className="jr-author-card">
              <div className="jr-author-head">
                <span className="jr-tag">Submitting author</span>
                <span className="jr-tag jr-tag-muted">Corresponding</span>
              </div>
              <div className="jr-grid-2">
                <Field label="Given name" required invalid={err(!form.givenName.trim())}>
                  <input type="text" autoComplete="given-name" value={form.givenName} onChange={set('givenName')} />
                </Field>
                <Field label="Family name" required invalid={err(!form.familyName.trim())}>
                  <input type="text" autoComplete="family-name" value={form.familyName} onChange={set('familyName')} />
                </Field>
              </div>
              <div className="jr-grid-2">
                <Field label="Email" required invalid={err(!/\S+@\S+\.\S+/.test(form.email))}>
                  <input type="email" autoComplete="email" value={form.email} onChange={set('email')} />
                </Field>
                <Field label="Institution / affiliation">
                  <input type="text" autoComplete="organization" value={form.affiliation} onChange={set('affiliation')} />
                </Field>
              </div>

              <div className="jr-orcid-row">
                <Field
                  label={<><OrcidIcon /> ORCID iD</>}
                  required
                  invalid={err(!form.orcid)}
                  hint={verifiedBy ? null : 'Filled in automatically when you confirm your identity.'}
                >
                  <input
                    type="text"
                    readOnly
                    aria-readonly="true"
                    value={form.orcid}
                    placeholder="Not yet confirmed"
                    className={`jr-readonly ${orcidFlash ? 'flash' : ''}`}
                  />
                </Field>
                <div className="jr-orcid-action">
                  {verifiedBy ? (
                    <span className="jr-verified">
                      <span aria-hidden="true">✓</span> Identity confirmed with {verifiedBy}
                    </span>
                  ) : (
                    <button type="button" className="jr-btn jr-btn-cividens" onClick={openCiviDens}
                      disabled={popupPending}>
                      <svg width="18" height="18" viewBox="0 0 32 32" aria-hidden="true">
                        <circle cx="16" cy="16" r="15" fill="#fff" />
                        <path d="M9 17.5l4.5 4.5L23 11" stroke="#0f5c4c" strokeWidth="3.5" fill="none"
                          strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {popupPending ? 'Waiting for CiviDens…' : 'Confirm my identity with CiviDens'}
                    </button>
                  )}
                </div>
              </div>
              {err(!form.orcid) && (
                <p className="jr-error">Please confirm your identity with CiviDens to add your ORCID iD.</p>
              )}
            </div>
          </section>

          {/* 5. Additional information */}
          <section id="details" className="jr-section">
            <h2><span>5</span> Additional information</h2>
            <Field label="Funding information" hint="List funders and grant numbers, or “None”.">
              <textarea rows={2} value={form.funding} onChange={set('funding')} />
            </Field>
            <Field label="Conflict of interest statement" required invalid={err(!form.conflict.trim())}>
              <textarea rows={2} value={form.conflict} onChange={set('conflict')}
                placeholder="The authors declare no conflicts of interest." />
            </Field>
            <Field label="Data availability statement">
              <textarea rows={2} value={form.dataAvailability} onChange={set('dataAvailability')} />
            </Field>
            <label className={`jr-check ${err(!form.agreeEthics) ? 'invalid' : ''}`}>
              <input type="checkbox" checked={form.agreeEthics} onChange={set('agreeEthics')} />
              <span>
                I confirm this manuscript is original, is not under consideration elsewhere, and that
                all authors have approved its submission. <span className="jr-req">*</span>
              </span>
            </label>
          </section>

          {/* 6. Review */}
          <section id="review" className="jr-section">
            <h2><span>6</span> Review &amp; submit</h2>
            <ul className="jr-checklist">
              {STEPS.slice(0, 5).map((s) => (
                <li key={s.id} className={complete[s.id] ? 'ok' : ''}>
                  <span aria-hidden="true">{complete[s.id] ? '✓' : '○'}</span>
                  <a href={`#${s.id}`}>{s.label}</a>
                </li>
              ))}
            </ul>
            <div className="jr-submit-bar">
              <button type="button" className="jr-btn jr-btn-secondary">Save draft</button>
              <button type="submit" className="jr-btn jr-btn-primary">Submit manuscript</button>
            </div>
          </section>
        </form>
      </div>

      {dialogOpen && (
        <div className="jr-overlay">
          <CiviDensSignIn onConfirmed={applyIdentity} onCancel={() => setDialogOpen(false)} />
        </div>
      )}
    </Shell>
  )
}

function Shell({ children }) {
  return (
    <>
      <header className="jr-header">
        <div className="jr-header-inner">
          <div className="jr-brand">
            <div className="jr-brand-mark" aria-hidden="true">JCPE</div>
            <div>
              <div className="jr-brand-name">{JOURNAL}</div>
              <div className="jr-brand-sub">Manuscript Submission</div>
            </div>
          </div>
          <nav className="jr-header-nav">
            <a href="#guidelines">Author guidelines</a>
            <a href="#dashboard">My submissions</a>
            <span className="jr-avatar" aria-label="Signed in">JC</span>
          </nav>
        </div>
      </header>
      {children}
      <footer className="jr-footer">
        Demonstration only. The {JOURNAL} and CiviDens are fictional; no data is sent anywhere.
      </footer>
    </>
  )
}

function Field({ label, required, hint, invalid, children }) {
  return (
    <label className={`jr-field ${invalid ? 'invalid' : ''}`}>
      <span className="jr-label">
        {label} {required && <span className="jr-req">*</span>}
      </span>
      {children}
      {hint && <span className="jr-field-hint">{hint}</span>}
    </label>
  )
}

function OrcidIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" aria-hidden="true" style={{ verticalAlign: '-3px' }}>
      <circle cx="128" cy="128" r="128" fill="#A6CE39" />
      <g fill="#fff">
        <rect x="70" y="105" width="18" height="96" />
        <circle cx="79" cy="78" r="11" />
        <path d="M108 105h45c38 0 56 27 56 48 0 25-19 48-56 48h-45zm18 80h25c30 0 40-19 40-32 0-17-11-32-40-32h-25z" />
      </g>
    </svg>
  )
}
