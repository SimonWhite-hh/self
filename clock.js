const pad = (n) => String(n).padStart(2, '0')
export function attachClocks(parent) {
  for (const input of parent.querySelectorAll(
    'input[type=time],input[type=datetime-local]',
  )) {
    const full = input.type === 'datetime-local'
    const day = document.createElement('input')
    const button = document.createElement('button')
    const value = input.value
    input.type = 'hidden'
    button.type = 'button'
    button.className = 'pick-time'
    button.dataset.field = input.name
    let time = (full ? value.split('T')[1] : value)?.slice(0, 5) || ''
    if (full) {
      day.type = 'date'
      day.value = value.slice(0, 10)
      input.after(day)
      day.oninput = () => {
        if (!day.value) time = ''
        update()
      }
    }
    function update() {
      button.textContent = time || '选择时间'
      day.setCustomValidity(full && day.value && !time ? '请选择截止时间' : '')
      input.value = full
        ? day.value && time
          ? day.value + 'T' + time
          : ''
        : time
    }
    button.onclick = () =>
      dial(full ? time : input.value.slice(0, 5), input.required, (t) => {
        time = t
        if (full) {
          if (!time) day.value = ''
          else if (!day.value)
            day.value =
              parent.querySelector('[name=date]')?.value ||
              new Date().toLocaleDateString('sv-SE')
        }
        update()
      })
    ;(full ? day : input).after(button)
    update()
  }
}
function dial(initial, required, commit) {
  const panel = document.createElement('dialog')
  panel.className = 'clock-panel'
  panel.setAttribute('aria-label', '选择时间')
  panel.innerHTML =
    '<h3>时间</h3><div class="readout"><button aria-label="小时"></button> : <button aria-label="分钟"></button></div><div class="dial" tabindex="0" role="group" aria-label="内圈小时，外圈分钟"><i></i><i></i></div><div class="row"><button class="clear-time">清空</button><span class=grow></span><button class="dismiss">取消</button><button class="primary">确定</button></div>'
  document.body.append(panel)
  const face = panel.querySelector('.dial'),
    digits = panel.querySelectorAll('.readout button')
  const values = (initial || '00:00').split(':').map(Number),
    limits = [24, 60]
  let active = 0,
    drag = null
  const ticks = []
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < limits[ring]; i++) {
      const a = (i * 2 * Math.PI) / limits[ring],
        r = ring ? 43 : 29
      const node = document.createElement('span')
      node.style.left = 50 + r * Math.sin(a) + '%'
      node.style.top = 50 - r * Math.cos(a) + '%'
      node.className = ring ? 'minute' : 'hour'
      if (!ring || i % 5 === 0) node.textContent = pad(i)
      else node.classList.add('dot')
      face.append(node)
      ticks.push({ node, ring, i })
    }
  }
  function draw() {
    digits.forEach((b, i) => {
      b.textContent = pad(values[i])
      b.classList.toggle('active', active === i)
      face.children[i].style.transform =
        'rotate(' + (values[i] * 360) / limits[i] + 'deg)'
    })
    for (const { node, ring, i } of ticks) {
      node.classList.toggle('chosen', values[ring] === i)
      const distance = Math.abs(values[ring] - i)
      node.style.visibility =
        ring && (distance === 1 || distance === 59) ? 'hidden' : 'visible'
      if (node.classList.contains('dot'))
        node.textContent = values[ring] === i ? pad(i) : ''
    }
  }
  digits.forEach(
    (b, i) =>
      (b.onclick = () => {
        active = i
        draw()
        face.focus()
      }),
  )
  function pointer(e) {
    const rect = face.getBoundingClientRect(),
      x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2
    if (Math.hypot(x, y) < rect.width * 0.08) return
    if (e.type === 'pointerdown') {
      active = Math.hypot(x, y) > rect.width * 0.36 ? 1 : 0
      drag = e.pointerId
      face.setPointerCapture(drag)
    }
    if (drag !== e.pointerId) return
    const n = limits[active]
    values[active] =
      (n + Math.round((Math.atan2(x, -y) * n) / (2 * Math.PI))) % n
    draw()
  }
  face.onpointerdown = face.onpointermove = pointer
  face.onlostpointercapture = () => (drag = null)
  function step(delta) {
    const n = limits[active]
    values[active] = (values[active] + delta + n) % n
    draw()
  }
  face.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      step(Math.sign(e.deltaY))
    },
    { passive: false },
  )
  panel.onkeydown = (e) => {
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    step(['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1)
  }
  const clear = panel.querySelector('.clear-time')
  clear.hidden = required
  clear.onclick = () => {
    commit('')
    panel.close()
  }
  panel.querySelector('.dismiss').onclick = () => panel.close()
  panel.querySelector('.primary').onclick = () => {
    commit(values.map(pad).join(':'))
    panel.close()
  }
  panel.onclose = () => panel.remove()
  draw()
  panel.showModal()
}
