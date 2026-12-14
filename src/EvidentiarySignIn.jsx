import React, { useEffect, useState } from 'react'
import { DEMO_IDENTITY, REQUESTING_PARTY } from './identity.js'

const THANK_YOU_MS = 2000

function Logo() {
  return (
    <div className="cd-logo">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#0f5c4c" />
        <path d="M9 17.5l4.5 4.5L23 11" stroke="#fff" strokeWidth="3" fill="none"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span><strong>Evidentiary</strong></span>
    </div>
  )
}

/**
 * The Evidentiary sign-in screen. Used both inside the popup window and in the
 * in-page fallback dialog (when the browser blocks popups).
 */
export default function EvidentiarySignIn({ onConfirmed, onCancel }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  // 'form' | 'verifying' | 'passkey' | 'thanks' | 'signup' | 'signup-next'
  const [stage, setStage] = useState('form')
  const [signupName, setSignupName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')

  const canConfirm = username.trim() !== '' && password !== ''

  useEffect(() => {
    if (stage === 'verifying' || stage === 'passkey') {
      const t = setTimeout(() => setStage('thanks'), stage === 'passkey' ? 1500 : 700)
      return () => clearTimeout(t)
    }
    if (stage === 'thanks') {
      const t = setTimeout(() => onConfirmed(DEMO_IDENTITY), THANK_YOU_MS)
      return () => clearTimeout(t)
    }
  }, [stage, onConfirmed])

  function submit(e) {
    e.preventDefault()
    if (canConfirm) setStage('verifying')
  }

  return (
    <div className="cd-card" role="dialog" aria-labelledby="cd-title">
      <Logo />

      {stage === 'signup' ? (
        <form onSubmit={(e) => { e.preventDefault(); if (signupName.trim() && signupEmail.trim()) setStage('signup-next') }} noValidate>
          <h1 id="cd-title" className="cd-title">Welcome to Evidentiary.</h1>
          <p className="cd-explain">
            Evidentiary lets you confirm who you are once, then share verified details, such as your
            name, affiliation and ORCID iD, with the journals and services you choose. You stay in
            control of what's shared, and with whom.
          </p>
          <label className="cd-field">
            <span>Full name</span>
            <input type="text" autoComplete="name" value={signupName}
              onChange={(e) => setSignupName(e.target.value)} autoFocus />
          </label>
          <label className="cd-field">
            <span>Email</span>
            <input type="email" autoComplete="email" value={signupEmail}
              onChange={(e) => setSignupEmail(e.target.value)} />
          </label>
          <div className="cd-actions">
            <button type="button" className="cd-btn cd-btn-secondary" onClick={() => setStage('form')}>
              Back to sign in
            </button>
            <button type="submit" className="cd-btn cd-btn-primary"
              disabled={!signupName.trim() || !signupEmail.trim()}>
              Continue
            </button>
          </div>
        </form>
      ) : stage === 'signup-next' ? (
        <div>
          <h1 id="cd-title" className="cd-title">Welcome to Evidentiary.</h1>
          <div className="cd-placeholder">
            Here's where the Evidentiary account creation would begin…
          </div>
          <button type="button" className="cd-btn cd-btn-secondary cd-btn-block" onClick={() => setStage('form')}>
            Back to sign in
          </button>
        </div>
      ) : stage === 'thanks' ? (
        <div className="cd-thanks" role="status">
          <div className="cd-thanks-check" aria-hidden="true">✓</div>
          <h1 id="cd-title">Thank you</h1>
          <p>Your identity has been confirmed. Returning you to the journal…</p>
        </div>
      ) : stage === 'passkey' ? (
        <div className="cd-thanks" role="status">
          <div className="cd-spinner" aria-hidden="true" />
          <h1 id="cd-title">Use your passkey</h1>
          <p>Follow your device's prompt to sign in with your passkey.</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h1 id="cd-title" className="cd-title">Confirm your identity</h1>
          <p className="cd-prompt">
            You have been asked by <strong>{REQUESTING_PARTY}</strong> to confirm your identity.
          </p>

          <label className="cd-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="username webauthn"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={stage !== 'form'}
              autoFocus
            />
          </label>

          <label className="cd-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={stage !== 'form'}
            />
          </label>

          <div className="cd-actions">
            <button type="button" className="cd-btn cd-btn-secondary" onClick={onCancel}
              disabled={stage !== 'form'}>
              Cancel
            </button>
            <button type="submit" className="cd-btn cd-btn-primary"
              disabled={!canConfirm || stage !== 'form'}>
              {stage === 'verifying' ? 'Confirming…' : 'Confirm'}
            </button>
          </div>

          <div className="cd-divider"><span>or</span></div>

          <button type="button" className="cd-btn cd-btn-passkey"
            onClick={() => setStage('passkey')} disabled={stage !== 'form'}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="9" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M2 20c0-3.5 3-6 7-6 1.2 0 2.3.2 3.2.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="18" cy="13" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M18 15.5V21l1.5-1.2M18 18.5h1.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Sign in with a passkey
          </button>

          <p className="cd-signup">
            New to Evidentiary?{' '}
            <button type="button" className="cd-link" onClick={() => setStage('signup')}>
              Create an account
            </button>
          </p>

          <p className="cd-footnote">
            Evidentiary will share your verified name, email, affiliation and ORCID iD with this journal. Demo only — any
            username and password will be accepted.
          </p>
        </form>
      )}
    </div>
  )
}
