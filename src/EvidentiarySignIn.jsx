import React, { useEffect, useState } from 'react'
import { REQUESTING_PARTY } from './identity.js'
import { identityFor, loadAccount, onAccountCreated } from './account.js'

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
  // The registration page's "Go" button can open this page with ?username=, if the popup is gone.
  const prefill = new URLSearchParams(window.location.search).get('username')
  const [username, setUsername] = useState(prefill ?? '')
  const [password, setPassword] = useState('')
  // 'form' | 'verifying' | 'passkey' | 'thanks'
  const [stage, setStage] = useState('form')
  const [newAccount, setNewAccount] = useState(Boolean(prefill))
  const [identity, setIdentity] = useState(null)

  // When the registration tab finishes, fill in the new username here.
  useEffect(() => onAccountCreated((email) => {
    setUsername(email)
    setPassword('')
    setNewAccount(true)
    window.focus()
  }), [])

  function openSignup() {
    window.open(`${import.meta.env.BASE_URL}evidentiary-signup.html`, '_blank')
  }

  const canConfirm = username.trim() !== '' && password !== ''

  useEffect(() => {
    if (stage === 'verifying' || stage === 'passkey') {
      const t = setTimeout(() => {
        // A passkey signs in the registered account if there is one.
        setIdentity(identityFor(stage === 'passkey' ? loadAccount()?.email ?? null : username))
        setStage('thanks')
      }, stage === 'passkey' ? 1500 : 700)
      return () => clearTimeout(t)
    }
    if (stage === 'thanks') {
      const t = setTimeout(() => onConfirmed(identity), THANK_YOU_MS)
      return () => clearTimeout(t)
    }
  }, [stage, onConfirmed, identity, username])

  function submit(e) {
    e.preventDefault()
    if (canConfirm) setStage('verifying')
  }

  return (
    <div className="cd-card" role="dialog" aria-labelledby="cd-title">
      <Logo />

      {stage === 'thanks' ? (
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
          {newAccount && (
            <p className="cd-banner" role="status">
              ✓ Your Evidentiary account is ready. Enter your password to continue.
            </p>
          )}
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
            <button type="button" className="cd-link" onClick={openSignup}>
              Create an account
            </button>
            <span className="cd-newtab"> (opens in a new tab)</span>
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
