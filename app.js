const $ = (s) => document.querySelector(s),
  main = $('section'),
  side = $('aside'),
  modal = $('dialog')
const pages = '今天 待办 健身 Tips 记账 成长 小记'.split(' '),
  colors = [
    'EFF7F7',
    'E7ECFA',
    'F8EEE8',
    'EDF4EE',
    'FBF7EE',
    'F1EEF7',
    'F8EFF2',
  ],
  inks = ['397F87', '46688a', '99573f', '427058', 'B28739', '695683', 'A5687A']
const nights = [
  '142326',
  '191F34',
  '2C211F',
  '162822',
  '282219',
  '241E30',
  '2E222B',
]
let page = 0
window.selfInsets = (edges) => {
  if (
    !Array.isArray(edges) ||
    edges.length !== 4 ||
    !edges.every(Number.isFinite)
  )
    return
  const root = document.documentElement
  root.classList.add('edge-window')
  document.body.classList.toggle('ime-visible', edges[3] > 100)
  ;['left', 'top', 'right', 'bottom'].forEach((side, i) =>
    root.style.setProperty('--safe-' + side, Math.max(0, edges[i]) + 'px'),
  )
}
if (window.Native?.safeArea) {
  window.selfInsets(JSON.parse(Native.safeArea()))
  new ResizeObserver(([entry]) =>
    document.body.style.setProperty(
      '--nav-space',
      Math.ceil(entry.target.getBoundingClientRect().height) + 10 + 'px',
    ),
  ).observe($('nav'))
}
function barAppearance() {
  if (
    !window.Native?.appearance ||
    document.body.classList.contains('starting')
  )
    return
  const dark = document.body.classList.contains('dark')
  const rgb = parseInt(colors[page], 16)
  const background = dark ? parseInt(nights[page], 16) : rgb
  window.Native.appearance(dark, background)
}
window.addEventListener('self-intro-finished', barAppearance)
function paint() {
  barAppearance()
  document.body.dataset.module = pages[page]
  const b = document.body.style
  b.setProperty('--bg', '#' + colors[page])
  b.setProperty('--accent', '#' + inks[page])
  b.setProperty('--night', '#' + nights[page])
  $('#tip-manage').hidden = page !== 3
  $('header strong').textContent = pages[page]
  $('header span').textContent = (
    page === 2
      ? new Date(trainingDay + 'T12:00')
      : page === 1
        ? new Date(date + 'T12:00')
        : new Date()
  )
    .toLocaleDateString('zh-CN', {
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    })
    .replace('周', ' 周')
  $('nav').innerHTML =
    '<b>self</b>' +
    pages
      .map(
        (s, i) =>
          '<button class="' +
          (i === page ? 'active' : '') +
          '">' +
          s +
          '</button>',
      )
      .join('')
  document.querySelectorAll('nav button').forEach(
    (el, i) =>
      (el.onclick = () => {
        page = i
        window.scrollTo(0, 0)
        paint()
      }),
  )
  $('nav .active').scrollIntoView({ block: 'nearest', inline: 'nearest' })
  render()
}
import { attachClocks } from './clock.js'
function appearance() {
  const legacy = localStorage.mode === '系统'
  if (legacy)
    localStorage.mode = matchMedia('(prefers-color-scheme: dark)').matches
      ? '深色'
      : '浅色'
  const dark = localStorage.mode === '深色'
  document.body.classList.toggle('dark', dark)
  barAppearance()
  $('#theme').setAttribute('aria-label', dark ? '深色' : '浅色')
}
$('#theme').onclick = () => {
  localStorage.mode = document.body.classList.contains('dark') ? '浅色' : '深色'
  appearance()
}
appearance()
import { auth } from './auth.js'
import * as v from './vault.js'

const iso = (d) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const today = () => iso(new Date()),
  shift = (date, n) => {
    const d = new Date(date + 'T12:00')
    d.setDate(d.getDate() + n)
    return iso(d)
  }
let date = today(),
  month = date.slice(0, 7),
  overview = '',
  status = '',
  ready = false
const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
const card = (title, html = '') =>
  '<article><h3>' + esc(title) + '</h3>' + html + '</article>'
const row = (...s) => '<div class=row>' + s.join('') + '</div>'
const small = (t) => '<small>' + esc(t) + '</small>'
const item = (t, ...buttons) =>
  '<div class="row item"><div class=grow>' +
  t +
  '</div>' +
  buttons.join('') +
  '</div>'
let handlers = []
function btn(t, fn, cls = '') {
  return (
    '<button class="' +
    cls +
    (/^(task-check|check-exercise)/.test(cls)
      ? '" aria-pressed="' + (t === '✓')
      : '') +
    '" data-i="' +
    (handlers.push(fn) - 1) +
    '">' +
    esc(t) +
    '</button>'
  )
}
// Track displacement independently of the visual checked state.
let touchOrigin, touchMoved=false, lastInteraction=0
window.addEventListener('pointerdown',e=>{
  lastInteraction=performance.now()
  if(e.isPrimary){touchMoved=false;touchOrigin=e.pointerType==='touch'?[e.clientX,e.clientY,e.pointerId]:null}
},true)
window.addEventListener('pointermove',e=>{
  if(e.buttons || touchOrigin)lastInteraction=performance.now()
  if(touchOrigin&&e.pointerId===touchOrigin[2]&&Math.hypot(e.clientX-touchOrigin[0],e.clientY-touchOrigin[1])>10)touchMoved=true
},true)
window.addEventListener('pointercancel',()=>{if(touchOrigin)touchMoved=true;touchOrigin=null;lastInteraction=performance.now()},true)
window.addEventListener('pointerup',()=>{touchOrigin=null;lastInteraction=performance.now()},true)
window.addEventListener('scroll',()=>{lastInteraction=performance.now()},true)
window.addEventListener('click',e=>{
  if(e.detail&&touchMoved){e.preventDefault();e.stopImmediatePropagation();touchMoved=false}
},true)
let press, consumedButton
function cancelCheck() {
  if (!press) return
  consumedButton = press.button
  clearTimeout(press.timer)
  press = null
}
function activate(control) {
  const action = handlers[control.dataset.i]
  if (action) {
    try { Promise.resolve(action()).catch(showError) } catch (error) { showError(error) }
  }
}
function checkControl(target) {
  const button = target.closest('.task-check,.check-exercise')
  return button?.closest('[data-user],.exercise') ? button : null
}
document.addEventListener('pointerdown', e => {
  cancelCheck()
  if (!e.isPrimary) return
  consumedButton = null
  const button = checkControl(e.target)
  if (!button || e.button !== 0 || document.body.classList.contains('selecting')) return
  press = {
    button,
    x: e.clientX,
    y: e.clientY,
    id: e.pointerId,
    start: e.timeStamp,
    scroll: scrollY,
    timer: setTimeout(cancelCheck, 500),
  }
}, true)
function moved(e) {
  return Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9
}
document.addEventListener('pointermove', e => {
  if (press && press.id === e.pointerId && moved(e)) cancelCheck()
}, true)
document.addEventListener('pointercancel', cancelCheck, true)
window.addEventListener('blur', cancelCheck)
document.addEventListener('pointerup', e => {
  if (!press || press.id !== e.pointerId) return
  const {button, start, scroll} = press
  const valid = !moved(e) && !touchMoved && Math.abs(scrollY - scroll) <= 3 &&
    e.timeStamp - start < 500 && button.isConnected &&
    (!e.isTrusted || checkControl(document.elementFromPoint(e.clientX,e.clientY) || button) === button) &&
    !document.body.classList.contains('selecting')
  clearTimeout(press.timer)
  press = null
  if (!valid) {
    consumedButton = button
    return
  }
  if (e.pointerType === 'touch' || e.pointerType === 'pen') {
    // Commit once, before the browser's compatibility click.
    consumedButton = button
    activate(button)
  }
}, true)
document.addEventListener('click', e => {
  if (!e.detail || document.body.classList.contains('selecting')) return
  const button = checkControl(e.target)
  if (!button) return
  const compatibilityClick = e.pointerType === 'touch' ||
    e.pointerType === 'pen' || e.sourceCapabilities?.firesTouchEvents
  if (consumedButton === button || compatibilityClick) {
    consumedButton = null
    e.preventDefault()
    e.stopImmediatePropagation()
  }
}, true)
function updateCheckButton(button, checked) {
  if (button.getAttribute('aria-pressed') === String(checked)) return false
  button.textContent = checked ? '✓' : '○'
  button.setAttribute('aria-pressed', String(checked))
  button.classList.add('check-feedback')
  return true
}
document.addEventListener('click', (e) => {
  const control = e.target.closest('button[data-i]')
  if (control) activate(control)
})
function showError(e) {
  alert(e.message || e)
}
import { taskForm } from './task-ui.js'
function removable(x, child) {
  return (
    ' data-remove="' +
    esc(x.id) +
    '" data-version="' +
    esc(v.rows[x.id]?.rev) +
    '"' +
    (child ? ' data-child="' + esc(child.id) + '"' : '')
  )
}
function editable(x, open, content) {
  const key = handlers.push(open) - 1
  return (
    '<div class="editable" tabindex="0" data-entry="' +
    esc(x.kind) +
    '" data-open="' +
    key +
    '"' +
    removable(x) +
    '>' +
    content +
    '</div>'
  )
}
document.addEventListener('click', (e) => {
  const entry = e.target.closest('[data-open]')
  if (
    entry?.classList.contains('tag-line') &&
    e.detail &&
    e.clientX >=
      entry.querySelector('.tag-edit').getBoundingClientRect().left - 8
  )
    return
  if (entry && !e.target.closest('button,input,summary,a'))
    handlers[entry.dataset.open]()
})
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Enter' &&
    !document.body.classList.contains('selecting') &&
    e.target.matches('[data-open]')
  )
    handlers[e.target.dataset.open]()
})
function form(title, fields, values, submit) {
  modal.innerHTML =
    '<form><h2 tabindex=-1 autofocus>' +
    esc(title) +
    '</h2>' +
    fields
      .map(([k, label, type = 'text', val, req = false]) => {
        const x = values[k] ?? val ?? '',
          attr = ' name="' + k + '" ' + (req ? ' required' : '')
        return (
          '<label>' +
          esc(label) +
          (Array.isArray(type)
            ? '<select' +
              attr +
              '>' +
              type
                .map(
                  (o) =>
                    '<option ' +
                    (o == x ? 'selected' : '') +
                    '>' +
                    esc(o) +
                    '</option>',
                )
                .join('') +
              '</select>'
            : type === 'area'
              ? '<textarea' + attr + '>' + esc(x) + '</textarea>'
              : '<input' +
                attr +
                ' type="' +
                type +
                '" step="any" value="' +
                esc(x) +
                '">') +
          '</label>'
        )
      })
      .join('') +
    '<button class=primary>保存</button> <button type=button id=cancel>取消</button></form>'
  for (const picker of modal.querySelectorAll('select[name^="childScope"]')) {
    const suffix = picker.name.slice(10)
    const fields = ['childFrom', 'childThrough'].map((k) =>
      modal.querySelector('[name="' + k + suffix + '"]'),
    )
    picker.onchange = () =>
      fields.forEach((el) => {
        el.disabled = picker.value !== '指定日期范围'
        el.closest('label').hidden = el.disabled
      })
    picker.onchange()
  }
  if (title === '待办') {
    const form = modal.querySelector('form')
    for (const input of form.querySelectorAll('[name^=childName]')) {
      const i = input.name.slice(9)
      const block = document.createElement('details')
      block.className = 'child-editor'
      const header = document.createElement('summary')
      header.textContent = input.value
      input.addEventListener('input', () => header.textContent = input.value || '子任务')
      input.closest('label').before(block)
      block.append(header)
      for (const name of ['childName','childScope','childFrom','childThrough'])
        block.append(form.querySelector('[name="' + name + i + '"]').closest('label'))
    }
    const footer = document.createElement('div')
    footer.className = 'editor-footer'
    footer.append(form.querySelector('.primary'), form.querySelector('#cancel'))
    form.append(footer)
  }
  attachClocks(modal)
  if (title === '待办') {
    const names = [
      '生活',
      ...list('category').map((x) => x.name),
      ...list('task').map((x) => x.group),
    ]
    const categoryTasks = name => Object.entries(v.rows).filter(([, row]) =>
      !row.conflict && row.data.kind === 'task' && row.data.group?.trim() === name)
    taskForm(modal, names, async (name) => {
      if (!names.some((n) => n?.trim() === name)) {
        const id = 'category-' + name
        const prior = v.rows[id]
        saveRow('category', { name }, id)
        try { await v.save() }
        catch (error) {
          if (prior) v.rows[id] = prior
          else delete v.rows[id]
          throw error
        }
        names.push(name)
        clearTimeout(persist.timer)
        persist.timer = setTimeout(syncNow, 1200)
      }
    }, {
      count: name => categoryTasks(name).length,
      async remove(name, destination, count) {
        if (name === '生活' || name === destination ||
            !names.some(n => n?.trim() === destination)) throw Error('请选择有效的迁入分类')
        const tasks = categoryTasks(name)
        if (tasks.length !== count) throw Error('待办数量已变化，请取消后重新选择')
        const categories = Object.entries(v.rows).filter(([, row]) =>
          !row.conflict && !row.data.deleted && row.data.kind === 'category' && row.data.name?.trim() === name)
        const before = new Map([...tasks, ...categories])
        try {
          for (const [id, row] of tasks) v.put({ ...row.data, group: destination }, id)
          for (const [id, row] of categories)
            v.put({ ...row.data, deleted: Date.now(), archivedRev: row.rev }, id)
          await v.save()
        } catch (error) {
          for (const [id, row] of before) v.rows[id] = row
          throw error
        }
        for (let i = names.length - 1; i >= 0; i--) if (names[i]?.trim() === name) names.splice(i, 1)
        modal.addEventListener('close', () => paint(), {once:true})
        clearTimeout(persist.timer)
        persist.timer = setTimeout(syncNow, 1200)
      }
    })
  }
  $('#cancel').onclick = () => modal.close()
  $('dialog form').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    const x = Object.fromEntries(new FormData(f))
    const b = f.querySelector('button.primary')
    b.disabled = true
    const before = { ...v.rows }
    try {
      await submit(x)
      await persist()
      modal.close()
    } catch (e) {
      if (before) {
        for (const id of Object.keys(v.rows))
          if (!(id in before)) delete v.rows[id]
        Object.assign(v.rows, before)
      }
      showError(e)
    } finally {
      b.disabled = false
    }
  }
  modal.showModal()
}
const list = (kind) =>
  Object.entries(v.rows)
    .filter(
      ([, r]) =>
        !r.conflict && !r.data.deleted && (!kind || r.data.kind === kind),
    )
    .map(([id, r]) => ({ ...r.data, id }))
const saveRow = (kind, x, id) => v.put({ ...x, kind }, id)
async function persist() {
  await v.save()
  paint()
  clearTimeout(persist.timer)
  persist.timer = setTimeout(syncNow, 1200)
}
async function syncNow(manual = false) {
  if (v.legacyGrowth()) {
    if (manual === true) alert('请先在成长页完成升级，再同步')
    return
  }
  if (
    !v.prefs.url || pendingTasks.size > 0 || pendingWorkouts.size > 0 ||
    (document.querySelector('dialog[open]') && manual !== true)
  )
    return
  try {
    const before = v.rows
    const protection = [v.prefs.lock4?.salt,v.prefs.lock6?.salt].join('/')
    await v.sync(manual === true)
    status = '已同步'
    const after = v.rows
    const changed = Object.keys(before).length !== Object.keys(after).length ||
      Object.entries(before).some(([id, row]) => after[id]?.rev !== row.rev) ||
      protection !== [v.prefs.lock4?.salt,v.prefs.lock6?.salt].join('/')
    if (changed && !modal.open) deferSyncPaint()
  } catch (e) {
    status = '待同步 ' + e.message
  }
}
function deferSyncPaint() {
  clearTimeout(deferSyncPaint.timer)
  deferSyncPaint.timer = setTimeout(() => {
    if (modal.open || document.body.classList.contains('selecting')) return
    if (press || pendingTasks.size || pendingWorkouts.size || performance.now() - lastInteraction < 300) {
      deferSyncPaint()
      return
    }
    const top = scrollY
    paint()
    scrollTo(0, top)
  }, 300)
}
function change(fn) {
  return async () => {
    await fn()
    await persist()
  }
}
async function removeSelected(nodes) {
  if (!ready || locked(page)) return
  const epoch = v.rows
  const snapshot = { ...epoch }
  const first = nodes[0].dataset
  const ids = new Set(nodes.map((n) => n.dataset.remove))
  const records = [...ids].map((id) => ({ ...snapshot[id]?.data, id }))
  const kind = records[0]?.kind
  const valid = () =>
    epoch === v.rows &&
    !locked(page) &&
    nodes.every(
      (n) =>
        n.isConnected &&
        (n.dataset.exercise != null
          ? exerciseSignature === JSON.stringify(workout(trainingDay)?.sets)
          : v.rows[n.dataset.remove]?.rev === n.dataset.version),
    )
  if (!valid()) throw Error('内容已更新，请重新选择')
  const count = nodes.length
  let note = '移入回收站',
    apply
  if (first.exercise != null) {
    const w = workout(trainingDay),
      indices = new Set(nodes.map((n) => +n.dataset.exercise))
    note = '仅删除当天动作及对应组，长期模板保留'
    apply = () => {
      w.sets = exercises(w.sets)
        .filter((x) => !indices.has(x.start))
        .flatMap((x) => w.sets.slice(x.start, x.start + x.count))
      session(w)
      const id = 'session-' + w.date
      lastExerciseRemoval = { id, prior: snapshot[id], rev: v.rows[id].rev }
    }
  } else if (first.child != null) {
    const x = records[0],
      day = page === 0 ? today() : date
    const children = new Set(nodes.map((n) => n.dataset.child))
    const repeat = x.repeat && x.repeat !== '单次'
    let scope = '删除'
    if (repeat) {
      scope = await new Promise((resolve) => {
        const d = document.createElement('dialog')
        d.innerHTML =
          '<h2>删除 ' + count + ' 项子任务？</h2>' +
          '<div class="delete-scope-date">' + esc(day) + '</div>' +
          '<div class="delete-scope-options">' +
          '<button class="scope-current" data-scope="仅这次" aria-label="仅这次"><b>仅删除这次</b><small>只影响 ' + esc(day) + '，其他日期保留</small></button>' +
          '<button data-scope="这次及以后" aria-label="这次及以后"><b>删除这次及以后</b><small>保留此前的子任务记录</small></button>' +
          '</div><button class="scope-cancel" data-scope="取消">取消</button>'
        d.className = 'delete-scope-dialog'
        d.onclick = (e) => {
          const button = e.target.closest('[data-scope]')
          if (button) d.close(button.dataset.scope)
          else if (e.target === d) {
            const bounds = d.getBoundingClientRect()
            if (e.clientX < bounds.left || e.clientX > bounds.right ||
                e.clientY < bounds.top || e.clientY > bounds.bottom) d.close()
          }
        }
        d.onclose = () => {
          resolve(d.returnValue)
          d.remove()
        }
        document.body.append(d)
        d.showModal()
      })
      if (!scope || scope === '取消') return
    }
    note = repeat ? '' : '仅删除选中的子任务'
    apply = () => {
      const next = childrenOf(x).flatMap((c) =>
        !children.has(String(c.id))
          ? [c]
          : scope === '仅这次'
            ? [{ ...c, hidden: [...(c.hidden || []), day] }]
            : scope === '这次及以后'
              ? [{ ...c, until: day }]
              : [],
      )
      v.put(
        {
          ...x,
          children: next,
          sub: next.map((c) => c.name).join('\n'),
          check: [],
        },
        x.id,
      )
    }
  } else if (kind === 'task' && records.some((x) => x.repeat && x.repeat !== '单次')) {
    const day = page === 0 ? today() : date
    const scope = await new Promise((resolve) => {
      const d = document.createElement('dialog')
      d.innerHTML = '<form><h2>删除重复事项</h2><p>' + esc(day) + '</p>' +
        '<div class="delete-scope-options">' +
        '<label><input type="radio" name="scope" value="day" checked><span>仅删除该日事项<small>其他日期保留</small></span></label>' +
        '<label><input type="radio" name="scope" value="future"><span>删除该日及以后事项<small>保留历史记录</small></span></label>' +
        '<label><input type="radio" name="scope" value="all"><span>删除全部重复事项<small>所有日期均受影响</small></span></label>' +
        '</div><div class="row scope-actions"><button type="button">取消</button><button class="primary">确认</button></div></form>'
      d.className = 'delete-scope-dialog'
      d.querySelector('[type=button]').onclick = () => d.close()
      d.querySelector('form').onsubmit = async (e) => {
        e.preventDefault()
        const value = new FormData(e.target).get('scope')
        if (value !== 'all' || await confirmAction('删除整个重复系列？', '所有日期的该事项将移入回收站。', '删除')) d.close(value)
      }
      d.onclose = () => { resolve(d.returnValue); d.remove() }
      document.body.append(d)
      d.showModal()
    })
    if (!scope) return
    note = ''
    apply = () => {
      for (const x of records) {
        if (scope === 'all' || !x.repeat || x.repeat === '单次') {
          v.put({ ...snapshot[x.id].data, archivedRev: snapshot[x.id].rev, deleted: Date.now() }, x.id)
        } else if (scope === 'future') {
          const cutoff = shift(day, -1)
          v.put({ ...snapshot[x.id].data, repeatThrough: x.repeatThrough && x.repeatThrough < cutoff ? x.repeatThrough : cutoff }, x.id)
        } else {
          v.put({ ...snapshot[x.id].data, skip: [...new Set([...(x.skip || []), day])] }, x.id)
        }
      }
    }
  } else {
    const updates = []
    let batch
    if (kind === 'growth') {
      batch = v.uid()
      let changed = true
      while (changed) {
        changed = false
        for (const x of list('growth'))
          if (ids.has(x.parent) && !ids.has(x.id)) {
            ids.add(x.id)
            records.push(x)
            changed = true
          }
      }
      const related = list('growth-log').filter((x) => ids.has(x.project))
      note =
        '含下级共 ' +
        records.length +
        ' 个项目、' +
        related.length +
        ' 条记录一起移入回收站，独立待办和小记保留'
      records.push(...related)
    }
    if (kind === 'project') {
      const tx = list('tx')
      for (const plan of records)
        for (const t of projectExpense(plan, tx))
          updates.push({
            ...t,
            detachedPlan: plan.id,
            detachedPart: t.part,
            projectId: '',
            project: '',
            part: '',
          })
      note = '解除 ' + updates.length + ' 笔流水的关联，保留流水'
    }
    if (kind === 'tip-tag') {
      const tags = list(kind),
        byId = new Map(tags.map((t) => [t.id, t])),
        seen = new Set()
      for (const t of tags.filter((t) => !ids.has(t.id))) {
        let parent = t.parent
        while (ids.has(parent)) parent = byId.get(parent)?.parent
        const key = JSON.stringify([parent || '', t.name])
        if (seen.has(key)) throw Error('提升子标签会重名，请先改名')
        seen.add(key)
        if (parent !== t.parent) updates.push({ ...t, parent })
      }
      const tips = list('tip').filter((t) => ids.has(t.tag))
      note =
        updates.length + ' 个子标签提升，' + tips.length + ' 条 Tips 移至未分类'
      updates.push(...tips.map((t) => ({ ...t, tag: '' })))
    }
    if (kind === 'task')
      note =
        '连同 ' +
        records.reduce((n, t) => n + childrenOf(t).length, 0) +
        ' 个子任务移入回收站'
    if (kind === 'week') note = '从今天起移除周模板，以往排期保留'
    if (kind === 'training-cycle') note = '至下一切换点前沿用更早的计划'
    if (kind === 'session') note = '恢复周期安排，已打卡记录保留'
    apply = () => {
      if (kind === 'week')
        recordWeek(
          today(),
          weekly(today()).filter((z) => !ids.has(z.id)),
        )
      for (const t of updates) v.put(t, t.id)
      for (const x of records) {
        if (kind === 'session') archiveCompleted(x)
        v.put(
          {
            ...snapshot[x.id].data,
            ...(batch ? { growthBatch: batch } : {}),
            archivedRev: snapshot[x.id].rev,
            deleted: Date.now(),
          },
          x.id,
        )
      }
    }
  }
  if (note && !await confirmAction('删除所选 ' + count + ' 项？', note + '。', '删除')) return
  if (!valid()) throw Error('内容已更新，请重新选择')
  const changed = new Map()
  try {
    try {
      apply()
    } finally {
      for (const [id, r] of Object.entries(epoch))
        if (snapshot[id] !== r) changed.set(id, r)
    }
    await persist()
    if (kind === 'task' && changed.size) {
      document.querySelector('.task-undo-toast')?.remove()
      const toast = document.createElement('div')
      toast.className = 'task-undo-toast'
      toast.textContent = '已删除事项'
      const undo = document.createElement('button')
      undo.textContent = '撤销'
      undo.onclick = async () => {
        if (epoch !== v.rows || [...changed].some(([id, r]) => epoch[id] !== r)) {
          toast.remove()
          return alert('事项已更新，无法撤销本次删除')
        }
        const before = { ...epoch }
        try {
          for(const id of changed.keys()) v.put(snapshot[id].data,id)
          await persist()
          toast.remove()
        } catch(error) {
          Object.assign(epoch,before)
          paint()
          showError(error)
        }
      }
      toast.append(undo)
      document.body.append(toast)
      setTimeout(() => toast.remove(), 8000)
    }
    if (kind === 'tip-tag') {
      for (const id of ids) {
        openPapers.delete(id)
        expandedTags.delete(id)
      }
      localStorage.tipBranches = JSON.stringify([...expandedTags])
      tipFolder = null
      paint()
    }
  } catch (error) {
    for (const [id, r] of changed)
      if (epoch[id] === r) {
        if (snapshot[id]) epoch[id] = snapshot[id]
        else delete epoch[id]
      }
    paint()
    throw error
  }
}
const nameField = ['name', '名称', 'text', '', true],
  dayField = ['date', '日期', 'date', today(), true]
const edit = (kind, title, fields, x = {}, after = (y) => y) =>
  form(title, fields, x, async (y) =>
    saveRow(kind, { ...x, ...(await after(y)) }, x.id),
  )
