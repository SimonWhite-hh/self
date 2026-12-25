export const rhythms = {
  练1休1: [1, 1],
  练3休1: [3, 1],
  练4休3: [4, 3],
  练5休2: [5, 2],
}
export function cyclePosition(config, date) {
  if (!config || config.mode !== '训练节奏' || date < config.date)
    return undefined
  const rhythm = rhythms[config.rhythm]
  if (!rhythm) return undefined
  const length = rhythm[0] + rhythm[1]
  const offset =
    Number.isInteger(config.phase) && config.phase >= 0 && config.phase < length
      ? config.phase
      : 0
  // ISO date-only strings use midnight UTC, so DST cannot shorten a calendar day.
  return (
    ((Date.parse(date) - Date.parse(config.date)) / 86400000 + offset) % length
  )
}
export function daySlot(config, date) {
  const index = cyclePosition(config, date)
  if (index === undefined) return undefined
  return index < rhythms[config.rhythm][0] ? index : -1
}
export function effectiveRule(rules, date) {
  return rules.reduce(
    (best, rule) =>
      rule.date <= date && (!best || best.date < rule.date) ? rule : best,
    undefined,
  )
}
export const baselineDate = '0001-01-01'
export function weekFor(date, rule, versions, fallback) {
  const version = effectiveRule(versions, date)
  if (Array.isArray(rule?.week) && (!version || rule.date > version.date))
    return rule.week
  return version?.week ?? fallback
}
export function plannedPart(date, rule, week) {
  if (rule?.end && date > rule.end) return undefined
  const rhythm = rule?.mode === '训练节奏'
  const key = rhythm
    ? daySlot(rule, date)
    : '日一二三四五六'[new Date(date).getUTCDay()]
  const plan = rhythm
    ? rule.slots?.[key]
    : (rule?.scheduledWeek || week).find((x) => x.day === key)
  const a = rule?.aerobic
  if (!plan || !a || (!a.every && !a.days.includes(String(key)))) return plan
  const parts = plan.parts || [plan]
  if (
    parts.some(
      (p) =>
        p.name === '有氧' ||
        parseMoves(p.moves).some((s) => s.mode === '有氧' && s.name === a.name),
    )
  )
    return plan
  return {
    ...plan,
    name: plan.name + '、有氧',
    parts: [
      ...parts,
      {
        name: '有氧',
        moves: a.name + ' 有氧 ' + a.minutes + (a.km ? ' ' + a.km : ''),
      },
    ],
  }
}
export function parseMoves(text = '') {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => {
      const aerobic = s.match(
        /^(.+?)\s+有氧\s+(\d+(?:\.\d+)?)(?:\s+(\d+(?:\.\d+)?))?$/,
      )
      if (aerobic) {
        if (!+aerobic[2] || (aerobic[3] && !+aerobic[3]))
          throw Error('有氧时长与选填距离必须大于零')
        return [
          {
            name: aerobic[1],
            mode: '有氧',
            minutes: +aerobic[2],
            km: aerobic[3] ? +aerobic[3] : null,
          },
        ]
      }
      const body = s.match(
        /^(.+?)\s+自重\s+(\d+)\s+(\d+)(?:\s+(\d+(?:\.\d+)?))?$/,
      )
      if (body) {
        if (!+body[2] || +body[2] > 100 || !+body[3])
          throw Error('请检查自重组数和次数')
        return Array.from({ length: +body[2] }, () => ({
          name: body[1],
          mode: '自重',
          kg: body[4] || '0',
          reps: body[3],
        }))
      }
      const m = s.match(/^(.+?)\s+(\d+)\s+(\d+(?:\.\d+)?)\s+(\d+)$/)
      if (!m) return [{ name: s }]
      if (!+m[2] || +m[2] > 100 || !+m[4])
        throw Error('请填写 1–100 组和正整数次数')
      return Array.from({ length: +m[2] }, () => ({
        name: m[1],
        kg: m[3],
        reps: m[4],
      }))
    })
}
// Keep the per-set storage used in v0.3. Different weights or partial completion stay separate.
export function exercises(sets) {
  const groups = []
  sets.forEach((s, start) => {
    const prev = groups.at(-1)
    if (
      prev &&
      prev.part === s.part &&
      prev.name === s.name &&
      (prev.mode || '力量') === (s.mode || '力量') &&
      s.mode !== '有氧' &&
      prev.kg === s.kg &&
      prev.reps === s.reps &&
      !!prev.done === !!s.done &&
      prev.block === s.block
    )
      prev.count++
    else groups.push({ ...s, start, count: 1 })
  })
  return groups
}
export function series(history) {
  const result = new Map()
  for (const w of [...history].sort((a, b) => a.date.localeCompare(b.date))) {
    if (w.off) continue
    for (const s of w.sets || []) {
      if (!s.done) continue
      const group = s.part || w.name
      if (!result.has(group)) result.set(group, new Map())
      const part = result.get(group)
      const name =
        s.mode === '有氧' || s.mode === '自重'
          ? s.name + ' · ' + s.mode
          : s.name
      if (!part.has(name)) part.set(name, [])
      const values = part.get(name)
      if (values.at(-1)?.date !== w.date)
        values.push({ date: w.date, kg: null, reps: 0, count: 0, time: '' })
      const p = values.at(-1)
      if (s.mode === '有氧') {
        p.mode = s.mode
        p.minutes = (p.minutes || 0) + Number(s.minutes)
        if (s.km) p.km = +(Number(p.km || 0) + Number(s.km)).toFixed(3)
        continue
      }
      if (s.mode === '自重') p.mode = s.mode
      if (s.kg != null && s.kg !== '') p.kg = Math.max(p.kg || 0, Number(s.kg))
      p.reps += Number(s.reps || 0)
      p.count++
      if (s.at && s.at > p.time) p.time = s.at
    }
  }
  return result
}

