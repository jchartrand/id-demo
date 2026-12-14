import React, { useCallback, useEffect, useRef, useState } from 'react'
import EvidentiarySignIn from './EvidentiarySignIn.jsx'
import { MESSAGE_TYPE } from './identity.js'

const JOURNAL = 'Journal of Canadian Public Econometrics'

// Extra fields shown in the Article type section, depending on the type chosen.
const TYPE_FIELDS = {
  'Research Article': [
    { key: 'jel', label: 'JEL classification codes', required: true, hint: 'Separate codes with semicolons, e.g. C23; H77; R12' },
    { key: 'replicationUrl', label: 'Replication package URL', hint: 'Link to data and code, e.g. on Borealis or openICPSR' },
    { key: 'preregistered', label: 'Was this study pre-registered?', type: 'select', options: ['No', 'Yes'] },
  ],
  'Review Article': [
    { key: 'scope', label: 'Scope of the review', type: 'textarea', required: true, hint: 'Briefly describe the literature and questions covered' },
    { key: 'period', label: 'Period of literature covered', hint: 'e.g. 1995–2025' },
    { key: 'invited', label: 'Is this an invited review?', type: 'select', options: ['No', 'Yes, invited by the editors'] },
  ],
  'Short Communication': [
    { key: 'wordCount', label: 'Main text word count', type: 'number', required: true, hint: 'Short communications are limited to 3,000 words' },
    { key: 'fastTrack', label: 'Request fast-track review?', type: 'select', options: ['No', 'Yes'] },
  ],
  'Methods Note': [
    { key: 'software', label: 'Software or package name', required: true },
    { key: 'codeUrl', label: 'Code repository URL', required: true, hint: 'e.g. a GitHub or GitLab repository' },
    { key: 'license', label: 'Software licence', type: 'select', options: ['MIT', 'Apache 2.0', 'GPL-3.0', 'BSD-3-Clause', 'Other'] },
  ],
  Commentary: [
    { key: 'targetDoi', label: 'DOI of the article being commented on', required: true, hint: 'e.g. 10.1111/jcpe.12345' },
    { key: 'targetAuthors', label: 'Authors of the original article' },
  ],
}
const ARTICLE_TYPES = Object.keys(TYPE_FIELDS)

const SECTIONS = [
  { id: 'authors', label: 'Authors' },
  { id: 'type', label: 'Article type' },
  { id: 'title', label: 'Title & abstract' },
  { id: 'files', label: 'Upload files' },
  { id: 'details', label: 'Additional information' },
  { id: 'review', label: 'Review & submit' },
]

const EMPTY = {
  givenName: '',
  familyName: '',
  email: '',
  affiliation: '',
  orcid: '',
  articleType: '',
  typeFields: {},
  title: '',
  runningTitle: '',
  abstract: '',
  keywords: '',
  files: [],
  funding: '',
  conflict: '',
  dataAvailability: '',
  agreeEthics: false,
}

const ORCID_RE = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/
const EMAIL_RE = /\S+@\S+\.\S+/

let nextCoAuthorId = 1
function newCoAuthor() {
  return { id: nextCoAuthorId++, givenName: '', familyName: '', email: '', affiliation: '', orcid: '' }
}