function childrenOf(x) {
  return (
    x.children ??
    (x.sub || '')
      .split('\n')
      .filter(Boolean)
      .map((name, i) => ({
        id: 'legacy-' + i,
        name,
        done: (x.check || [])
          .filter((k) => k.slice(10) === name)
          .map((k) => k.slice(0, 10)),
      }))
  )
}
function visibleChild(c, d) {
  return (
    (!c.from || d >= c.from) &&
    (!c.through || d <= c.through) &&
    (!c.until || d < c.until) &&
    !c.hidden?.includes(d)
  )
}
const pendingTasks = new Map()
let nextHandler
function updateChecks(panel, id, data, day) {
  const rows = panel.querySelectorAll('[data-remove="' + CSS.escape(id) + '"]')
  const children = new Map(childrenOf(data).map((c) => [String(c.id), c]))
  let parentChanged = false
  for (const row of rows) {
    row.dataset.version = v.rows[id].rev
    const child = children.get(row.dataset.child)
    if (!row.querySelector('.task-check')) continue
    const checked = Boolean((child ? child.done : data.finished)?.includes(day))
    const button = row.querySelector('.task-check')
    if (!updateCheckButton(button, checked)) continue
    if (child) continue
    parentChanged = true
    row.querySelector('.task-main').textContent = taskText({
      ...data,
      done: checked,
    })
    const group = row.closest('details')
    const checks = group.querySelectorAll('.task-check:not(.child-check)')
    if (group?.querySelector('summary')?.lastChild) group.querySelector('summary').lastChild.data =
      Array.from(checks).filter(
        (b) => b.getAttribute('aria-pressed') === 'true',
      ).length +
      '/' +
      checks.length
  }
  for (const box of panel.querySelectorAll('.sub-list[data-parent="' + CSS.escape(id) + '"]')) {
    const active = childrenOf(data).filter(c => visibleChild(c, day))
    const count = active.filter(c => c.done.includes(day)).length
    box.querySelector('.sub-count').textContent = count + '/' + active.length
    box.querySelector('progress').value = count
  }
  if (parentChanged && page === 0)
    panel.firstElementChild.outerHTML = progressCard(plans(day))
}
async function checkTask(id, data) {
  const state = pendingTasks.get(id) || { saved: v.rows[id] }
  pendingTasks.set(id, state)
  v.put(data, id)
  const revision = v.rows[id]
  const visible = page === 0 ? today() : date
  const panel = main.querySelector('.task-panel')
  if (panel) {
    updateChecks(panel, id, data, visible)
    scheduleCheckReminders()
  } else paint()
  const saved = v.saveCheck(id)
  try {
    await saved
    state.saved = revision
    clearTimeout(persist.timer)
    persist.timer = setTimeout(syncNow, 1200)
  } catch (error) {
    if (v.rollbackCheck(id, revision, state.saved)) {
      const currentPanel = main.querySelector('.task-panel')
      if (currentPanel && state.saved) {
        updateChecks(currentPanel, id, state.saved.data, page === 0 ? today() : date)
      } else paint()
      throw error
    }
  } finally {
    if (v.rows[id] === revision || v.rows[id] === state.saved)
      pendingTasks.delete(id)
  }
}
function taskCompletion(record, day, complete, fromChild = false) {
  const finished = new Set(record.finished || [])
  const before = {...record.completionBefore}
  let children = childrenOf(record)
  if (!fromChild) {
    if (complete) {
      before[day] = children.filter(c => visibleChild(c, day) && c.done.includes(day)).map(c => c.id)
      children = children.map(c => visibleChild(c, day) ? {...c, done: [...new Set([...c.done, day])]} : c)
    } else if (before[day]) {
      const prior = new Set(before[day])
      children = children.map(c => visibleChild(c, day) && !prior.has(c.id) ? {...c, done: c.done.filter(d => d !== day)} : c)
      delete before[day]
    } else {
      children = children.map(c => visibleChild(c, day) ? {...c, done: c.done.filter(d => d !== day)} : c)
    }
  } else {
    delete before[day]
  }
  if (complete) finished.add(day)
  else finished.delete(day)
  return {...record, finished: [...finished], children, completionBefore: before}
}
const expandedSubtasks = new Set()
try {
  const saved = JSON.parse(localStorage.getItem('expandedSubtasks') || '[]')
  if (Array.isArray(saved)) saved.forEach(id => expandedSubtasks.add(id))
} catch {}
function rememberSubtasks(id, expanded) {
  if (expanded) expandedSubtasks.add(id)
  else expandedSubtasks.delete(id)
  localStorage.setItem('expandedSubtasks', JSON.stringify([...expandedSubtasks]))
}
function subRows(x, d) {
  if (x.kind !== 'task') return ''
  const active = childrenOf(x).filter(c => visibleChild(c,d))
  if (!active.length) return ''
  const html = active.map((c) => {
      const done = c.done.includes(d)
      const update = async (fn) => {
        const record = v.rows[x.id].data
        const children = childrenOf(record)
          .map((child) => (child.id === c.id ? fn(child) : child))
          .filter(Boolean)
        const changed = {...record, children, sub: children.map(child => child.name).join('\n'), check: []}
        const effective = children.filter(child => visibleChild(child,d))
        return checkTask(x.id, taskCompletion(changed, d, effective.length > 0 && effective.every(child => child.done.includes(d)), true))
      }
      const rename = () =>
        form('子任务', [['name','子任务','area'], ...childFields(c, d)], c, (y) => {
          if (!y.name.trim()) throw Error('请输入子任务名称')
          const record = v.rows[x.id].data
          const children = childrenOf(record).map((child) =>
            child.id === c.id
              ? withRange({ ...child, name: y.name.trim() }, y, d)
              : child,
          )
          v.put(
            {
              ...record,
              children,
              sub: children.map((child) => child.name).join('\n'),
              check: [],
            },
            x.id,
          )
        })
      const toggle = () =>
        update((child) => ({
          ...child,
          done: child.done.includes(d)
            ? child.done.filter((day) => day !== d)
            : [...child.done, d],
        }))
      return (
        '<div class="task-row sub-row" data-user' +
        removable(x, c) +
        '>' +
        btn(c.name, rename, 'task-main sub-toggle') +
        btn(done ? '✓' : '○', toggle, 'task-check child-check') +
        '</div>'
      )
    })
    .join('')
  const completed = active.filter(c => c.done.includes(d)).length
  const many = active.length > 5
  const expanded = expandedSubtasks.has(x.id)
  const toggle = () => {
    const box = main.querySelector('.sub-list[data-parent="' + CSS.escape(x.id) + '"]')
    if (!box) return
    const collapsed = box.querySelector('.sub-items').classList.toggle('collapsed')
    rememberSubtasks(x.id, !collapsed)
    box.querySelector('.sub-expand').textContent = collapsed ? '展开其余 ' + (active.length - 3) + ' 项' : '收起子任务'
    box.querySelector('.sub-head-toggle').setAttribute('aria-expanded', String(!collapsed))
  }
  const info = '<span>子任务</span><progress max="' + active.length + '" value="' + completed + '"></progress><span class="sub-count">' + completed + '/' + active.length + '</span>'
  const header = many
    ? btn('', toggle, 'sub-header sub-head-toggle')
        .replace('<button', '<button aria-label="展开或收起子任务" aria-expanded="' + expanded + '"')
        .replace('</button>', info + '<svg class="sub-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button>')
    : '<div class="sub-header">' + info + '</div>'
  return '<div class="sub-list" data-parent="' + esc(x.id) + '">' + header +
    (many ? '<div class="sub-items' + (expanded ? '' : ' collapsed') + '">' + html + '</div>' +
      btn(expanded ? '收起子任务' : '展开其余 ' + (active.length - 3) + ' 项', toggle, 'sub-expand') : html) + '</div>'

}
function childFields(c, day, key = '') {
  const mode = !c.from
    ? '跟随主任务'
    : c.from === day && c.through === day
      ? '仅当天'
      : '指定日期范围'
  return [
    [
      'childScope' + key,
      '生效范围',
      ['仅当天', '指定日期范围', '跟随主任务'],
      mode,
    ],
    ['childFrom' + key, '开始日期', 'date', c.from || day, true],
    ['childThrough' + key, '结束日期', 'date', c.through || day, true],
  ]
}
function withRange(c, y, day, key = '') {
  const mode = y['childScope' + key]
  const from =
    mode === '仅当天'
      ? day
      : mode === '指定日期范围'
        ? y['childFrom' + key]
        : null
  const through =
    mode === '仅当天'
      ? day
      : mode === '指定日期范围'
        ? y['childThrough' + key]
        : null
  if (mode === '指定日期范围' && (!from || !through || through < from))
    throw Error('请检查子任务起止日期')
  return { ...c, from, through }
}
function task(x = {}, day = page === 1 ? date : today()) {
  const all = childrenOf(x),
    displayed = all.filter((c) => visibleChild(c, day))
  edit(
    'task',
    '待办',
    [
      nameField,
      ['group', '分类', 'text', '生活'],
      ['date', '安排日期', 'date', page === 1 ? date : today(), true],
      ['time', '时间', 'time'],
      ['due', '截止', 'datetime-local'],
      ['priority', '优先级', ['普通', '重要', '紧急']],
      ['repeat', '重复', ['单次', '每天', '每周', '每月']],
      ['ahead', '提前提醒（分钟）', 'number'],
      ...displayed.flatMap((child, i) => [
        ['childName' + i, '子任务 ' + (i + 1), 'area', child.name, true],
        ...childFields(child, day, i),
      ]),
      ['sub', '添加子任务，每行一条', 'area'],
      ...childFields({ from: day, through: day }, day),
      ['memo', '备注', 'area'],
    ],
    { ...x, sub: '' },
    (y) => {
      if (y.due && y.due.slice(0, 10) < y.date)
        throw Error('截止日期不能早于安排日期')
      const selected = x.id ? day : y.date
      const existing = new Map(
        displayed.map((c, i) => {
          const name = y['childName' + i].trim()
          if (!name) throw Error('请输入子任务名称')
          return [c.id, withRange({ ...c, name }, y, day, i)]
        }),
      )
      y.children = all.map((c) => existing.get(c.id) || c)
      for (const name of y.sub
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)) {
        const child = withRange({ id: v.uid(), name, done: [] }, y, selected)
        if (
          child.from &&
          (child.through < y.date || (y.due && child.from > y.due.slice(0, 10)))
        )
          throw Error('子任务日期与主任务无重合')
        y.children.push(child)
      }
      y.sub = y.children.map((c) => c.name).join('\n')
      for (const key of Object.keys(y))
        if (/^child(Name|Scope|From|Through)/.test(key)) delete y[key]
      y.check = []
      return y
    },
  )
}
const occurs = (x, d) =>
  d === x.date ||
  (d > x.date &&
    (x.repeat === '每天' ||
      (x.repeat === '每周' &&
        new Date(d).getDay() === new Date(x.date).getDay()) ||
      (x.repeat === '每月' && d.slice(8) === x.date.slice(8))))
const sources = [],
  stats = [],
  reports = [],
  views = {},
  adds = [() => quick(), () => task()]
function plans(d) {
  const a = list('task')
    .filter(
      (x) =>
        (!x.due || d <= x.due.slice(0, 10)) &&
        (!x.repeatThrough || d <= x.repeatThrough) &&
        occurs(x, d) &&
        !x.skip?.includes(d),
    )
    .map((x) => ({
      ...x,
      done: x.finished?.includes(d),
      open: () => {
        const record = v.rows[x.growthId]?.data
        if (record?.kind === 'growth' && !record.deleted)
          return growth.fromTask({ ...record, id: x.growthId }, page)
        task({ ...v.rows[x.id].data, id: x.id }, d)
      },
      toggle: () => {
        const record = v.rows[x.id].data,
          finished = record.finished || []
        return checkTask(x.id, taskCompletion(record, d, !finished.includes(d)))
      },
    }))
  return [...a, ...sources.flatMap((fn) => fn(d))].sort((a, b) =>
    (a.time || '99').localeCompare(b.time || '99'),
  )
}
function go(i) {
  page = i
  paint()
  scrollTo(0, 0)
}
// Rebuild parent views so event handlers reflect newly saved state.
const parents = []
function child(parent, action) {
  const scroll = modal.scrollTop
  parents.push(() => {
    parent()
    modal.scrollTop = scroll
  })
  action()
}
modal.addEventListener('close', () => {
  const back = parents.pop()
  if (back) queueMicrotask(back)
})
document.addEventListener('click', (e) => {
  const d = e.target
  if (!(d instanceof HTMLDialogElement) || !d.open || d.oncancel) return
  const b = d.getBoundingClientRect()
  if (
    e.clientX < b.left ||
    e.clientX > b.right ||
    e.clientY < b.top ||
    e.clientY > b.bottom
  )
    d.close()
})
function quick() {
  modal.innerHTML =
    '<h2>快速记录</h2>' +
    row(
      ...[1, 4, 6]
        .filter((i) => adds[i] && !locked(i))
        .map((i) =>
          btn(pages[i], () => {
            child(quick, () => adds[i]())
          }),
        ),
    ) +
    btn('关闭', () => modal.close())
  modal.showModal()
}
function taskText(x) {
  return [
    x.time?.slice(0, 5),
    x.name,
    x.due && !x.done && (x.due.endsWith('T00:00') ? x.due.slice(0,10)<today() : Date.parse(x.due)<Date.now()) ? '逾期' : null,
  ]
    .filter(Boolean)
    .join('  ')
}
function taskRow(x) {
  const priority = x.priority || '普通'
  const kind = ['普通', '重要', '紧急'].indexOf(priority)
  const text = taskText(x)
  return (
    '<div class="task-row priority-' +
    kind + (x.growthId ? ' growth-task' : '') +
    '" data-task-name="' + esc(x.name) + '" ' +
    (x.kind === 'task' ? 'data-user' + removable(x) : '') +
    '>' +
    btn(x.done ? '✓' : '○', x.toggle, 'task-check') +
    btn(text, x.open, 'task-main') +
    (x.more || '') +
    '</div>'
  )
}
function progressCard(a) {
  const done = a.filter((x) => x.done).length,
    next = a.find((x) => !x.done)
  handlers[nextHandler] = () => {
    const target = [...main.querySelectorAll('.task-panel .task-row[data-task-name]')].find(el => next?.id ? el.dataset.remove === next.id : el.dataset.taskName === next?.name)
    if (!target) return
    target.closest('details').open = true
    target.scrollIntoView({behavior:'smooth', block:'center'})
    target.animate([{boxShadow:'0 0 0 3px var(--accent)'},{boxShadow:'none'}], {duration:1600})
  }
  return card(
    '',
    '<div class="hero"><div class="ring" style="--pct:' +
      (100 * done) / (a.length || 1) +
      '%"><span>' +
      done +
      '/' +
      a.length +
      '</span></div>' +
      small('今日进度') +
      '<h1>' +
      (!a.length
        ? '今天暂无安排'
        : next
          ? '还有 ' + (a.length - done) + ' 件事'
          : '全部完成') +
      '</h1></div>' +
      '<div class="next-task">' +
      (next
        ? item(
            small('下一件事') +
              '<br>' +
              esc(next.time?.slice(0, 5)) +
              ' ' +
              esc(next.name),
            '<button data-i="' + nextHandler + '">查看</button>',
          )
        : (a.length ? '<div class="congrats"></div>' : '') +
          '<span class=empty-next></span>') +
      '</div>',
  )
}
function schedule(d, home = false) {
  const a = plans(d)
  if (home) nextHandler = handlers.push(null) - 1
  let html = home ? progressCard(a) : ''
  const groups = [...new Set(a.map(x => x.group))]
  const order = JSON.parse(localStorage.taskGroupOrder || '[]')
  groups.sort((a,b) => (order.includes(a) ? order.indexOf(a) : 999) - (order.includes(b) ? order.indexOf(b) : 999))
  for (const group of groups) {
    const g = a.filter((x) => x.group === group)
    html += card(
      '',
      '<details open class="task-group" data-group="' + esc(group || '其他') + '"><summary><b>' +
        esc(group || '其他') +
        '</b>' +
        g.filter((x) => x.done).length +
        '/' +
        g.length +
        '</summary>' +
        g.map((x) => taskRow(x) + subRows(x, d)).join('') +
        '</details>',
    )
  }
  return html || card('暂无安排', small('点右下角 ＋ 添加待办'))
}
function review() {
  const now = today()
  const late = list('task').flatMap(x=>{
    const expired=x.due
      ? (x.due.includes('T') && !x.due.endsWith('T00:00') ? Date.parse(x.due)<Date.now() : x.due.slice(0,10)<now)
      : x.date<now
    if(!expired)return []
    let occurrence=x.date
    if(x.repeat && x.repeat!=='单次'){
      if(!x.due)return []
      let last=x.due.slice(0,10)
      if(x.repeatThrough&&x.repeatThrough<last)last=x.repeatThrough
      // The last occurrence of an expired series is surfaced once.
      for(let i=0;i<32&&last>=x.date;i++,last=shift(last,-1)){
        if(occurs(x,last)&&!x.skip?.includes(last)){occurrence=last;break}
      }
    }
    return !x.finished?.includes(occurrence)&&!x.skip?.includes(occurrence)?[{...x,occurrence}]:[]
  })
  if (!late.length) return ''
  return card('', '<details class="late-list"><summary><b>逾期待办</b>' + late.length + ' 项</summary>' +
    late.map(x => {
      const end = (x.due || x.date).slice(0,10)
      const days = Math.max(0, Math.round((Date.parse(now)-Date.parse(end))/86400000))
      const complete = async () => {
        await checkTask(x.id, taskCompletion(v.rows[x.id].data,x.occurrence,true))
        const list = main.querySelector('.late-list')
        const row = list?.querySelector('[data-late="' + CSS.escape(x.id) + '"]')
        row?.remove()
        if (!list?.querySelector('.late-row')) list?.closest('article')?.remove()
        else list.querySelector('summary').lastChild.data = list.querySelectorAll('.late-row').length + ' 项'
      }
      const reschedule = () => form('重新安排', [['date','安排日期','date',now,true],['due','截止','datetime-local','']], {}, y => {
        if (y.due && y.due.slice(0,10)<y.date) throw Error('截止日期不能早于安排日期')
        const record=v.rows[x.id].data
        const repeated=record.repeat&&record.repeat!=='单次'
        const offset=Math.round((Date.parse(y.date)-Date.parse(x.occurrence))/86400000)
        const children=childrenOf(record).filter(c=>!repeated||visibleChild(c,x.occurrence)).map(c=>({
          ...c,from:c.from?shift(c.from,offset):null,through:c.through?shift(c.through,offset):null,
          done:repeated?[]:c.done
        }))
        if(repeated){
          v.put({...record,skip:[...new Set([...(record.skip||[]),x.occurrence])]},x.id)
          const {skip,repeatThrough,finished,completionBefore,...base}=record
          v.put({...base,date:y.date,due:y.due,repeat:'单次',children,finished:[]})
        }else v.put({...record,date:y.date,due:y.due,children},x.id)
      })
      return '<div class="late-row" data-late="' + esc(x.id) + '"><div><b>' + esc(x.name) + '</b>' + small(end + ' · ' + (days ? '逾期 '+days+' 天':'已逾期')) + '</div>' +
        btn('改期',reschedule) + btn('○',complete,'late-complete') + '</div>'
    }).join('') + '</details>')
}
import { installPager, yearPicker } from './calendar.js'
function chooseDay(d) {
  date = d
  month = d.slice(0, 7)
  go(1)
}
function iconButton(label, action, cls, size, paths) {
  const key = handlers.push(action) - 1
  return (
    '<button type="button" class="' +
    cls +
    '" aria-label="' +
    label +
    '" data-i="' +
    key +
    '"><svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
    paths +
    '</svg></button>'
  )
}
function jumpNow(action) {
  return iconButton(
    '回到当前',
    action,
    'jump-now',
    18,
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3"/><circle cx="12" cy="12" r="2" stroke="none" fill="currentColor"/>',
  )
}
function todayIcon(position) {
  return iconButton(
    '回到今天',
    locateToday,
    position + ' locate-today',
    18,
    '<circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3m0 15v3M1.5 12h3m15 0h3"/><circle cx="12" cy="12" r="2" stroke="none" fill="currentColor"/>',
  )
}
function locateToday() {
  if (page === 2) {
    trainingDay = today()
    go(2)
    return
  }
  const local = today()
  date = local
  month = local.slice(0, 7)
  paint()
  if (page === 1) window.scrollTo({ top: 0, behavior: 'instant' })
  else $('.month-card').scrollIntoView({ block: 'start', behavior: 'instant' })
}
// Handle finger taps before the WebView dispatches its delayed synthetic click.
let locateTouch
document.addEventListener(
  'touchstart',
  (e) => {
    const button = e.target.closest('.locate-today'),
      finger = e.touches[0]
    locateTouch =
      button && e.touches.length === 1
        ? { id: finger.identifier, x: finger.clientX, y: finger.clientY, page }
        : null
  },
  { capture: true, passive: true },
)
document.addEventListener(
  'touchmove',
  (e) => {
    const finger = e.touches[0]
    if (
      locateTouch &&
      (e.touches.length !== 1 ||
        Math.hypot(
          finger.clientX - locateTouch.x,
          finger.clientY - locateTouch.y,
        ) > 9)
    )
      locateTouch = null
  },
  { capture: true, passive: true },
)
document.addEventListener('touchcancel', () => (locateTouch = null), true)
document.addEventListener(
  'touchend',
  (e) => {
    const press = locateTouch,
      finger = e.changedTouches[0]
    locateTouch = null
    if (
      !press ||
      press.page !== page ||
      finger.identifier !== press.id ||
      document.querySelector('dialog[open]') ||
      Math.hypot(finger.clientX - press.x, finger.clientY - press.y) > 9
    )
      return
    e.preventDefault()
    locateToday()
  },
  { capture: true, passive: false },
)
function browseMonth(delta) {
  const first = month + '-01'
  month = shift(first, delta > 0 ? 32 : -1).slice(0, 7)
  paint()
}
const weekStart = (d) => shift(d, -((new Date(d + 'T12:00').getDay() + 6) % 7))
function calendar() {
  const start = weekStart(month + '-01')
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = shift(start, i)
    const cls = [
      'cal-day',
      d === date ? 'picked' : '',
      d === today() ? 'now' : '',
      d.slice(0, 7) !== month ? 'out-month' : '',
      i % 7 >= 5 ? 'weekend' : '',
      plans(d).length ? 'planned' : '',
    ].join(' ')
    return (
      '<button data-day="' +
      d +
      '" aria-label="' +
      d +
      '" aria-pressed="' +
      (d === date) +
      '" class="' +
      cls +
      '">' +
      Number(d.slice(8)) +
      '</button>'
    )
  }).join('')
  return (
    '<article class="month-card" tabindex="0">' +
    (page === 0 ? todayIcon('home-today') : '') +
    btn(
      month,
      () =>
        yearPicker(month, date, weekStart, shift, (m) => {
          month = m
          paint()
        }),
      'month-title',
    ) +
    '<div class=cal>' +
    [...'一二三四五六日'].map((s) => small(s)).join('') +
    days +
    '</div></article>'
  )
}
installPager(document, '.month-card', browseMonth)
installPager(document, '.agenda', (delta) => chooseDay(shift(date, delta)))
side.addEventListener('click', (e) => {
  if (e.target.dataset.day) chooseDay(e.target.dataset.day)
})
function render() {
  if (!ready) return
  growth.before(page)
  resetSelection()
  handlers = []
  autoPost()
  refreshReminders()
  for (const [id, r] of Object.entries(v.rows))
    if (r.data.deleted && Date.now() - r.data.deleted >= 30 * 86400000) {
      v.put({ kind: 'purged' }, id)
      v.save()
    }
  if (locked(page)) {
    main.innerHTML = card(
      pages[page],
      btn('解锁', async () => {
        if (await checkLock(page)) paint()
      }),
    )
    side.innerHTML = ''
    $('#add').onclick = null
    $('#settings').onclick = settings
    return
  }
  $('#add').onclick = () => adds[page]?.()
  if(page !== 4) $('#add').classList.remove('book-add-hidden')
  $('#settings').onclick = settings
  const manage = $('#tip-manage')
  manage.hidden = page !== 3
  manage.classList.toggle('active', tipMode === '标签')
  manage.onclick = () => {
    tipMode = tipMode === '标签' ? '全部' : '标签'
    tipFolder = null
    tipQuery = ''
    paint()
  }
  if (page === 0) {
    main.innerHTML =
      review() +
      '<div class=task-panel>' +
      schedule(today(), true) +
      '</div>' +
      card(
        '今日简览',
        stats.map((f) => f()).join('') +
          btn(
            '总览',
            () => {
              overview = overview ? '' : '周'
              paint()
              if (overview) side.scrollIntoView({ block: 'start' })
            },
            overview ? 'overview expanded' : 'overview',
          ),
      )
    side.innerHTML =
      (overview
        ? card(
            '总览',
            row(
              ...['周', '月', '年'].map((s) =>
                btn(
                  s,
                  () => {
                    overview = s
                    paint()
                  },
                  overview === s ? 'active' : '',
                ),
              ),
            ) + reports.map((f) => f(overview)).join(''),
          )
        : '') + calendar()
  } else if (page === 1) {
    main.innerHTML =
      '<div class="agenda" tabindex="0" data-date="' +
      date +
      '">' +
      '<div class="day-title">' +
      date +
      ' · 星期' +
      weekday(date) +
      '</div>' +
      '<div class=task-panel>' +
      schedule(date) +
      '</div>' +
      (date === today() ? review() : '') +
      '</div>' +
      todayIcon('locate')
    side.innerHTML = calendar()
  } else {
    side.innerHTML = ''
    main.innerHTML = views[page]?.() || ''
    if (page === 3) fitPaper()
    if (page === 6) bindInk()
    if (page === 4) observeBookAction()
    if (page === 5) growth.after()
  }
}
function notifications() {
  form(
    '本机通知',
    [
      ['morning', '早间汇总', 'time'],
      ['evening', '晚间汇总', 'time'],
      ['quiet', '免打扰开始', 'time', '22:00'],
      ['end', '免打扰结束', 'time', '07:00'],
      ...['待办', '健身', '成长', '记账'].map((s) => [s, s, ['关闭', '开启']]),
    ],
    JSON.parse(localStorage.notify || '{}'),
    async (x) => {
      localStorage.notify = JSON.stringify(x)
      if (window.Native?.enable) window.Native.enable()
      else if ('Notification' in window) await Notification.requestPermission()
    },
  )
}
import { alerts } from './reminders.js'
let lastDay = today(),
  upcoming = []
function scheduleCheckReminders() {
  clearTimeout(refreshReminders.timer)
  refreshReminders.timer = setTimeout(() => {
    if (press || performance.now() - lastInteraction < 300) {
      scheduleCheckReminders()
      return
    }
    refreshReminders()
  }, 320)
}
function refreshReminders() {
  if (!localStorage.notify) return
  const opt = JSON.parse(localStorage.notify),
    salary = pending().some((x) => x.mode === '到期确认')
  upcoming = Array.from({ length: 14 }, (_, i) => {
    const day = shift(today(), i)
    return alerts(day, plans(day), opt, !i && salary)
  })
    .flat()
    .filter((x) => x.at > Date.now() - 15000)
    .sort((a, b) => a.at - b.at)
  window.Native?.schedule(
    JSON.stringify(upcoming.filter((x) => x.at > Date.now())),
  )
}
function remind() {
  if (!ready) return
  clearTimeout(remind.rolloverTimer)
  if (lastDay !== today()) {
    // Wait until navigation, taps and modal editing have settled before replacing controls.
    if (document.querySelector('dialog[open]') ||
        document.body.classList.contains('selecting') ||
        locateTouch || press || performance.now() - lastInteraction < 1000) {
      remind.rolloverTimer = setTimeout(remind, 1000)
    } else {
      lastDay = today()
      date = trainingDay = lastDay
      month = date.slice(0, 7)
      paint()
    }
  }
  if (window.Native) return
  for (const { at, msg } of upcoming) {
    if (
      Date.now() < at ||
      Date.now() - at > 60000 ||
      Number(localStorage.sent) >= at
    )
      continue
    localStorage.sent = at
    if (window.Notification?.permission === 'granted')
      new Notification('self', { body: msg }).onclick = () => go(0)
    else $('header span').textContent = msg
  }
}
window.addEventListener('online', syncNow)
setInterval(remind, 15000)
setInterval(() => {
  if (ready) syncNow()
}, 120000)
let growthError = ''
auth(modal, async () => {
  try {
    await v.resetGrowth()
  } catch (e) {
    growthError = e.message
  }
  ready = true
  let persistTags = false
  const existingTags = new Set(['生活', ...list('category').map((x) => x.name)])
  for (const x of list('task')) {
    const tag = x.group?.trim()
    if (tag && !existingTags.has(tag)) {
      saveRow('category', { name: tag }, 'category-' + tag)
      existingTags.add(tag)
      persistTags = true
    }
  }
  if (persistTags) v.save().catch(showError)
  paint()
  syncNow()
})

