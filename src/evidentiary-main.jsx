import React from 'react'
import { createRoot } from 'react-dom/client'
import EvidentiarySignIn from './EvidentiarySignIn.jsx'
import { MESSAGE_TYPE } from './identity.js'
import { broadcastIdentity } from './account.js'
import './evidentiary.css'

function finish(identity) {
  if (window.opener && !window.opener.closed) {
    window.opener.postMessage({ type: MESSAGE_TYPE, identity }, window.location.origin)
  } else {
    // Opened from the registration tab after the original popup was closed.
    broadcastIdentity(identity)
  }
  window.close()
}

function cancel() {
  window.close()
}

document.body.classList.add('cd-popup-body')
createRoot(document.getElementById('root')).render(
  <EvidentiarySignIn onConfirmed={finish} onCancel={cancel} />
)
