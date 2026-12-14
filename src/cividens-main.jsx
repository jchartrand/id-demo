import React from 'react'
import { createRoot } from 'react-dom/client'
import CiviDensSignIn from './CiviDensSignIn.jsx'
import { MESSAGE_TYPE } from './identity.js'
import './cividens.css'

function finish(identity) {
  if (window.opener) {
    window.opener.postMessage({ type: MESSAGE_TYPE, identity }, window.location.origin)
  }
  window.close()
}

function cancel() {
  window.close()
}

document.body.classList.add('cd-popup-body')
createRoot(document.getElementById('root')).render(
  <CiviDensSignIn onConfirmed={finish} onCancel={cancel} />
)