let trainingDay = today()
installPager(document, '.train-date', (delta) => {trainingDay = shift(trainingDay,delta);paint()})
const weekday = (d) => '日一二三四五六'[new Date(d).getUTCDay()]
import {
  effectiveRule,
  cyclePosition,
  weekFor,
  plannedPart,
  baselineDate,
  daySlot,
  rhythms,
  parseMoves,
  exercises,
  series,
  trendChart,
  installSelection,
} from './fitness.js'
const cycleAt = (d) => effectiveRule(list('training-cycle'), d)
function weekly(d, rule = cycleAt(d)) {
  return weekFor(d, rule, list('week-version'), list('week'))
}
function recordWeek(d, weeks) {
  if (!list('week-version').some((x) => x.date === baselineDate))
    saveRow(
      'week-version',
      { date: baselineDate, week: list('week') },
      'week-version-' + baselineDate,
    )
  saveRow('week-version', { date: d, week: weeks }, 'week-version-' + d)
}
const templates = () => [...list('routine'), ...list('week')]
function partLibrary() {
  const parts = new Map()
  for (const x of templates()) if (!parts.has(x.name)) parts.set(x.name, x)
  return parts
}
function targetSets(part, moves, d) {
  const sets = parseMoves(moves),
    groups = exercises(sets),
    targets = list('training-target')
  const seen = new Map()
  return groups.flatMap((g) => {
    const n = seen.get(g.name) || 0
    seen.set(g.name, n + 1)
    const target = effectiveRule(
      targets.filter(
        (t) => t.part === part && t.name === g.name && t.index === n,
      ),
      d,
    )
    if (!target) return sets.slice(g.start, g.start + g.count)
    return Array.from({ length: target.count }, () => ({
      name: g.name,
      mode: target.mode,
      minutes: target.minutes,
      km: target.km,
      kg: target.kg,
      reps: target.reps,
      block: target.id,
      scope: '本次及以后',
    }))
  })
}
function groupNames(w) {
  return [...new Set(w.sets.map((s) => s.part || w.name))]
}
function grouped(w) {
  for (const s of w.sets) s.part ||= w.name
  const names = groupNames(w)
  w.name = names.join('、') || w.name
  return w
}
function buildDay(part, date) {
  const parts = part.parts || [part]
  return grouped({
    name: part.name,
    date,
    time: part.time || parts.find((t) => t.time)?.time,
    sets: parts.flatMap((t) =>
      targetSets(t.name, t.moves, date).map((s) => ({ ...s, part: t.name })),
    ),
    done: false,
  })
}
function previousExercise(w, s) {
  if (
    !s.name ||
    s.mode ||
    s.kg != null ||
    exercises(w.sets).filter((g) => g.name === s.name && g.part === s.part)
      .length !== 1
  )
    return
  const history = list('session')
    .filter((x) => !x.off && x.date < w.date)
    .sort((a, b) => b.date.localeCompare(a.date))
  for (const record of history) {
    const hits = exercises(record.sets || []).filter(
      (g) =>
        (g.part || record.name) === s.part &&
        g.name === s.name &&
        (g.minutes > 0 || (g.kg != null && g.reps > 0)),
    )
    if (hits.length) return hits.length === 1 ? hits[0] : undefined
  }
}
function workout(d) {
  const once = list('session').find((x) => x.date === d)
  if (once) return once.off ? null : grouped(structuredClone(once))
  const config = cycleAt(d)
  const t = plannedPart(d, config, weekly(d, config))
  if (!t) return null
  return buildDay(t, d)
}
function session(w, source = '手动记录') {
  if (!w.off && w.sets?.length) grouped(w)
  if (!w.off && w.sets?.length === 0) w = { date: w.date, off: true }
  const done = !w.off && !!w.sets?.length && w.sets.every((s) => s.done)
  const id = 'session-' + w.date
  saveRow('session', { ...w, id, done, source }, id)
}
function adjust(d, mode) {
  const a = workout(d)
  if (!a || a.sets.some((s) => s.done))
    throw Error('已记录的训练请先取消勾选，再调整日期')
  if (mode === '跳过') {
    session({ date: d, off: true }, mode)
    return
  }
  const dest = prompt('目标日期 YYYY-MM-DD', shift(d, 1))
  if (!dest || dest === d) return
  if (
    !/^\d{4}-\d\d-\d\d$/.test(dest) ||
    !Number.isFinite(Date.parse(dest)) ||
    shift(dest, 0) !== dest
  )
    throw Error('请输入有效日期')
  const rule = cycleAt(d)
  function guard(day) {
    if ((rule?.end && day > rule.end) || cycleAt(day)?.date !== rule?.date)
      throw Error(day + ' 超出本计划，请单独安排训练')
  }
  guard(dest)
  const b = workout(dest)
  if (mode === '调换') {
    if (b?.sets.some((s) => s.done)) throw Error('目标日期已有训练记录')
    session({ ...a, date: dest }, mode)
    session(b ? { ...b, date: d } : { date: d, off: true }, mode)
  } else {
    if (dest < d) throw Error('顺延需选择以后的日期')
    const queue = []
    let carry = a,
      day = dest
    while (carry) {
      if (queue.length > 365) throw Error('没有可顺延的休息日')
      guard(day)
      const next = workout(day)
      if (next?.sets.some((s) => s.done))
        throw Error(day + ' 已有完成记录，无法顺延')
      queue.push({ ...carry, date: day })
      carry = next
      day = shift(day, 1)
    }
    session({ date: d, off: true }, mode)
    queue.forEach((w) => session(w, mode))
  }
  trainingDay = dest
}
sources.push((d) => {
  const w = workout(d)
  if (!w) return []
  const open = () => {
    trainingDay = d
    go(2)
  }
  return [
    {
      name: '健身',
      time: w.time,
      group: '健身',
      done: w.done,
      open,
      toggle: open,
    },
  ]
})
function template(x = {}, partOnly = false) {
  const lib = partLibrary()
  const options = [...lib.keys()]
  form(
    partOnly ? '部位模板' : '周训练模板',
    [
      ...(partOnly
        ? []
        : [
            ['day', '星期', [...'一二三四五六日'], weekday(trainingDay)],
            ['effective', '本次周模板生效日', 'date', today(), true],
          ]),
      ...(options.length
        ? [['reuse', '复用训练安排', ['选择已有部位', ...options]]]
        : []),
      ['name', '训练部位', 'text', '', true],
      ['time', '提醒时间', 'time'],
      [
        'moves',
        '每行一个动作。推肩 3 20 10（组、kg、次），俯卧撑 自重 3 12，跑步 有氧 30 5（分钟、可选公里）',
        'area',
        '',
        true,
      ],
    ],
    x,
    (y) => {
      const name = y.name.trim(),
        moves = y.moves.trim()
      if (!name || !parseMoves(moves).length) throw Error('请填写部位和动作')
      const data = { name, moves, time: y.time }
      if (!partOnly) {
        const weeks = weekly(y.effective)
        if (weeks.some((z) => z.day === y.day && z.id !== x.id))
          throw Error('该日已有模板，请编辑原模板')
        const id = x.id || v.uid()
        const entry = { ...data, kind: 'week', day: y.day, id }
        recordWeek(y.effective, [...weeks.filter((z) => z.id !== id), entry])
        saveRow('week', entry, id)
      } else {
        const existing = list('routine').find((z) => z.name === name)
        if (existing && existing.id !== x.id)
          throw Error('已有同名部位，请直接编辑')
        saveRow('routine', data, x.id)
      }
    },
  )
  const selector = modal.querySelector('[name=reuse]')
  if (selector)
    selector.onchange = () => {
      const source = lib.get(selector.value)
      if (!source) return
      for (const k of ['name', 'moves', 'time'])
        modal.querySelector('[name=' + k + ']').value = source[k] || ''
      modal.querySelector('.pick-time').textContent =
        source.time?.slice(0, 5) || '选择时间'
    }
}
function singleDay(d) {
  return list('session').find((x) => x.date === d)
}
function recordLabel(x) {
  if (!x) return ''
  if (x.done) return '已完成'
  if (x.sets?.some((s) => s.done)) return '部分完成'
  return x.source || '旧版单日安排'
}
function canReset(x) {
  return x && !x.done && !x.sets?.some((s) => s.done) && x.source !== '手动记录'
}
async function restoreDay(d) {
  const x = singleDay(d)
  if (!canReset(x)) return
  const t = plannedPart(d, cycleAt(d), weekly(d))
  if (
    await confirmAction(
      d +
        '：将「' +
        (x.off ? '休息' : x.name) +
        '」恢复为「' +
        (t?.name || '休息日') +
        '」？本次单日安排将移入回收站。',
    )
  )
    v.put({ ...x, deleted: Date.now() }, x.id)
}
function sourceInfo(d) {
  const rule = cycleAt(d),
    position = cyclePosition(rule, d),
    x = singleDay(d)
  const base = plannedPart(d, rule, weekly(d))
  const origin =
    rule?.end && d > rule.end
      ? '计划已结束 · ' + rule.end
      : (rule ? rule.date + ' 起 · ' : '原周模板 · ') +
        (rule?.mode || '周循环') +
        (position === undefined ? '' : ' · 第 ' + (position + 1) + ' 天') +
        ' · ' +
        (base?.name || '休息日')
  return (
    '<details class="schedule-source"><summary>查看排期来源</summary><p>' +
    esc(origin) +
    '</p>' +
    (x
      ? small(
          '单日记录优先 · ' +
            recordLabel(x) +
            ' · ' +
            (x.off ? '休息' : x.name),
        )
      : '') +
    (canReset(x)
      ? btn(
          '恢复周期安排',
          change(() => restoreDay(d)),
        )
      : '') +
    '</details>'
  )
}
function combination(templates, name) {
  const parts = templates.map(({ name, moves, time }) => ({
    name,
    moves,
    time,
  }))
  return {
    name: name || parts.map((t) => t.name).join('、'),
    parts,
    time: parts.find((t) => t.time)?.time,
  }
}
function allTemplates() {
  const lib = partLibrary()
  for (const combo of list('training-combo'))
    if (!lib.has(combo.name)) lib.set(combo.name, combo)
  return lib
}
function chooseParts(selected, callback, editing) {
  const lib = partLibrary()
  for (const part of selected?.parts || [])
    if (!lib.has(part.name)) lib.set(part.name, part)
  const names = [...lib.keys()]
  if (!names.length) throw Error('请先添加部位模板')
  const d = document.createElement('dialog')
  d.className = 'combine-parts'
  d.innerHTML =
    '<form><h2>组合部位</h2><div class="part-options"></div><label>组合名称（填写后保存为模板）<input name="comboName" maxlength="32"></label><p role="alert"></p><button class="primary">确定</button> <button type="button">取消</button></form>'
  const form = d.firstElementChild
  if (editing) form.elements.comboName.value = editing.name
  const chosen = (selected?.parts || [selected])
    .filter(Boolean)
    .map((x) => x.name)
  for (const name of names) {
    const box = document.createElement('input'),
      label = document.createElement('label')
    box.type = 'checkbox'
    box.value = name
    box.checked = chosen.includes(name)
    label.append(box, name)
    d.querySelector('.part-options').append(label)
  }
  d.querySelector('[type=button]').onclick = () => d.close()
  d.onclick = (e) => {
    if (e.target === d) d.close()
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const parts = [...d.querySelectorAll('input:checked')].map((el) =>
      lib.get(el.value),
    )
    const title = form.elements.comboName.value.trim()
    const error = d.querySelector('[role=alert]')
    if (!parts.length || (editing && !title)) {
      error.textContent = '请选择部位，编辑模板时需填写名称'
      return
    }
    if (title && allTemplates().has(title) && title !== editing?.name) {
      error.textContent = '请换一个组合名称'
      return
    }
    const group = combination(parts, title)
    try {
      await callback(group, !!title)
      d.close()
    } catch (err) {
      error.textContent = err.message
    }
  }
  d.onclose = () => d.remove()
  document.body.append(d)
  d.showModal()
}
function comboEditor(x) {
  chooseParts(
    x,
    async (data) => {
      const id = x?.id || v.uid(),
        old = v.rows[id]
      try {
        saveRow('training-combo', data, id)
        await persist()
      } catch (err) {
        if (old) v.rows[id] = old
        else delete v.rows[id]
        throw err
      }
    },
    x,
  )
}
function cycleEditor(edit, start = today()) {
  const current = edit || cycleAt(start)
  const initial = edit?.date || start
  const parts = allTemplates(),
    newCombos = new Map()
  const week = current?.scheduledWeek || weekly(initial)
  for (const x of [...week, ...(current?.slots || [])])
    if (x?.name && !parts.has(x.name)) parts.set(x.name, x)
  const names = [...parts.keys()]
  const fields = Array.from({ length: 5 }, (_, i) => [
    'slot' + i,
    '第 ' + (i + 1) + ' 个训练日',
    names,
    current?.slots?.[i]?.name || names[i % names.length],
  ])
  const days = [...'一二三四五六日']
  const weekFields = days.map((day) => [
    'week' + day,
    '周' + day,
    ['休息日', ...names],
    week.find((t) => t.day === day)?.name || '休息日',
  ])
  const rules = list('training-cycle')
  let replaced = new Set()
  function draft(y) {
    const n = y.mode === '训练节奏' ? rhythms[y.rhythm][0] : 0
    return {
      date: y.date,
      end: y.end || null,
      title: y.title.trim() || '训练计划',
      mode: y.mode,
      rhythm: y.rhythm,
      phase: Number(y.phase) || 0,
      slots: Array.from(
        { length: n },
        (_, i) => parts.get(y['slot' + i]) || null,
      ),
      ...(n
        ? {}
        : {
            week: weekly(y.date),
            scheduledWeek: days.flatMap((day) => {
              const t = parts.get(y['week' + day])
              return t ? [{ ...t, day }] : []
            }),
          }),
      aerobic:
        y.aero === '不自动添加'
          ? null
          : {
              every: y.aero === '每个训练日',
              name: y.aeroName.trim(),
              minutes: +y.aeroMinutes,
              km: +y.aeroKm || null,
              days: (n
                ? Array.from({ length: n }, (_, i) => String(i))
                : days
              ).filter(
                (k) => y['aeroDay' + k] && (n || parts.has(y['week' + k])),
              ),
            },
    }
  }
  form(
    '训练周期',
    [
      ['mode', '模式', ['周循环', '训练节奏'], current?.mode || '周循环'],
      ['title', '计划名称', 'text', edit?.title || '训练计划'],
      ['date', '开始日期', 'date', initial, true],
      [
        'end',
        '截止日期（含当天）',
        'date',
        edit?.end || '',
        !edit || !!edit.end,
      ],
      ['rhythm', '练休节奏', Object.keys(rhythms), current?.rhythm || '练3休1'],
      ...fields,
      ...weekFields,
      ['phase', '生效当天处于', []],
      [
        'aero',
        '有氧安排',
        ['不自动添加', '每个训练日', '指定训练日'],
        current?.aerobic
          ? current.aerobic.every
            ? '每个训练日'
            : '指定训练日'
          : '不自动添加',
      ],
      ['aeroName', '有氧名称', 'text', current?.aerobic?.name || '爬坡'],
      [
        'aeroMinutes',
        '时长（分钟）',
        'number',
        current?.aerobic?.minutes || 30,
      ],
      ['aeroKm', '距离 km（选填）', 'number', current?.aerobic?.km || ''],
    ],
    {},
    (y) => {
      const rule = draft(y)
      if (rule.end && rule.end < rule.date)
        throw Error('截止日期不能早于开始日期')
      const a = rule.aerobic
      if (
        a &&
        (!a.name || a.minutes <= 0 || a.km < 0 || (!a.every && !a.days.length))
      )
        throw Error('请检查有氧名称、时间和指定日')
      const prior = rules
        .filter((r) => r.id !== edit?.id && r.date <= rule.date)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
      const overlaps = rules
        .filter(
          (r) =>
            r.id !== edit?.id &&
            r.date > rule.date &&
            (!rule.end || r.date <= rule.end) &&
            !replaced.has(r.id),
        )
        .sort((a, b) => a.date.localeCompare(b.date))
      const changes = []
      if (prior && (!prior.end || prior.end >= rule.date))
        changes.push(
          prior.date === rule.date
            ? '替换 ' + prior.date + ' 开始的计划'
            : '原计划将于 ' + shift(rule.date, -1) + ' 结束',
        )
      if (overlaps.length)
        changes.push(
          '保留 ' + overlaps[0].date + ' 起的后续计划，本计划提前截止',
        )
      if (edit && rule.end && (!edit.end || rule.end < edit.end)) {
        const retained = list('session').filter(
          (x) => x.date > rule.end && (!edit.end || x.date <= edit.end),
        )
        changes.push(
          '从 ' +
            shift(rule.end, 1) +
            ' 起停止原排期，保留 ' +
            retained.length +
            ' 条单日记录',
        )
      }
      const future = rules.filter(
        (r) =>
          r.id !== edit?.id &&
          r.date > rule.date &&
          (!rule.end || r.date <= rule.end) &&
          (!overlaps.length || r.date < overlaps[0].date) &&
          replaced.has(r.id),
      )
      if (future.length)
        changes.push(
          '替换以下未来切换点 ' + future.map((r) => r.date).join('、'),
        )
      if (changes.length && !confirm(changes.join('。') + '。继续？'))
        throw Error('已取消，原排期未变')
      if (overlaps.length) rule.end = shift(overlaps[0].date, -1)
      if (
        prior &&
        prior.date < rule.date &&
        (!prior.end || prior.end >= rule.date)
      )
        saveRow(
          'training-cycle',
          { ...prior, end: shift(rule.date, -1) },
          prior.id,
        )
      for (const combo of newCombos.values()) saveRow('training-combo', combo)
      if (rule.slots.some((t) => !t)) throw Error('请先添加部位模板')
      const end = rules
        .filter((r) => r.date > rule.date && !replaced.has(r.id))
        .map((r) => r.date)
        .sort()[0]
      for (const x of list('session')) {
        if (
          revertDays.has(x.id) &&
          x.date >= rule.date &&
          (!rule.end || x.date <= rule.end) &&
          (!end || x.date < end) &&
          canReset(x)
        )
          v.put({ ...x, deleted: Date.now() }, x.id)
      }
      for (const r of future) v.put({ ...r, deleted: Date.now() }, r.id)
      if (edit && edit.date !== rule.date)
        v.put({ ...edit, deleted: Date.now() }, edit.id)
      saveRow(
        'training-cycle',
        rule,
        edit?.date === rule.date
          ? edit.id
          : prior?.date === rule.date
            ? prior.id
            : 'training-cycle-' + rule.date,
      )
      trainingDay = rule.date
    },
  )
  const f = modal.querySelector('form'),
    el = f.elements,
    info = document.createElement('p'),
    choose = document.createElement('button'),
    preview = document.createElement('details'),
    futureBox = document.createElement('fieldset')
  choose.type = 'button'
  choose.textContent = '使用所选日期 ' + trainingDay
  choose.hidden = trainingDay === today()
  const dates = document.createElement('div')
  dates.className = 'plan-range'
  el.date.parentElement.before(dates)
  dates.append(el.date.parentElement, el.end.parentElement)
  dates.after(choose)
  info.className = 'original-plan'
  futureBox.className = 'future-rules'
  preview.className = 'cycle-preview'
  f.querySelector('.primary').before(futureBox, preview)
  const extras = new Map()
  for (const [k] of [...fields, ...weekFields]) {
    const select = el[k],
      button = document.createElement('button')
    button.type = 'button'
    button.textContent = '组合部位'
    button.className = 'combine-trigger'
    button.onclick = () => {
      try {
        chooseParts(parts.get(select.value), (group, save) => {
          if (!save && group.parts.length === 1) group = group.parts[0]
          if (save) newCombos.set(group.name, group)
          parts.set(group.name, group)
          for (const [key] of [...fields, ...weekFields])
            if (![...el[key].options].some((opt) => opt.value === group.name))
              el[key].add(new Option(group.name, group.name))
          select.value = group.name
          refresh()
        })
      } catch (e) {
        showError(e)
      }
    }
    const pair = document.createElement('div')
    pair.className = 'slot-pair'
    select.parentElement.after(pair)
    pair.append(select.parentElement, button)
    extras.set(k, button)
  }
  const dayOptions = document.createElement('div')
  dayOptions.className = 'part-options'
  for (const k of [...days, '0', '1', '2', '3', '4']) {
    const label = document.createElement('label'),
      box = document.createElement('input')
    box.type = 'checkbox'
    box.name = 'aeroDay' + k
    box.checked = current?.aerobic?.days?.includes(k) || false
    label.append(box, days.includes(k) ? '周' + k : '第 ' + (+k + 1) + ' 天')
    dayOptions.append(label)
  }
  el.aero.parentElement.after(dayOptions)
  const revertDays = new Set()
  let pickedPhase = false
  function refresh() {
    const d = el.date.value
    if (!d) {
      preview.replaceChildren()
      return
    }
    const prior = cycleAt(d)
    info.textContent =
      '该日原规则 · ' +
      (prior?.mode || '周循环') +
      (prior ? '（' + prior.date + ' 起）' : '（原周模板）')
    const active = el.mode.value === '训练节奏',
      [on, off] = rhythms[el.rhythm.value]
    el.rhythm.parentElement.hidden = el.phase.parentElement.hidden = !active
    fields.forEach(
      ([key], i) => (el[key].parentElement.hidden = !active || i >= on),
    )
    weekFields.forEach(([key]) => (el[key].parentElement.hidden = active))
    for (const [key, button] of extras)
      button.parentElement.hidden = button.hidden = el[key].parentElement.hidden
    for (const input of [el.aeroName, el.aeroMinutes, el.aeroKm])
      input.parentElement.hidden = el.aero.value === '不自动添加'
    for (const box of dayOptions.querySelectorAll('input')) {
      const k = box.name.slice(7)
      box.parentElement.hidden =
        el.aero.value !== '指定训练日' ||
        (active
          ? days.includes(k) || +k >= on
          : !days.includes(k) || el['week' + k].value === '休息日')
    }
    const sequence = fields.slice(0, on).map(([k]) => el[k].value)
    const original = el.phase.value
    const positions = Array.from({ length: on + off }, (_, i) =>
      i < on ? sequence[i] || '待选部位' : '休息日',
    )
    el.phase.replaceChildren(
      ...positions.map(
        (name, i) => new Option('第 ' + (i + 1) + ' 天 · ' + name, '' + i),
      ),
    )

    const matching =
      prior?.rhythm === el.rhythm.value &&
      prior.slots?.map((s) => s?.name).join('|') === sequence.join('|')
    const suggested =
      matching && (prior.date === d || edit) ? cyclePosition(prior, d) : 0
    el.phase.value = String(
      pickedPhase && original !== '' && +original < positions.length
        ? +original
        : (suggested ?? 0),
    )
    const future = rules
      .filter(
        (r) =>
          r.id !== edit?.id &&
          r.date > d &&
          (!el.end.value || r.date <= el.end.value),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
    futureBox.hidden = !future.length
    futureBox.innerHTML = '<legend>未来切换点（勾选才会替换）</legend>'
    if (future.length) {
      for (const [label, replace] of [
        ['保留后续切换', false],
        ['从此日持续执行', true],
      ]) {
        const action = document.createElement('button')
        action.type = 'button'
        action.textContent = label
        action.onclick = () => {
          replaced = new Set(replace ? future.map((r) => r.id) : [])
          refresh()
        }
        futureBox.append(action)
      }
    }
    for (const r of future) {
      const label = document.createElement('label'),
        box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = replaced.has(r.id)
      label.append(box, ' ' + r.date + ' · ' + r.mode)
      futureBox.append(label)
      box.onchange = () => {
        if (box.checked) replaced.add(r.id)
        else replaced.delete(r.id)
        refresh()
      }
    }
    const rule = draft(Object.fromEntries(new FormData(f)))
    const projected = [
      ...rules.filter(
        (r) =>
          r.id !== edit?.id &&
          r.date !== d &&
          !(
            r.date > d &&
            replaced.has(r.id) &&
            (!rule.end || r.date <= rule.end)
          ),
      ),
      rule,
    ]
    const lines = Array.from({ length: 18 }, (_, i) => {
      const day = shift(d, i - 3),
        cfg = effectiveRule(projected, day),
        single = singleDay(day)
      const part = plannedPart(day, cfg, weekly(day, cfg))
      const actual =
        single && !revertDays.has(single.id)
          ? single.off
            ? '休息日'
            : single.name
          : part?.name || '休息日'
      return (
        '<div><time>' +
        esc(day) +
        ' 周' +
        weekday(day) +
        '</time><b>' +
        esc(actual) +
        '</b>' +
        small(
          [single && recordLabel(single), cfg?.date === day && '规则生效']
            .filter(Boolean)
            .join(' · '),
        ) +
        '</div>'
      )
    })
    const end = future.find((r) => !replaced.has(r.id))?.date
    const overrides = list('session')
      .filter(
        (s) =>
          s.date >= d &&
          (!rule.end || s.date <= rule.end) &&
          (!end || s.date < end),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
    info.textContent +=
      ' · ' +
      (active
        ? positions
            .slice(+el.phase.value)
            .concat(positions.slice(0, +el.phase.value))
            .join(' → ')
        : '按星期重复')
    preview.innerHTML =
      '<summary>查看详细排期</summary><h3>排期预览</h3>' +
      (!names.length && active ? small('请先添加部位模板。') : '') +
      lines.join('') +
      (overrides.length
        ? '<details><summary>保留的单日记录 · ' +
          overrides.length +
          '</summary>' +
          overrides
            .map(
              (x) =>
                '<p>' +
                esc(
                  x.date +
                    ' · ' +
                    recordLabel(x) +
                    ' · ' +
                    (x.off ? '休息' : x.name),
                ) +
                '</p>',
            )
            .join('') +
          '</details>'
        : '')
    preview.querySelector('h3').before(info)
    const detail = preview.querySelector('details')
    if (detail)
      for (const [i, x] of overrides.entries()) {
        if (!canReset(x)) continue
        const label = document.createElement('label'),
          box = document.createElement('input')
        box.type = 'checkbox'
        box.checked = revertDays.has(x.id)
        label.append(box, ' 保存时恢复周期')
        detail.querySelectorAll('p')[i].append(label)
        box.onchange = () => {
          if (box.checked) revertDays.add(x.id)
          else revertDays.delete(x.id)
          refresh()
          preview.querySelector('details').open = true
        }
      }
  }
  f.addEventListener('change', (e) => {
    if (e.target.type === 'checkbox') return
    if (e.target === el.phase) pickedPhase = true
    if (e.target === el.date || e.target === el.end) {
      pickedPhase = false
      replaced.clear()
    }
    refresh()
  })
  choose.onclick = () => {
    el.date.value = trainingDay
    pickedPhase = false
    replaced.clear()
    refresh()
  }
  refresh()
}
function actualHistory(d) {
  const saved = list('training-actual').filter((r) => r.date === d)
  if (!saved.length) return ''
  return (
    '<details><summary>已保留的打卡记录</summary>' +
    saved
      .map((r) =>
        editable(
          r,
          () =>
            alert(
              r.sets
                .map(
                  (s) =>
                    s.name +
                    ' ' +
                    (s.mode === '有氧'
                      ? s.minutes + ' 分钟'
                      : (s.mode === '自重' ? '自重' : (s.kg || 0) + ' kg') +
                        ' × ' +
                        (s.reps || 0)),
                )
                .join('\n'),
            ),
          item(esc(r.name) + ' · ' + r.sets.length + ' 组'),
        ),
      )
      .join('') +
    '</details>'
  )
}
function archiveCompleted(old) {
  if (old?.sets?.some((s) => s.done))
    saveRow(
      'training-actual',
      {
        ...old,
        originRev: v.rows[old.id]?.rev,
        sets: old.sets.filter((s) => s.done),
      },
      v.uid(),
    )
}
function editDay(d) {
  const parts = allTemplates(),
    old = singleDay(d),
    planned = plannedPart(d, cycleAt(d), weekly(d))
  const names = [...parts.keys()]
  form(
    '调整当天 · ' + d,
    [
      [
        'part',
        '当天安排',
        ['恢复周期', '设为休息', ...names, '新建部位'],
        workout(d)?.name || '设为休息',
      ],
      ['name', '新部位名称'],
      [
        'moves',
        '新部位动作（每行一个，如 跑步 有氧 30 或 俯卧撑 自重 3 12）',
        'area',
      ],
    ],
    {},
    (y) => {
      if (!confirm('仅修改 ' + d + '，已有打卡动作将保留。继续？'))
        throw Error('已取消修改')
      archiveCompleted(old)
      if (y.part === '恢复周期') {
        if (old)
          v.put(
            { ...old, archivedRev: v.rows[old.id].rev, deleted: Date.now() },
            old.id,
          )
      } else if (y.part === '设为休息')
        session({ date: d, off: true }, '单日调整')
      else {
        const part =
          y.part === '新建部位'
            ? { name: y.name.trim(), moves: y.moves.trim() }
            : parts.get(y.part)
        if (!part?.name || (!part.moves && !part.parts))
          throw Error('请填写部位和动作')
        if (y.part === '新建部位') saveRow('routine', part)
        session(buildDay(part, d), '单日调整')
      }
    },
  )
  const f = modal.querySelector('form')
  const summary = document.createElement('p')
  f.querySelector('.primary').before(summary)
  const update = () => {
    const target = parts.get(f.elements.part.value)
    summary.textContent =
      (target?.moves || target?.parts?.map((t) => t.name).join('、') || '') +
      ' · 仅此日' +
      (old?.sets?.some((s) => s.done)
        ? ' · 将保留 ' + old.sets.filter((s) => s.done).length + ' 个已打卡组'
        : '')
    for (const key of ['name', 'moves'])
      f.elements[key].parentElement.hidden =
        f.elements.part.value !== '新建部位'
  }
  f.elements.part.onchange = update
  update()
  f.querySelector('h2').insertAdjacentHTML(
    'afterend',
    small(
      '周期原定 · ' +
        (planned?.name || '休息日') +
        (old ? ' · ' + recordLabel(old) : ''),
    ),
  )
}
function bindTrainingStrip(strip, selected) {
  let start = shift(selected, -6)
  function draw() {
    strip.innerHTML = Array.from({ length: 14 }, (_, i) => {
      const day = shift(start, i),
        entry = workout(day),
        label = entry?.name || '休息日',
        short =
          entry && groupNames(entry).length > 1
            ? groupNames(entry)[0] + ' +' + (groupNames(entry).length - 1)
            : label
      return (
        '<button data-training-day="' +
        day +
        '" class="' +
        (day === selected ? 'active ' : '') +
        (day === today() ? 'strip-today' : '') +
        '">周' +
        weekday(day) +
        '\n' +
        day.slice(5) +
        '<span title="' +
        esc(label) +
        '">' +
        esc(short) +
        '</span>' +
        '</button>'
      )
    }).join('')
  }
  draw()
  const active = strip.querySelector('.active')
  strip.scrollLeft =
    active.offsetLeft - (strip.clientWidth - active.clientWidth) / 2
  strip.onclick = (e) => {
    const day = e.target.closest('[data-training-day]')?.dataset.trainingDay
    if (day) {
      trainingDay = day
      paint()
    }
  }
  strip.onscrollend = () => {
    const delta =
      strip.scrollLeft < 1
        ? -5
        : strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1
          ? 5
          : 0
    if (!delta || strip.scrollWidth <= strip.clientWidth) return
    const anchor = strip.children[delta < 0 ? 0 : 8],
      offset = anchor.offsetLeft - strip.scrollLeft,
      day = anchor.dataset.trainingDay
    start = shift(start, delta)
    draw()
    strip.scrollLeft =
      strip.querySelector('[data-training-day="' + day + '"]').offsetLeft -
      offset
  }
}
function cycleCard(d) {
  const cfg = cycleAt(d),
    rhythm = cfg?.mode === '训练节奏'
  const weeks = weekly(d, cfg)
  const summary = rhythm
    ? (cfg.slots || []).map((x) => x?.name || '未设置').join(' / ')
    : [...new Set((cfg?.scheduledWeek || weeks).map((t) => t.name))].join(
        ' / ',
      ) || '尚未安排训练'
  const ended = cfg?.end && d > cfg.end
  const upcoming = list('training-cycle')
    .filter((x) => x.date > d)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const nextStart = cfg?.end ? shift(cfg.end, 1) : d
  const next =
    cfg?.end && (!upcoming || upcoming.date > nextStart)
      ? btn('安排下一计划', () => cycleEditor(null, nextStart), 'next-plan')
      : ''
  const strip =
    (ended
      ? '<p>计划已结束</p>'
      : '<p>' +
        esc(summary) +
        (cfg?.aerobic ? ' · ' + esc(cfg.aerobic.name) : '') +
        '</p>') +
    (cfg
      ? btn(
          cfg.date + ' 至 ' + (cfg.end || '设置截止日期'),
          () => cycleEditor(cfg),
          'plan-dates',
        )
      : '') +
    '<div class="next-week"></div>' +
    next
  const content =
    rhythm || cfg?.scheduledWeek
      ? ''
      : '<div class="week-plan">' +
        [...'一二三四五六日']
          .map((day) => {
            const t = weeks.find((x) => x.day === day)
            const body = '周' + day + '\n' + (t?.name || '休息日')
            return t
              ? editable(
                  t,
                  () => template(t),
                  '<div class="' +
                    (day === weekday(d) ? 'today-slot' : '') +
                    '">' +
                    esc(body) +
                    '</div>',
                )
              : btn(
                  body,
                  () => template({ day }),
                  day === weekday(d) ? 'today-slot' : '',
                )
          })
          .join('') +
        '</div>'
  return card(
    cfg?.title || '训练周期',
    '<div class="cycle-heading"><b>' +
      (rhythm ? cfg.rhythm : '周循环') +
      '</b>' +
      btn('设置周期', () => cycleEditor(cfg?.title ? cfg : undefined)) +
      '</div>' +
      strip +
      sourceInfo(d) +
      '<details class=templates><summary>管理模板与规则</summary>' +
      content +
      row(
        !rhythm && !cfg?.scheduledWeek ? btn('添加模板', () => template()) : '',
        btn('添加部位', () => template({}, true)),
        btn('新建组合', () => comboEditor()),
      ) +
      list('training-combo')
        .map((t) =>
          editable(
            t,
            () => comboEditor(t),
            item(esc(t.name + ' · ' + t.parts.map((x) => x.name).join('、'))),
          ),
        )
        .join('') +
      list('routine')
        .map((t) => editable(t, () => template(t, true), item(esc(t.name))))
        .join('') +
      list('training-cycle')
        .map((rule) =>
          editable(
            rule,
            () => cycleEditor(rule),
            item(esc(rule.date + ' · ' + rule.mode)),
          ),
        )
        .join('') +
      '</details>',
  )
}
adds[2] = () =>
  exerciseEditor(
    workout(trainingDay) || { date: trainingDay, name: '自由训练', sets: [] },
  )
const expandedTrends = new Set()
let trendValues
function trendCard() {
  trendValues = series([...list('session'), ...list('training-actual')])
  const attrs = (...parts) => {
    const key = JSON.stringify(parts)
    return (
      ' data-trend="' +
      esc(key) +
      '" ' +
      (expandedTrends.has(key) ? 'open' : '')
    )
  }
  return card(
    '动作趋势',
    Array.from(
      trendValues,
      ([part, moves]) =>
        '<details class="body-part"' +
        attrs(part) +
        '><summary><b>' +
        esc(part) +
        '</b>' +
        moves.size +
        ' 个动作</summary>' +
        Array.from(
          moves.keys(),
          (name) =>
            '<details class="movement"' +
            attrs(part, name) +
            '><summary>' +
            esc(name) +
            '</summary><div></div></details>',
        ).join('') +
        '</details>',
    ).join('') || small('勾选完成的动作后，在这里按部位查看变化。'),
  )
}
side.addEventListener(
  'toggle',
  (e) => {
    const el = e.target,
      key = el.dataset.trend
    if (!key || !el.isConnected) return
    if (!el.open) {
      expandedTrends.delete(key)
      return
    }
    expandedTrends.add(key)
    for (const node of el.matches('.movement')
      ? [el]
      : el.querySelectorAll('.movement[open]')) {
      const holder = node.lastElementChild
      if (!holder.clientWidth || holder.childElementCount) continue
      const [part, name] = JSON.parse(node.dataset.trend)
      const values = trendValues.get(part).get(name)
      holder.innerHTML = trendChart(values, esc)
      const width = holder.querySelector('.plot').clientWidth
      const gap =
        width / Math.min(values.length, Math.max(1, Math.floor(width / 76)))
      holder.innerHTML = trendChart(values, esc, gap)
      const plot = holder.querySelector('.plot')
      plot.scrollLeft = plot.scrollWidth
    }
  },
  true,
)
function exerciseScope(w, s, index) {
  if (s.scope) return s.scope
  if (s.kg == null) return '本次及以后'
  // 0.7 stored a target block ID on inherited sets and a fresh block on the original day.
  const target = effectiveRule(
    list('training-target').filter(
      (t) => t.part === s.part && t.name === s.name && t.index === index,
    ),
    w.date,
  )
  if (
    target &&
    (s.block === target.id || target.date === w.date) &&
    Number(s.kg) === Number(target.kg) &&
    Number(s.reps) === Number(target.reps) &&
    s.count === target.count
  )
    return '本次及以后'
  return '仅本次'
}
function exerciseEditor(w, s = { start: w.sets.length, count: 1 }) {
  const index = exercises(w.sets).filter(
    (g) => g.part === s.part && g.name === s.name && g.start < s.start,
  ).length
  const adding = !s.name
  const library = allTemplates()
  const names = [
    ...new Set([...groupNames(w), ...partLibrary().keys(), '有氧', '自由训练']),
  ]
  const previous = previousExercise(w, s)
  const values = previous
    ? {
        ...s,
        mode: previous.mode,
        minutes: previous.minutes,
        km: previous.km,
        kg: previous.kg,
        reps: previous.reps,
        count: previous.count,
      }
    : s
  form(
    adding ? '添加动作' : '训练组',
    [
      nameField,
      ['mode', '训练类型', ['力量', '自重', '有氧']],
      ...(adding
        ? [
            [
              'part',
              '训练分组',
              [...names, '新建分组'],
              w.sets[0]?.part || '自由训练',
            ],
            ['customPart', '分组名称'],
          ]
        : []),
      ['minutes', '时长（分钟）', 'number', '', true],
      ['km', '距离 km（选填）', 'number'],
      ['kg', '重量 kg', 'number', 0, true],
      ['reps', '每组次数', 'number', 1, true],
      ['count', '组数', 'number', 1, true],
      ...(s.name
        ? [
            [
              'scope',
              '保存范围',
              ['仅本次', '本次及以后'],
              exerciseScope(w, s, index),
            ],
          ]
        : []),
    ],
    values,
    (y) => {
      const group = adding
        ? y.part === '新建分组'
          ? y.customPart.trim()
          : y.part
        : s.part
      if (!group) throw Error('请填写训练分组')
      const cardio = y.mode === '有氧'
      if (cardio && !y.name.trim()) y.name = '有氧'
      if (cardio) {
        if (!(+y.minutes > 0) || (y.km && !(+y.km > 0)))
          throw Error('请输入正数分钟，距离可留空')
        y.count = 1
        y.reps = 0
        y.kg = null
      }
      const metrics = {
        mode: y.mode,
        minutes: cardio ? +y.minutes : null,
        km: cardio && y.km ? +y.km : null,
      }
      if (
        !y.name.trim() ||
        +y.kg < 0 ||
        !Number.isInteger(+y.count) ||
        +y.count < 1 ||
        +y.count > 100 ||
        !Number.isInteger(+y.reps) ||
        (!cardio && +y.reps < 1)
      )
        throw Error('请填写动作名、非负重量、正整数次数及 1–100 组')
      if (y.scope === '本次及以后') {
        if (y.name.trim() !== s.name)
          throw Error('改名请选仅本次，长期改名请编辑部位模板')

        const target = {
          part: group,
          name: s.name,
          index,
          date: w.date,
          ...metrics,
          kg: y.kg,
          reps: y.reps,
          count: +y.count,
        }
        saveRow(
          'training-target',
          target,
          'target-' + JSON.stringify([group, s.name, index, w.date]),
        )
      }
      const block = v.uid()
      const updated = Array.from({ length: +y.count }, (_, i) => ({
        ...w.sets[s.start + Math.min(i, s.count - 1)],
        name: y.name.trim(),
        part: group,
        ...metrics,
        kg: y.kg,
        reps: y.reps,
        scope: y.scope || '仅本次',
        done: !!s.done,
        block,
      }))
      w.sets.splice(
        s.start,
        s.start === w.sets.length ? 0 : s.count,
        ...updated,
      )
      session(w)
    },
  )
  const inputs = modal.querySelector('form').elements
  const weights = {
    力量: values.mode === '自重' ? '0' : (values.kg ?? '0'),
    自重: values.mode === '自重' ? values.kg : '0',
  }
  const switcher = document.createElement('div')
  switcher.className = 'training-kinds'
  switcher.setAttribute('role', 'group')
  switcher.setAttribute('aria-label', '训练类型')
  for (const option of inputs.mode.options) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = option.value
    button.onclick = () => {
      inputs.mode.value = option.value
      inputs.mode.onchange()
    }
    switcher.append(button)
  }
  inputs.mode.closest('label').after(switcher)
  inputs.mode.closest('label').classList.add('training-native')
  if (adding) {
    inputs.part.onchange = () => {
      inputs.customPart.parentElement.hidden = inputs.part.value !== '新建分组'
    }
    inputs.part.onchange()
    if (library.size) {
      const more = document.createElement('details')
      more.innerHTML = '<summary>从模板追加整组</summary>'
      for (const [name, part] of library) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = name
        button.onclick = async () => {
          if (button.disabled) return
          if (
            (part.parts || [part]).some((t) => groupNames(w).includes(t.name))
          ) {
            showError(Error('当天已包含这个分组'))
            return
          }
          const id = 'session-' + w.date,
            before = v.rows[id]
          button.disabled = true
          try {
            const extra = buildDay(part, w.date)
            session({ ...w, sets: [...w.sets, ...extra.sets] })
            await persist()
            modal.close()
          } catch (error) {
            if (before) v.rows[id] = before
            else delete v.rows[id]
            showError(error)
          } finally {
            button.disabled = false
          }
        }
        more.append(button)
      }
      modal.querySelector('button.primary').before(more)
    }
  }
  let last = inputs.mode.value
  inputs.mode.onchange = () => {
    const mode = inputs.mode.value
    for (const button of switcher.children)
      button.setAttribute('aria-pressed', String(button.textContent === mode))
    if (adding) {
      inputs.name.required = mode !== '有氧'
      inputs.name.placeholder =
        mode === '有氧' ? '有氧（可改为爬坡、跑步等）' : '动作名称'
    }
    if (adding && last !== mode) {
      if (mode === '有氧') inputs.part.value = '有氧'
      else if (last === '有氧')
        inputs.part.value = w.sets[0]?.part || '自由训练'
      inputs.part.onchange()
    }
    if (last !== '有氧') weights[last] = inputs.kg.value
    last = mode
    for (const k of ['minutes', 'km', 'kg', 'reps', 'count']) {
      const hide = (mode === '有氧') !== ['minutes', 'km'].includes(k)
      inputs[k].disabled = hide
      inputs[k].closest('label').hidden = hide
    }
    inputs.kg.closest('label').firstChild.textContent =
      mode === '自重' ? '额外负重 kg（可选）' : '重量 kg'
    inputs.kg.required = mode === '力量'
    inputs.kg.value = weights[mode] ?? 0
    if (mode !== '有氧' && +inputs.reps.value === 0) inputs.reps.value = 1
  }
  inputs.mode.onchange()
  if (previous)
    modal
      .querySelector('h2')
      .insertAdjacentHTML('afterend', small('已带入上次参数，请核对后保存'))
}
const resetSelection = installSelection(document, removeSelected, moveSelectedTips)
function moveSelectedTips(nodes) {
  const ids = nodes.map((el) => el.dataset.remove)
  const revisions = new Map(ids.map((id) => [id,v.rows[id]?.rev]))
  form('移动 ' + ids.length + ' 张便签', [['tag','归属标签',[]]], {}, ({tag}) => {
    if (tag && !list('tip-tag').some((t) => t.id === tag)) throw Error('目标标签已经移除')
    if (ids.some((id) => revisions.get(id) !== v.rows[id]?.rev)) throw Error('内容已更新，请重新选择')
    for (const id of ids) arrangePaper(id,tag,null,true)
    revealTag(tag,ids[0])
  })
  selectTag('tag',tipFolder,'未分类')
}
let exerciseSignature, lastExerciseRemoval
function undoExercise(d) {
  const undo = lastExerciseRemoval
  if (!undo || undo.id !== 'session-' + d || undo.rev !== v.rows[undo.id]?.rev)
    return ''
  return btn(
    '撤销删除动作',
    async () => {
      const before = v.rows[undo.id]
      if (before?.rev !== undo.rev) return
      v.put(
        undo.prior?.data || { ...before.data, deleted: Date.now() },
        undo.id,
      )
      try {
        await persist()
        lastExerciseRemoval = null
      } catch (e) {
        v.rows[undo.id] = before
        paint()
        throw e
      }
    },
    'undo-exercise',
  )
}
const pendingWorkouts = new Map()
function exerciseCount(w) {
  const moves = exercises(w.sets)
  return moves.filter((m) => m.done).length + ' / ' + moves.length + ' 个动作'
}
async function toggleMove(w, s) {
  const id = 'session-' + w.date
  const state = pendingWorkouts.get(id) || { saved: v.rows[id] }
  pendingWorkouts.set(id, state)
  clearTimeout(refreshTrend.timer)
  const done = !s.done
  const at = new Date().toTimeString().slice(0, 5)
  for (const part of w.sets.slice(s.start, s.start + s.count)) {
    part.done = done
    part.at = done ? at : ''
  }
  s.done = done
  session(structuredClone(w))
  const rev = v.rows[id]
  exerciseSignature = JSON.stringify(w.sets)
  const button = main.querySelector(
    '[data-exercise="' + s.start + '"] .check-exercise',
  )
  button.classList.toggle('checked', done)
  updateCheckButton(button, done)
  main.querySelector('.undo-exercise')?.remove()
  main.querySelector('.move-count').textContent = exerciseCount(w)
  const group = button.closest('.train-group')
  if (group)
    group.querySelector('small').textContent = exerciseCount({
      sets: w.sets.filter((a) => a.part === s.part),
    })
  const heading = main.querySelector('.move-head > :first-child')
  if (heading.dataset.entry === 'session') heading.dataset.version = rev.rev
  else {
    const key = heading.querySelector('button').dataset.i
    heading.outerHTML =
      '<div class="editable" tabindex="0" data-entry="session" data-open="' +
      key +
      '"' +
      removable({ id }) +
      '><h3>' +
      esc(dayName(w)) +
      '</h3></div>'
  }
  try {
    await v.saveCheck(id)
    state.saved = rev
    if (v.rows[id] === rev && page === 2 && trainingDay === w.date) {
      clearTimeout(refreshTrend.timer)
      refreshTrend.timer = setTimeout(() => {
        if (page === 2 && trainingDay === w.date && v.rows[id] === rev)
          refreshTrend()
      }, 220)
    }
    scheduleCheckReminders()
    clearTimeout(persist.timer)
    persist.timer = setTimeout(syncNow, 1200)
  } catch (err) {
    if (v.rollbackCheck(id, rev, state.saved)) {
      paint()
      throw err
    }
  } finally {
    if (v.rows[id] === rev || v.rows[id] === state.saved)
      pendingWorkouts.delete(id)
  }
}
function refreshTrend() {
  const el = side.querySelector('.trends')
  if (el) el.querySelector('article').outerHTML = trendCard()
}
function dayName(w) {
  return groupNames(w).length > 1 ? '当日训练' : w.name
}
function workoutGroups(w) {
  const names = groupNames(w)
  if (names.length < 2) return exerciseRows(w)
  return names
    .map(
      (name) =>
        '<details open class="train-group"><summary><b>' +
        esc(name) +
        '</b><small>' +
        exerciseCount({ sets: w.sets.filter((s) => s.part === name) }) +
        '</small></summary>' +
        exerciseRows(w, name) +
        '</details>',
    )
    .join('')
}
function exerciseRows(w, part) {
  exerciseSignature = JSON.stringify(w.sets)
  return exercises(w.sets)
    .filter((s) => !part || s.part === part)
    .map((s) => {
      const key = handlers.push(() => exerciseEditor(w, s)) - 1
      const meta =
        s.mode === '有氧'
          ? '<em>' +
            esc(s.minutes) +
            ' 分钟</em>' +
            (s.km ? ' · ' + esc(s.km) + ' km' : '')
          : s.kg != null
            ? '<em>' +
              (s.mode === '自重'
                ? '自重' + (+s.kg ? ' + ' + esc(s.kg) + ' kg' : '')
                : esc(s.kg) + ' kg') +
              '</em> · <span>' +
              esc(s.reps) +
              ' 次 × ' +
              s.count +
              ' 组</span>'
            : s.count + ' 组'
      return (
        '<div class="exercise" data-exercise="' +
        s.start +
        '"><button class="edit-exercise" data-i="' +
        key +
        '"><b>' +
        esc(s.name) +
        '</b><small>' +
        meta +
        '</small></button>' +
        btn(
          s.done ? '✓' : '○',
          () => toggleMove(w, s),
          'check-exercise ' + (s.done ? 'checked' : ''),
        ) +
        '</div>'
      )
    })
    .join('')
}
views[2] = () => {
  const d = trainingDay,
    w = workout(d),
    slot = daySlot(cycleAt(d), d)
  side.innerHTML =
    cycleCard(d) + '<div class="trends">' + trendCard() + '</div>'
  bindTrainingStrip(side.querySelector('.next-week'), d)
  const nav =
    '<div class="train-date">' +
    btn('前一天', () => {
      trainingDay = shift(d, -1)
      paint()
    }) +
    btn(
      d === today()
        ? '今天 · 周' + weekday(d)
        : d.slice(5) + ' · 周' + weekday(d),
      () => {
        trainingDay = today()
        paint()
      },
      'center-date',
    ) +
    btn('后一天', () => {
      trainingDay = shift(d, 1)
      paint()
    }) +
    '</div>'
  const content = w
    ? card(
        w.name,
        workoutGroups(w) +
          '<details class="adjustments"><summary>调整训练</summary>' +
          small('跳过、调换和顺延将应用到当天全部分组') +
          btn('调整当天', () => editDay(d), 'adjust-day') +
          row(
            ...['跳过', '调换', '顺延'].map((t) =>
              btn(
                t,
                change(() => adjust(d, t)),
              ),
            ),
          ) +
          '</details>',
      )
    : card(
        '休息日',
        row(
          btn('安排训练', () => editDay(d)),
          canReset(singleDay(d))
            ? btn(
                '恢复安排',
                change(() => restoreDay(d)),
              )
            : '',
        ),
      )
  const title = handlers.push(() => editDay(d)) - 1
  const single = singleDay(d)
  const dayLabel =
    (w && dayName(w)) ||
    (v.rows['fitness-reset-generation'] &&
    !cycleAt(d) &&
    !weekly(d).length &&
    !single
      ? '未安排'
      : '休息日')
  const heading = single
    ? editable(single, () => editDay(d), '<h3>' + esc(dayLabel) + '</h3>')
    : '<h3><button class="day-edit" data-i="' +
      title +
      '">' +
      esc(dayLabel) +
      '</button></h3>'
  return (
    nav +
    todayIcon('locate') +
    undoExercise(d) +
    content.replace(/<h3>.*?<\/h3>/, () =>
      w
        ? '<div class="move-head">' +
          heading +
          '<span class="move-count">' +
          exerciseCount(w) +
          '</span></div>'
        : heading,
    ) +
    (w ? '' : btn('调整当天', () => editDay(d), 'adjust-day')) +
    actualHistory(d)
  )
}
stats.push(() =>
  item(
    '训练 · ' +
      esc(workout(today())?.name || '休息') +
      (workout(today())?.done ? ' 已完成' : ''),
    btn('训练', () => {
      trainingDay = today()
      go(2)
    }),
  ),
)
const totals = (records, k) =>
  records.reduce((sum, x) => sum + Number(x[k] || 0), 0)