function coAuthorErrors(a) {
  return {
    givenName: !a.givenName.trim(),
    familyName: !a.familyName.trim(),
    email: !EMAIL_RE.test(a.email),
    orcid: a.orcid.trim() !== '' && !ORCID_RE.test(a.orcid.trim()),
  }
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
  const [identityFlash, setIdentityFlash] = useState(false)
  const [openSections, setOpenSections] = useState(() => new Set(['authors']))
  const [scrollTarget, setScrollTarget] = useState(null)
  const [coAuthors, setCoAuthors] = useState([])
  const popupRef = useRef(null)

  const identified = verifiedBy !== null

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [key]: value }))
  }
  const setTypeField = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, typeFields: { ...f.typeFields, [key]: value } }))
  }

  function addCoAuthor() {
    const a = newCoAuthor()
    setCoAuthors((list) => [...list, a])
    setScrollTarget(`coauthor-${a.id}`)
  }
  function updateCoAuthor(id, key, value) {
    setCoAuthors((list) => list.map((a) => (a.id === id ? { ...a, [key]: value } : a)))
  }
  function removeCoAuthor(id) {
    setCoAuthors((list) => list.filter((a) => a.id !== id))
  }
  function moveCoAuthor(index, delta) {
    setCoAuthors((list) => {
      const next = [...list]
      const [a] = next.splice(index, 1)
      next.splice(index + delta, 0, a)
      return next
    })
  }

  // Scroll a section into view after it has been opened and rendered.
  useEffect(() => {
    if (!scrollTarget) return
    document.getElementById(scrollTarget)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setScrollTarget(null)
  }, [scrollTarget])

  function toggle(id) {
    setOpenSections((s) => {
      const next = new Set(s)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function openOnly(id) {
    setOpenSections(new Set([id]))
    setScrollTarget(id)
  }

  function goNext(id) {
    const i = SECTIONS.findIndex((s) => s.id === id)
    const next = SECTIONS[i + 1]
    setOpenSections((s) => {
      const n = new Set(s)
      n.delete(id)
      n.add(next.id)
      return n
    })
    setScrollTarget(next.id)
  }

  const applyIdentity = useCallback((identity) => {
    setForm((f) => ({
      ...f,
      givenName: identity.givenName,
      familyName: identity.familyName,
      email: identity.email,
      affiliation: identity.affiliation,
      orcid: identity.orcid,
    }))
    setVerifiedBy('Evidentiary')
    setPopupPending(false)
    setDialogOpen(false)
    setIdentityFlash(true)
    // Let the author see their details arrive, then collapse Authors and move on.
    setTimeout(() => {
      setIdentityFlash(false)
      setOpenSections(new Set(['type']))
      setScrollTarget('type')
    }, 1400)
  }, [])

  // Receive the result from the Evidentiary popup window.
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

  function openEvidentiary() {
    const w = 460
    const h = 660
    const left = window.screenX + (window.outerWidth - w) / 2
    const top = window.screenY + (window.outerHeight - h) / 2
    const popup = window.open(
      `${import.meta.env.BASE_URL}evidentiary.html`,
      'evidentiary',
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

  const typeFields = TYPE_FIELDS[form.articleType] ?? []
  const complete = {
    authors:
      identified && coAuthors.every((a) => !Object.values(coAuthorErrors(a)).some(Boolean)),
    type:
      form.articleType !== '' &&
      typeFields.every((f) => !f.required || String(form.typeFields[f.key] ?? '').trim() !== ''),
    title: form.title.trim() !== '' && form.abstract.trim() !== '',
    files: form.files.length > 0,
    details: form.conflict.trim() !== '' && form.agreeEthics,
  }
  const allComplete = Object.values(complete).every(Boolean)

  const summaries = {
    authors:
      identified &&
      `${form.givenName} ${form.familyName}` +
        (coAuthors.length ? ` + ${coAuthors.length} co-author${coAuthors.length > 1 ? 's' : ''}` : ` · ORCID ${form.orcid}`),
    type: form.articleType,
    title: form.title,
    files: form.files.length > 0 && `${form.files.length} file${form.files.length > 1 ? 's' : ''}`,
    details: complete.details && 'Declarations complete',
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (allComplete) {
      setSubmitted(true)
      window.scrollTo({ top: 0 })
    } else {
      setShowErrors(true)
      const incomplete = SECTIONS.filter((s) => complete[s.id] === false).map((s) => s.id)
      setOpenSections(new Set([...incomplete, 'review']))
      setScrollTarget(incomplete[0])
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
            <dt>Authors</dt>
            <dd>
              {[`${form.givenName} ${form.familyName}`, ...coAuthors.map((a) => `${a.givenName} ${a.familyName}`)].join(', ')}
            </dd>
            <dt>ORCID iD</dt><dd>{form.orcid} <span className="jr-badge">Verified by {verifiedBy}</span></dd>
          </dl>
          <button className="jr-btn jr-btn-secondary" onClick={() => {
            setForm(EMPTY); setVerifiedBy(null); setSubmitted(false); setShowErrors(false); setCoAuthors([])
            setOpenSections(new Set(['authors']))
          }}>
            Start a new submission
          </button>
        </main>
      </Shell>
    )
  }

  const sectionProps = (id) => {
    const i = SECTIONS.findIndex((s) => s.id === id)
    return {
      id,
      num: i + 1,
      title: SECTIONS[i].label,
      done: complete[id],
      summary: summaries[id],
      open: openSections.has(id),
      onToggle: () => toggle(id),
      onNext: SECTIONS[i + 1] ? () => goNext(id) : null,
    }
  }

  return (
    <Shell>
      <div className="jr-layout">
        <aside className="jr-steps" aria-label="Submission steps">
          <p className="jr-steps-heading">New submission</p>
          <ol>
            {SECTIONS.map((s, i) => {
              const done = complete[s.id]
              const locked = !identified && s.id !== 'authors'
              return (
                <li key={s.id} className={`${done ? 'done' : ''} ${locked ? 'locked' : ''} ${openSections.has(s.id) ? 'current' : ''}`}>
                  <a
                    href={`#${s.id}`}
                    aria-disabled={locked}
                    onClick={(e) => {
                      e.preventDefault()
                      if (!locked) openOnly(s.id)
                    }}
                  >
                    <span className="jr-step-num">{done ? '✓' : locked ? '🔒' : i + 1}</span>
                    {s.label}
                  </a>
                </li>
              )
            })}
          </ol>
          <p className="jr-steps-help">
            {identified
              ? <>Need help? See the <a href="#guidelines">author guidelines</a>.</>
              : 'Identify yourself as the submitting author to unlock the rest of the submission.'}
          </p>
        </aside>

        <form className="jr-main" onSubmit={handleSubmit} noValidate>
          <div className="jr-page-head">
            <h1>Submit your manuscript</h1>
            <p>
              {identified
                ? <>Complete each section below. Fields marked <span className="jr-req">*</span> are required.</>
                : 'Start by identifying yourself as the submitting author.'}
            </p>
          </div>

          {/* Authors */}
          <Section {...sectionProps('authors')} nextDisabled={!identified}>
            <p className="jr-hint">
              The submitting (corresponding) author's details are provided by Evidentiary and can't be
              edited here. Once you've been identified you can add co-authors below.
            </p>
            <div className="jr-author-card">
              <div className="jr-author-head">
                <span className="jr-tag">Submitting author</span>
                <span className="jr-tag jr-tag-muted">Corresponding</span>
              </div>

              <div className="jr-identify-bar">
                {identified ? (
                  <span className="jr-verified">
                    <span aria-hidden="true">✓</span> Identified with {verifiedBy}
                  </span>
                ) : (
                  <>
                    <button type="button" className="jr-btn jr-btn-evidentiary" onClick={openEvidentiary}
                      disabled={popupPending}>
                      <svg width="18" height="18" viewBox="0 0 32 32" aria-hidden="true">
                        <circle cx="16" cy="16" r="15" fill="#fff" />
                        <path d="M9 17.5l4.5 4.5L23 11" stroke="#0f5c4c" strokeWidth="3.5" fill="none"
                          strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {popupPending ? 'Waiting for Evidentiary…' : 'Identify with Evidentiary'}
                    </button>
                    <span className="jr-field-hint">The fields below are filled in once you've been identified.</span>
                  </>
                )}
              </div>

              <div className="jr-grid-2">
                <ReadOnlyField label="Given name" required value={form.givenName} flash={identityFlash} />
                <ReadOnlyField label="Family name" required value={form.familyName} flash={identityFlash} />
              </div>
              <div className="jr-grid-2">
                <ReadOnlyField label="Email" required value={form.email} flash={identityFlash} />
                <ReadOnlyField label="Institution / affiliation" value={form.affiliation} flash={identityFlash} />
              </div>
              <ReadOnlyField label={<><OrcidIcon /> ORCID iD</>} required value={form.orcid} mono flash={identityFlash} />
            </div>

            {identified && (
              <div className="jr-coauthors">
                {coAuthors.map((a, i) => (
                  <CoAuthorCard
                    key={a.id}
                    author={a}
                    position={i + 2}
                    errors={showErrors ? coAuthorErrors(a) : {}}
                    onChange={(key, value) => updateCoAuthor(a.id, key, value)}
                    onRemove={() => removeCoAuthor(a.id)}
                    onMoveUp={i > 0 ? () => moveCoAuthor(i, -1) : null}
                    onMoveDown={i < coAuthors.length - 1 ? () => moveCoAuthor(i, 1) : null}
                  />
                ))}
                <button type="button" className="jr-add-author" onClick={addCoAuthor}>
                  <span aria-hidden="true">+</span> Add co-author
                </button>
              </div>
            )}
          </Section>

          {identified && (
            <>
              {/* Article type */}
              <Section {...sectionProps('type')}>
                <div className="jr-radio-grid">
                  {ARTICLE_TYPES.map((t) => (
                    <label key={t} className={`jr-radio ${form.articleType === t ? 'checked' : ''}`}>
                      <input type="radio" name="articleType" value={t}
                        checked={form.articleType === t} onChange={set('articleType')} />
                      {t}
                    </label>
                  ))}
                </div>
                {err(!form.articleType) && <p className="jr-error">Please choose an article type.</p>}

                {typeFields.length > 0 && (
                  <div className="jr-type-fields" key={form.articleType}>
                    <h3>{form.articleType} details</h3>
                    {typeFields.map((f) => {
                      const value = form.typeFields[f.key] ?? (f.type === 'select' ? f.options[0] : '')
                      const invalid = err(f.required && !String(form.typeFields[f.key] ?? '').trim())
                      return (
                        <Field key={f.key} label={f.label} required={f.required} hint={f.hint} invalid={invalid}>
                          {f.type === 'select' ? (
                            <select value={value} onChange={setTypeField(f.key)}>
                              {f.options.map((o) => <option key={o}>{o}</option>)}
                            </select>
                          ) : f.type === 'textarea' ? (
                            <textarea rows={3} value={value} onChange={setTypeField(f.key)} />
                          ) : (
                            <input type={f.type ?? 'text'} min={f.type === 'number' ? 0 : undefined}
                              value={value} onChange={setTypeField(f.key)} />
                          )}
                        </Field>
                      )
                    })}
                  </div>
                )}
              </Section>

              {/* Title & abstract */}
              <Section {...sectionProps('title')}>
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
              </Section>

              {/* Upload */}
              <Section {...sectionProps('files')}>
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
              </Section>

              {/* Additional information */}
              <Section {...sectionProps('details')}>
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
              </Section>

              {/* Review & submit */}
              <Section {...sectionProps('review')}>
                <ul className="jr-checklist">
                  {SECTIONS.slice(0, -1).map((s) => (
                    <li key={s.id} className={complete[s.id] ? 'ok' : ''}>
                      <span aria-hidden="true">{complete[s.id] ? '✓' : '○'}</span>
                      <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); openOnly(s.id) }}>
                        {s.label}
                      </a>
                      {summaries[s.id] && <span className="jr-checklist-summary">{summaries[s.id]}</span>}
                    </li>
                  ))}
                </ul>
                <div className="jr-submit-bar">
                  <button type="button" className="jr-btn jr-btn-secondary">Save draft</button>
                  <button type="submit" className="jr-btn jr-btn-primary">Submit manuscript</button>
                </div>
              </Section>
            </>
          )}
        </form>
      </div>

      {dialogOpen && (
        <div className="jr-overlay">
          <EvidentiarySignIn onConfirmed={applyIdentity} onCancel={() => setDialogOpen(false)} />
        </div>
      )}
    </Shell>
  )
}

function Section({ id, num, title, done, summary, open, onToggle, onNext, nextDisabled, children }) {
  return (
    <section id={id} className={`jr-section jr-accordion ${open ? 'open' : ''} ${done ? 'done' : ''}`}>
      <h2>
        <button type="button" className="jr-accordion-head" aria-expanded={open}
          aria-controls={`${id}-body`} onClick={onToggle}>
          <span className="jr-section-num">{done ? '✓' : num}</span>
          <span className="jr-accordion-title">{title}</span>
          {!open && summary && <span className="jr-accordion-summary">{summary}</span>}
          <span className="jr-chevron" aria-hidden="true">▾</span>
        </button>
      </h2>
      {open && (
        <div id={`${id}-body`} className="jr-accordion-body">
          {children}
          {onNext && (
            <div className="jr-next-bar">
              <button type="button" className="jr-btn jr-btn-primary" onClick={onNext} disabled={nextDisabled}>
                Next Section <span aria-hidden="true">→</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function CoAuthorCard({ author, position, errors, onChange, onRemove, onMoveUp, onMoveDown }) {
  const bind = (key) => ({ value: author[key], onChange: (e) => onChange(key, e.target.value) })
  const name = `${author.givenName} ${author.familyName}`.trim()
  return (
    <div className="jr-author-card jr-coauthor-card" id={`coauthor-${author.id}`}>
      <div className="jr-author-head">
        <span className="jr-tag jr-tag-muted">Author {position}</span>
        <span className="jr-coauthor-name">{name || 'New co-author'}</span>
        <div className="jr-coauthor-tools">
          <button type="button" className="jr-icon-btn" onClick={onMoveUp} disabled={!onMoveUp}
            aria-label={`Move ${name || 'co-author'} up`} title="Move up">↑</button>
          <button type="button" className="jr-icon-btn" onClick={onMoveDown} disabled={!onMoveDown}
            aria-label={`Move ${name || 'co-author'} down`} title="Move down">↓</button>
          <button type="button" className="jr-icon-btn jr-remove" onClick={onRemove}
            aria-label={`Remove ${name || 'co-author'}`} title="Remove">Remove</button>
        </div>
      </div>
      <div className="jr-grid-2">
        <Field label="Given name" required invalid={errors.givenName}>
          <input type="text" {...bind('givenName')} autoFocus={!author.givenName} />
        </Field>
        <Field label="Family name" required invalid={errors.familyName}>
          <input type="text" {...bind('familyName')} />
        </Field>
      </div>
      <div className="jr-grid-2">
        <Field label="Email" required invalid={errors.email}
          hint={errors.email ? 'Enter a valid email address' : null}>
          <input type="email" {...bind('email')} />
        </Field>
        <Field label="Institution / affiliation">
          <input type="text" {...bind('affiliation')} />
        </Field>
      </div>
      <Field label={<><OrcidIcon /> ORCID iD</>} invalid={errors.orcid}
        hint={errors.orcid ? 'Use the format 0000-0000-0000-0000' : 'Optional'}>
        <input type="text" className="jr-mono-input" placeholder="0000-0000-0000-0000" {...bind('orcid')} />
      </Field>
    </div>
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
        Demonstration only. The {JOURNAL} and Evidentiary are fictional; no data is sent anywhere.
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

function ReadOnlyField({ label, required, value, flash, mono }) {
  return (
    <Field label={label} required={required}>
      <input
        type="text"
        readOnly
        aria-readonly="true"
        value={value}
        placeholder="Not yet identified"
        className={`jr-readonly ${mono ? 'mono' : ''} ${flash ? 'flash' : ''}`}
      />
    </Field>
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
