import { seal } from './vault.js'

// CryptoKey stays nonextractable. All data remains in the local app origin.
self.onmessage = async ({ data: { key, data } }) => {
  try {
    self.postMessage({ ok: true, box: await seal(key, data) })
  } catch (error) {
    self.postMessage({ ok: false, error: error.message })
  }
}

self.postMessage({ ready: true })