let tipFolder = null,
  tipQuery = ''
const expandedTags = new Set(JSON.parse(localStorage.tipBranches || '[]'))
function tagPath(id, tags = list('tip-tag')) {
  const path = []
  while (id) {
    const tag = tags.find((t) => t.id === id)
    if (!tag || path.includes(tag)) break
    path.unshift(tag)
    id = tag.parent
  }
  return path
}
const pathText = (id, tags) =>
  tagPath(id, tags)
    .map((t) => t.name)
    .join(' / ') || '未分类'
function selectTag(key, initial, root) {
  const field = modal.querySelector('select[name=' + key + ']'),
    tags = list('tip-tag')
  field.replaceChildren(new Option(root, ''))
  for (const tag of tags) field.add(new Option(pathText(tag.id, tags), tag.id))
  field.value = tags.some((t) => t.id === initial) ? initial : ''
  field.hidden = true
  const picker = document.createElement('div')
  picker.className = 'tag-picker'
  const summary = document.createElement('button')
  summary.type = 'button'
  summary.className = 'tag-picker-summary'
  summary.setAttribute('aria-expanded', 'false')
  summary.setAttribute(
    'aria-label',
    key === 'tag' ? '选择归属标签' : '选择上级标签',
  )
  const panel = document.createElement('div')
  panel.className = 'tag-picker-panel'
  panel.hidden = true
  const expanded = new Set(tagPath(field.value, tags).map((t) => t.id))
  function updateSummary() {
    summary.textContent = field.value ? pathText(field.value, tags) : root
  }
  function renderOptions() {
    panel.replaceChildren()
    function option(tag, depth) {
      const item = document.createElement('div')
      item.className = 'tag-picker-row'
      item.style.setProperty('--depth', depth)
      const select = document.createElement('button')
      select.type = 'button'
      select.className = 'tag-picker-choice'
      select.dataset.tagChoice = tag.id
      select.setAttribute('aria-pressed', String(field.value === tag.id))
      const dot = document.createElement('i')
      dot.style.background = tag.id
        ? paperColors[paperTone(tag)]
        : 'var(--chip)'
      select.append(dot, document.createTextNode(tag.name))
      select.onclick = () => {
        field.value = tag.id
        field.dispatchEvent(new Event('change', { bubbles: true }))
        updateSummary()
        panel.hidden = true
        summary.setAttribute('aria-expanded', 'false')
      }
      item.append(select)
      const children = tag.id
        ? tags.filter((t) => t.parent === tag.id).sort(byRank)
        : []
      if (children.length) {
        const fold = document.createElement('button')
        fold.type = 'button'
        fold.className = 'tag-picker-fold'
        fold.setAttribute('aria-label', tag.name + '子标签')
        fold.setAttribute('aria-expanded', String(expanded.has(tag.id)))
        fold.onclick = () => {
          if (expanded.has(tag.id)) expanded.delete(tag.id)
          else expanded.add(tag.id)
          renderOptions()
        }
        item.append(fold)
      }
      panel.append(item)
      if (expanded.has(tag.id))
        children.forEach((child) => option(child, depth + 1))
    }
    option({ id: '', name: root }, 0)
    tags
      .filter((t) => !t.parent)
      .sort(byRank)
      .forEach((tag) => option(tag, 0))
  }
  summary.onclick = () => {
    panel.hidden = !panel.hidden
    summary.setAttribute('aria-expanded', String(!panel.hidden))
    if (!panel.hidden) renderOptions()
  }
  updateSummary()
  picker.append(summary, panel)
  field.after(picker)
}
function validateTag(id, name, parent) {
  const tags = list('tip-tag')
  if (!name || name === '未分类') throw Error('请输入有效标签名')
  if (tags.some((t) => t.id !== id && t.name === name && t.parent === parent))
    throw Error('同层已有这个标签')
  const ancestors = tagPath(parent, tags)
  if (ancestors.some((t) => t.id === id)) throw Error('不能移动到自己或下级')
  const updated = [...tags.filter((t) => t.id !== id), { id, name, parent }]
  if (updated.some((t) => tagPath(t.id, updated).length > 5))
    throw Error('标签最多五层')
}