export function trendChart(values, esc, gap = 76) {
  const mode = values[0]?.mode
  const cardio = mode === '有氧',
    body = mode === '自重'
  const left = cardio ? '时长 min' : body ? '总次数' : '最大重量 kg'
  const right = cardio
    ? values.some((p) => p.km)
      ? '距离 km'
      : ''
    : body
      ? '组数'
      : '总次数'
  if (cardio || body)
    values = values.map((p) => ({
      ...p,
      kg: cardio ? p.minutes : p.reps,
      reps: cardio ? (p.km ?? null) : p.count,
    }))
  const maxKg = Math.max(1, ...values.map((p) => p.kg || 0)),
    maxCount = Math.max(
      2,
      Math.ceil(Math.max(...values.map((p) => p.reps)) * 0.65) * 2,
    )
  const axis = (max) =>
    [max, max / 2, 0]
      .map((x) => '<span>' + Number(x.toFixed(2)) + '</span>')
      .join('')
  const width = values.length * gap,
    dx = gap
  function trace(key, max, color) {
    const points = values.flatMap((p, i) =>
      p[key] == null
        ? []
        : [
            [
              dx * (i + 0.5),
              135 - (110 * p[key]) / max,
              p[key],
              (p.kg || 0) / maxKg >= p.reps / maxCount,
            ],
          ],
    )
    return (
      '<g fill="' +
      color +
      '"><polyline fill="none" stroke="' +
      color +
      '" stroke-width="2.2" stroke-linejoin="round" points="' +
      points.map(([x, y]) => x + ',' + y).join(' ') +
      '"/>' +
      points
        .map(
          ([x, y, n, higher]) =>
            '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="3"/><text x="' +
            x +
            '" y="' +
            (y + ((key === 'kg') === higher ? -9 : 16)) +
            '">' +
            n +
            '</text>',
        )
        .join('') +
      '</g>'
    )
  }
  return (
    '<div class="legend"><span>' +
    left +
    '</span><span>' +
    right +
    '</span></div><div class="trend"><div>' +
    axis(maxKg) +
    '</div><div class="plot" tabindex="0"><svg width="' +
    width +
    '" height="180" role="img" aria-label="按训练时间排列的' +
    left +
    ' ' +
    right +
    '">' +
    [25, 80, 135]
      .map(
        (y) =>
          '<path stroke="currentColor" opacity=".14" d="M0 ' +
          y +
          'H' +
          width +
          '"/>',
      )
      .join('') +
    trace('kg', maxKg, 'var(--mass)') +
    trace('reps', maxCount, 'var(--reps)') +
    values
      .map(
        (p, i) =>
          '<text fill="currentColor" x="' +
          dx * (i + 0.5) +
          '" y="173">' +
          esc(p.date) +
          '</text>',
      )
      .join('') +
    '</svg></div><div>' +
    (right ? axis(maxCount) : '') +
    '</div></div>'
  )
}
export function installSelection(container, remove, move) {
  const strip = document.createElement('div')
  strip.className = 'selection-strip'
  strip.innerHTML =
    '<button>取消</button><button class=bin aria-label="删除"><svg viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17"/></svg>删除</button><button class="move-selection" hidden>移动</button><span></span>'
  document.body.append(strip)
  const moveButton = strip.querySelector('.move-selection')
  const selected = new Map()
  const target = (e) => e.target.closest('[data-exercise],[data-remove]')
  const key = (el) =>
    JSON.stringify([el.dataset.remove, el.dataset.child, el.dataset.exercise])
  const group = (el) =>
    el.dataset.exercise != null
      ? 'exercise'
      : el.dataset.child != null
        ? 'child:' + el.dataset.remove
        : el.dataset.entry || 'task'
  let timer,
    down,
    swallow = false
  function cancelHold() {
    clearTimeout(timer)
    down = null
  }
  function reset() {
    cancelHold()
    selected.clear()
    moveButton.hidden = true
    strip.classList.remove('has-move')
    document.body.classList.remove('selecting')
    document.querySelector('nav').inert = false
    container
      .querySelectorAll('.selected')
      .forEach((el) => el.classList.remove('selected'))
  }
  function toggle(el) {
    if (selected.size && group(el) !== group(selected.values().next().value))
      return
    const id = key(el)
    if (selected.has(id)) {
      selected.delete(id)
      el.classList.remove('selected')
    } else {
      selected.set(id, el)
      el.classList.add('selected')
    }
    if (!selected.size) return reset()
    document.body.classList.add('selecting')
    document.querySelector('nav').inert = true
    strip.querySelector('span').textContent = '已选 ' + selected.size + ' 项'
    moveButton.hidden = !move || group(el) !== 'tip'
    strip.classList.toggle('has-move', !moveButton.hidden)
  }
  function hold(el) {
    cancelHold()
    swallow = true
    if (!selected.has(key(el))) toggle(el)
  }
  container.addEventListener('pointerdown', (e) => {
    swallow = false
    if (e.target.closest('.locate-today')) reset()
    if (
      e.target.closest('button:not(.task-main,.edit-exercise,.paper-face),input,summary,a')
    )
      return
    const el = target(e)
    if (!el || !e.isPrimary || e.button !== 0 || selected.size) return
    down = e
    timer = setTimeout(() => hold(el), 500)
  })
  container.addEventListener('pointermove', (e) => {
    if (
      down &&
      Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 9
    )
      cancelHold()
  })
  for (const name of ['pointerup', 'pointercancel', 'scroll'])
    document.addEventListener(name, cancelHold, true)
  container.addEventListener('contextmenu', (e) => {
    const el = target(e)
    if (
      el &&
      !e.target.closest('button:not(.task-main,.edit-exercise,.paper-face),input,summary,a')
    ) {
      e.preventDefault()
      hold(el)
    }
  })
  document.addEventListener(
    'click',
    (e) => {
      if (
        !selected.size ||
        strip.contains(e.target) ||
        e.target.closest('dialog')
      )
        return
      if (e.target.closest('.locate-today')) return reset()
      e.stopImmediatePropagation()
      e.preventDefault()
      const el = target(e)
      if (!swallow) {
        if (el) toggle(el)
        else reset()
      }
      swallow = false
    },
    true,
  )
  strip.querySelector('button').onclick = reset
  moveButton.onclick = () => { if (selected.size && !moveButton.hidden) move([...selected.values()]) }
  strip.querySelector('.bin').onclick = async () => {
    if (!selected.size) return
    const button = strip.querySelector('.bin')
    button.disabled = true
    try {
      await remove([...selected.values()])
    } catch (error) {
      alert(error.message)
    } finally {
      button.disabled = false
    }
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) reset()
  })
  const back = window.selfBack
  window.selfBack = () => {
    if (!selected.size || document.querySelector('dialog[open]')) return back()
    reset()
    return true
  }
  return reset
}
