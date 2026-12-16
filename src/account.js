// The demo Evidentiary account created on the registration page. It is kept only in this
// browser's localStorage so that the sign-in popup can use it; nothing leaves the browser.
import { DEMO_IDENTITY } from './identity.js'

const KEY = 'evidentiary-demo-account'
const CHANNEL = 'evidentiary-demo'

let channel = null
function getChannel() {
  if (!channel && 'BroadcastChannel' in window) channel = new BroadcastChannel(CHANNEL)
  return channel
}

export function saveAccount(account) {
  localStorage.setItem(KEY, JSON.stringify(account))
  getChannel()?.postMessage({ type: 'account-created', email: account.email })
}

export function loadAccount() {
  try {
    return JSON.parse(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

/** Calls onCreated(email) when the registration tab finishes creating an account. */
export function onAccountCreated(onCreated) {
  const ch = getChannel()
  if (!ch) return () => {}
  const handler = (e) => {
    if (e.data?.type === 'account-created') onCreated(e.data.email)
  }
  ch.addEventListener('message', handler)
  return () => ch.removeEventListener('message', handler)
}

/** Sends a confirmed identity to the journal page when the sign-in page has no opener to post to. */
export function broadcastIdentity(identity) {
  getChannel()?.postMessage({ type: 'identity-confirmed', identity })
}

/** Calls onIdentity(identity) when a sign-in page without an opener confirms an identity. */
export function onIdentityBroadcast(onIdentity) {
  const ch = getChannel()
  if (!ch) return () => {}
  const handler = (e) => {
    if (e.data?.type === 'identity-confirmed' && e.data.identity) onIdentity(e.data.identity)
  }
  ch.addEventListener('message', handler)
  return () => ch.removeEventListener('message', handler)
}

/** The identity to share: the registered account if the username matches it, else the demo one. */
export function identityFor(username) {
  const account = loadAccount()
  const match =
    account && (username == null || username.trim().toLowerCase() === account.email.toLowerCase())
  if (!match) return DEMO_IDENTITY
  return {
    givenName: account.givenName,
    familyName: account.familyName,
    email: account.email,
    affiliation: account.affiliation,
    orcid: account.orcid,
  }
}

/** Formats raw input as an ORCID iD: 0000-0000-0000-000X. */
export function formatOrcid(raw) {
  const chars = raw.toUpperCase().replace(/[^0-9X]/g, '').slice(0, 16)
  return chars.match(/.{1,4}/g)?.join('-') ?? ''
}

/** Checks the ORCID iD's check digit (ISO 7064 MOD 11-2). */
export function orcidChecksumOk(id) {
  const digits = id.replace(/-/g, '')
  if (!/^\d{15}[\dX]$/.test(digits)) return false
  let total = 0
  for (const ch of digits.slice(0, 15)) total = (total + Number(ch)) * 2
  const result = (12 - (total % 11)) % 11
  return digits[15] === (result === 10 ? 'X' : String(result))
}