const paperColors = [
  '#fae9b4',
  '#d4e9de',
  '#f8ddd0',
  '#d8e9f7',
  '#e4e1f4',
  '#f5d6de',
]
function paperTone(item) {
  if (Number.isInteger(item.tone) && paperColors[item.tone]) return item.tone
  // Legacy rows have no stored color. Their immutable key survives edits and moves.
  return (
    Array.from(item.id || '').reduce(
      (hash, ch) => (Math.imul(hash, 31) + ch.codePointAt(0)) >>> 0,
      0,
    ) % paperColors.length
  )
}
function paperEditor(item) {
  const sheet = modal.querySelector('form')
  sheet.classList.add('paper-editor')
  const tone = document.createElement('input')
  tone.type = 'hidden'
  tone.name = 'tone'
  const palette = document.createElement('div')
  palette.className = 'paper-palette'
  function select(n) {
    tone.value = n
    sheet.style.setProperty('--ink-paper', paperColors[n])
    Array.from(palette.children).forEach((el, i) =>
      el.setAttribute('aria-pressed', String(i === n)),
    )
  }
  for (const [i, label] of [
    '奶油黄',
    '薄荷绿',
    '杏橙',
    '雾蓝',
    '淡紫',
    '樱粉',
  ].entries()) {
    const swatch = document.createElement('button')
    swatch.type = 'button'
    swatch.setAttribute('aria-label', label)
    swatch.style.setProperty('--swatch', paperColors[i])
    swatch.onclick = () => {
      sheet.classList.add('changing')
      select(i)
    }
    palette.append(swatch)
  }
  const save = sheet.querySelector('.primary'),
    cancel = sheet.querySelector('#cancel')
  save.before(tone, palette)
  const actions = document.createElement('div')
  actions.className = 'paper-actions'
  actions.append(cancel, save)
  sheet.append(actions)
  select(item.id ? paperTone(item) : list(item.kind || 'tip').length % 6)
  const body = sheet.querySelector('textarea')
  const preview = body || sheet.querySelector('[name=name]')
  preview.classList.add('ink-preview')
  if (body) {
    body.placeholder = '写下需要记住的事情…'
    body.oninput = () => {
      body.style.height = 'auto'
      body.style.height = body.scrollHeight + 'px'
    }
    body.oninput()
  }
  modal.scrollTop = 0
}
function tagEditor(tag = {}) {
  const id = tag.id || v.uid()
  form(
    tag.id ? '编辑标签' : '新建标签',
    [nameField, ['parent', '上级标签', []]],
    tag,
    (y) => {
      const name = y.name.trim()
      validateTag(id, name, y.parent)
      saveRow(
        'tip-tag',
        { name, parent: y.parent, rank: tag.rank, tone: +y.tone },
        id,
      )
      revealTag(id)
    },
  )
  selectTag('parent', tag.parent ?? tipFolder, '顶层')
  paperEditor({ ...tag, kind: 'tip-tag' })
}
let tipMode = '全部',
  tipScroll = 0,
  revealId = null
function revealTag(id, entryId = id) {
  if (tipMode === '标签') tipMode = id ? '标签' : '未分类'
  else {
    tipMode = '全部'
    if (!id) openPapers.add('')
    for (const a of tagPath(id)) openPapers.add(a.id)
  }
  revealId = entryId
  tipFolder = id
  tipQuery = ''
  for (const t of tagPath(id)) expandedTags.add(t.id)
  localStorage.tipBranches = JSON.stringify([...expandedTags])
}
function tipEditor(tip = {}) {
  form(
    tip.id ? '编辑便签' : '新建便签',
    [
      ['title', '标题（可选）'],
      ['body', '正文', 'area', '', true],
      ['tag', '归属标签', []],
    ],
    tip,
    (y) => {
      if (!y.body.trim()) throw Error('请填写正文')
      const name = y.title.trim() || y.body.trim().split('\n')[0].slice(0, 60)
      const id = saveRow(
        'tip',
        { ...y, tone: +y.tone, name, rank: tip.rank, updated: Date.now() },
        tip.id,
      )
      revealTag(y.tag, id)
    },
  )
  selectTag('tag', tip.tag ?? tipFolder, '未分类')
  paperEditor(tip)
}

adds[3] = () => {
  const selectAction = (action) => () => {
    child(adds[3], action)
  }
  modal.innerHTML =
    '<div class="tip-add-menu"><h2>新建</h2>' +
    btn(
      '新建便签',
      selectAction(() => tipEditor()),
    ) +
    btn(
      '新建标签',
      selectAction(() => tagEditor()),
    ) +
    btn('取消', () => modal.close()) +
    '</div>'
  modal.showModal()
}

// Reorder within a sibling list; moving a branch keeps its children's IDs intact.
function arrangePaper(id, parent, anchor, after) {
  const src = v.rows[id]?.data
  if (!src || src.deleted || v.rows[id].conflict) throw Error('内容已更新')
  const tag = src.kind === 'tip-tag',
    field = tag ? 'parent' : 'tag'
  const tags = list('tip-tag').sort(byRank)
  if (parent && !tags.some((t) => t.id === parent))
    throw Error('目标标签不存在')
  if (tag) validateTag(id, src.name, parent)
  const peers = (tag ? tags : orderedTips()).filter(
    (t) => t.id !== id && (t[field] || '') === parent,
  )
  const index = anchor ? peers.findIndex((t) => t.id === anchor) : peers.length
  if (index < 0) throw Error('目标位置已改变')
  peers.splice(index + Number(!!after), 0, { id })
  const undo = []
  peers.forEach(({ id: key }, rank) => {
    const prior = v.rows[key]
    if (prior.data.rank === rank && prior.data[field] === parent) return
    v.put({ ...prior.data, [field]: parent, rank }, key)
    undo.push([key, prior, v.rows[key]])
  })
  return () => {
    for (const [key, prior, next] of undo)
      if (v.rows[key] === next) v.rows[key] = prior
  }
}
let movingPaper = false
main.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.paper-grip')) e.preventDefault()
})
main.addEventListener('pointerdown', (e) => {
  const handle = e.target.closest('.paper-grip')
  if (
    !handle ||
    !e.isPrimary ||
    e.button ||
    movingPaper ||
    document.body.classList.contains('selecting')
  )
    return
  const id = handle.dataset.grip,
    src = v.rows[id],
    isTag = src.data.kind === 'tip-tag'
  const source = handle.closest('.editable,.paper-heading')

  // Keep hit testing in the original slots while neighbors glide to their new ones.
  const unit = (el) =>
    el?.closest('.paper-branch,.tag-level') && isTag
      ? el.closest('.paper-branch,.tag-level')
      : el
  const slot = unit(source),
    container = slot.parentElement
  const siblings = [...container.children].filter((el) =>
    el.className.split(' ').includes(slot.classList[0]),
  )
  const sourceBox = source.getBoundingClientRect()
  let lastSlot = '',
    original = []
  function reserve(target, after) {
    const index = siblings.indexOf(unit(target))
    const key = index + ':' + after
    if (lastSlot === key) return
    lastSlot = key
    const sequence = siblings.filter((el) => el !== slot)
    if (index >= 0 && target !== source)
      sequence.splice(sequence.indexOf(unit(target)) + Number(after), 0, slot)
    else sequence.splice(siblings.indexOf(slot), 0, slot)
    const initial = siblings.map((el) => [el.offsetLeft, el.offsetTop])
    sequence.forEach((el, i) => (el.style.order = i))
    const final = siblings.map((el) => [el.offsetLeft, el.offsetTop])
    siblings.forEach((el, i) => {
      el.style.removeProperty('order')
      el.style.translate =
        final[i][0] -
        initial[i][0] +
        'px ' +
        (final[i][1] - initial[i][1]) +
        'px'
    })
  }
  handle.setPointerCapture(e.pointerId)
  let ghost,
    root,
    frame,
    marked,
    drop,
    x = e.clientX,
    y = e.clientY
  const timer = setTimeout(() => {
    ghost = document.createElement('div')
    ghost.className = 'paper-ghost wall-home'
    const copy = source.cloneNode(true)
    ghost.inert = true
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
      for (const attr of [
        'data-tip-id',
        'data-folder',
        'data-grip',
        'data-remove',
        'data-i',
        'data-open',
      ])
        el.removeAttribute(attr)
    }
    const style = getComputedStyle(source)
    Object.assign(copy.style, {
      width: sourceBox.width + 'px',
      height: sourceBox.height + 'px',
      background: style.background,
      color: style.color,
      boxShadow: source.matches('.paper-cover') ? 'none' : '0 12px 26px #17251c35',
      outline: source.matches('.paper-cover') ? 'none' : '1px solid #62877377',
      margin: '0',
    })
    ghost.append(copy)
    container.classList.add('sorting-papers')
    original = siblings.map((el) => {
      const node = isTag ? el.querySelector('.tag-line,.paper-heading') : el
      const r = node.getBoundingClientRect(),
        box = container.getBoundingClientRect()
      return {
        node,
        left: r.left - box.left + container.scrollLeft,
        top: r.top - box.top + container.scrollTop,
        w: r.width,
        h: r.height,
      }
    })
    root = document.createElement('div')
    root.className = 'paper-root'
    root.dataset.folder = ''
    root.textContent = isTag ? '移到顶层' : '移到未分类'
    document.body.append(root, ghost)
    source.classList.add('lifting')
    main.classList.add('paper-dragging')
    tick()
  }, 350)
  function tick() {
    if (!handle.isConnected) return finish()
    ghost.style.transform =
      'translate3d(' +
      (sourceBox.left + x - e.clientX) +
      'px,' +
      (sourceBox.top + y - e.clientY) +
      'px,0)'
    if (y < 110 || y > innerHeight - 105) scrollBy(0, y < 110 ? -9 : 9)
    const target = document.elementFromPoint(x, y)
    marked?.classList.remove('drop-in', 'drop-before', 'drop-after')
    marked = target?.closest('[data-folder],.tag-line,[data-entry="tip"]')

    const box = container.getBoundingClientRect()
    const dx = x - box.left + container.scrollLeft,
      dy = y - box.top + container.scrollTop
    if (container.contains(target)) {
      const hit = original.find(
        (r) =>
          dx >= r.left && dx < r.left + r.w && dy >= r.top && dy < r.top + r.h,
      )
      if (hit) marked = hit.node
    }
    const previousDrop = drop
    drop = null
    if (marked && marked !== source) {
      const note = marked.dataset.entry === 'tip'
      const key = marked.dataset.folder ?? marked.dataset.remove
      const old = original.find((r) => r.node === marked)
      const rect = old
        ? {
            left: old.left + box.left - container.scrollLeft,
            top: old.top + box.top - container.scrollTop,
            width: old.w,
            height: old.h,
          }
        : marked.getBoundingClientRect()
      const fraction = note
        ? (x - rect.left) / rect.width
        : (y - rect.top) / rect.height
      if (
        key !== id &&
        key &&
        ((!isTag && note) ||
          (isTag &&
            !note &&
            marked.matches('.tag-line,.paper-heading') &&
            (fraction < 0.28 || fraction > 0.72)))
      ) {
        const staying = previousDrop?.[1] === key && old
        const after = staying
          ? fraction > (previousDrop[2] ? 0.3 : 0.7)
          : fraction > 0.5
        drop = [v.rows[key].data[note ? 'tag' : 'parent'] || '', key, after]
        if (!old) marked.classList.add(after ? 'drop-after' : 'drop-before')
      } else if (!note && key !== id) {
        drop = [key]
        marked.classList.add('drop-in')
      }
    }
    if (!marked && target === container && previousDrop?.[1]) {
      drop = previousDrop
      marked = original.find(
        (r) => (r.node.dataset.folder ?? r.node.dataset.remove) === drop[1],
      )?.node
    }
    reserve(drop?.[1] ? marked : null, !!drop?.[2])
    frame = requestAnimationFrame(tick)
  }
  async function finish(event) {
    if (event?.type === 'pointerup' && ghost && handle.isConnected) {
      cancelAnimationFrame(frame)
      x = event.clientX
      y = event.clientY
      tick()
    }
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    handle.onpointerup =
      handle.onpointercancel =
      handle.onlostpointercapture =
      handle.onpointermove =
        null
    marked?.classList.remove('drop-in', 'drop-before', 'drop-after')

    root?.remove()
    if (!ghost) return
    const commit =
      event?.type === 'pointerup' &&
      drop &&
      src === v.rows[id] &&
      handle.isConnected
    movingPaper = true
    const clear = () => {
      container.classList.remove('sorting-papers')
      siblings.forEach((el) => el.style.removeProperty('translate'))
      source.classList.remove('lifting')
      main.classList.remove('paper-dragging')
    }
    const land = (dest) => {
      if (!dest || !dest.isConnected || reducePaperMotion()) {
        ghost.remove()
        return
      }
      const b = dest.getBoundingClientRect()
      const motion = ghost.animate(
        [
          { transform: ghost.style.transform },
          {
            transform: 'translate3d(' + b.left + 'px,' + b.top + 'px,0)',
            opacity: 0.25,
          },
        ],
        { duration: 155, easing: 'ease-out' },
      )
      motion.finished.then(
        () => ghost.remove(),
        () => ghost.remove(),
      )
    }
    if (!commit) {
      clear()
      land(source)
      movingPaper = false
      return
    }
    let undo
    try {
      undo = arrangePaper(id, ...drop)
      if (drop[0]) {
        expandedTags.add(drop[0])
        openPapers.add(drop[0])
      }
      await persist()
      const dest = main
        .querySelector('[data-grip="' + CSS.escape(id) + '"]')
        ?.closest('.editable,.paper-heading')
      land(
        dest ||
          main.querySelector('[data-folder="' + CSS.escape(drop[0]) + '"]'),
      )
      localStorage.tipBranches = JSON.stringify([...expandedTags])
    } catch (error) {
      undo?.()
      ghost.remove()
      showError(error)
    } finally {
      clear()
      movingPaper = false
    }
  }
  handle.onpointermove = (ev) => {
    x = ev.clientX
    y = ev.clientY
    if (!ghost && Math.hypot(x - e.clientX, y - e.clientY) > 9) finish()
  }
  handle.onpointerup =
    handle.onpointercancel =
    handle.onlostpointercapture =
      finish
})
function paperLimit() {
  return Math.min(16, Math.max(3, +localStorage.paperLines || 6))
}

function grip(id) {
  return (
    '<button class="paper-grip" aria-label="移动位置" data-grip="' +
    esc(id) +
    '"></button>'
  )
}
function fitPaper() {
  for (const el of main.querySelectorAll('.tag-line,.tip-row')) {
    if (el.matches('.tip-row'))
      el.parentElement.style.setProperty(
        '--paper',
        paperColors[
          paperTone({
            id: el.dataset.tipId,
            tone: v.rows[el.dataset.tipId]?.data.tone,
          })
        ],
      )
    if (!el.querySelector('.paper-grip'))
      el.insertAdjacentHTML('beforeend', grip(el.dataset.tipId))
  }

  const grids = main.querySelectorAll('.papers')
  for (const grid of grids) {
    const cards = [...grid.children]

    for (const el of cards) {
      el.classList.remove('wide', 'clipped')
      el.style.removeProperty('grid-row-end')
    }
    for (const el of cards) {
      const body = el.querySelector('.paper-body')
      if (
        !grid.classList.contains('shared-paper-grid') && body &&
        body.scrollHeight >
          parseFloat(getComputedStyle(body).lineHeight) * 5 + 1
      )
        el.classList.add('wide')
    }
    for (const el of cards)
      el.style.gridRowEnd = 'span ' + Math.ceil(el.offsetHeight + 10)
    const clipped = cards.filter((el) => {
      const b = el.querySelector('.paper-body')
      return b && b.scrollHeight > b.clientHeight + 1
    })
    for (const el of clipped) el.classList.add('clipped')
  }
}
window.addEventListener('resize', () => {
  if (page === 3) fitPaper()
})

const openPapers = new Set()
function closeWall() {
  openPapers.clear()
  tipFolder = null
  tipQuery = ''
  paint()
}

const reducePaperMotion = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches
const paperLane = (id) =>
  main.querySelector('[data-lane="' + CSS.escape(id) + '"]')
