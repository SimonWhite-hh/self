import * as v from './vault.js'
export async function auth(dialog, start) {
  const intro = window.selfIntro
  async function show() {
    window.Native?.startupStage?.('vault opened')
    await start()
    window.Native?.startupStage?.('page rendered')
    await intro?.reveal()
    document.body.dataset.ready = 'yes'
  }
  try {
    window.Native?.startupStage?.('auth started')
    const existing = await v.init()
    if (!localStorage.mode)
      localStorage.mode =
        existing && matchMedia('(prefers-color-scheme: dark)').matches
          ? '深色'
          : '浅色'
    document.body.classList.toggle('dark', localStorage.mode === '深色')
    document
      .querySelector('#theme')
      .setAttribute('aria-label', localStorage.mode)
    if (await v.openDevice()) return show()
  } catch (e) {
    dialog.innerHTML =
      '<h2>本机数据未能打开</h2><p>原数据已保留。若来自其他手机，请使用自己主动导出的加密备份。在原设备检查存储空间后重试。</p><button>重试</button>'
    dialog.querySelector('button').onclick = () => location.reload()
    dialog.oncancel = (e) => e.preventDefault()
    dialog.showModal()
    await intro?.reveal()
    return
  }
  dialog.innerHTML =
    '<form><h2>迁移旧版数据</h2><p>仅这一次需要原本机密码。以后打开 self 将直接进入今天。</p><input type=password required autocomplete=off placeholder="旧版密码"><p role=alert></p><button class=primary>迁移并进入</button></form>'
  dialog.oncancel = (e) => e.preventDefault()
  dialog.showModal()
  let busy = false
  async function enter(pass) {
    if (busy) return
    busy = true
    try {
      await v.openDevice(pass)
    } catch {
      busy = false
      dialog.querySelector('[role=alert]').textContent =
        '无法解锁，请检查密码或存储空间。原数据已保留。'
      return
    }
    delete window.bioLogin
    window.DeviceAuth?.clear()
    dialog.oncancel = null
    dialog.close()
    dialog.replaceChildren()
    await show()
  }
  if (window.DeviceAuth?.available()) {
    dialog.insertAdjacentHTML(
      'beforeend',
      ' <button id=bio>使用原生物识别迁移</button>',
    )
    window.bioLogin = (s) =>
      enter(
        new TextDecoder().decode(
          Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
        ),
      )
    dialog.querySelector('#bio').onclick = () => DeviceAuth.use('')
  }
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    enter(dialog.querySelector('input').value)
  }
  await intro?.reveal()
}
