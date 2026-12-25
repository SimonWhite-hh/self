function outside(d, e) {
  const r = d.getBoundingClientRect()
  return (
    e.target === d &&
    (e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom)
  )
}
function popup(html) {
  const d = document.createElement('dialog')
  d.innerHTML = html
  document.body.append(d)
  d.onclose = () => d.remove()
  d.onclick = (e) => {
    if (outside(d, e)) d.close()
  }
  d.showModal()
  return d
}
export function taskForm(dialog, names, saveCategory, categoryActions) {
  const field = dialog.querySelector('[name=group]')
  const group = document.createElement('div')
  group.className = 'groups'
  field.parentElement.replaceWith(group)
  field.type = 'hidden'
  field.value = field.value.trim() || '生活'
  group.append(field)
  const tags = new Map()
  function select(name) {
    field.value = name
    for (const [key, el] of tags) {
      el.classList.toggle('active', key === name)
      el.setAttribute('aria-pressed', String(key === name))
    }
  }
  const create = document.createElement('button')
  create.type = 'button'
  create.textContent = '＋新建分类'
  group.append(create)
  function append(name) {
    if (tags.has(name) || !name) return
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = name
    button.onclick = () => select(name)
    if (name !== '生活' && categoryActions) {
      let timer, start, consumed = false
      const cancel = () => { clearTimeout(timer); start = null }
      const open = () => {
        cancel()
        if (consumed) return
        consumed = true
        deleteCategory(name)
      }
      button.onpointerdown = (e) => {
        cancel()
        consumed = false
        if (!e.isPrimary || e.button !== 0) return
        start = [e.clientX, e.clientY]
        timer = setTimeout(open, 500)
      }
      button.onpointermove = (e) => {
        if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9) cancel()
      }
      button.onpointerup = button.onpointercancel = button.onpointerleave = cancel
      button.oncontextmenu = (e) => { e.preventDefault(); open() }
      button.onclick = (e) => {
        if (consumed) { e.preventDefault(); consumed = false; return }
        select(name)
      }
    }
    tags.set(name, button)
    create.before(button)
  }
  names.forEach((s) => append(s?.trim()))
  append(field.value)
  select(field.value)
  create.onclick = () => {
    const d = popup(
      '<form><h3>新建分类</h3><input required placeholder="分类名称"><p role=alert></p><button class=primary>确定</button> <button type=button>取消</button></form>',
    )
    d.querySelector('[type=button]').onclick = () => d.close()
    d.querySelector('form').onsubmit = async (e) => {
      e.preventDefault()
      const name = d.querySelector('input').value.trim()
      if (!name) {
        d.querySelector('p').textContent = '请输入分类名称'
        return
      }
      try {
        await saveCategory(name)
        append(name)
        select(name)
        d.close()
      } catch (err) {
        d.querySelector('p').textContent = err.message
      }
    }
  }
  const snapshot = () =>
    JSON.stringify([...new FormData(dialog.querySelector('form'))])
  let original = snapshot()
  function deleteCategory(name) {
    if (!tags.has(name) || name === '生活') return
    const count = categoryActions.count(name)
    const d = popup('<form><h3></h3><p class="category-impact"></p><div class="category-target"></div><p role=alert></p><div class="row"><button type=button>取消</button><button class="danger-action">删除分类</button></div></form>')
    d.querySelector('h3').textContent = '删除「' + name + '」分类？'
    d.querySelector('.category-impact').textContent = count
      ? count + ' 项待办将转移至所选分类，任务及完成记录保留。'
      : '此分类没有待办，可以直接删除。'
    const target = document.createElement('select')
    target.name = 'destination'
    target.setAttribute('aria-label', '迁入分类')
    for (const key of tags.keys()) if (key !== name) {
      const option = document.createElement('option')
      option.value = option.textContent = key
      target.append(option)
    }
    target.value = '生活'
    if (count) d.querySelector('.category-target').append(target)
    d.querySelector('[type=button]').onclick = () => d.close()
    d.querySelector('form').onsubmit = async (e) => {
      e.preventDefault()
      const button = d.querySelector('.danger-action')
      button.disabled = true
      try {
        const destination = target.value || '生活'
        await categoryActions.remove(name, destination, count)
        tags.get(name)?.remove()
        tags.delete(name)
        if (field.value === name) select(destination)
        original = JSON.stringify(JSON.parse(original).map(([key,value]) =>
          [key, key === 'group' && value === name ? destination : value]))
        d.close()
      } catch (err) {
        d.querySelector('[role=alert]').textContent = err.message
      } finally { button.disabled = false }
    }
  }
  function leave() {
    if (snapshot() === original) {
      dialog.close()
      return
    }
    const d = popup(
      '<h3>是否保存设置？</h3><div class=row><button class=primary>保存</button><button>不保存</button><button>继续编辑</button></div>',
    )
    const [yes, no, stay] = d.querySelectorAll('button')
    yes.onclick = () => {
      d.close()
      dialog.querySelector('form').requestSubmit()
    }
    no.onclick = () => {
      d.close()
      dialog.close()
    }
    stay.onclick = () => d.close()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    leave()
  }
  dialog.onclick = (e) => {
    if (outside(dialog, e)) leave()
  }
  dialog.onclose = () => {
    dialog.onclick = dialog.oncancel = dialog.onclose = null
  }
}
window.selfBack = () => {
  const top = Array.from(document.querySelectorAll('dialog[open]')).at(-1)
  if (!top) return false
  if (top.dispatchEvent(new Event('cancel', { cancelable: true }))) top.close()
  return true
}

// Some Android WebViews forward a drag on the backdrop to the document.
let backdropStart,
  backdropDragged = false
document.addEventListener(
  'pointerdown',
  (e) => {
    backdropDragged = false
    backdropStart = e.target.matches('dialog[open]')
      ? [e.clientX, e.clientY]
      : null
  },
  true,
)
document.addEventListener(
  'pointermove',
  (e) => {
    if (
      backdropStart &&
      Math.hypot(e.clientX - backdropStart[0], e.clientY - backdropStart[1]) > 8
    )
      backdropDragged = true
  },
  true,
)
document.addEventListener(
  'click',
  (e) => {
    if (backdropDragged && e.target.matches('dialog')) {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    backdropDragged = false
  },
  true,
)