function slidePapers(lane, closing = false) {
  if (!lane || reducePaperMotion()) return []
  const grid = lane.querySelector('.papers')
  const animations = []
  const animate = (nodes, vertical, origin) => {
    const visible = nodes
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(
        ([, r]) =>
          r.right > origin.left &&
          r.left < origin.right &&
          r.bottom > 0 &&
          r.top < innerHeight,
      )
    if (closing) visible.reverse()
    visible.forEach(([el, rect], i) => {
      for (const a of el.getAnimations()) if (a.id === 'slide-paper') a.cancel()
      const axis = vertical ? 'Y' : 'X'
      const distance = vertical
        ? rect.bottom - origin.top
        : rect.right - origin.left
      const frames = [
        {
          transform: 'translate' + axis + '(-' + Math.max(0, distance) + 'px)',
        },
        { transform: 'none' },
      ]
      const a = el.animate(closing ? frames.reverse() : frames, {
        id: 'slide-paper',
        duration: 220,
        delay: Math.min(5, i) * 35,
        easing: closing
          ? 'cubic-bezier(.5,0,.75,.5)'
          : 'cubic-bezier(.2,.75,.24,1)',
        fill: closing ? 'both' : 'backwards',
      })
      animations.push(a.finished.catch(() => {}))
    })
  }
  if (grid)
    animate(
      [...grid.children].filter(el => !el.classList.contains('paper-cover')),
      lane.classList.contains('flat'),
      grid.getBoundingClientRect(),
    )
  const subs = lane.parentElement.querySelector(':scope > .paper-children')
  if (subs) animate([...subs.children], true, subs.getBoundingClientRect())
  return animations
}
let pendingPaperFold = null
function foldAfter(lanes, commit) {
  const anim = lanes.flatMap((el) => slidePapers(el, true))
  if (!anim.length) return commit()
  const anchor = lanes[0]
  anchor.dataset.folding = 'true'
  const pending = { anchor, commit }
  pendingPaperFold = pending
  Promise.all(anim).then(() => {
    if (pendingPaperFold !== pending) return
    pendingPaperFold = null
    if (anchor.dataset.folding) commit()
  })
}
function togglePaper(id) {
  if (pendingPaperFold && pendingPaperFold.anchor.dataset.lane !== id) {
    const { commit } = pendingPaperFold
    pendingPaperFold = null
    commit()
  }
  const lane = paperLane(id)
  if (lane?.dataset.folding) {
    delete lane.dataset.folding
    pendingPaperFold = null
    for (const a of lane.parentElement.getAnimations({ subtree: true }))
      if (a.id === 'slide-paper') a.cancel()
    return
  }

  if (openPapers.has(id)) return foldAfter([lane], () => changePaper(id))
  changePaper(id)
  slidePapers(paperLane(id))
}
function changePaper(id) {
  if (openPapers.has(id)) {
    openPapers.delete(id)
    tipFolder = tagPath(id).at(-2)?.id || null
  } else {
    openPapers.add(id)
    tipFolder = id
  }
  paint()
}
const byRank = (a, b) => (a.rank ?? 0) - (b.rank ?? 0)
function orderedTips() {
  return list('tip').sort((a, b) => byRank(a, b) || b.updated - a.updated)
}
views[3] = () => {
  const tags = list('tip-tag').sort(byRank),
    tips = orderedTips()
  if (tipFolder && !tags.some((t) => t.id === tipFolder)) tipFolder = null
  const query = tipQuery.trim().toLowerCase()
  const known = new Set(tags.map((t) => t.id))
  const loose = tips.filter((t) => !known.has(t.tag))

  function entries(items, showPath = false, coverHtml = '') {
    if (!items.length && !coverHtml) return ''
    return (
      '<div class="papers' + (coverHtml ? ' shared-paper-grid' : '') + '" style="--lines:' +
      paperLimit() +
      '">' + coverHtml +
      items
        .map((t) => {
          const title = t.title?.trim()
          const label = showPath ? small(pathText(t.tag, tags)) : ''
          return editable(
            t,
            () => tipEditor(t),
            '<div class="tip-row" data-tip-id="' +
              esc(t.id) +
              '">' +
              label +
              (title ? '<b>' + esc(title) + '</b>' : '') +
              '<' +
              (title ? 'div' : 'b') +
              ' class="paper-body">' +
              esc(t.body || t.name) +
              '</' +
              (title ? 'div' : 'b') +
              '><i>查看全文</i></div>',
          )
        })
        .join('') +
      '</div>'
    )
  }

  function wall() {
    const roots = tags.filter((t) => !t.parent)
    if (loose.length) roots.push({ id: '', name: '未分类' })
    const descendants = new Map(),
      direct = new Map()
    for (const tip of tips) {
      const path = tagPath(tip.tag, tags)
      const key = path.at(-1)?.id || ''
      if (!direct.has(key)) direct.set(key, [])
      direct.get(key).push(tip)
      for (const tag of path.length ? path : [{ id: '' }]) {
        if (!descendants.has(tag.id)) descendants.set(tag.id, [])
        descendants.get(tag.id).push(tip)
      }
    }
    const children = (id) => (id ? tags.filter((t) => t.parent === id) : [])
    function cover(tag, root, opened, depth = 0) {
      const { name, id } = tag,
        items = descendants.get(id) || []
      const preview =
        !openPapers.size && !opened && items.length
          ? items[0].body || items[0].name
          : ''
      const tone = paperTone(tag)
      const key = handlers.push(() => togglePaper(id)) - 1
      return (
        '<div style="--tone:' +
        paperColors[tone] +
        '" class="paper-cover' +
        (opened ? ' unfolded' : ' paper-stack') +
        (root ? ' root-cover' : ' paper-heading') +
        '" data-depth="' + Math.min(5, depth + 1) + '"' +
        (id ? ' data-entry="tip-tag"' + removable(tag) : '') +
        ' data-folder="' +
        esc(id) +
        '" data-tip-id="' +
        esc(id) +
        '">' +
        '<span class="paper-art" aria-hidden="true"><span class="paper-back"></span><span class="paper-middle"></span><span class="paper-sheet"></span><span class="paper-fold"></span><span class="paper-extra"></span></span>' +
        '<button class="paper-face" aria-expanded="' +
        opened +
        '" aria-label="' +
        esc(name) +
        '" data-i="' +
        key +
        '"><strong>' +
        esc(name) +
        '</strong>' +
        small(items.length + ' 张') +
        (preview ? '<span>' + esc(preview) + '</span>' : '') +
        '<i aria-hidden="true"></i></button>' +
        (!root ? grip(id) : '') +
        '</div>'
      )
    }
    function lane(tag, depth) {
      const id = tag.id,
        opened = openPapers.has(id)
      const own = direct.get(id) || []
      const shared = depth > 0 && opened && own.length
      const heading = cover(tag, !depth, opened, depth)
      const row = opened ? entries(own, false, shared ? heading : '') : ''
      const subs = children(id)
      return (
        '<div class="paper-branch" style="--indent:' +
        depth * 5 +
        'px"><div class="paper-lane flat" data-lane="' +
        esc(id) +
        '">' +
        (shared ? '' : heading) +
        row +
        (opened && !own.length && !subs.length
          ? btn('＋ 写便签', () => tipEditor({ tag: id }), 'empty-paper')
          : '') +
        '</div>' +
        (opened && subs.length
          ? '<div class="paper-children">' +
            subs.map((t) => lane(t, depth + 1)).join('') +
            '</div>'
          : '') +
        '</div>'
      )
    }

    const tools =
      small(tips.length + ' 张便签') +
      (openPapers.size
        ? btn('全部收起', () =>
            foldAfter([...main.querySelectorAll('.paper-lane')], closeWall),
          )
        : '')
    // Open roots occupy their own section. Closed neighbors remain compact.
    let groups = [],
      closed = []
    function flush() {
      if (closed.length)
        groups.push(
          '<div class="cover-grid">' +
            closed.map((t) => cover(t, true, false)).join('') +
            '</div>',
        )
      closed = []
    }
    for (const tag of roots) {
      if (openPapers.has(tag.id)) {
        flush()
        groups.push(lane(tag, 0))
      } else closed.push(tag)
    }
    flush()
    return (
      '<div class="wall-home"><div class="wall-count">' +
      tools +
      '</div>' +
      groups.join('') +
      (!roots.length ? small('点 ＋ 新建便签或标签') : '') +
      '</div>'
    )
  }
  function branch(parent, depth) {
    if (depth >= 5) return ''
    return tags
      .filter((t) => t.parent === parent)
      .map((tag) => {
        const open = expandedTags.has(tag.id)
        const children = tags.filter((t) => t.parent === tag.id).length
        const own = tips.filter((t) => t.tag === tag.id)
        const counts =
          [children && children + ' 个子标签', own.length && own.length + ' 条']
            .filter(Boolean)
            .join(' · ') || '空'
        const toggle = () => {
          if (open) {
            expandedTags.delete(tag.id)
            tipFolder = tag.parent || null
          } else {
            expandedTags.add(tag.id)
            tipFolder = tag.id
          }
          localStorage.tipBranches = JSON.stringify([...expandedTags])
          paint()
        }
        const key = handlers.push(toggle) - 1
        const heading =
          '<div class="editable tag-line" role="button" tabindex="0" aria-expanded="' +
          open +
          '" data-entry="tip-tag" data-tip-id="' +
          esc(tag.id) +
          '" data-open="' +
          key +
          '"' +
          removable(tag) +
          '><span>' +
          esc(tag.name) +
          '</span>' +
          '<small>' +
          counts +
          '</small>' +
          btn('⋯', () => tagEditor(tag), 'tag-edit') +
          '</div>'
        const empty = !children && !own.length
        const content = !open
          ? ''
          : empty
            ? row(
                btn('添加 Tip', () => tipEditor({ tag: tag.id })),
                depth < 4
                  ? btn('添加子标签', () => tagEditor({ parent: tag.id }))
                  : '',
              )
            : entries(own, false) + branch(tag.id, depth + 1)
        return (
          '<div class="tag-level">' + heading + (open ? content : '') + '</div>'
        )
      })
      .join('')
  }
  let results
  if (query) {
    const found = tips.filter((t) =>
      [t.title, t.body, pathText(t.tag, tags)]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
    results = card('搜索结果', entries(found, true) || small('没有匹配的 Tips'))
  } else {
    const controls =
      '<div class="tip-modes">' +
      ['全部', '标签', '未分类']
        .map((mode) =>
          btn(
            mode,
            () => {
              tipMode = mode
              tipFolder = null
              paint()
            },
            mode === tipMode ? 'active' : '',
          ),
        )
        .join('') +
      '</div>'
    const tree = tipMode === '标签'
    results =
      (tipMode === '全部' ? '' : controls) +
      '<div class="tip-groups">' +
      (tree
        ? btn('全部铺开', () => {
            for (const t of tags) expandedTags.add(t.id)
            localStorage.tipBranches = JSON.stringify([...expandedTags])
            paint()
          }) +
            branch('', 0) +
            (loose.length ? card('未分类', entries(loose, true)) : '') ||
          small('新建标签，或点 ＋ 记录一条 Tip')
        : (tipMode === '全部' ? wall() : entries(loose, true)) ||
          small('暂无 Tips')) +
      '</div>'
  }
  return (
    '<input id="tip-search" type="search" placeholder="搜索标题、正文或标签" value="' +
    esc(tipQuery) +
    '"><div id=tip-results>' +
    results +
    '</div>'
  )
}
modal.addEventListener('close', () => {
  if (page !== 3 || !revealId) return
  const target = main.querySelector(
    '[data-tip-id="' + CSS.escape(revealId) + '"]',
  )
  revealId = null
  if (!target) return
  target.scrollIntoView({ block: 'center', behavior: 'instant' })
  target.classList.add('tip-focus')
})
main.addEventListener('input', (e) => {
  if (e.target.id !== 'tip-search') return
  if (e.isComposing) return
  const previous = tipQuery.trim()
  tipQuery = e.target.value
  if (!previous && tipQuery.trim()) {
    tipScroll = scrollY
    scrollTo(0, 0)
  }
  const scratch = document.createElement('div')
  handlers = []
  scratch.innerHTML = views[3]()
  $('#tip-results').replaceChildren(
    ...scratch.querySelector('#tip-results').childNodes,
  )
  fitPaper()
  if (previous && !tipQuery.trim()) scrollTo(0, tipScroll)
})
function line(a) {
  if (a.length < 2) return ''
  const lo = Math.min(...a),
    span = Math.max(...a) - lo || 1
  return (
    '<svg viewBox="0 0 240 80"><polyline fill="none" stroke="var(--accent)" stroke-width="3" points="' +
    a
      .map(
        (x, i) =>
          (i * 236) / (a.length - 1) + 2 + ',' + (74 - ((x - lo) / span) * 68),
      )
      .join(' ') +
    '"/></svg>'
  )
}
import {
  categories,
  statusOf,
  planOf,
  partLimits,
  newest,
  validAmount,
} from './ledger.js'
const money = (x) =>
  locked(4) || localStorage.hide === '1' ? '••••' : '¥' + Number(x).toFixed(2)
const sum = (a, t) =>
  a
    .filter((x) => x.type === t)
    .reduce((s, x) => s + Math.round(x.amount * 100), 0) / 100
const accounts = () => [
  ...new Set([
    '微信',
    '支付宝',
    '银行卡',
    '现金',
    ...list('account').map((x) => x.name),
  ]),
]
const amount = ['amount', '金额', 'number', '', true]
const accountField = () => ['account', '账户', accounts()]
const clockNow = () => new Date().toTimeString().slice(0, 5)
const dated = () => ['date', '日期', 'date', today(), true]
function categoryChoices(type, project) {
  const previous = [...list('tx'), ...list('cycle'), ...list('ledger-category')]
    .filter((x) => x.type === type)
    .map((x) => x.group)
  return [
    ...new Set(
      [
        ...(project ? [...partLimits(project).keys()] : []),
        ...categories[type],
        ...previous,
      ].filter(Boolean),
    ),
  ]
}
function ledgerFields(x, plans = []) {
  const f = modal.querySelector('form'),
    fields = f.elements
  const choices = document.createElement('div')
  choices.className = 'ledger-chips'
  fields.group.parentElement.after(choices)
  fields.group.parentElement.hidden = true
  const typeSwitch = document.createElement('div')
  typeSwitch.className = 'ledger-switch'
  fields.type.parentElement.hidden = true
  fields.type.parentElement.after(typeSwitch)
  const selected = { [fields.type.value]: x.group }
  const hint = document.createElement('small')
  if (fields.project) fields.project.parentElement.after(hint)
  function refresh() {
    const type = fields.type.value,
      transfer = type === '转账'
    const plan = plans.find((p) => p.id === fields.project?.value)
    typeSwitch.replaceChildren()
    for (const option of fields.type.options) {
      const control = document.createElement('button')
      control.type = 'button'
      control.textContent = option.value
      control.classList.toggle('active', type === option.value)
      control.onclick = () => {
        fields.type.value = option.value
        refresh()
      }
      typeSwitch.append(control)
    }
    if (fields.to) fields.to.parentElement.hidden = !transfer
    if (fields.project) fields.project.parentElement.hidden = type !== '支出'
    hint.hidden = type !== '支出' || !plan
    if (plan)
      hint.textContent =
        statusOf(plan, today()) +
        ' · ' +
        [plan.date, plan.end].filter(Boolean).join(' — ')
    choices.hidden = transfer
    if (transfer) {
      fields.group.value = '转账'
      return
    }
    const options = categoryChoices(type, plan)
    fields.group.value = selected[type] || options[0]
    choices.replaceChildren()
    for (const name of [...new Set([...options, fields.group.value])]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = name
      button.classList.toggle('active', name === fields.group.value)
      button.onclick = () => {
        selected[type] = name
        refresh()
      }
      choices.append(button)
    }
    const create = document.createElement('button')
    create.type = 'button'
    create.textContent = '＋分类'
    create.onclick = () => {
      const name = prompt('新建' + type + '分类')?.trim()
      if (name) {
        selected[type] = name
        refresh()
      }
    }
    choices.append(create)
  }
  if (fields.project) fields.project.onchange = refresh
  fields.type.onchange = refresh
  refresh()
}
function rememberCategory(y) {
  if (y.type !== '转账' && !categoryChoices(y.type).includes(y.group))
    saveRow('ledger-category', { type: y.type, group: y.group })
}
function transaction(x = {}) {
  const plans = list('project'),
    old = planOf(x, plans)
  const unresolved = x.project && !old
  const types = ['支出', '收入', '转账']
  edit(
    'tx',
    '记一笔',
    [
      ['type', '收支', types],
      amount,
      ['group', '分类'],
      accountField(),
      ['to', '转入账户', accounts()],
      ['project', '所属专项', []],
      dated(),
      ['time', '时间', 'time', x.id && v.rows[x.id] ? '' : clockNow()],
      ['memo', '备注'],
    ],
    x,
    (y) => {
      if (!validAmount(y.amount)) throw Error('请输入正数金额，最多两位小数')
      if (y.type === '转账' && y.account === y.to) throw Error('请选择不同账户')
      if (y.type !== '转账') y.to = ''
      const preserve = y.type === x.type && y.type !== '支出'
      const selected =
        y.type === '支出'
          ? plans.find((p) => p.id === y.project)
          : preserve
            ? old
            : null
      const keepUnknown =
        unresolved &&
        (preserve || (y.type === '支出' && y.project === 'unknown'))
      if (
        selected &&
        (selected.date > y.date || (selected.end && selected.end < y.date)) &&
        !confirm('日期超出「' + selected.name + '」计划范围，仍要记入吗？')
      )
        throw Error('请核对记账日期')
      y.projectId = selected?.id || (keepUnknown ? x.projectId : '') || ''
      y.project = selected?.name || (keepUnknown ? x.project : '')
      y.part =
        y.project && y.type === '支出'
          ? (x.group === y.group && old?.id === selected?.id && x.part) ||
            y.group
          : preserve
            ? x.part
            : ''
      if (y.projectId) {
        y.detachedPlan = null
        y.detachedPart = null
      }
      y.created = x.created || (v.rows[x.id] ? 0 : Date.now())
      rememberCategory(y)
      return y
    },
  )
  for (const key of ['account', 'to']) {
    const field = modal.querySelector('[name=' + key + ']')
    if (x[key] && !accounts().includes(x[key]))
      field.add(new Option(x[key], x[key], true, true))
  }
  const select = modal.querySelector('[name=project]')
  select.add(new Option('日常支出', ''))
  for (const state of ['进行中', '未开始', '已结束', '已归档']) {
    const group = document.createElement('optgroup')
    group.label = state
    for (const p of plans.filter((p) => statusOf(p, today()) === state)) {
      const duplicate = plans.filter((t) => t.name === p.name).length > 1
      group.append(
        new Option(
          p.name + (duplicate ? ' · ' + (p.date || p.id.slice(0, 6)) : ''),
          p.id,
        ),
      )
    }
    if (group.children.length) select.append(group)
  }
  if (unresolved) select.add(new Option('待核对 · ' + x.project, 'unknown'))
  select.value = old?.id || (unresolved ? 'unknown' : '')
  ledgerFields(x, plans)
}
adds[4] = () =>
  transaction({ projectId: ledgerPage?.id, group: ledgerPage?.part })
function cycle(x = {}) {
  edit(
    'cycle',
    '周期收支',
    [
      ['type', '类型', ['收入', '支出']],
      ['group', '分类'],
      amount,
      accountField(),
      dated(),
      ['repeat', '重复', ['每月', '每周', '每天']],
      ['mode', '方式', ['到期确认', '自动入账', '手动添加']],
    ],
    x,
    (y) => {
      if (!validAmount(y.amount)) throw Error('请输入有效金额')
      rememberCategory(y)
      return y
    },
  )
  ledgerFields(x)
}
const cycleId = (x, d) => 'cycle-' + x.id + '-' + d
function pending() {
  const a = []
  for (const x of list('cycle')) {
    for (let d = x.date; d <= today(); d = shift(d, 1)) {
      if (occurs(x, d) && !v.rows[cycleId(x, d)])
        a.push({ ...x, date: d, key: cycleId(x, d) })
    }
  }
  return a
}
function autoPost() {
  let changed = false
  for (const x of pending().filter((x) => x.mode === '自动入账')) {
    saveRow('tx', { ...x, time: clockNow(), created: Date.now() }, x.key)
    changed = true
  }
  if (changed) v.save().catch(showError)
}
function pay(x) {
  const entry = {
    type: x.type,
    group: x.group,
    account: x.account,
    amount: x.amount,
    date: today(),
    id: x.key,
    time: clockNow(),
    created: Date.now(),
  }
  if (x.mode === '手动添加') return change(() => saveRow('tx', entry, x.key))()
  transaction(entry)
}
let from = today().slice(0, 7) + '-01',
  until = today()
let ledgerPage = null
const ledgerStack = []
function openLedger(screen) {
  ledgerStack.push({ screen: ledgerPage, scroll: scrollY })
  ledgerPage = screen
  paint()
  scrollTo(0, 0)
}
function backLedger() {
  const previous = ledgerStack.pop()
  ledgerPage = previous?.screen || null
  paint()
  scrollTo(0, previous?.scroll || 0)
}
const priorBack = window.selfBack
window.selfBack = () => {
  const tagPicker = document.querySelector('dialog[open] .tag-picker-panel:not([hidden])')
  if (tagPicker && !document.querySelector('.picker-dialog[open]')) {
    tagPicker.hidden = true
    tagPicker.parentElement.querySelector('.tag-picker-summary').setAttribute('aria-expanded','false')
    return true
  }
  if (priorBack()) return true
  if (page === 3 && tipQuery) {
    tipQuery = ''
    paint()
    scrollTo(0, tipScroll)
    return true
  }
  if (page === 3 && tipMode === '全部' && openPapers.size) {
    closeWall()
    return true
  }
  if (page === 3 && tipMode !== '全部') {
    tipMode = '全部'
    tipFolder = null
    tipQuery = ''
    paint()
    return true
  }
  if (page !== 4 || !ledgerPage) return false
  backLedger()
  return true
}
function project(x = {}) {
  form(
    '消费计划',
    [
      nameField,
      dated(),
      ['end', '截止日期（可选）', 'date'],
      ['limit', '总预算', 'number', '', true],
    ],
    x,
    (y) => {
      y.name = y.name.trim()
      const projects = list('project')
      if (!y.name || projects.some((z) => z.name === y.name && z.id !== x.id))
        throw Error('请输入唯一的计划名称')
      if (y.end && y.end < y.date) throw Error('截止日期不能早于开始日期')
      if (!validAmount(y.limit)) throw Error('请输入有效的总预算')
      const id = x.id || v.uid()
      if (x.id)
        for (const tx of list('tx')) {
          if (planOf(tx, projects)?.id === id)
            v.put({ ...tx, project: y.name, projectId: id }, tx.id)
        }
      saveRow('project', { ...x, ...y }, id)
      if (!x.id)
        modal.addEventListener(
          'close',
          () => {
            if (v.rows[id]) {
              folds['消费计划'] = true
              openLedger({ id })
            }
          },
          { once: true },
        )
    },
  )
}
function editLimit(plan, name) {
  const limits = partLimits(plan)
  form(
    name ? '分类预算' : '新增消费项目',
    [
      ...(!name ? [nameField] : []),
      ['limit', '分类限额（可选）', 'number', limits.get(name) || ''],
    ],
    {},
    (y) => {
      const label = name || y.name.trim()
      if (!label || (!name && limits.has(label)))
        throw Error('请填写新的消费项目')
      if (y.limit && !validAmount(y.limit))
        throw Error('请填写有效限额，留空可取消限额')
      limits.set(label, +y.limit)
      const updated = Array.from(limits, ([name, limit]) => ({ name, limit }))
      v.put({ ...plan, limits: updated }, plan.id)
      rememberCategory({ type: '支出', group: label })
    },
  )
}
function projectExpense(plan, txs) {
  const projects = list('project')
  return txs.filter((tx) =>
    tx.projectId
      ? tx.projectId === plan.id
      : planOf(tx, projects)?.id === plan.id,
  )
}
function projectItem(plan, all) {
  const used = sum(projectExpense(plan, all), '支出')
  return editable(
    plan,
    () => openLedger({ id: plan.id }),
    '<div class="plan-title"><b>' +
      esc(plan.name) +
      '</b>' +
      small(statusOf(plan, today()) + (used > Number(plan.limit) ? ' · 已超支' : '') + ' · 查看详情 ›') +
      '</div>' +
      '<div class="plan-cost">' +
      small('累计 ') +
      money(used) +
      ' / ' +
      money(plan.limit) +
      '</div>' +
      budget(plan.limit, used),
  )
}
function projectPanel(all) {
  const active = list('project').filter((p) =>
    ['未开始', '进行中'].includes(statusOf(p, today())),
  )
  return (
    '<article class="plan-panel">' +
    fold(
      '消费计划',
      active.map((p) => projectItem(p, all)).join('') ||
        small('暂无进行中的计划'),
      !!active.length,
      String(active.length),
    ) + row(btn('历史计划', () => openLedger({ history: true })), btn('新建计划', () => project())) +
    '</article>'
  )
}
function historyPage(all) {
  return (
    btn('返回账本', backLedger) +
    ['已结束', '已归档']
      .map((state) => {
        const entries = list('project').filter(
          (p) => statusOf(p, today()) === state,
        )
        return card(
          state,
          entries.map((p) => projectItem(p, all)).join('') || small('暂无计划'),
        )
      })
      .join('')
  )
}
function entryRow(x, hideDate = false) {
  const plan =
    x.projectId &&
    v.rows[x.projectId]?.data.kind === 'project' &&
    !v.rows[x.projectId].data.deleted
      ? x.project
      : null
  const amountText =
    (x.type === '收入' ? '＋' : x.type === '支出' ? '−' : '') + money(x.amount)
  const label = x.type === '转账' ? x.account + ' → ' + x.to : x.group || '其他'
  return editable(
    x,
    () => transaction(x),
    '<div class="finance-line"><div><b>' +
      esc(label) +
      '</b>' +
      small(
        [
          hideDate === true ? null : x.date,
          x.time,
          x.memo,
          plan
            ? hideDate === true
              ? ''
              : plan
            : x.project
              ? '待核对 · ' + x.project
              : '',
          x.part && x.part !== x.group ? '原分项 ' + x.part : '',
        ]
          .filter(Boolean)
          .join(' · '),
      ) +
      (hideDate === true && plan
        ? btn(
            plan,
            () => openLedger({ id: x.projectId, period: x.type === '支出' }),
            'flow-plan',
          )
        : '') +
      '</div><strong class="' +
      (x.type === '收入' ? 'earning' : '') +
      '">' +
      amountText +
      '</strong></div>',
  )
}
function projectDetail(plan, all) {
  if (!plan) return btn('计划已移除，返回', backLedger)
  const related = projectExpense(plan, all).sort(newest)
  const spent = sum(related, '支出'),
    limits = partLimits(plan)
  const partOf = (x) => x.part || x.group || '其他'
  for (const x of related)
    if (x.type === '支出' && !limits.has(partOf(x))) limits.set(partOf(x), 0)
  const record = (group) =>
    transaction({ project: plan.name, projectId: plan.id, group })
  const filter = ledgerPage.part
  const otherParts = ledgerPage.parts
  const detail = related.filter(
    (x) =>
      (!filter && !otherParts || (x.type === '支出' && (otherParts ? otherParts.includes(partOf(x)) : partOf(x) === filter))) &&
      (!ledgerPage.period ||
        (x.type === '支出' && x.date >= from && x.date <= until)),
  )
  return (
    row(
      btn('返回', backLedger),
      btn('编辑计划', () => project(plan)),
      btn(plan.archived ? '恢复' : '归档', async () => {
        v.put({ ...plan, archived: !plan.archived }, plan.id)
        await persist()
        backLedger()
      }),
    ) +
    card(
      plan.name,
      small(
        [statusOf(plan, today()), plan.date, plan.end]
          .filter(Boolean)
          .join(' · '),
      ) +
        '<h2>支出 ' +
        money(spent) +
        '</h2>' +
        small('总预算 ' + money(plan.limit)) +
        budget(plan.limit, spent) +
        row(
          btn('记一笔', () => record('餐饮'), 'primary'),
          btn('新增项目', () => editLimit(plan)),
        ),
    ) +
    card(
      '消费构成',
      expenseChart(related.map((x) => ({ ...x, group: partOf(x) })), (name, other) => {
        ledgerPage.part = name || ''; ledgerPage.parts = other
        ledgerPage.period = false
        paint()
        document.querySelector('.project-details')?.scrollIntoView({ block: 'start' })
      }) + '<details class="project-limits"' + (filter || otherParts ? ' open' : '') + '><summary>管理消费项目</summary>' +
      Array.from(limits, ([name, limit]) => {
        const cost = sum(
          related.filter((x) => partOf(x) === name),
          '支出',
        )
        return (
          '<div class="project-part">' +
          btn(
            name,
            () => {
              ledgerPage.part = filter === name ? '' : name; ledgerPage.parts = null
              ledgerPage.period = false
              paint()
            },
            filter === name ? 'active' : '',
          ) +
          '<span>' +
          money(cost) +
          (limit ? ' / ' + money(limit) : '') +
          '</span>' +
          (filter === name
            ? row(
                btn('记入' + name, () => record(name)),
                btn('分类限额', () => editLimit(plan, name)),
              )
            : '') +
          (limit ? budget(limit, cost) : '') +
          '</div>'
        )
      }).join('') + '</details>',
    ) +
    '<div class=project-details>' + card(
      (otherParts ? '其余项目' : filter || '消费') + '明细',
      row(
        btn('全部明细', () => {
          ledgerPage.part = ''; ledgerPage.parts = null
          ledgerPage.period = false
          paint()
        }),
        btn('本期支出', () => {
          ledgerPage.period = true
          ledgerPage.part = ''; ledgerPage.parts = null
          paint()
        }),
      ) +
        (ledgerPage.period
          ? small(from + ' — ' + until + ' · ' + money(sum(detail, '支出')))
          : '') +
        (detail.map(entryRow).join('') || small('暂无流水')),
    ) + '</div>'
  )
}
const chartPalette = [
  '#718f83',
  '#c5946d',
  '#8097b2',
  '#bc8589',
  '#9990b0',
  '#afa77b',
  '#6099a1',
  '#b9a08e',
  '#8d9e70',
  '#be9474',
  '#8595a0',
]
function categoryColor(name) {
  const index = categories.支出.indexOf(name)
  if (index >= 0) return chartPalette[index]
  let hue = 0
  for (const letter of name) hue = (hue * 31 + letter.codePointAt(0)) % 360
  return 'hsl(' + hue + ' 22% 56%)'
}
function expenseChart(entries, choosePart, type='支出') {
  const costs = new Map(),
    total = sum(entries, type)
  if (!total) return small('这段时间暂无'+type)
  for (const x of entries) {
    if (x.type !== type) continue
    const name = x.group || '其他'
    costs.set(name, (costs.get(name) || 0) + Math.round(x.amount * 100))
  }
  const sorted = [...costs].sort((a, b) => b[1] - a[1])
  const parts = sorted.slice(0, 5)
  if (sorted.length > 5)
    parts.push([null, sorted.slice(5).reduce((n, x) => n + x[1], 0)])
  let start = 0
  const sectors = parts.map(([name, cents]) => {
    const end = start + cents / total,
      gap = parts.length === 1 ? 0 : Math.min(0.36, (end - start) / 5)
    const color = name === null ? '#a3a49e' : categoryColor(name)
    const slice =
      color +
      ' ' +
      start +
      '% ' +
      (end - gap) +
      '%,transparent ' +
      (end - gap) +
      '% ' +
      end +
      '%'
    start = end
    return slice
  })
  const show = (name) =>
    choosePart ? choosePart(name, name === null ? sorted.slice(5).map((x) => x[0]) : null) : openLedger({
      category: name,
      chartType: type,
      other: name === null ? sorted.slice(5).map((x) => x[0]) : null,
    })
  function legend([name, cents]) {
    const key = handlers.push(() => show(name)) - 1
    return (
      '<button class="legend-item" data-i="' +
      key +
      '"><i style="background:' +
      categoryColor(name) +
      '"></i><span>' +
      esc(name) +
      '</span>' +
      small((cents / total).toFixed(1) + '%') +
      '<b>' +
      money(cents / 100) +
      '</b></button>'
    )
  }
  const key =
    handlers.push((e) => {
      const r = e.target.getBoundingClientRect()
      const x = e.clientX - r.left - r.width / 2,
        y = e.clientY - r.top - r.height / 2
      if (Math.hypot(x, y) < r.width * 0.35) return
      const angle = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1
      let cumulative = 0
      for (const [name, cents] of parts) {
        cumulative += cents
        if (angle * total * 100 < cumulative) return show(name)
      }
    }) - 1
  return (
    '<div class="donut"><button aria-label="按扇区查看'+type+'" class="sectors" data-sector="' +
    key +
    '" style="background:conic-gradient(' +
    sectors.join(',') +
    ')"></button><div>' +
    small('总'+type) +
    '<b>' +
    money(total) +
    '</b></div></div>' +
    sorted.slice(0, 5).map(legend).join('') +
    (sorted.length > 5
      ? '<details class="other-cats"><summary>其余分类 · ' +
        money(parts[5][1] / 100) +
        '</summary>' +
        sorted.slice(5).map(legend).join('') +
        '</details>'
      : '')
  )
}
main.addEventListener('click', (e) => {
  if (e.target.dataset.sector !== undefined)
    handlers[e.target.dataset.sector](e)
})
function financeTrend(a) {
  const months = new Map()
  for (const x of a) {
    if (x.type === '转账') continue
    const m = x.date.slice(0, 7)
    if (!months.has(m)) months.set(m, { 收入: 0, 支出: 0 })
    months.get(m)[x.type] += Math.round(x.amount * 100) / 100
  }
  const bars = [...months].sort(([a], [b]) => a.localeCompare(b))
  const max = Math.max(1, ...bars.flatMap(([, x]) => Object.values(x)))
  let balance = 0
  const trend = bars.map(([, x]) => (balance += x.收入 - x.支出))
  return bars.length
    ? bars
        .map(
          ([month, x]) =>
            small(month) +
            ['收入', '支出']
              .map(
                (t) =>
                  '<div>' +
                  t +
                  ' ' +
                  money(x[t]) +
                  '</div><progress value="' +
                  x[t] +
                  '" max="' +
                  max +
                  '"></progress>',
              )
              .join(''),
        )
        .join('') +
        (trend.length > 1 ? '<h4>期间累计结余</h4>' + line(trend) : '')
    : small('暂无收支')
}
function budget(limit, spent) {
  const pct = limit > 0 ? Math.round((spent * 100) / limit) : 0
  return (
    '<div class="budget-line">' +
    small(
      (spent > limit ? '超支 ' : '剩余 ') + money(Math.abs(limit - spent)),
    ) +
    small(localStorage.hide === '1' ? '' : pct + '%') +
    '</div><progress value="' +
    Math.min(100, pct) +
    '" max="100"></progress>'
  )
}
stats.push(() =>
  item(
    '今日支出 · ' +
      money(
        sum(
          list('tx').filter((x) => x.date === today()),
          '支出',
        ),
      ),
    eyeButton(),
    locked(4) ? btn('解锁', () => go(4)) : btn('记一笔', () => transaction()),
  ),
)
function eyeButton() {
  const hidden = localStorage.hide === '1'
  return iconButton(
    hidden ? '显示金额' : '隐藏金额',
    () => {
      localStorage.hide = hidden ? '0' : '1'
      paint()
    },
    hidden ? 'eye hidden-value' : 'eye',
    20,
    hidden
      ? '<path d="M3 3l18 18M9 5.6Q17 3.6 22 12q-.9 1.9-2.6 3.4M6 7Q3.6 8.6 2 12q5 9 15 5M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4"/>'
      : '<path d="M1.8 12C6.6 3 17.4 3 22.2 12C17.4 21 6.6 21 1.8 12Z"/><circle cx="12" cy="12" r="3.1"/>',
  )
}
const folds = JSON.parse(localStorage.ledgerFolds || '{}')
function fold(title, body, opened = false, info = '') {
  return (
    '<details class="ledger-fold" data-fold="' +
    esc(title) +
    '" ' +
    ((folds[title] ?? opened) ? 'open' : '') +
    '><summary><b>' +
    esc(title) +
    '</b>' +
    small(info) +
    '<i></i></summary>' +
    body +
    '</details>'
  )
}
main.addEventListener(
  'toggle',
  (e) => {
    const key = e.target.dataset.fold
    if (key && e.target.isConnected) {
      if (folds[key] === e.target.open) return
      folds[key] = e.target.open
      if (e.target.matches('.flow-group')) {
        const panel = e.target.closest('.ledger-fold')
        const action = panel.querySelector('.flow-toggle')
        if (action)
          action.textContent = panel.querySelector(
            '.flow-group:not([open]),.more-days',
          )
            ? '全部展开'
            : '全部收起'
      }
      localStorage.ledgerFolds = JSON.stringify(folds)
    }
  },
  true,
)
function accountPanel(all) {
  return fold(
    '账户',
    accounts()
      .map((n) => {
        const acc = list('account').find((x) => x.name === n) || { name: n }
        const r = all.filter((x) => x.account === n)
        return item(
          esc(n) +
            ' ' +
            money(
              Number(acc.initial || 0) +
                sum(r, '收入') -
                sum(r, '支出') -
                sum(r, '转账') +
                sum(
                  all.filter((x) => x.to === n && x.type === '转账'),
                  '转账',
                ),
            ),
          btn('期初', () =>
            edit('account', n, [['initial', '初始余额', 'number', 0]], acc),
          ),
        )
      })
      .join('') +
      btn('添加账户', () =>
        edit('account', '账户', [
          nameField,
          ['initial', '初始余额', 'number', 0],
        ]),
      ),
    false,
    accounts().length + ' 个账户',
  )
}
let range = '本月', ledgerMonth = today().slice(0, 7), ledgerMonthTouched = false
function nextMonth(key, delta) {
  const d = new Date(key + '-01T12:00')
  d.setMonth(d.getMonth() + delta)
  return iso(d).slice(0, 7)
}
function changeLedgerMonth(key) {
  if (key > today().slice(0,7)) return
  ledgerMonthTouched = key !== today().slice(0,7)
  ledgerMonth = key
  range = '本月'
  flowLimit = 10
  paint()
}
function monthLabel(key) { return key.replace('-', '年') + '月' }
function monthBar(key, select, cls = '') {
  return '<div class="month-switch ' + cls + '">' +
    btn('‹', () => select(nextMonth(key, -1)), 'month-arrow') +
    btn(monthLabel(key), () => yearPicker(key, today(), weekStart, shift, select), 'month-current') +
    btn('›', () => select(nextMonth(key, 1)), 'month-arrow') + '</div>'
}
installPager(document, '.ledger-month,.ledger-content', (delta) => changeLedgerMonth(nextMonth(ledgerMonth, delta)))
function selectRange(label) {
  flowLimit = 10
  if (label === '自选')
    return form(
      '时间范围',
      [
        ['from', '从', 'date', from, true],
        ['until', '至', 'date', until, true],
      ],
      {},
      (y) => {
        if (y.from > y.until) throw Error('请核对日期顺序')
        from = y.from
        until = y.until
        range = label
      },
    )
  range = label
  if (label === '本月') { ledgerMonthTouched = false; ledgerMonth = today().slice(0, 7) }
  paint()
}
let bookObserver
function observeBookAction() {
  bookObserver?.disconnect()
  const action = main.querySelector('.book-actions .primary')
  $('#add').classList.toggle('book-add-hidden',!!action)
  if (!action) return
  bookObserver = new IntersectionObserver(([entry]) => {
    if (page === 4) $('#add').classList.toggle('book-add-hidden', entry.isIntersecting)
  },{threshold:.6})
  bookObserver.observe(action)
}
function ledgerHero(all, a) {
  const month = range === '本月' ? ledgerMonth : today().slice(0, 7),
    monthly = list('budget').find((x) => x.month === month) || { month }
  const income = sum(a, '收入'),
    expense = sum(a, '支出'),
    due = pending()
  const setBudget = () =>
    edit('budget', monthLabel(month) + '预算', [amount], monthly, (y) => {
      if (!validAmount(y.amount)) throw Error('请填写有效金额')
      return y
    })
  const salary = () => {
    const x = due.find((x) => x.group === '工资')
    if (x) return pay(x)
    if (list('cycle').some((x) => x.group === '工资'))
      return alert('本期没有待入账工资')
    cycle()
  }
  return (
    '<article class="book"><div class="book-top"><h3>个人账本</h3>' +
    eyeButton() +
    '</div>' +
    '<div class="ledger-switch">' +
    ['今日', '本月', '今年', '自选']
      .map((t) => btn(t === '本月' && ledgerMonthTouched ? '按月' : t, () => selectRange(t), range === t ? 'active' : ''))
      .join('') +
    '</div>' +
    (range === '本月' ? monthBar(ledgerMonth, changeLedgerMonth, 'ledger-month') : '') +
    '<div class="ledger-dates">' + small(from + ' — ' + until) +
    (range === '本月' && ledgerMonth !== today().slice(0, 7)
      ? btn('回到本月', () => selectRange('本月')) : '') + '</div>' +
    '<h2>结余 ' +
    money(income - expense) +
    '</h2><div class="ledger-totals"><div><small>收入</small><b>' + money(income) +
    '</b></div><div><small>支出</small><b>' + money(expense) + '</b></div></div>' +
    (monthly.amount
      ? btn(monthLabel(month) + '预算 ' + money(monthly.amount), setBudget) +
        budget(
          monthly.amount,
          sum(
            all.filter((x) => x.date.startsWith(month)),
            '支出',
          ),
        )
      : '') +
    '<div class="book-actions">' +
    btn('记一笔', () => transaction(), 'primary') +
    btn('＋工资', salary) +
    '</div>' +
    (due.length
      ? row(
          small(
            due.length +
              ' 笔待确认 · ' +
              esc(due[0].group) +
              ' ' +
              money(due[0].amount),
          ),
          btn('确认入账', () => pay(due[0])),
        )
      : '') +
    '<div class="ledger-shortcuts">' +
    btn('账户', () => { const panel = document.querySelector('.account-section details'); if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth'})} }) +
    btn('月预算', setBudget) +
    btn('周期收支', () => openLedger({ cycles: true })) +
    btn('消费计划', () => { const panel = document.querySelector('.plan-panel details'); if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth'})} }) +
    '</div>' +
    '</article>'
  )
}
views[4] = () => {
  if (!ledgerMonthTouched) ledgerMonth = today().slice(0, 7)
  if (range !== '自选') {
    until = range === '本月' && ledgerMonth !== today().slice(0, 7) ? shift(nextMonth(ledgerMonth, 1) + '-01', -1) : today()
    from =
      range === '今日'
        ? until
        : range === '今年'
          ? until.slice(0, 4) + '-01-01'
          : until.slice(0, 7) + '-01'
  }
  const projects = list('project')
  const all = list('tx').map((tx) => {
    const plan = planOf(tx, projects)
    return plan ? { ...tx, project: plan.name, projectId: plan.id } : tx
  })
  if (ledgerPage?.cycles) return btn('返回账本', backLedger) + card('周期收支',
    btn('新建周期收支', () => cycle(), 'primary') + list('cycle').map((x) =>
      editable(x, () => cycle(x), item(esc(x.repeat + ' ' + x.group + ' · ' + x.mode)))).join(''))
  if (ledgerPage?.history) return historyPage(all)
  if (ledgerPage?.id)
    return projectDetail(
      list('project').find((p) => p.id === ledgerPage.id),
      all,
    )
  const a = all.filter((x) => x.date >= from && x.date <= until).sort(newest)
  if (ledgerPage && 'category' in ledgerPage) {
    const matches = a.filter(
      (x) =>
        x.type === (ledgerPage.chartType || '支出') &&
        (ledgerPage.other || [ledgerPage.category]).includes(x.group || '其他'),
    )
    return (
      btn('返回账本', backLedger) +
      card(
        ledgerPage.category ?? '其余分类',
        row(
          small(from + ' — ' + until),
          jumpNow(() => selectRange(range === '自选' ? '今日' : range)),
        ) + matches.map(entryRow).join(''),
      )
    )
  }
  return (
    ledgerHero(all, a) +
    '<div class=account-section>' + accountPanel(all) + '</div>' +
    projectPanel(all, a) +
    '<div class="ledger-content">' + flowPanel(a) + chartPanel(a) + '</div>'
  )
}

let flowType = '全部', flowSearch = '',
  flowLimit = 10
function flowPanel(a) {
  const transactions = a.filter(
    (x) => (flowType === '全部' || x.type === flowType) && (!flowSearch || [x.group,x.memo,x.project,x.account,x.date].join(' ').includes(flowSearch)),
  )
  // Reuse the former itemized view's saved day and month preferences.
  const prefix = [range === '本月' ? ledgerMonth : from + '/' + until, flowType, true].join('/')
  const dates = new Map()
  for (const tx of transactions) {
    if (!dates.has(tx.date)) dates.set(tx.date, [])
    dates.get(tx.date).push(tx)
  }
  let allOpen = true
  const totals = (items) =>
    ['收入', '支出', '转账']
      .filter((type) => items.some((x) => x.type === type))
      .map(
        (type) =>
          (type === '收入' ? '＋' : type === '支出' ? '−' : '转 ') +
          money(sum(items, type)),
      )
      .join('  ')
  function section(key, label, items, content, opened) {
    const id = prefix + '/' + key
    const isOpen = folds[id] ?? opened
    if (!isOpen) allOpen = false
    return (
      '<details class="flow-group" data-fold="' +
      esc(id) +
      '" ' +
      (isOpen ? 'open' : '') +
      '><summary><span>' +
      label +
      small(items.length + ' 笔') +
      '</span><strong>' +
      totals(items) +
      '</strong></summary>' +
      content +
      '</details>'
    )
  }
  const months = new Map()
  const nested = range !== '本月'
  let count = 0
  const limit = Math.max(flowLimit, folds[prefix + '/loaded'] || 0)
  for (const [day, group] of dates) {
    if (nested && months.size >= limit && !months.has(day.slice(0, 7))) break
    const month = day.slice(0, 7)
    if (!months.has(month)) months.set(month, { items: [], html: '' })
    const m = months.get(month)
    const label =
      Number(day.slice(5, 7)) +
      '月' +
      Number(day.slice(8)) +
      '日 周' +
      weekday(day)
    const entries = group.map((tx) => entryRow(tx, true)).join('')
    m.html += section(day, label, group, entries, count < 3)
    m.items.push(...group)
    count++
  }
  const lines = [...months]
    .map(([month, m], i) =>
      nested
        ? section(
            month,
            month.replace('-', '年') + '月',
            m.items,
            m.html,
            range === '本月' ? month === ledgerMonth : i === 0,
          )
        : m.html,
    )
    .join('')
  function setGroups(open) {
    folds[prefix + '/loaded'] = flowLimit = dates.size
    for (const day of dates.keys()) {
      folds[prefix + '/' + day] = open
      if (nested) folds[prefix + '/' + day.slice(0, 7)] = open
    }
    localStorage.ledgerFolds = JSON.stringify(folds)
    paint()
  }
  const buttons = ['全部', '支出', '收入', '转账']
    .map((name) =>
      btn(
        name,
        () => {
          flowType = name
          flowLimit = 10
          paint()
        },
        flowType === name ? 'active' : '',
      ),
    )
    .join('')
  return fold(
    '收支流水',
    '<div class="row"><input id="flow-search" type="search" placeholder="搜索流水" value="' + esc(flowSearch) + '">' +
    btn('搜索', () => { flowSearch = $('#flow-search').value.trim(); paint() }) +
    (range !== '本月' ? btn('历史流水', () => {selectRange('本月'); document.querySelector('[data-fold="收支流水"]')?.scrollIntoView()}) : btn('选月份', () => yearPicker(ledgerMonth, today(), weekStart, shift, changeLedgerMonth))) + '</div>' +
    '<div class="ledger-switch">' +
      buttons +
      '</div>' +
      '<div class="flow-actions">' +
      small(
        flowType === '全部'
          ? range === '本月' ? monthLabel(ledgerMonth) + ' · 日期倒序' : '按月份 · 日期倒序'
          : flowType + '合计 ' + money(sum(a, flowType)),
      ) +
      (dates.size
        ? btn(
            allOpen && count === dates.size ? '全部收起' : '全部展开',
            () => {
              setGroups(
                count < dates.size ||
                  !!main.querySelector('.flow-group:not([open])'),
              )
            },
            'flow-toggle',
          )
        : '') +
      '</div>' +
      (lines || small('暂无流水')) +
      (dates.size > count
        ? btn(
            '显示更多',
            () => {
              flowLimit = months.size + 10
              paint()
            },
            'more-days',
          )
        : ''),
    true,
    transactions.length + ' 笔',
  )
}
function chartPanel(a) {
  return (
    fold('支出分类', expenseChart(a), true) + fold('收入分类', expenseChart(a, null, '收入')) + fold('收支趋势', financeTrend(a))
  )
}
import { createGrowth } from './growth.js'
const growth = createGrowth({
  jumpNow,
  confirmAction,
  btn,
  editable,
  esc,
  main,
  today,
  paint,
  persist,
  list,
  go,
  showError,
  get error() {
    return growthError
  },
  retry: async () => {
    if (await checkLock(6)) {
      await v.resetGrowth()
      growthError = ''
      paint()
    }
  },
  journal: async (x) => {
    if (await checkLock(6)) note({ link: x.name, growthId: x.id })
  },
})
const learning = () => list('growth')
views[5] = growth.view
adds[5] = growth.add
const previousBack = window.selfBack
window.selfBack = () => previousBack() || (page === 5 && growth.back())
stats.push(() =>
  item(
    '成长 · ' +
      list('growth-log').filter((x) => x.date === today()).length +
      ' 条记录',
    btn('成长记录', () => go(5)),
  ),
)
function fileData(file) {
  return new Promise((ok, no) => {
    const r = new FileReader()
    r.onerror = no
    r.onload = () => ok(r.result)
    r.readAsDataURL(file)
  })
}

const prompts = [
  '今天，想记住哪个瞬间？',
  '今天有没有哪一刻，让你想多停留一会儿？',
  '如果把今天拍成一张照片，你会拍什么？',
  '今天，哪件小事让你笑了？',
]
let promptIndex = Math.floor(Date.now() / 86400000) % prompts.length
let draft = { free: true },
  writing = false
function growthOptions(selected) {
  return ['技能', '读书', '学习'].map((type) => {
    const items = learning().filter((x) => x.type === type)
    return items.length ? '<optgroup label="' + type + '">' + items.map((x) =>
      '<option value="' + esc(x.id) + '"' + (selected === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</optgroup>' : ''
  }).join('')
}
function journalPaper() {
  const d = today().split('-')
  const text = prompts[promptIndex]
  return (
    '<article class="journal-paper"><div class="ink-date"><strong>' +
    d[2] +
    '</strong>' +
    small(
      d[0] +
        ' 年 ' +
        Number(d[1]) +
        ' 月　' +
        new Date().toLocaleDateString('zh-CN', { weekday: 'short' }),
    ) +
    '</div>' +
    '<p id="ink-prompt" ' +
    (draft.free !== false ? 'hidden' : '') +
    '>' +
    esc(text) +
    '</p>' +
    '<textarea id="ink-body" rows="3" aria-label="随手写" placeholder="写下此刻…">' +
    esc(draft.body) +
    '</textarea>' +
    '<div class="ink-actions">' +
    btn(draft.free !== false ? '灵感' : '换一句', () => {
      draft.free = false
      promptIndex = (promptIndex + 1) % prompts.length
      paint()
    }) +
    (draft.free === false ? btn('关闭灵感', () => {
      draft.free = true
      $('#ink-prompt').hidden = true
      paint()
    }) : '') +
    btn(draft.image ? '移除照片' : '＋ 照片', () => {
      if (draft.image) {
        delete draft.image
        paint()
      } else $('#ink-photo').click()
    }) +
    '<input type=file accept="image/png,image/jpeg,image/webp,image/gif" id="ink-photo" hidden></div>' +
    (draft.image
      ? '<img alt="待保存的照片" src="' + esc(draft.image) + '">'
      : '') +
    '<details ' +
    (draft.more ? 'open' : '') +
    '><summary>标题、心情与更多</summary>' +
    [
      ['name', '标题'],
      ['mood', '心情'],
      ['weather', '天气'],
      ['tags', '标签'],
    ]
      .map(
        ([key, label]) =>
          '<input data-ink="' +
          key +
          '" placeholder="' +
          label +
          '" value="' +
          esc(draft[key]) +
          '">',
      )
      .join('') +
    '<label class="ink-link-label">关联成长项目<select aria-label="关联成长项目" data-ink="growthId"><option value="">不关联</option>' +
    growthOptions(draft.growthId) +
    '</select></label></details>' +
    btn('记下这一刻', saveInk, 'primary ink-save') +
    '</article>'
  )
}
function bindInk() {
  const body = $('#ink-body')
  if (!body) return
  const paper = body.closest('article')
  const prompt = $('#ink-prompt')
  if (!body || !prompt) return
  const text = prompt.textContent
  const split = text.indexOf('，') + 1
  if (split >= 5 && text.length - split >= 5) {
    const balance = () => {
      prompt.textContent = text
      const height = prompt.offsetHeight
      if (height <= parseFloat(getComputedStyle(prompt).lineHeight) + 1) return
      prompt.replaceChildren(
        text.slice(0, split),
        document.createElement('br'),
        text.slice(split),
      )
      if (prompt.offsetHeight > height + 1) prompt.textContent = text
    }
    balance()
    const observer = new ResizeObserver(() => {
      if (prompt.isConnected) balance()
      else observer.disconnect()
    })
    observer.observe(paper)
  }
  body.oninput = () => {
    draft.body = body.value
    body.style.height = 'auto'
    body.style.height = body.scrollHeight + 'px'
  }
  body.oninput()
  for (const input of paper.querySelectorAll('[data-ink]'))
    input.oninput = () => (draft[input.dataset.ink] = input.value)
  paper.querySelector('details').ontoggle = (e) => {
    if (paper.isConnected) draft.more = e.target.open
  }
  $('#ink-photo').onchange = async (e) => {
    const file = e.target.files[0],
      current = draft
    if (!file) return
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type))
      return alert('请选择常用图片格式')
    try {
      current.image = await fileData(file)
      if (current === draft && page === 6) paint()
    } catch {
      alert('照片读取失败')
    }
  }
}
async function saveInk() {
  if (writing || locked(6)) return
  if (!draft.body?.trim() && !draft.image) return $('#ink-body').focus()
  writing = true
  const {
    name = '',
    mood = '',
    weather = '',
    tags = '',
    growthId = '',
    body = '',
    image,
  } = draft
  const id = saveRow('note', {
    date: today(),
    name,
    mood,
    weather,
    tags,
    growthId,
    link: learning().find((z) => z.id === growthId)?.name || '',
    body,
    images: image ? [image] : [],
  })
  const rows = v.rows,
    record = rows[id],
    saved = draft
  draft = {}
  journalMonthTouched = false; journalMonth = today().slice(0,7); journalDay = ''; query = ''
  try {
    await persist()
  } catch (error) {
    if (rows[id] === record) delete rows[id]
    if (rows === v.rows) draft = saved
    showError(error)
  } finally {
    writing = false
  }
}
function note(x = {}) {
  const attachments=[...(x.images||[])]
  form(
    '小记',
    [
      ['name', '标题（可选）'],
      dayField,
      ['body', '正文（可选用 [图] 指定插图位置）', 'area'],
      ['picture', '添加图片', 'file'],
      ['mood', '心情'],
      ['weather', '天气'],
      ['tags', '标签'],
      ['growthId', '关联成长项目', ['', ...learning().map((z) => z.id)]],
    ],
    x,
    async (y) => {
      const images=await Promise.all(attachments.map(item=>typeof item==='string'?item:fileData(item)))
      if (!images.length && !y.body.trim()) throw Error('请写下内容或添加照片')
      delete y.picture
      y.link = learning().find((z) => z.id === y.growthId)?.name || ''
      saveRow('note', { ...x, ...y, images }, x.id)
    },
  )
  modal.querySelector('[name=growthId]').innerHTML = '<option value="">不关联</option>' + growthOptions(x.growthId)
  const input=modal.querySelector('[name=picture]')
  input.accept='image/*'
  input.multiple=true
  const preview=document.createElement('div')
  preview.className='journal-photo-preview'
  const add=document.createElement('button')
  add.type='button'
  add.textContent='＋ 添加照片'
  add.onclick=()=>input.click()
  input.hidden=true
  input.parentElement.append(add,preview)
  const draw=()=> {
    preview.replaceChildren()
    attachments.forEach((item,i)=>{
      const tile=document.createElement('div')
      const img=document.createElement('img')
      if(typeof item==='string')img.src=item
      else {
        const url=URL.createObjectURL(item)
        img.onload=img.onerror=()=>URL.revokeObjectURL(url)
        img.src=url
      }
      img.onclick=async()=>journalGallery(await Promise.all(attachments.map(item=>typeof item==='string'?item:fileData(item))),i)
      const actions=document.createElement('div')
      actions.className='photo-order'
      const up=pickButton('↑',()=>{[attachments[i-1],attachments[i]]=[attachments[i],attachments[i-1]];draw()},actions)
      up.disabled=i===0
      up.setAttribute('aria-label','前移照片')
      const down=pickButton('↓',()=>{[attachments[i+1],attachments[i]]=[attachments[i],attachments[i+1]];draw()},actions)
      down.disabled=i===attachments.length-1
      down.setAttribute('aria-label','后移照片')
      pickButton('移除',()=>{attachments.splice(i,1);draw()},actions)
      tile.append(img,actions)
      preview.append(tile)
    })
  }
  input.onchange=()=>{
    const files=[...input.files]
    if(files.some(file=>!/^image\/(png|jpeg|webp|gif)$/.test(file.type))){
      alert('请选择常用图片格式')
      input.value=''
      return
    }
    attachments.push(...files)
    input.value=''
    draw()
  }
  draw()

}
adds[6] = () => note()
let query = '', journalDay = '', journalMonth = today().slice(0, 7), journalMonthTouched = false
const journalPositions = new Map()
function changeJournalMonth(key) {
  journalPositions.set(journalMonth, scrollY)
  journalMonthTouched = true
  journalMonth = key
  journalDay = ''
  query = ''
  paint()
  requestAnimationFrame(() => {
    const top = journalPositions.get(key)
    if (top != null) scrollTo(0,top)
  })
}
installPager(document, '.journal-timeline', (delta) => changeJournalMonth(nextMonth(journalMonth, delta)))
function journalArchive(notes) {
  const d = document.createElement('dialog')
  d.innerHTML = '<h2>我的归档</h2>'
  const months = [...new Set(notes.map((x) => x.date.slice(0, 7)))]
  for (const year of new Set(months.map((m) => m.slice(0, 4)))) {
    const group = document.createElement('details')
    group.open = year === journalMonth.slice(0, 4)
    group.innerHTML = '<summary>' + year + ' 年</summary>'
    for (const key of months.filter((m) => m.startsWith(year))) {
      const row = document.createElement('details')
      row.innerHTML = '<summary>' + monthLabel(key) + ' · ' + notes.filter((x) => x.date.startsWith(key)).length + ' 篇</summary>'
      const all = document.createElement('button')
      all.textContent = '查看整月'
      all.onclick = () => { d.close(); changeJournalMonth(key) }
      row.append(all)
      for (const day of new Set(notes.filter((x) => x.date.startsWith(key)).map((x) => x.date))) {
        const b = document.createElement('button')
        b.textContent = Number(day.slice(8)) + '日'
        b.onclick = () => { d.close(); journalMonthTouched = true; journalMonth = key; journalDay = day; query = ''; paint() }
        row.append(b)
      }
      group.append(row)
    }
    d.append(group)
  }
  const close = document.createElement('button')
  close.textContent = '返回'
  close.onclick = () => d.close()
  d.append(close)
  d.onclose = () => d.remove()
  document.body.append(d)
  d.showModal()
}
function journalMeta(x) {
  const entries = [
    [x.mood, '心情', '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 4 8 0M9 9h.1M15 9h.1"/>'],
    [x.weather, '天气', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'],
    [x.tags,'标签','<path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="7.5" cy="7.5" r="1"/>']
  ]
  return '<div class="journal-meta">' + (x.name ? small(x.date) : '') +
    entries.filter(([value])=>value).map(([value,label,path])=>'<span aria-label="'+label+'">'+(label==='天气'&&/\p{Extended_Pictographic}/u.test(value)?'':'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>')+esc(value)+'</span>').join('') +
    (x.link ? small(x.link) : '') + '</div>'
}
function openNoteDetail(x) {
  const d=pickerDialog('小记')
  d.classList.add('journal-detail')
  d.innerHTML='<div class="journal-detail-top"><button type=button>返回</button><b>小记</b><button type=button>编辑</button></div><h1>'+esc(x.name||x.date)+'</h1>'+journalMeta(x)+noteBody(x)
  const buttons=d.querySelectorAll('button')
  buttons[0].onclick=()=>d.close()
  buttons[1].onclick=()=>{d.close();note(x)}
  d.querySelectorAll('img').forEach((img,i)=>img.onclick=()=>journalGallery(x.images,i))
}
function journalGallery(images,index) {
  const d=pickerDialog('照片')
  d.classList.add('journal-gallery')
  const draw=()=>{
    d.innerHTML='<div class="journal-detail-top"><button>返回</button><b>'+(index+1)+' / '+images.length+'</b><span></span></div><div class="journal-image"><img src="'+esc(images[index])+'"></div><div class="row"><button>上一张</button><button>下一张</button></div>'
    const [back,prev,next]=d.querySelectorAll('button')
    back.onclick=()=>d.close()
    prev.disabled=index===0
    next.disabled=index===images.length-1
    prev.onclick=()=>move(-1)
    next.onclick=()=>move(1)
    const img=d.querySelector('img')
    enableImageZoom(img, move)
  }
  const move=delta=>{index=Math.max(0,Math.min(images.length-1,index+delta));draw()}
  draw()
}
function enableImageZoom(img, swipe) {
  const points=new Map()
  let scale=1, x=0, y=0, start, multi=false
  const apply=()=>{
    const limitX=Math.max(0,(img.clientWidth*scale-img.parentElement.clientWidth)/2)
    const limitY=Math.max(0,(img.clientHeight*scale-img.parentElement.clientHeight)/2)
    x=Math.max(-limitX,Math.min(limitX,x))
    y=Math.max(-limitY,Math.min(limitY,y))
    img.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
  }
  const resize=factor=>{
    scale=Math.max(1,Math.min(5,factor))
    apply()
  }
  const distance=()=>{
    const [a,b]=points.values()
    return a&&b?Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)):1
  }
  img.ondblclick=()=>resize(scale>1?1:2.5)
  img.addEventListener('pointerdown',e=>{
    if(!points.size){start={x:e.clientX,y:e.clientY};multi=false}
    else multi=true
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    img.setPointerCapture(e.pointerId)
  })
  img.addEventListener('pointermove',e=>{
    const old=points.get(e.pointerId)
    if(!old)return
    const prior=distance()
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(points.size===2)resize(scale*distance()/prior)
    else if(scale>1){x+=e.clientX-old.x;y+=e.clientY-old.y;apply()}
  })
  img.addEventListener('pointerup',e=>{
    if(!points.delete(e.pointerId)||points.size||multi||scale>1||!start)return
    const dx=e.clientX-start.x,dy=e.clientY-start.y
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)swipe(dx<0?1:-1)
  })
  img.addEventListener('pointercancel',e=>points.delete(e.pointerId))
}
function noteBody(x) {
  const chunks = String(x.body || '').split('[图]')
  return (
    chunks
      .map(
        (s, i) =>
          '<pre>' +
          esc(s) +
          '</pre>' +
          (x.images?.[i] ? '<img src="' + esc(x.images[i]) + '">' : ''),
      )
      .join('') +
    (x.images || [])
      .slice(chunks.length)
      .map((s) => '<img src="' + esc(s) + '">')
      .join('')
  )
}
views[6] = () => {
  if (!journalMonthTouched) journalMonth = today().slice(0, 7)
  const notes = list('note')
    .map((x) => ({...x,date:x.date || today()}))
    .map((x) =>
      x.growthId
        ? {
            ...x,
            link: learning().find((z) => z.id === x.growthId)?.name || '',
          }
        : x,
    )
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
  const memories = notes.filter((x) => x.date.slice(0, 4) < today().slice(0, 4) && x.date.slice(5) === today().slice(5))
  const visible = notes.filter((x) => query ? [x.name,x.tags,x.body,x.link].join(' ').includes(query) : x.date.startsWith(journalMonth) && (!journalDay || x.date === journalDay))
  return (
    journalPaper() + '<div class=journal-timeline>' +
    card(
      '小记 · 时间线',
      monthBar(journalMonth, changeJournalMonth, 'journal-month') + row(btn('归档', () => journalArchive(notes)), small(visible.length + ' 篇记录'), journalDay ? btn('查看整月', () => changeJournalMonth(journalMonth)) : '') +
      '<input id=query placeholder="搜索标题、正文或标签" value="' +
        esc(query) +
        '">' +
        row(
          btn('搜索', () => {
            query = $('#query').value
            paint()
          }),
          btn('写小记', () => note(), 'primary'),
        ),
    ) +
    (memories.length && journalMonth === today().slice(0,7) && !query && !journalDay ? card('往年今日', memories.map((x) => editable(x, () => openNoteDetail(x), '<h3>' + esc(x.name || x.date) + '</h3>' + small(x.date) + noteBody(x))).join('')) : '') +
    (!visible.length && notes.length ? card('本月暂无记录', btn('查看最近记录', () => changeJournalMonth(notes[0].date.slice(0,7)))) : '') +
    visible
      .map((x) =>
        editable(
          x,
          () => openNoteDetail(x),
          card(
            x.name || x.date,
            journalMeta(x) + noteBody(x),
          ),
        ),
      )
      .join('') + '</div>'
  )
}
const locked = (i) => !!v.prefs['lock' + i] && !unlocked.has(i)
const unlocked = new Set()
async function checkLock(i) {
  if (!locked(i)) return true
  const pass = prompt('请输入' + pages[i] + '独立密码')
  if (!pass) return false
  try {
    await v.moduleKey(i, pass)
    unlocked.add(i)
    return true
  } catch {
    alert('密码错误')
    return false
  }
}
async function permit() {
  return (await checkLock(4)) && (await checkLock(6))
}
function download(filename, data) {
  const blob = data instanceof Blob ? data : new Blob([data])
  if (window.Native) {
    fileData(blob).then((s) => window.Native.write(filename, s.split(',')[1]))
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function exportLedger() {
  const rows = list('tx')
    .sort(newest)
    .map((x) => ({
      日期: x.date,
      类型: x.type,
      金额: +x.amount,
      账户: x.account,
      转入: x.type === '转账' ? x.to : '',
      分类: x.group,
      时间: x.time,
      专项: planOf(x, list('project'))?.name || x.project,
      分项: x.part,
      备注: x.memo,
    }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), '流水')
  download(
    'ledger.xlsx',
    new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })]),
  )
}
function exportNotes() {
  const text = list('note')
    .map((x) => {
      const pictures = x.images.map((s) => '![插图](' + s + ')')
      return (
        '## ' +
        x.date +
        ' ' +
        x.name +
        '\n\n' +
        [x.mood, x.weather, x.tags, x.link].join(' ') +
        '\n\n' +
        x.body.replaceAll('[图]', () => pictures.shift() || '') +
        '\n\n' +
        pictures.join('\n')
      )
    })
    .join('\n\n')
  download('notes.md', text)
}
function privacy(i) {
  form(
    pages[i] + '独立锁',
    [['password', '新密码（留空关闭）', 'password']],
    {},
    async (x) => {
      if (!(await checkLock(i))) throw Error('需要先解锁')
      if (!x.password) {
        await v.moduleKey(i, '', true)
        return
      }
      if (x.password.length < 8) throw Error('至少 8 位')
      await v.moduleKey(i, x.password, true)
      unlocked.delete(i)
    },
  )
}
function cloud() {
  form(
    'WebDAV 加密同步',
    [
      ['url', '支持 CORS 和 ETag 的 HTTPS 文件地址', 'url'],
      ['account', '账户'],
      ['token', '应用专用密码', 'password'],
      ['secret', '配对时输入首台设备恢复密钥', 'password'],
    ],
    v.prefs,
    (x) => {
      if (x.url && !x.url.startsWith('https://')) throw Error('仅支持 HTTPS')
      if (x.secret) v.prefs.recovery = x.secret
      delete x.secret
      Object.assign(v.prefs, x)
    },
  )
}
function restoreFile() {
  form(
    '恢复备份',
    [
      ['file', '选择备份', 'file', '', true],
      ['secret', '原设备恢复密钥', 'password', '', true],
    ],
    {},
    async (x) => {
      if (!confirm('恢复将替换本机记录并断开同步，继续？'))
        throw Error('已取消')
      await v.restore(JSON.parse(await x.file.text()), x.secret)
      draft = {}
      unlocked.clear()
    },
  )
}
function archiveHealth() {
  const profile = list('profile')[0] || {},
    height = Number(profile.height) / 100
  const groups = [
    [
      '身体档案',
      'profile',
      (x) =>
        [x.sex, x.age && x.age + ' 岁', x.height && x.height + ' cm']
          .filter(Boolean)
          .join(' · '),
    ],
    [
      '体重',
      'weight',
      (x) =>
        [
          x.date,
          x.kg + ' kg',
          x.fat && x.fat + '%',
          height ? 'BMI ' + (x.kg / height / height).toFixed(1) : '',
        ]
          .filter(Boolean)
          .join(' · '),
    ],
    [
      '饮食记录',
      'meal',
      (x) =>
        [x.date, x.time, x.name, x.amount + x.unit, x.kcal + ' kcal']
          .filter(Boolean)
          .join(' · '),
    ],
    [
      '自定义食物',
      'food',
      (x) => [x.name, x.base + x.unit, x.kcal + ' kcal'].join(' · '),
    ],
  ]
  modal.innerHTML =
    '<h2>健康归档</h2>' +
    small('历史数据 · 只读') +
    groups
      .map(([title, kind, label]) =>
        card(
          title,
          list(kind)
            .sort((a, b) => String(b.date).localeCompare(String(a.date)))
            .map((x) => item(esc(label(x))))
            .join('') || small('暂无记录'),
        ),
      )
      .join('') +
    btn('返回', () => modal.close())
  modal.showModal()
}
function settings() {
  const menu = (name, action) =>
    btn(name, async () => {
      if (name === '关闭') {
        modal.close()
        return
      }
      if (
        [
          '便签预览',
          '本机提醒',
          '小记锁',
          '记账锁',
          '配置',
          '恢复文件',
          '健康归档',
          '本机快照',
          '回收站与冲突',
        ].includes(name)
      ) {
        if (name === '回收站与冲突' && !(await permit())) return
        child(settings, action)
      } else await action()
    })
  const protectedAction = (fn) => async () => {
    if ((await permit()) && confirm('导出文件可能包含隐私信息，继续？')) fn()
  }
  modal.innerHTML =
    '<h2>设置</h2>' +
    row(
      menu('本机提醒', notifications),
      menu('便签预览', () => {
        form(
          '便签预览',
          [
            [
              'lines',
              '预览行数（3 至 16，默认 6）',
              'number',
              paperLimit(),
              true,
            ],
          ],
          {},
          ({ lines }) => {
            if (!Number.isInteger(+lines) || +lines < 3 || +lines > 16)
              throw Error('请填写 3 至 16 的整数')
            localStorage.paperLines = lines
          },
        )
        const reset = document.createElement('button')
        reset.type = 'button'
        reset.textContent = '恢复默认'
        reset.onclick = () => (modal.querySelector('[name=lines]').value = 6)
        modal.querySelector('label').after(reset)
      }),
      menu('小记锁', () => privacy(6)),
      menu('记账锁', () => privacy(4)),
    ) +
    card(
      '同步',
      small(
        status ||
          (!v.prefs.url
            ? '仅本机'
            : v.prefs.lastSync
              ? '上次同步 ' + new Date(v.prefs.lastSync).toLocaleString()
              : '等待同步'),
      ) +
        row(
          menu('配置', cloud),
          menu('立即同步', async () => {
            await syncNow(true)
            alert(status || '请先配置同步')
          }),
        ),
    ) +
    card(
      '恢复与备份',
      small(
        '自动快照 · ' +
          (localStorage.snapshot
            ? new Date(+localStorage.snapshot).toLocaleString()
            : '尚未生成'),
      ) +
        row(
          menu('恢复密钥', async () => {
            if (await permit()) prompt('请单独妥善保管', v.prefs.recovery)
          }),
          menu('加密备份', async () =>
            download(
              'self-' + Date.now() + '.json',
              JSON.stringify(await v.backup()),
            ),
          ),
          menu('恢复文件', restoreFile),
          menu('本机快照', snapshots),
          ...(v.rows['growth-reset-v16']
            ? [menu('找回旧成长记录', growth.recover)]
            : []),
          ...(['profile', 'weight', 'meal', 'food'].some(
            (kind) => list(kind).length,
          )
            ? [menu('健康归档', archiveHealth)]
            : []),
          menu('重置健身数据', async () => {
            const count = v.fitnessCount()
            if (
              !count ||
              !await confirmAction(
                v.fitnessSummary() +
                  '。备份并清空 ' +
                  count +
                  ' 条健身数据及历史记录？',
              )
            )
              return
            await v.modifyFitness(false)
            modal.close()
            paint()
            await syncNow()
          }),
          menu('恢复健身快照', async () => {
            if (!await confirmAction('用上次重置前的健身快照替换当前健身数据？')) return
            await v.modifyFitness(true)
            modal.close()
            paint()
            await syncNow()
          }),
        ),
    ) +
    row(
      menu('账单 Excel', protectedAction(exportLedger)),
      menu('小记 Markdown', protectedAction(exportNotes)),
      menu('回收站与冲突', trash),
      ...(window.Native?.shareApk ? [menu('分享纯净安装包', () => window.Native.shareApk())] : []),
      menu('关闭', () => {}),
    )
  modal.showModal()
}
async function snapshots() {
  let s = '<h2>本机快照</h2>'
  for (const name of [
    'beforeScheduleUpgrade',
    'beforeRestore',
    ...Array.from({ length: 7 }, (_, i) => 'auto' + i),
  ]) {
    const box = await v.localCopy(name)
    if (box)
      s += row(
        btn(
          (name === 'beforeScheduleUpgrade'
            ? '训练周期升级前 '
            : name === 'beforeRestore'
              ? '恢复前 '
              : '快照 ') + new Date(box.at || 0).toLocaleString(),
          async () => {
            const pass = box.device
              ? undefined
              : prompt('输入快照创建时的本机密码')
            if (pass === null) return
            const old = await v.snapshotWeeks(box, pass)
            const current = list('week')
            const differences = [...'一二三四五六日'].flatMap((day) => {
              const format = (t) =>
                t
                  ? [t.name, t.time, t.moves].filter(Boolean).join(' · ')
                  : '休息'
              const a = format(current.find((t) => t.day === day)),
                b = format(old.find((t) => t.day === day))
              return a === b ? [] : ['周' + day + '：' + a + ' → ' + b]
            })
            if (
              confirm(
                (differences.length
                  ? '周模板差异（本机 → 快照）\n' + differences.join('\n')
                  : '快照与本机的周模板相同') +
                  '\n恢复将替换所有本机记录并断开同步，继续？',
              )
            ) {
              await v.restore(box, pass)
              modal.close()
              location.reload()
            }
          },
        ),
      )
  }
  modal.innerHTML = s + btn('关闭', () => modal.close())
  modal.showModal()
}
function trash() {
  modal.innerHTML =
    '<h2>回收站与同步冲突</h2>' +
    Object.entries(v.rows)
      .map(([id, r]) => {
        if (r.conflict)
          return item(
            esc(JSON.stringify([v.rows[r.conflict]?.data, r.data])),
            ...['保留第一版', '保留第二版'].map((s, i) =>
              btn(s, async () => {
                const current = v.rows[r.conflict]
                v.put(i ? r.data : current.data, r.conflict)
                v.rows[r.conflict].history.push(r.rev)
                v.put({ kind: 'purged' }, id)
                await persist()
                modal.close()
              }),
            ),
          )
        if (!r.data.deleted || Date.now() - r.data.deleted >= 30 * 86400000)
          return ''
        return item(
          esc(r.data.name || r.data.group || r.data.kind),
          btn('恢复', async () => {
            if (r.data.growthBatch) {
              const affected = Object.entries(v.rows).filter(
                ([, other]) =>
                  other.data.deleted &&
                  other.data.growthBatch === r.data.growthBatch,
              )
              const parent = affected.find(
                ([, other]) =>
                  other.data.parent &&
                  !affected.some(([k]) => k === other.data.parent) &&
                  v.rows[other.data.parent]?.data.deleted,
              )
              if (parent) throw Error('请先恢复上级分类')
              for (const [key, other] of affected)
                v.put({ ...other.data, deleted: null, growthBatch: null }, key)
              try {
                await persist()
              } catch (e) {
                for (const [key, other] of affected) v.rows[key] = other
                throw e
              }
              modal.close()
              return
            }
            if (
              r.data.kind === 'growth-log' &&
              v.rows[r.data.project]?.data.deleted
            )
              throw Error('请先恢复所属项目')
            if (
              r.data.kind === 'tip' &&
              !list('tip-tag').some((t) => t.id === r.data.tag)
            ) {
              v.put({ ...r.data, tag: '', deleted: null }, id)
              await persist()
              modal.close()
              return
            }
            if (r.data.kind === 'tip-tag') {
              const parent = list('tip-tag').some((t) => t.id === r.data.parent)
                ? r.data.parent
                : ''
              validateTag(id, r.data.name, parent)
              v.put({ ...r.data, parent, deleted: null }, id)
              await persist()
              modal.close()
              return
            }
            if (r.data.kind === 'project') {
              if (list('project').some((p) => p.name === r.data.name))
                throw Error('已有同名计划，请先更名')
              for (const tx of list('tx').filter(
                (t) => t.detachedPlan === id && !t.project && !t.projectId,
              ))
                v.put(
                  {
                    ...tx,
                    project: r.data.name,
                    projectId: id,
                    part: tx.detachedPart,
                    detachedPlan: null,
                  },
                  tx.id,
                )
            }
            if (r.data.kind === 'week') {
              const weeks = weekly(today()).filter((z) => z.id !== id)
              if (weeks.some((z) => z.day === r.data.day))
                throw Error('当天已有周模板，请先调整')
              recordWeek(today(), [...weeks, { ...r.data, id, deleted: null }])
            }
            if (r.data.kind === 'session') {
              for (const actual of list('training-actual').filter(
                (a) => r.data.archivedRev && a.originRev === r.data.archivedRev,
              ))
                v.put({ ...actual, deleted: Date.now() }, actual.id)
            }
            v.put({ ...r.data, deleted: null }, id)
            await persist()
            modal.close()
          }),
        )
      })
      .join('') +
    btn('关闭', () => modal.close())
  modal.showModal()
}
reports.push((period) => {
  const end = today(),
    start =
      period === '年'
        ? end.slice(0, 4) + '-01-01'
        : period === '月'
          ? end.slice(0, 7) + '-01'
          : shift(end, -((new Date().getDay() + 6) % 7))
  const records = (kind) =>
    list(kind).filter((x) => x.date >= start && x.date <= end)
  let count = 0,
    done = 0
  for (let d = start; d <= end; d = shift(d, 1)) {
    const a = plans(d)
    count += a.length
    done += a.filter((x) => x.done).length
  }
  return (
    item('完成 ' + done + '/' + count) +
    item(
      '训练 ' +
        new Set(
          [...records('session'), ...records('training-actual')]
            .filter((x) => x.done)
            .map((x) => x.date),
        ).size +
        ' 次',
    ) +
    item('成长记录 ' + records('growth-log').length + ' 条') +
    item('支出 ' + (locked(4) ? '已锁定' : money(sum(records('tx'), '支出'))))
  )
})

// Replace platform popups with themed, keyboard-accessible app dialogs.
function confirmAction(title, message='', action='确定') {
  return new Promise(resolve => {
    const d=pickerDialog(title)
    d.classList.add('app-confirm')
    const p=document.createElement('p')
    p.textContent=message
    d.append(p)
    const actions=document.createElement('div')
    actions.className='row'
    pickButton('取消',()=>d.close(),actions)
    pickButton(action,()=>d.close('yes'),actions).className='danger-action'
    d.append(actions)
    d.onclose=()=>{resolve(d.returnValue==='yes');d.remove()}
  })
}
function pickerDialog(title) {
  const d = document.createElement('dialog')
  d.className = 'picker-dialog'
  d.setAttribute('aria-label',title)
  d.innerHTML = '<h2>' + esc(title) + '</h2>'
  d.onclose = () => d.remove()
  document.body.append(d)
  d.showModal()
  return d
}
function pickButton(label, action, parent) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = action
  parent.append(b)
  return b
}
function pickSelect(field) {
  const label = field.closest('label')?.firstChild?.textContent?.trim() || field.getAttribute('aria-label') || '请选择'
  const d = pickerDialog(label)
  const commit = (option) => {
    field.value = option.value
    field.dispatchEvent(new Event('input', { bubbles: true }))
    field.dispatchEvent(new Event('change', { bubbles: true }))
    field.blur()
    d.close()
    requestAnimationFrame(()=>{if(document.activeElement===field)field.blur()})
  }
  const choices = document.createElement('div')
  const groups = new Map()
  for (const option of field.options) {
    if (option.disabled) continue
    const name = option.parentElement.tagName === 'OPTGROUP' ? option.parentElement.label :
      ['恢复周期','设为休息'].includes(option.textContent) ? '训练安排' :
      option.textContent === '新建部位' ? '创建' :
      field.name === 'part' && /跑步|骑行|椭圆机|有氧|跳绳/.test(option.textContent) ? '有氧训练' :
      field.name === 'part' || label.includes('部位') ? '训练部位' : ''
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(option)
  }
  const render = (filter = '') => {
    choices.replaceChildren()
    for (const [name, options] of groups) {
      const items = options.filter((o) => o.textContent.toLowerCase().includes(filter.toLowerCase()))
      if (!items.length) continue
      if (name) {
        const h = document.createElement('div')
        h.className = 'choice-title'
        h.textContent = name
        choices.append(h)
      }
      const grid = document.createElement('div')
      grid.className = 'choice-grid'
      for (const option of items) {
        const b = pickButton((field.name === 'growthId' || field.dataset.ink === 'growthId') && !option.value ? '取消关联' : option.textContent || '不选择', () => commit(option), grid)
        b.setAttribute('aria-pressed', String(option.value === field.value))
      }
      choices.append(grid)
    }
  }
  if (field.options.length > 8) {
    const search = document.createElement('input')
    search.type = 'search'
    search.placeholder = '搜索选项'
    search.oninput = () => render(search.value)
    d.append(search)
  }
  d.append(choices)
  render()
  pickButton(field.name === 'growthId' || field.dataset.ink === 'growthId' ? '关闭' : '取消', () => d.close(), d)
}
function pickDate(field) {
  const d = pickerDialog('选择日期')
  let chosen = field.value || today()
  let key = chosen.slice(0,7)
  const body = document.createElement('div')
  d.append(body)
  const commit = (value) => {
    field.value = value
    field.dispatchEvent(new Event('input', { bubbles:true }))
    field.dispatchEvent(new Event('change', { bubbles:true }))
    d.close()
  }
  const change = (m) => { key = m; render() }
  function render() {
    body.replaceChildren()
    const dateLabel = document.createElement('h3')
    dateLabel.textContent = chosen.replace('-', '年').replace('-', '月') + '日 · 周' + weekday(chosen)
    body.append(dateLabel)
    const bar = document.createElement('div')
    bar.className = 'month-switch'
    pickButton('‹', () => change(nextMonth(key,-1)), bar)
    pickButton(monthLabel(key), () => yearPicker(key,chosen,weekStart,shift,change),bar).className = 'month-current'
    pickButton('›', () => change(nextMonth(key,1)), bar)
    body.append(bar)
    const grid = document.createElement('div')
    grid.className = 'date-grid'
    for (const weekday of '一二三四五六日') {
      const label = document.createElement('small')
      label.textContent = weekday
      grid.append(label)
    }
    for(let i=0;i<42;i++) {
      const day = shift(weekStart(key+'-01'),i)
      const b = pickButton(String(Number(day.slice(8))), () => { chosen=day; key=day.slice(0,7); render() }, grid)
      b.disabled = !day.startsWith(key) || !!(field.min && day<field.min) || !!(field.max && day>field.max)
      b.classList.toggle('today',day===today())
      b.setAttribute('aria-pressed',String(day===chosen))
    }
    body.append(grid)
  }
  render()
  installPager(d,'.date-grid',(delta) => change(nextMonth(key,delta)))
  const actions = document.createElement('div')
  actions.className = 'row'
  pickButton('今天', () => {chosen=today();change(chosen.slice(0,7))}, actions)
  if (!field.required) pickButton('清除', () => commit(''), actions)
  pickButton('取消', () => d.close(), actions)
  pickButton('确定', () => { if ((!field.min || chosen >= field.min) && (!field.max || chosen <= field.max)) commit(chosen) }, actions).className = 'primary'
  d.append(actions)
}
document.addEventListener('click', (e) => {
  const field = e.target.closest('select,input[type=date]')
  if (!field || field.disabled || field.hidden || field.multiple || document.querySelector('.picker-dialog[open]')) return
  e.preventDefault()
  e.stopImmediatePropagation()
  field.blur()
  if (field.tagName === 'SELECT') pickSelect(field)
  else pickDate(field)
}, true)
// Suppress the native control on contact, open the themed picker on a valid release.
let pickerTouch, pickerClickGuard = 0
document.addEventListener('pointerdown', e => {
  pickerClickGuard = 0
  pickerTouch = null
  if (!window.Native || e.pointerType !== 'touch') return
  const field = e.target.closest('select,input[type=date]')
  if (!field || field.disabled || field.hidden || field.multiple) return
  e.preventDefault()
  pickerTouch = {field, id:e.pointerId, x:e.clientX,y:e.clientY}
}, true)
document.addEventListener('pointermove', e => {
  if (pickerTouch && Math.hypot(e.clientX-pickerTouch.x,e.clientY-pickerTouch.y)>10) pickerTouch=null
}, true)
document.addEventListener('pointercancel', () => pickerTouch=null, true)
document.addEventListener('pointerup', e => {
  if (!pickerTouch || pickerTouch.id !== e.pointerId) return
  const {field} = pickerTouch
  pickerTouch=null
  if (!field.isConnected) return
  field.blur()
  pickerClickGuard = performance.now()+350
  setTimeout(() => {
    if (!field.isConnected || document.querySelector('.picker-dialog[open]')) return
    if (field.tagName === 'SELECT') pickSelect(field)
    else pickDate(field)
  }, 0)
}, true)
window.addEventListener('click', e => {
  if (e.detail && performance.now() < pickerClickGuard) {
    e.preventDefault()
    e.stopImmediatePropagation()
    pickerClickGuard=0
  }
}, true)

