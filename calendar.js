// Each gesture belongs to the surface on which it begins.
export function installPager(root, selector, move) {
  let down,
    block = false,
    lastWheel = 0
  const turn = (delta, previous) => {
    const focused = document.activeElement.closest(selector)
    const oldSurfaces=[...root.querySelectorAll(selector)]
    const index=Math.max(0,oldSurfaces.indexOf(previous||focused))
    move(delta)
    const surface = root.matches?.(selector) ? root : root.querySelectorAll(selector)[index] || root.querySelector(selector)
    if (surface && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      surface.animate([{ transform: 'translateX(' + (delta * 32) + 'px)', opacity: .65 },
        { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.22,.61,.36,1)' })
    if (focused) root.querySelector(selector)?.focus({ preventScroll: true })
  }
  root.addEventListener(
    'pointerdown',
    (e) => {
      block = false
      const surface = e.target.closest(selector)
      down =
        surface &&
        !e.target.closest('.locate-today,input,textarea,select') &&
        e.isPrimary &&
        e.button === 0
          ? { surface, x: e.clientX, y: e.clientY, id: e.pointerId }
          : null
    },
    true,
  )
  function resetDrag() {
    if (down?.surface.isConnected) {
      down.surface.style.removeProperty('transform')
      down.surface.style.removeProperty('transition')
    }
  }
  root.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y
    if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)*1.45) return
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      down.surface.style.transition = 'none'
      down.surface.style.transform = 'translateX(' + Math.max(-42,Math.min(42,dx*.23)) + 'px)'
    }
  })
  root.addEventListener('pointercancel', () => { resetDrag(); down = null })
  root.addEventListener(
    'pointerup',
    (e) => {
      if (!down || down.id !== e.pointerId) return
      const { x, y, surface } = down
      resetDrag()
      down = null
      const dx = e.clientX - x
      if (
        !surface.isConnected ||
        Math.abs(dx) < 46 ||
        Math.abs(dx) < Math.abs(e.clientY - y) * 1.45
      )
        return
      block = true
      turn(dx < 0 ? 1 : -1, surface)
    },
    true,
  )
  root.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('.locate-today')) {
        down = null
        block = false
        return
      }
      if (block && e.detail) {
        e.stopImmediatePropagation()
        e.preventDefault()
        block = false
      }
    },
    true,
  )
  root.addEventListener('keydown', (e) => {
    if (
      !e.target.closest(selector) ||
      e.target.closest('input,textarea,select') ||
      !['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)
    )
      return
    e.preventDefault()
    turn(['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 1)
  })
  root.addEventListener(
    'wheel',
    (e) => {
      const surface = e.target.closest(selector)
      if (!surface || e.ctrlKey) return
      const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      if (
        !horizontal &&
        surface.matches('.agenda,.journal-timeline,.journal-month,.ledger-month,.ledger-content,.date-grid,.train-date') &&
        !e.shiftKey &&
        document.documentElement.scrollHeight > innerHeight
      )
        return
      e.preventDefault()
      if (e.timeStamp - lastWheel < 260 && lastWheel) return
      lastWheel = e.timeStamp
      turn((horizontal ? e.deltaX : e.deltaY) > 0 ? 1 : -1)
    },
    { passive: false },
  )
}
export function yearPicker(month, date, start, shift, choose) {
  let year = Number(month.slice(0, 4))
  const dialog = document.createElement('dialog')
  dialog.className = 'year-picker'
  const render = () => {
    dialog.innerHTML =
      '<div class="row year-heading"><button data-year-step="-1" aria-label="上一年">‹</button><h2 class=grow>' +
      year +
      ' 年</h2><button data-year-step="1" aria-label="下一年">›</button><button class=back>返回</button></div><div class=year-grid>' +
      Array.from({ length: 12 }, (_, i) => {
        const m = year + '-' + String(i + 1).padStart(2, '0'),
          first = start(m + '-01')
        const days = Array.from({ length: 42 }, (_, j) => {
          const d = shift(first, j)
          return (
            '<span class="' +
            (d === date ? 'marked' : '') +
            '">' +
            (d.startsWith(m) ? Number(d.slice(8)) : '') +
            '</span>'
          )
        }).join('')
        return (
          '<button data-month="' +
          m +
          '" class="' +
          (m === month ? 'current' : '') +
          '"><b>' +
          (i + 1) +
          '月</b><div>' +
          days +
          '</div></button>'
        )
      }).join('') +
      '</div>'
  }
  dialog.onclick = (e) => {
    const step = e.target.closest('[data-year-step]')
    if (step) { year += Number(step.dataset.yearStep); render(); return }
    const m = e.target.closest('[data-month]')
    if (m) {
      dialog.close()
      choose(m.dataset.month)
    } else if (e.target.closest('.back')) dialog.close()
  }
  dialog.onclose = () => dialog.remove()
  installPager(dialog, '.year-picker', (delta) => {
    year += delta
    render()
    dialog.focus()
  })
  render()
  document.body.append(dialog)
  dialog.showModal()
}