// A short touch scrolls normally. A held heading becomes a draggable group.
let groupDrag, groupSuppress=false
function startGroupDrag(target,id,x,y) {
  groupSuppress=false
  const head=target.closest('.task-group > summary')
  if(!head||page!==1)return
  const card=head.closest('article')
  if(!card)return
  const panel=card.parentElement
  const state={head,card,panel,id,x,y,original:[...panel.children],active:false,delta:0}
  groupDrag=state
  state.timer=setTimeout(()=>{
    if(groupDrag!==state)return
    state.active=true
    state.rect=card.getBoundingClientRect()
    card.classList.add('category-drag')
    groupSuppress=true
  },400)
}
function finishGroupDrag(cancel=false) {
  const state=groupDrag
  if(!state)return
  groupDrag=null
  clearTimeout(state.timer)
  clearInterval(state.edgeTimer)
  if(!state.active)return
  state.card.classList.remove('category-drag')
  state.card.style.transform=''
  if(cancel)state.panel.append(...state.original)
  else {
    const visible=[...state.panel.querySelectorAll('.task-group')].map(el=>el.dataset.group)
    const old=JSON.parse(localStorage.taskGroupOrder||'[]')
    localStorage.taskGroupOrder=JSON.stringify([...visible,...old.filter(key=>!visible.includes(key))])
  }
}
function moveGroupDrag(id,x,y) {
  const state=groupDrag
  if(!state||state.id!==id)return false
  if(!state.active){if(Math.hypot(x-state.x,y-state.y)>9)finishGroupDrag(true);return false}
  const {panel,card}=state
  const siblings=[...panel.children].filter(el=>el!==card&&el.querySelector('.task-group'))
  const target=siblings.find(el=>y<el.getBoundingClientRect().top+el.offsetHeight/2)
  const before=new Map(siblings.map(el=>[el,el.getBoundingClientRect().top]))
  if(target){if(card.nextElementSibling!==target)panel.insertBefore(card,target)}
  else if(card!==panel.lastElementChild)panel.append(card)
  for(const el of siblings){const offset=before.get(el)-el.getBoundingClientRect().top;if(offset)el.animate([{transform:'translateY('+offset+'px)'},{transform:'none'}],{duration:180})}
  const base=card.getBoundingClientRect().top-state.delta
  state.delta=state.rect.top+y-state.y-base
  card.style.transform='translateY('+state.delta+'px)'
  state.last={x,y}
  if(!state.edgeTimer)state.edgeTimer=setInterval(()=>{
    if(groupDrag!==state)return
    const direction=state.last.y<100?-1:state.last.y>innerHeight-130?1:0
    if(direction){scrollBy(0,direction*10);moveGroupDrag(state.id,state.last.x,state.last.y)}
  },30)
  return true
}
main.addEventListener('touchstart',e=>{
  if(e.touches.length===1){const t=e.changedTouches[0];startGroupDrag(e.target,t.identifier,t.clientX,t.clientY)}
},{passive:true})
document.addEventListener('touchmove',e=>{
  const t=[...e.changedTouches].find(t=>t.identifier===groupDrag?.id)
  if(t&&moveGroupDrag(t.identifier,t.clientX,t.clientY)&&e.cancelable)e.preventDefault()
},{passive:false})
document.addEventListener('touchend',()=>finishGroupDrag(),true)
document.addEventListener('touchcancel',()=>finishGroupDrag(true),true)
main.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.button===0&&e.isPrimary)startGroupDrag(e.target,e.pointerId,e.clientX,e.clientY)})
document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&moveGroupDrag(e.pointerId,e.clientX,e.clientY))e.preventDefault()},{passive:false})
document.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')finishGroupDrag()})
document.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')finishGroupDrag(true)})
window.addEventListener('pointerdown',()=>groupSuppress=false,true)
document.addEventListener('click',e=>{if(groupSuppress&&e.target.closest('.task-group')){e.preventDefault();e.stopImmediatePropagation();groupSuppress=false}},true)
