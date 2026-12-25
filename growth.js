import * as v from './vault.js'
const kinds = ['技能', '读书', '学习']
const themes = ['reed', 'sky', 'iris', 'clay', 'dune', 'jade']
const palette = (x) =>
  themes.includes(x.color)
    ? x.color
    : themes[
        Array.from(x.name).reduce((n, c) => n + c.codePointAt(0), 0) %
          themes.length
      ]
const icon = (path) =>
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>'
const symbols = [
  icon('M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z'),
  icon('M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14'),
  icon('M2 7l10-4 10 4-10 4zM2 12l10 4 10-4M2 17l10 4 10-4'),
]
const patterns = ['圆弧', '等高线', '山脊', '星轨', '叠纸']
function artwork(n) {
  const path =
    [
      'M22 1a21 21 0 0 0 21 21 M16 1a27 27 0 0 0 27 27',
      'M3 0Q1 14 12 15T27 25T48 24 M9 0Q6 10 16 11T31 21T48 18 M15 0Q13 7 21 7T34 16T48 12 M21 0Q35 2 36 8T48 6',
      'M0 29L20 8L28 17L38 5L48 13M9 31L17 22L26 31M19 30L32 16L48 33M33 29L41 21',
      'M1 25Q8 8 46 5M7 32Q16 14 46 13M19 12l2 1 1 3 1-3 3-1-3-1-1-3-1 3zM35 23h4M37 21v4',
      'M0 0L36 36L48 24M12 0L38 26L48 16M24 0L40 16L48 8M36 0L43 7L48 2',
    ][n] || ''
  return (
    '<svg class="g-pattern" viewBox="0 0 48 36" fill="none" stroke="currentColor" stroke-width=".65" aria-hidden="true"><path d="' +
    path +
    '"/></svg>'
  )
}
export function yearStats(books, notes, year) {
  const finished = books.filter(
    (x) => x.percent === 100 && x.finished?.startsWith(year + '-'),
  )
  const months = Array.from({ length: 12 }, () => ({ books: 0, pages: 0 }))
  let measured = false
  for (const b of finished) months[+b.finished.slice(5, 7) - 1].books++
  for (const b of books) {
    let highest = 0
    for (const point of b.history || []) {
      if (point.page == null) continue
      if (point.date.startsWith(year + '-')) {
        months[+point.date.slice(5, 7) - 1].pages += Math.max(
          0,
          point.page - highest,
        )
        measured = true
      }
      highest = Math.max(highest, point.page)
    }
  }
  const ids = new Set(books.map((b) => b.id))
  const count = (cat) =>
    notes.filter(
      (r) =>
        ids.has(r.project) &&
        r.date.startsWith(year + '-') &&
        r.category === cat,
    ).length
  return {
    finished,
    months,
    measured,
    total: months.reduce((n, m) => n + m.pages, 0),
    top: finished
      .filter((x) => x.rating)
      .sort((a, b) => b.rating - a.rating)[0],
    quotes: count('书摘'),
    thoughts: count('心得'),
  }
}
// Keep calendar keys in local YYYY-MM-DD form. UTC arithmetic only shifts calendar dates.
function dateKey(year, month, day) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
}
export function activityDays(items, records, now) {
  const days = new Map(),
    byId = new Map(items.filter((x) => !x.deleted).map((x) => [x.id, x]))
  function log(date, item, text, record, pages = 0) {
    if (!date || date > now || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    if (!days.has(date))
      days.set(date, { types: new Set(), entries: [], pages: 0 })
    const day = days.get(date)
    day.types.add(item.type)
    day.entries.push({ item, text, record })
    day.pages += pages
  }
  for (const r of records) {
    const item = byId.get(r.project)
    if (!item || r.deleted) continue
    log(r.date, item, r.name || r.text || r.category || '图片记录', r)
  }
  for (const b of byId.values()) {
    if (b.type !== '读书') continue
    let page = 0,
      percent = 0
    for (const point of b.history || []) {
      const delta = Math.max(0, (point.page || 0) - page)
      if (delta || point.percent > percent)
        log(
          point.date,
          b,
          delta ? '读了 ' + delta + ' 页' : '读到 ' + point.percent + '%',
          null,
          delta,
        )
      page += delta
      percent = Math.max(percent, point.percent || 0)
    }
    if (b.percent === 100) log(b.finished, b, '读完', null)
  }
  return days
}
export function activityPeriod(mode, key) {
  const [y, m, d] = key.split('-').map(Number),
    weekday = (new Date(key + 'T00:00:00Z').getUTCDay() + 6) % 7
  const start = [
    key,
    dateKey(y, m - 1, d - weekday),
    dateKey(y, m - 1, 1),
    dateKey(y, 0, 1),
    dateKey(y - 4, 0, 1),
  ][mode]
  const at = (n) =>
    mode < 2
      ? dateKey(y, m - 1, d + (mode ? 7 : 1) * n)
      : mode === 2
        ? dateKey(y, m - 1 + n, 1)
        : dateKey(y + n * (mode === 4 ? 5 : 1), 0, 1)
  const end =
    mode === 1
      ? dateKey(y, m - 1, d - weekday + 7)
      : mode === 4
        ? dateKey(y + 1, 0, 1)
        : at(1)
  return { start, end, at }
}
export function createGrowth(api) {
  const {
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
  } = api
  const projects = () => list('growth'),
    logs = (id) =>
      list('growth-log')
        .filter((x) => x.project === id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at)
  const find = (id) => projects().find((x) => x.id === id)
  const stack = [],
    folded = new Set(),
    offsets = new Map()
  let scene = {}
  function before(page) {
    thumbs.disconnect()
    const reading = main.querySelector('.annual-read')
    if (reading) period.readOpen = reading.open
    for (const rail of main.querySelectorAll('[data-rail]'))
      offsets.set(rail.dataset.rail, rail.scrollLeft)
    if (page !== 5) {
      document.body.classList.remove('g-readonly')
      stack.length = 0
      scene = {}
    }
  }
  function after() {
    document.body.classList.toggle(
      'g-readonly',
      !!(scene.archive || scene.annual || scene.note),
    )

    main
      .querySelectorAll('[data-rail]')
      .forEach((r) => (r.scrollLeft = offsets.get(r.dataset.rail) || 0))
    for (const el of main.querySelectorAll('[data-fold-section]'))
      el.ontoggle = () => {
        if (el.isConnected)
          el.open
            ? folded.delete(el.dataset.foldSection)
            : folded.add(el.dataset.foldSection)
      }
    if (period.readOpen && main.querySelector('.annual-read'))
      main.querySelector('.annual-read').open = true
    hydrate(main)
    main.querySelectorAll('.g-inline-pages:not(.grid) img').forEach(img=>{
      let start=0,scale=1,base=1,zoomed=false
      img.addEventListener('touchstart',e=>{
        if(e.touches.length===2){
          const [a,b]=e.touches
          start=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
          base=scale
          zoomed=true
        }
      },{passive:true})
      img.addEventListener('touchmove',e=>{
        if(e.touches.length!==2||!start)return
        if(e.cancelable)e.preventDefault()
        const [a,b]=e.touches
        scale=Math.max(1,Math.min(4,base*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/start))
        img.style.width=scale*100+'%'
        img.style.maxWidth='none'
        img.closest('.g-sheet').classList.toggle('inline-zoom',scale>1)
      },{passive:false})
      img.addEventListener('touchend',()=>{start=0})
      img.addEventListener('touchcancel',()=>{start=0})
      img.addEventListener('click',e=>{if(zoomed){e.stopPropagation();e.preventDefault();zoomed=false}})
    })
    if (main.querySelector('.g-trace')) flashDay = null
  }
  function animate(el, rect, reverse = false) {
    if (
      !el ||
      !rect ||
      !rect.width ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const r = el.getBoundingClientRect()
    const small = {
      transform:
        'translate(' +
        (rect.x - r.x) +
        'px,' +
        (rect.y - r.y) +
        'px) scale(' +
        rect.width / r.width +
        ',' +
        rect.height / r.height +
        ')',
      borderRadius: el.matches('.g-book-dialog') ? '4px 14px 14px 4px' : '30px',
      opacity: 0.68,
    }
    return el.animate(
      [
        small,
        {
          transform: 'none',
          borderRadius: getComputedStyle(el).borderRadius,
          opacity: 1,
        },
      ],
      {
        duration: el.matches('.g-book-dialog')
          ? reverse
            ? 175
            : 235
          : reverse
            ? 220
            : 310,
        direction: reverse ? 'reverse' : 'normal',
        easing: 'cubic-bezier(.22,.76,.25,1)',
      },
    )
  }
  function jump(next, el) {
    stack.push({ scene, scroll: scrollY, rect: el?.getBoundingClientRect() })
    scene = next
    paint()
    scrollTo(0, 0)
    animate(main.querySelector('.g-page'), stack.at(-1).rect)
  }
  let leaving = false
  function back() {
    if (leaving) return true
    const prev = stack.pop()
    if (!prev) {
      if (!trail.length) return false
      period = trail.pop()
      paint()
      main.querySelector('.g-trace')?.scrollIntoView({ block: 'center' })
      return true
    }
    if (prev.external != null) {
      go(prev.external)
      scrollTo(0, prev.scroll)
      return true
    }
    const finish = () => {
      scene = prev.scene
      paint()
      scrollTo(0, prev.scroll)
      leaving = false
      if (prev.book) {
        const item = find(prev.book)
        if (item)
          bookDialog(
            item,
            main.querySelector(
              (period.readOpen ? '.g-wall ' : '') +
                '[data-card="' +
                CSS.escape(item.id) +
                '"]',
            ),
            prev.origin,
            prev.offset,
            true,
          )
      }
    }
    const motion = animate(main.querySelector('.g-page'), prev.rect, true)
    if (motion) {
      leaving = true
      motion.finished.then(finish, finish)
    } else finish()
    return true
  }
  function photo(pic, cls = '') {
    return (
      '<img class="' +
      cls +
      '" data-thumb="' +
      esc(pic.thumb) +
      '" data-type="' +
      esc(pic.previewType) +
      '" alt="">'
    )
  }
  const thumbs = new IntersectionObserver(
    (entries) => {
      for (const { target: el, isIntersecting } of entries)
        if (isIntersecting) {
          thumbs.unobserve(el)
          v.photoBlob(
            el.dataset.original ? JSON.parse(el.dataset.original) : { thumb: el.dataset.thumb, previewType: el.dataset.type },
            !el.dataset.original,
          )
            .then((blob) => {
              if (!el.isConnected) return
              const url = URL.createObjectURL(blob)
              el.onload = el.onerror = () => URL.revokeObjectURL(url)
              el.src = url
            })
            .catch(async () => {
              if(!el.isConnected)return
              if(el.dataset.original){
                try{
                  const blob=await v.photoBlob(JSON.parse(el.dataset.original),true)
                  if(!el.isConnected)return
                  const url=URL.createObjectURL(blob)
                  el.onload=el.onerror=()=>URL.revokeObjectURL(url)
                  el.src=url
                  el.alt='原图不可用'
                  const label=el.parentElement.querySelector('small')
                  if(label)label.textContent=(label.textContent?label.textContent+' · ':'')+'原图不可用'
                  return
                }catch{}
              }
              el.alt='图片暂不可用'
            })
        }
    },
    { rootMargin: '160px' },
  )
  function hydrate(root) {
    root.querySelectorAll('img[data-thumb]').forEach((el) => thumbs.observe(el))
  }
  function tile(x) {
    const book = x.type === '读书',
      index = kinds.indexOf(x.type)
    const body = book
      ? bookFace(x)
      : '<div class="g-art">' +
        (x.cover
          ? photo(x.cover)
          : symbols[index] + (x.pattern ? artwork(x.pattern) : '')) +
        '</div><b>' +
        esc(x.name) +
        '</b><small>' +
        (x.type === '技能'
          ? logs(x.id).length + ' 条记录'
          : logs(x.id).length +
            projects().filter((y) => y.parent === x.id && !y.archived).length +
            ' 项资料') +
        '</small>'
    return editable(
      x,
      () => open(x),
      '<div data-card="' +
        esc(x.id) +
        '" class="g-tile ' +
        palette(x) +
        (book ? ' g-book' : '') +
        '">' +
        body +
        '</div>',
    )
  }
  function rail(items, key) {
    return (
      '<div class="g-rail" data-rail="' +
      esc(key) +
      '">' +
      items.map(tile).join('') +
      '</div>'
    )
  }
  function section(type, index) {
    let items = projects().filter(
      (x) => !x.parent && !x.archived && x.type === type,
    )
    if (type === '读书') items.sort((a, b) => rank(a) - rank(b))
    const more =
      type === '读书'
        ? ''
        : btn(
            '•••',
            () =>
              choose(type, [
                [type + '归档', () => jump({ archive: type })],
                [
                  '添加' + (index ? '分类' : '技能'),
                  () => projectForm({ type }),
                ],
              ]),
            'g-menu',
          ).replace('<button', '<button aria-label="' + type + '更多"')
    return (
      '<div class="g-section">' +
      more +
      '<details data-fold-section="' +
      type +
      '" ' +
      (folded.has(type) ? '' : 'open') +
      '><summary><b>' +
      type +
      '</b><small>' +
      items.length +
      '</small></summary>' +
      (items.length
        ? rail(items, type)
        : btn(
            ['＋ 添加技能', '＋ 添加第一本书', '＋ 新建分类'][index],
            () => projectForm({ type }),
            'g-empty',
          )) +
      '</details></div>'
    )
  }
  function heading(title, actions = '') {
    return (
      '<div class="g-bar">' +
      btn('返回', back, 'g-back') +
      '<b>' +
      esc(title) +
      '</b>' +
      actions +
      '</div>'
    )
  }
  let period = { mode: 1 },
    trail = [],
    flashDay
  function trace() {
    const now = today(),
      { mode, key = now } = period
    const { start, end, at } = activityPeriod(mode, key)
    const days = activityDays(projects(), list('growth-log'), now)
    const currentYear = +now.slice(0, 4)
    const first = [...days.keys()].reduce(
      (a, d) => Math.min(a, +d.slice(0, 4)),
      currentYear,
    )
    const active = [...days].filter(([date]) => date >= start && date < end)
    const rows = active.flatMap(([, day]) => day.entries)
    const count = (t) => rows.filter((r) => r.item.type === t).length
    const pages = active.reduce((n, [, day]) => n + day.pages, 0)
    const books = new Set(
      rows.filter((r) => r.item.type === '读书').map((r) => r.item.id),
    ).size
    const notes = rows.filter((r) => r.item.type === '读书' && r.record).length
    const totals = [
      '实践 ' + count('技能') + ' 次',
      pages ? '阅读 ' + pages + ' 页' : '阅读 ' + books + ' 本',
      '知识点 ' + count('学习') + ' 条',
    ]
    if (notes) totals.push('笔记 ' + notes + ' 条')
    const y = +key.slice(0, 4),
      month = +key.slice(5, 7)
    const compact = (date) => date.slice(5).replace('-', ' / ')
    const label = [
      start,
      compact(start) +
        '  —  ' +
        compact(
          new Date(Date.parse(end) - 86400000).toISOString().slice(0, 10),
        ),
      y + ' 年 ' + month + ' 月',
      y + ' 年',
      Math.max(first, y - 4) + ' — ' + y,
    ][mode]
    function change(next, drill = false) {
      if (drill) trail.push(period)
      else trail = []
      period = next
      const top = main.querySelector('.g-trace').getBoundingClientRect().top
      paint()
      scrollBy(
        0,
        main.querySelector('.g-trace').getBoundingClientRect().top - top,
      )
    }
    function pick() {
      const d = popup(
        '<h3>选择年份</h3><div class="year-grid"></div><button class="finish-picker">取消</button>',
        'year-picker',
      )
      const grid = d.querySelector('.year-grid')
      function options(values, selected, select) {
        grid.replaceChildren()
        for (const value of values) {
          const b = document.createElement('button')
          b.textContent = value
          b.classList.toggle('active', value === selected)
          b.onclick = () => select(value)
          grid.append(b)
        }
      }
      options(
        Array.from(
          { length: currentYear - first + 1 },
          (_, i) => currentYear - i,
        ),
        y,
        (yr) => {
          if (mode >= 3) {
            d.close()
            change({ mode: 3, key: dateKey(yr, 0, 1) })
            return
          }
          d.querySelector('h3').textContent = yr + ' 年 · 选择月份'
          d.scrollTop = 0
          options(
            Array.from(
              { length: yr === currentYear ? +now.slice(5, 7) : 12 },
              (_, i) => i + 1,
            ),
            yr === y ? month : 0,
            (m) => {
              d.close()
              change({ mode: 2, key: dateKey(yr, m - 1, 1) })
            },
          )
        },
      )
      d.querySelector('.finish-picker').onclick = () => d.close()
      d.onclick = (e) => {
        if (e.target === d) {
          const r = d.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            d.close()
        }
      }
    }
    const tab = (n, label) =>
      btn(label, () => change({ mode: n }), n === mode ? 'active' : '').replace(
        '<button',
        '<button aria-pressed="' + (n === mode) + '"',
      )
    const direction = (n) =>
      btn(
        n < 0 ? '‹' : '›',
        () => change({ mode, key: at(n) > now ? now : at(n) }),
        'g-step',
      ).replace(
        '<button',
        '<button aria-label="' +
          (n < 0 ? '上一时段' : '下一时段') +
          '" ' +
          ((n > 0 && end > now) ||
          (n < 0 && (mode === 4 ? y - 4 <= first : start <= first + '-01-01'))
            ? 'disabled'
            : ''),
      )
    let plot = ''
    if (mode === 0) {
      plot = rows
        .map(({ item, record, text }) =>
          btn(
            item.name + ' · ' + text,
            () => {
              if (!record) return bookDialog(item)
              if (item.type === '学习') openNote(record)
              else recordForm(item, record)
            },
            'g-event',
          ),
        )
        .join('')
    } else {
      const buckets = new Map()
      if (mode >= 3)
        for (const [d] of active) {
          const key = d.slice(0, mode === 3 ? 7 : 4)
          buckets.set(key, (buckets.get(key) || 0) + 1)
        }
      const peak = Math.max(1, ...buckets.values())
      const size =
        mode === 1
          ? 7
          : mode === 2
            ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000)
            : mode === 3
              ? 12
              : 5
      if (mode === 2)
        plot =
          Array.from('一二三四五六日', (l) => '<small>' + l + '</small>').join(
            '',
          ) + '<span></span>'.repeat((new Date(start).getUTCDay() + 6) % 7)
      for (let i = 0; i < size; i++) {
        const date =
          mode < 3
            ? dateKey(
                +start.slice(0, 4),
                +start.slice(5, 7) - 1,
                +start.slice(8) + i,
              )
            : mode === 3
              ? dateKey(y, i, 1)
              : dateKey(y - 4 + i, 0, 1)
        if (mode === 4 && +date.slice(0, 4) < first) continue
        const value =
          mode < 3
            ? days.get(date)?.types.size || 0
            : buckets.get(date.slice(0, mode === 3 ? 7 : 4)) || 0
        const height = value ? (100 * value) / (mode === 1 ? 3 : peak) : 0
        const tick =
          mode === 1
            ? '一二三四五六日'[i]
            : mode === 4
              ? date.slice(0, 4)
              : i + 1
        plot += btn(
          String(tick),
          () => change({ mode: mode < 3 ? 0 : mode - 1, key: date }, true),
          'g-cell' +
            (date === now && mode < 3 ? ' current' : '') +
            (date === flashDay && mode < 3 ? ' flash' : ''),
        )
          .replace(
            '<button',
            '<button ' +
              (date > now ? 'disabled ' : '') +
              'data-count="' +
              value +
              '" aria-label="' +
              date +
              ' · ' +
              value +
              (mode < 3 ? ' 类' : ' 天') +
              '" style="--rise:' +
              height +
              '%"',
          )
          .replace(
            '>' + tick + '</button>',
            '>' +
              (mode === 2 ? '' : '<span><i></i></span>') +
              tick +
              '</button>',
          )
      }
    }
    const stats = mode === 0 ? days.get(start)?.types.size || 0 : active.length
    const feedback = !stats
      ? '留下一条记录，点亮这一天。'
      : mode === 0
        ? '这一天的积累'
        : mode === 1
          ? '这一周，你有 ' + stats + ' 天为自己留了时间。'
          : mode === 2
            ? '这个月，留下了 ' + stats + ' 天的成长记录。'
            : '有记录的日子，都汇在这里。'
    return (
      '<article class="g-trace"><div class="g-trace-title"><b>成长足迹</b>' +
      tab(4, '历年') +
      '</div>' +
      '<div class="g-tabs">' +
      ['日', '周', '月', '年'].map((l, i) => tab(i, l)).join('') +
      '</div>' +
      '<div class="g-range">' +
      direction(-1) +
      btn(label, pick, 'g-period') +
      direction(1) +
      '</div>' +
      '<div class="g-measure"><strong>' +
      stats +
      '</strong>' +
      (mode ? ' 天有记录' : ' 类活动') +
      api.jumpNow(() => change({ mode })) +
      (trail.length
        ? btn('返回上级', () => {
            const last = trail.pop(),
              rest = trail
            change(last)
            trail = rest
          })
        : '') +
      '</div>' +
      '<div class="g-plot plot-' +
      mode +
      '">' +
      plot +
      '</div><p>' +
      feedback +
      '</p><div class="g-results">' +
      totals.map((t) => '<span>' + t + '</span>').join('') +
      '</div>' +
      (mode === 3 ? annual(y, rows) : '') +
      '</article>'
    )
  }
  function view() {
    if (v.legacyGrowth())
      return (
        '<article><h3>成长升级</h3><p>' +
        esc(api.error || '请先备份旧成长记录') +
        '</p>' +
        btn('备份并重试', api.retry) +
        '</article>'
      )

    if (scene.archive) return archiveView()
    const x = find(scene.id)
    if (!x)
      return (
        '<div class="g-home">' +
        kinds.map(section).join('') +
        trace() +
        '</div>'
      )
    if (scene.note) {
      const r = logs(x.id).find((r) => r.id === scene.note)
      if (r) return noteView(x, r)
    }
    if (x.type === '读书') return bookNotes(x)
    return (
      '<div class="g-page">' +
      heading(
        x.type,
        btn('编辑', () => projectForm(x)),
      ) +
      '<div class="g-banner ' +
      palette(x) +
      '">' +
      (x.cover ? photo(x.cover) : '') +
      '<h1>' +
      esc(x.name) +
      '</h1><p>' +
      esc(x.intro || '') +
      '</p></div>' +
      projectActions(x) +
      (x.type === '技能' ? skillContents(x) : library(x)) +
      '</div>'
    )
  }
  function open(x) {
    const node = main.querySelector('[data-card="' + CSS.escape(x.id) + '"]')
    if (x.type === '读书') bookDialog(x, node)
    else jump({ id: x.id }, node)
  }
  function add() {
    if (scene.archive || scene.annual || scene.note) return
    const x = find(scene.id)
    if (x?.type === '读书') return recordForm(x)
    if (x) return x.type === '技能' ? recordForm(x) : libraryAdd(x)
    choose(
      '添加项目',
      kinds.map((type) => [type, () => projectForm({ type })]),
    )
  }
  function popup(content, cls = '') {
    const d = document.createElement('dialog')
    d.className = 'g-dialog ' + cls
    d.innerHTML = content
    document.body.append(d)
    d.addEventListener('close', () => d.remove(), { once: true })
    d.showModal()
    hydrate(d)
    return d
  }
  function choose(title, choices) {
    const d = popup(
      '<h3>' +
        esc(title) +
        '</h3>' +
        choices
          .map(([label]) => '<button>' + esc(label) + '</button>')
          .join(''),
      'g-choose',
    )
    d.querySelectorAll('button').forEach(
      (b, i) =>
        (b.onclick = () => {
          d.close()
          Promise.resolve().then(choices[i][1]).catch(showError)
        }),
    )
  }
  const rank = (x) => (x.percent === 100 ? 2 : x.percent > 0 ? 0 : 1)
  function bookFace(x) {
    return (
      '<b>' +
      esc(x.name) +
      '</b><small>' +
      esc(x.author || '') +
      '</small><div class="g-meter"><i style="width:' +
      Number(x.percent || 0) +
      '%"></i></div><span>' +
      (x.percent === 100 ? '已读' : x.percent ? x.percent + '%' : '想读') +
      '</span>'
    )
  }
  function bookMotion(d, rect, reverse = false) {
    if (
      !rect?.width ||
      !rect.height ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const end = d.getBoundingClientRect()
    if (!end.width || !end.height) return
    const paper = d.querySelector('.book-paper'),
      form = d.querySelector('form')
    const options = {
      duration: reverse ? 155 : 205,
      easing: 'cubic-bezier(.2,.72,.24,1)',
      direction: reverse ? 'reverse' : 'normal',
      fill: 'both',
    }
    const motion = paper.animate(
      [
        {
          transform:
            'translate(' +
            (rect.left - end.left) +
            'px,' +
            (rect.top - end.top) +
            'px) scale(' +
            rect.width / end.width +
            ',' +
            rect.height / end.height +
            ')',
        },
        { transform: 'none' },
      ],
      options,
    )
    const content = form.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.32 }, { opacity: 1 }],
      options,
    )
    motion.finished.then(
      () => {
        if (!reverse && motion.playbackRate > 0) {
          motion.cancel()
          content.cancel()
        }
      },
      () => {},
    )
    return {
      get playState() {
        return motion.playState
      },
      reverse() {
        motion.reverse()
        content.reverse()
      },
      get finished() {
        return motion.finished
      },
    }
  }
  function bookDialog(x, node, origin, offset = 0, returning = false) {
    const rect = node?.getBoundingClientRect()
    const latest = x.id && logs(x.id)[0]
    const start = x.percent || 0
    const d = editor(
      x.id ? '读书' : '添加书籍',
      field('name', '书名', x.name, 'area', 'rows="1" required') +
        field('author', '作者', x.author, 'area', 'rows="1"') +
        '<div class="g-progress">阅读进度<output>' +
        start +
        '%</output></div>' +
        '<input name="percent" aria-label="阅读进度" type="range" min="0" max="100" step="1" value="' +
        start +
        '">' +
        '<div class="g-pair">' +
        field(
          'page',
          '读到（页）',
          x.page ?? '',
          'number',
          'min="0" step="1"',
        ) +
        field('pages', '总页数', x.pages || '', 'number', 'min="1" step="1"') +
        '</div>' +
        '<div class="g-more"><div class="g-stars">评分<input type="hidden" name="rating" value="' +
        (x.rating || 0) +
        '">' +
        [1, 2, 3, 4, 5]
          .map(
            (n) =>
              '<button type="button" aria-label="' +
              n +
              ' 星" data-rating="' +
              n +
              '">' +
              icon('M12 2l3 6.3 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z') +
              '</button>',
          )
          .join('') +
        '</div>' +
        field(
          'finished',
          '读完日期',
          x.finished || today(),
          'date',
          'max="' + today() + '"',
        ) +
        (x.id
          ? '<button type="button" class="g-notes" aria-label="书摘、心得与阅读历史">书摘、心得与阅读历史</button>' +
            (latest
              ? '<div class="g-excerpt">' +
                esc(latest.text || '图片笔记') +
                '</div>'
              : '<button type="button" class="g-first">写第一条笔记</button>') +
            '<button type="button" class="g-plan">' +
            scheduleText(x) +
            '</button>'
          : '') +
        colors(x) +
        '</div>',
      async (y) => {
        if (!y.name.trim()) throw Error('请填写书名')
        const percent = +y.percent,
          pages = +y.pages || null,
          page = y.page === '' ? null : +y.page
        if (page != null && pages && page > pages)
          throw Error('当前页数超过总页数')
        const finished = percent === 100 ? y.finished || today() : ''
        const history = [...(x.history || [])]
        if (
          (!x.id && (percent || page)) ||
          (x.id && (start !== percent || (x.page ?? null) !== page))
        )
          history.push({ date: today(), percent, page })
        await write(
          {
            ...x,
            kind: 'growth',
            type: '读书',
            name: y.name.trim(),
            author: y.author.trim(),
            color: y.color,
            percent,
            page,
            pages,
            finished,
            rating: +y.rating,
            history,
          },
          x.id,
        )
      },
      'g-book-dialog',
    )
    const f = d.querySelector('form'),
      el = f.elements,
      output = d.querySelector('output')
    const stars = [...f.querySelectorAll('[data-rating]')]
    function rate(n) {
      el.rating.value = n
      stars.forEach((b, i) => b.setAttribute('aria-pressed', String(i < n)))
    }
    stars.forEach(
      (b, i) =>
        (b.onclick = () => rate(+el.rating.value === i + 1 ? 0 : i + 1)),
    )
    rate(+el.rating.value)
    if (x.id)
      f.querySelector('.g-plan').onclick = async (e) => {
        const b = e.currentTarget
        b.disabled = true
        try {
          await toggleSchedule(x, b.textContent === '取消安排')
          b.textContent = scheduleText(x)
        } catch (err) {
          showError(err)
        } finally {
          b.disabled = false
        }
      }
    if (origin)
      d.addEventListener(
        'close',
        () => {
          if (!d.intoNotes) {
            go(origin.external)
            scrollTo(0, origin.scroll)
          }
        },
        { once: true },
      )
    const fit = (area) => {
      area.style.height = 'auto'
      area.style.height = area.scrollHeight + 2 + 'px'
    }
    const areas = [...f.querySelectorAll('textarea')]
    const heights = areas.map((area) => area.scrollHeight + 2)
    for (const [i, area] of areas.entries()) {
      area.style.height = heights[i] + 'px'
      area.oninput = () => fit(area)
    }
    function update() {
      const percent = +el.percent.value
      output.value = percent + '%'
      el.percent.style.setProperty('--pct', percent + '%')
      el.finished.closest('label').hidden = percent !== 100
    }
    el.percent.oninput = () => {
      el.page.value = +el.pages.value
        ? Math.round((+el.pages.value * +el.percent.value) / 100)
        : ''
      update()
    }
    el.page.oninput = el.pages.oninput = () => {
      const total = +el.pages.value,
        current = +el.page.value
      if (total && el.page.value !== '')
        el.percent.value =
          current === total
            ? 100
            : Math.min(99, Math.max(0, Math.round((current * 100) / total)))
      else if (total)
        el.page.value = Math.round((+el.percent.value * total) / 100)
      update()
    }
    update()
    d.insertAdjacentHTML(
      'afterbegin',
      '<div aria-hidden="true" class="book-paper"></div>',
    )
    if (offset) f.scrollTop = offset
    const entrance = returning ? null : bookMotion(d, rect)
    d.dismiss = () => {
      if (d.dataset.closing) return
      d.dataset.closing = 'true'
      const target = main.querySelector(
        (period.readOpen ? '.g-wall ' : '') +
          '[data-card="' +
          CSS.escape(x.id || '') +
          '"]',
      )
      if (entrance?.playState === 'running') {
        entrance.reverse()
        entrance.finished.then(
          () => d.close(),
          () => d.close(),
        )
        return
      }
      const m = bookMotion(d, target?.getBoundingClientRect() || rect, true)
      if (m)
        m.finished.then(
          () => d.close(),
          () => d.close(),
        )
      else d.close()
    }
    if (x.id)
      d.querySelectorAll('.g-notes,.g-first').forEach(
        (button) =>
          (button.onclick = () => {
            const offset = f.scrollTop
            const proceed = () => {
              d.intoNotes = true
              if (d.open) d.close()
              jump({ id: x.id })
              Object.assign(stack.at(-1), { book: x.id, origin, offset })
              if (button.matches('.g-first')) recordForm(find(x.id))
            }
            if (d.changed()) {
              if (!confirm('先保存修改再查看笔记？')) return
              d.onSaved = proceed
              f.requestSubmit()
            } else proceed()
          }),
      )
    return d
  }
  function bookNotes(x) {
    return (
      '<div class="g-page">' +
      heading('读书笔记', btn('书籍详情', back)) +
      '<div class="g-banner ' +
      palette(x) +
      '"><h1>' +
      esc(x.name) +
      '</h1><p>' +
      esc(x.author) +
      ' · ' +
      x.percent +
      '%</p></div>' +
      '<div class="g-actions">' +
      btn('写笔记', () => recordForm(x), 'primary') +
      extraActions(x) +
      '</div>' +
      '<details class="g-history"><summary>阅读历史</summary>' +
      ([...(x.history || [])]
        .reverse()
        .map(
          (h) =>
            '<p>' +
            esc(h.date) +
            ' · ' +
            h.percent +
            '%' +
            (h.page != null ? ' · ' + h.page + ' 页' : '') +
            '</p>',
        )
        .join('') || '暂无记录') +
      '</details>' +
      logRows(x) +
      '</div>'
    )
  }
  function chart(months, key) {
    const max = Math.max(1, ...months.map((m) => m[key]))
    const points = months.map((m, i) => [
      14 + 26 * i,
      104 - (m[key] / max) * 80,
      m[key],
    ])
    return (
      '<svg class="g-chart" viewBox="0 0 314 132" role="img" aria-label="' +
      months.map((m, i) => i + 1 + '月 ' + m[key]).join('，') +
      '"><path d="M2 104H312M2 64H312M2 24H312" stroke="currentColor" opacity=".12"/>' +
      (key === 'pages'
        ? '<polyline points="' +
          points.map(([x, y]) => x + ',' + y).join(' ') +
          '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>'
        : '') +
      points
        .map(
          ([x, y, n], i) =>
            (key === 'pages'
              ? '<circle cx="' + x + '" cy="' + y + '" r="3"/>'
              : '<rect x="' +
                (x - 7) +
                '" y="' +
                y +
                '" width="14" height="' +
                (104 - y) +
                '" rx="4"/>') +
            '<text x="' +
            x +
            '" y="124">' +
            (i + 1) +
            '</text>' +
            (n
              ? '<text x="' + x + '" y="' + (y - 8) + '">' + n + '</text>'
              : ''),
        )
        .join('') +
      '</svg>'
    )
  }
  function annual(year, rows) {
    function breakdown(type) {
      const totals = new Map()
      for (const { item } of rows) {
        if (item.type !== type) continue
        const project = type === '学习' ? ancestors(item)[0] : item
        totals.set(project.id, {
          name: project.name,
          n: (totals.get(project.id)?.n || 0) + 1,
        })
      }
      const values = [...totals.values()].sort((a, b) => b.n - a.n)
      const total = values.reduce((s, x) => s + x.n, 0)
      return (
        '<details><summary>' +
        type +
        '<small>' +
        total +
        (type === '技能' ? ' 次实践' : ' 个知识点') +
        '</small></summary>' +
        (values
          .map(
            (x) =>
              '<div class="annual-item"><span>' +
              esc(x.name) +
              '</span><b>' +
              x.n +
              '</b><i style="width:' +
              (100 * x.n) / total +
              '%"></i></div>',
          )
          .join('') || '<p>这一年还没有记录</p>') +
        '</details>'
      )
    }
    const data = yearStats(
      projects().filter((x) => x.type === '读书'),
      list('growth-log'),
      year,
    )
    return (
      '<div class="g-annual"><h3>' +
      year +
      ' 年度总结</h3>' +
      breakdown('技能') +
      '<details class="annual-read"><summary>读书<small>读完 ' +
      data.finished.length +
      ' 本</small></summary><h4>年度阅读总结</h4>' +
      '<article class="g-stats"><b>读完 ' +
      data.finished.length +
      ' 本</b><p>书摘 ' +
      data.quotes +
      ' 条 · 心得 ' +
      data.thoughts +
      ' 条</p>' +
      chart(data.months, 'books') +
      '</article>' +
      '<article><b>阅读页数</b><p>' +
      (data.measured ? data.total + ' 页' : '暂无页数记录') +
      '</p>' +
      (data.measured ? chart(data.months, 'pages') : '') +
      '</article>' +
      (data.top
        ? '<article>年度最高评分 · ' +
          data.top.rating +
          ' 星<h3>' +
          esc(data.top.name) +
          '</h3></article>'
        : '') +
      '<div class="g-wall">' +
      data.finished
        .map((b) =>
          btn(
            '',
            () =>
              bookDialog(
                b,
                main.querySelector(
                  '.g-wall [data-card="' + CSS.escape(b.id) + '"]',
                ),
              ),
            'g-tile g-book ' + palette(b),
          )
            .replace('<button', '<button data-card="' + esc(b.id) + '"')
            .replace('</button>', bookFace(b) + '</button>'),
        )
        .join('') +
      '</div></details>' +
      breakdown('学习') +
      '</div>'
    )
  }

  function field(name, title, value = '', type = 'text', attrs = '') {
    return (
      '<label>' +
      title +
      (type === 'area'
        ? '<textarea name="' +
          name +
          '" ' +
          attrs +
          '>' +
          esc(value) +
          '</textarea>'
        : '<input name="' +
          name +
          '" type="' +
          type +
          '" value="' +
          esc(value) +
          '" ' +
          attrs +
          '>') +
      '</label>'
    )
  }
  function colors(x) {
    return (
      '<div class="g-colors">' +
      themes
        .map(
          (tone, i) =>
            '<label class="' +
            tone +
            '"><input type="radio" name="color" value="' +
            tone +
            '" aria-label="' +
            ['松绿', '雾蓝', '灰紫', '杏粉', '燕麦', '湖绿'][i] +
            '" ' +
            (tone ===
            (x.color ||
              palette(x.name ? x : { name: String(projects().length) }))
              ? 'checked'
              : '') +
            '><i></i></label>',
        )
        .join('') +
      '</div>'
    )
  }
  function editor(title, content, commit, cls = '') {
    const d = popup(
      '<form><h2 tabindex="-1" autofocus>' +
        esc(title) +
        '</h2>' +
        content +
        '<p role="alert"></p><div class="g-buttons"><button type="button" class="g-cancel">取消</button><button class="primary" type="submit">保存</button></div></form>',
      cls,
    )
    const f = d.querySelector('form'),
      save = f.querySelector('[type=submit]')
    const value = () =>
      JSON.stringify(
        [...new FormData(f)].filter(([, v]) => typeof v === 'string'),
      )
    const original = value()
    d.changed = () => d.dataset.dirty || original !== value()
    const exit = () => {
      if (save.disabled) return
      if (d.dataset.dirty || original !== value()) {
        if (confirm('是否保存设置？')) return f.requestSubmit()
      }
      d.dismiss()
    }
    d.dismiss = () => d.close()
    d.oncancel = (e) => {
      e.preventDefault()
      exit()
    }
    d.onclick = (e) => {
      if (e.target !== d) return
      const r = d.getBoundingClientRect()
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        exit()
    }
    d.querySelector('.g-cancel').onclick = () => {
      if (!save.disabled) d.dismiss()
    }
    f.onsubmit = async (e) => {
      e.preventDefault()
      if (save.disabled) return
      save.disabled = true
      const data = Object.fromEntries(new FormData(f))
      f.inert = true
      try {
        await commit(data, d)
        if (d.onSaved) {
          d.close()
          d.onSaved()
        } else d.dismiss()
      } catch (err) {
        d.querySelector('[role=alert]').textContent =
          err.message || '保存失败，请检查空间'
      } finally {
        save.disabled = false
        f.inert = false
      }
    }
    return d
  }
  async function write(data, id) {
    id = id || v.uid()
    if (data.kind === 'growth-log') flashDay = data.date
    if (data.history?.length > (v.rows[id]?.data.history?.length || 0))
      flashDay = today()
    const before = v.rows[id]
    v.put(data, id)
    const rev = v.rows[id]
    try {
      await persist()
    } catch (error) {
      if (v.rows[id] === rev) {
        if (before) v.rows[id] = before
        else delete v.rows[id]
      }
      throw error
    }
    return id
  }
  const picker = (single = false) =>
    '<div class="g-photos"></div><label class="g-file">' +
    (single ? '选择封面图片' : '＋ 添加图片') +
    '<input type=file accept="image/jpeg,image/png,image/webp,image/gif" ' +
    (single ? '' : 'multiple') +
    '></label>'
  function attachments(d, initial = [], single = false) {
    const photos = initial.map((pic) => ({ ...pic })),
      root = d.querySelector('.g-photos'),
      input = d.querySelector('input[type=file]')
    const urls = []
    d.addEventListener('close', () =>
      urls.forEach((url) => URL.revokeObjectURL(url)),
    )
    function render() {
      root.innerHTML = photos
        .map(
          (pic, i) =>
            '<div class="g-photo-row">' +
            (pic.url ? '<img src="' + pic.url + '">' : photo(pic)) +
            (single
              ? ''
              : '<textarea rows="2" aria-label="第 ' +
                (i + 1) +
                ' 张批注" placeholder="添加批注">' +
                esc(pic.caption) +
                '</textarea><button type="button" class="g-grip" aria-label="长按拖动排序">⠿</button>') +
            '<button type="button" class="g-drop" aria-label="移除图片">×</button></div>',
        )
        .join('')
      hydrate(root)
      Array.from(root.children).forEach((row, i) => {
        const caption = row.querySelector('textarea')
        if (caption)
          caption.oninput = () => {
            photos[i].caption = caption.value
            d.dataset.dirty = 'yes'
          }
        row.querySelector('.g-drop').onclick = async () => {
          if (await api.confirmAction('移除此图片和批注？','','移除')) {
            photos.splice(i, 1)
            d.dataset.dirty = 'yes'
            render()
          }
        }
        const handle = row.querySelector('.g-grip')
        if (!handle) return
        function move(index) {
          if (index < 0 || index >= photos.length || index === i) return
          photos.splice(index, 0, photos.splice(i, 1)[0])
          d.dataset.dirty = 'yes'
          render()
        }
        handle.onkeydown = (e) => {
          if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault()
            move(i + (e.key === 'ArrowUp' ? -1 : 1))
          }
        }
        handle.onpointerdown = (e) => {
          handle.setPointerCapture(e.pointerId)
          let dragging = false,
            target = i
          const timer = setTimeout(() => {
            dragging = true
            row.classList.add('g-drag')
          }, 320)
          handle.onpointermove = (ev) => {
            if (!dragging) return
            const rect = d.getBoundingClientRect()
            if (ev.clientY < rect.top + 55) d.scrollTop -= 18
            if (ev.clientY > rect.bottom - 55) d.scrollTop += 18
            const hit = document
              .elementFromPoint(ev.clientX, ev.clientY)
              ?.closest('.g-photo-row')
            if (hit && root.contains(hit)) {
              target = Array.from(root.children).indexOf(hit)
              for (const el of root.children)
                el.classList.toggle('g-destination', el === hit)
            }
          }
          handle.onpointerup = handle.onpointercancel = (ev) => {
            clearTimeout(timer)
            handle.onpointermove = null
            if (dragging) {
              if (ev.type === 'pointerup') move(target)
              render()
            }
          }
        }
      })
    }
    input.onchange = () => {
      if (!input.files.length) return
      if (single) photos.length = 0
      for (const file of input.files) {
        const url = URL.createObjectURL(file)
        urls.push(url)
        photos.push({ file, url, caption: '' })
      }
      d.dataset.dirty = 'yes'
      input.value = ''
      render()
    }
    render()
    return async () => {
      const out = []
      for (const pic of photos) {
        if (pic.file) {
          pic.saved ??= await v.importPhoto(pic.file)
          out.push({ ...pic.saved, caption: pic.caption })
        } else out.push(pic)
      }
      return out
    }
  }
  function projectForm(x) {
    if (x.type === '读书') return bookDialog(x)
    const label = x.type === '技能' ? '技能' : '分类'
    if (!x.id && x.parent && ancestors(find(x.parent)).length >= 5)
      throw Error('最多五层分类')
    const d = editor(
      (x.id ? '编辑' : '添加') + label,
      field('name', label + '名称', x.name, 'text', 'required') +
        field('intro', '简介', x.intro, 'area') +
        colors(x) +
        '<div class="g-patterns">' +
        patterns
          .map(
            (label, i) =>
              '<label><input type="radio" name="pattern" value="' +
              i +
              '" aria-label="' +
              label +
              '" ' +
              (i ===
              (x.pattern ??
                (x.id
                  ? 0
                  : projects().filter((z) => z.type === x.type).length % 5))
                ? 'checked'
                : '') +
              '>' +
              artwork(i) +
              '</label>',
          )
          .join('') +
        '</div>' +
        picker(true) +
        (x.id
          ? '<button type="button" class="g-archive">' +
            (x.archived ? '恢复项目' : '归档项目') +
            '</button>'
          : ''),
      async (y) => {
        if (!y.name.trim()) throw Error('请填写名称')
        await write(
          {
            ...x,
            kind: 'growth',
            name: y.name.trim(),
            intro: y.intro,
            pattern: +y.pattern,
            color: y.color,
            cover: (await files())[0] || null,
          },
          x.id,
        )
      },
    )
    if (x.id)
      d.querySelector('.g-archive').onclick = async () => {
        const children = projects().filter(
          (z) => z.id !== x.id && ancestors(z).some((a) => a.id === x.id),
        ).length
        if (
          !confirm(
            (d.changed() ? '放弃未保存的修改？' : '') +
              (x.archived
                ? '恢复此项目？'
                : '归档此项目' +
                  (children ? '及 ' + children + ' 个子分类' : '') +
                  '？历史和待办保留，可在归档中恢复。'),
          )
        )
          return
        try {
          await write({ ...x, archived: !x.archived }, x.id)
          d.close()
          back()
        } catch (e) {
          showError(e)
        }
      }
    const files = attachments(d, x.cover ? [x.cover] : [], true)
  }
  function recordForm(x, r = {}) {
    const book = x.type === '读书',
      note = x.type === '学习'
    const d = editor(
      note
        ? r.id
          ? '编辑知识点'
          : '添加知识点'
        : book
          ? '阅读笔记'
          : '技能记录',
      (note ? field('name', '知识点标题', r.name, 'text', 'required') : '') +
        (book
          ? '<label>类别<select name="category">' +
            ['书摘', '心得']
              .map(
                (label) =>
                  '<option ' +
                  (r.category === label ? 'selected' : '') +
                  '>' +
                  label +
                  '</option>',
              )
              .join('') +
            '</select></label>'
          : '') +
        field('date', '日期', r.date || today(), 'date', 'required') +
        field(
          'text',
          note ? '文字补充' : book ? '内容' : '实践、问题或心得',
          r.text,
          'area',
          'rows="3"',
        ) +
        picker(),
      async (y) => {
        const photos = await files()
        if (!photos.length && !y.text.trim()) throw Error('请添加文字或图片')
        if (note && !y.name.trim()) throw Error('请填写标题')
        await write(
          {
            ...r,
            ...y,
            kind: 'growth-log',
            name: y.name?.trim() || y.category || x.name,
            at: r.at || Date.now(),
            project: x.id,
            photos,
          },
          r.id,
        )
      },
    )
    const files = attachments(d, r.photos)
  }
  function projectActions(x) {
    return (
      '<div class="g-actions">' +
      btn(
        x.type === '技能' ? '写记录' : '添加资料',
        () => (x.type === '技能' ? recordForm(x) : libraryAdd(x)),
        'primary',
      ) +
      extraActions(x) +
      '</div>'
    )
  }
  function linked(x, day = today()) {
    return list('task').find((t) => t.growthId === x.id && t.date === day)
  }
  let scheduling = false
  function scheduleText(x) {
    return linked(x) ? '取消安排' : '安排到今天'
  }
  async function toggleSchedule(x, expected) {
    if (scheduling) return
    const day = today(),
      task = linked(x, day)
    if (Boolean(task) !== expected) {
      paint()
      return
    }
    scheduling = true
    const control = main.querySelector('.g-schedule')
    if (control) {
      control.disabled = true
      control.textContent = task ? '安排到今天' : '取消安排'
    }
    try {
      const base = 'growth-day-' + x.id + '-' + day
      const fresh = {
        kind: 'task',
        growthId: x.id,
        group: '成长',
        name: x.name,
        date: day,
        repeat: '单次',
        priority: '普通',
        finished: [],
      }
      if (task) {
        const existing = v.rows[task.id].data
        const modified = Object.keys({ ...fresh, ...existing }).some(
          (k) =>
            k !== 'id' &&
            JSON.stringify(existing[k]) !== JSON.stringify(fresh[k]),
        )
        if (
          modified &&
          !await api.confirmAction('取消今天的安排？','这条待办已完成或改动过，将移入回收站。','取消安排')
        )
          return
        await write(
          { ...existing, deleted: Date.now(), unscheduled: true },
          task.id,
        )
      } else {
        const old = v.rows[base]?.data
        if (old?.unscheduled && old.date === day && old.growthId === x.id) {
          const { deleted, unscheduled, ...rest } = old
          await write(rest, base)
        } else await write(fresh, old ? v.uid() : base)
      }
    } finally {
      scheduling = false
      if (control?.isConnected) {
        control.disabled = false
        control.textContent = scheduleText(x)
      }
    }
  }
  function extraActions(x) {
    const expected = Boolean(linked(x))
    return (
      btn(scheduleText(x), () => toggleSchedule(x, expected), 'g-schedule') +
      btn('写小记', () => api.journal(x), 'g-journal').replace(
        '<button',
        '<button aria-label="写小记"',
      )
    )
  }
  function archiveView() {
    const items = projects().filter(
      (x) => x.type === scene.archive && x.archived,
    )
    return (
      '<div class="g-page">' +
      heading(scene.archive + '归档') +
      (items
        .map(
          (x) =>
            '<article class="g-arch"><b>' +
            esc(x.name) +
            '</b>' +
            btn('恢复', () => write({ ...x, archived: false }, x.id)) +
            '</article>',
        )
        .join('') || '<p class="g-hint">还没有归档项目</p>') +
      '</div>'
    )
  }
  function fromTask(x, source) {
    const scroll = scrollY
    stack.length = 0
    scene = {}
    go(5)
    if (x.type === '读书') {
      bookDialog(x, null, { external: source, scroll })
    } else {
      stack.push({ external: source, scroll })
      scene = { id: x.id }
      paint()
    }
  }
  async function recover() {
    const records = await v.previousGrowth()
    if (!records?.length) return alert('没有可恢复的旧成长记录')
    if (
      !confirm(
        '从升级前备份找回 ' +
          records.length +
          ' 条旧项目与记录？仅添加到成长，不覆盖当前内容。',
      )
    )
      return
    const additions = []
    for (const old of records) {
      const id = 'legacy-growth-' + old.id
      if (v.rows[id]) continue
      if (old.kind === 'learn') {
        const type =
          old.type === '阅读' ? '读书' : old.type === '技能' ? '技能' : '学习'
        const entries = records.filter(
          (r) => r.kind === 'study' && r.project === old.id,
        )
        const page = Math.max(0, ...entries.map((r) => Number(r.page) || 0))
        additions.push([
          id,
          {
            kind: 'growth',
            type,
            name: old.name || '旧项目',
            intro: [old.material, old.stage].filter(Boolean).join('\n'),
            pages: +old.pages || null,
            page,
            percent:
              old.book === '已读'
                ? 100
                : old.pages
                  ? Math.min(100, Math.round((100 * page) / +old.pages))
                  : 0,
            legacy: old,
          },
        ])
      } else
        additions.push([
          id,
          {
            kind: 'growth-log',
            project: 'legacy-growth-' + old.project,
            name: old.name || '历史记录',
            date: old.date || today(),
            text: old.text || '',
            photos: [],
            legacy: old,
          },
        ])
    }
    for (const [id, data] of additions) v.put(data, id)
    try {
      await persist()
    } catch (err) {
      for (const [id] of additions) delete v.rows[id]
      throw err
    }
    alert('已找回 ' + additions.length + ' 条记录')
  }
  function logRows(x) {
    return logs(x.id)
      .map((r) =>
        editable(
          r,
          () => (x.type === '学习' ? openNote(r) : recordForm(x, r)),
          '<article class="g-log"><small>' +
            esc(r.date) +
            (r.category ? ' · ' + esc(r.category) : '') +
            '</small>' +
            (x.type === '学习' ? '<h3>' + esc(r.name) + '</h3>' : '') +
            '<p>' +
            esc(r.text) +
            '</p>' +
            (r.photos?.length
              ? btn(
                  r.photos.length + ' 张图片',
                  () => viewer(r),
                  'g-gallery',
                ).replace(
                  '</button>',
                  r.photos
                    .slice(0, 3)
                    .map((pic) => photo(pic))
                    .join('') + '</button>',
                )
              : '') +
            '</article>',
        ),
      )
      .join('')
  }
  function skillContents(x) {
    return logRows(x) || '<p class="g-hint">在这里留下第一次实践记录</p>'
  }

  function ancestors(x) {
    const path = []
    while (x && path.length < 5) {
      path.unshift(x)
      x = find(x.parent)
    }
    return path
  }
  function libraryAdd(x) {
    const choices = [['添加知识点', () => recordForm(x)]]
    if (ancestors(x).length < 5)
      choices.push([
        '新建子分类',
        () => projectForm({ type: '学习', parent: x.id }),
      ])
    choose(x.name, choices)
  }
  function library(x) {
    const path = ancestors(x),
      items = projects().filter((z) => z.parent === x.id && !z.archived)
    return (
      (path.length > 1
        ? '<div class="g-path">' +
          path
            .map((z) =>
              btn(z.name, () => {
                if (z.id !== x.id) jump({ id: z.id })
              }),
            )
            .join('<span> / </span>') +
          '</div>'
        : '') +
      (items.length ? rail(items, x.id) : '') +
      '<h3 class="g-log-title">知识点 · ' +
      logs(x.id).length +
      '</h3>' +
      (logRows(x) || '<p class="g-hint">添加平板笔记或写下知识点</p>')
    )
  }
  function openNote(r) {
    jump(
      { note: r.id, id: r.project },
      main.querySelector('[data-remove="' + CSS.escape(r.id) + '"]'),
    )
  }
  const readingGrid = new Set()
  function noteView(x, r) {
    const grid=readingGrid.has(r.id)
    const photos=r.photos||[]
    const toggle=()=>{
      const root=main.querySelector('.g-inline-pages')
      const anchor=[...root.children].find(el=>el.getBoundingClientRect().bottom>100)
      const index=Number(anchor?.dataset.page||0)
      if(grid)readingGrid.delete(r.id)
      else readingGrid.add(r.id)
      paint()
      requestAnimationFrame(()=>main.querySelector('.g-inline-pages [data-page="'+index+'"]')?.scrollIntoView({block:'nearest'}))
    }
    const pages=photos.map((pic,i)=>{
      const action=()=>{
        if(grid){
          readingGrid.delete(r.id)
          paint()
          requestAnimationFrame(()=>main.querySelector('.g-inline-pages [data-page="'+i+'"]')?.scrollIntoView({block:'start'}))
        }else viewer(r,i)
      }
      const img=grid?photo(pic):photo(pic).replace('data-thumb=', 'style="aspect-ratio:'+Number(pic.width||1)+'/'+Number(pic.height||1)+'" data-original="'+esc(JSON.stringify(pic))+'" data-thumb=')
      return btn('',action,'g-sheet').replace('<button','<button data-page="'+i+'"').replace('</button>',img+'<small>'+esc(grid?i+1:pic.caption)+'</small></button>')
    }).join('')
    return '<div class="g-page g-note">'+heading('知识点',btn('编辑',()=>recordForm(x,r)))+
      '<small>'+esc(x.name+' · '+r.date)+'</small><h1>'+esc(r.name)+'</h1><p>'+esc(r.text)+'</p>'+
      (photos.length?'<div class="g-reading-head"><b>浏览笔记 · '+photos.length+' 页</b>'+btn(grid?'连续阅读':'缩略图',toggle,'g-reading-toggle')+'</div><div class="g-inline-pages '+(grid?'grid':'')+'">'+pages+'</div>':'')+'</div>'
  }
  function viewer(record, start) {
    const pics = record.photos,
      key = 'growth-position-' + record.id
    let index = Math.max(
      0,
      Math.min(pics.length - 1, start ?? Number(localStorage[key] || 0)),
    )
    const d = popup(
      '<div class="gv-bar"><button aria-label="返回">‹</button><button aria-label="缩略图">' +
        icon('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z') +
        '</button></div><div class="gv-body"></div><output></output>',
      'gv',
    )
    const root = d.querySelector('.gv-body'),
      buttons = d.querySelectorAll('button'),
      counter = d.querySelector('output')
    let mode = 'pages',
      generation = 0,
      tapTimer,
      observer
    const urls = new Map()
    function update(i) {
      index = i
      counter.value = i + 1 + ' / ' + pics.length
      localStorage[key] = String(i)
    }
    function unload(img) {
      const url = urls.get(img)
      if (url) URL.revokeObjectURL(url)
      urls.delete(img)
      img.removeAttribute('src')
    }
    function reset(next) {
      generation++
      mode = next
      clearTimeout(tapTimer)
      observer?.disconnect()
      for (const img of urls.keys()) unload(img)
      root.onpointerdown =
        root.onpointerup =
        root.onpointermove =
        root.onpointercancel =
          null
      root.replaceChildren()
      root.className = 'gv-body ' + next
      d.classList.remove('bare')
      buttons[1].setAttribute(
        'aria-label',
        next === 'grid' ? '连续阅读' : '缩略图',
      )
    }
    async function load(img, i, preview = false) {
      const token = generation
      try {
        const blob = await v.photoBlob(pics[i], preview)
        if (
          token !== generation ||
          !img.isConnected ||
          img.dataset.want === 'no' ||
          urls.has(img)
        )
          return
        const url = URL.createObjectURL(blob)
        urls.set(img, url)
        img.src = url
      } catch {
        img.alt = '图片加载失败'
      }
    }
    function pages(grid = false) {
      reset(grid ? 'grid' : 'pages')
      root.innerHTML = pics
        .map(
          (pic, i) =>
            '<button aria-label="第 ' +
            (i + 1) +
            ' 页"><img data-index="' +
            i +
            '" style="aspect-ratio:' +
            Number(pic.width) +
            '/' +
            Number(pic.height) +
            '"><small>' +
            esc(grid ? i + 1 : pic.caption) +
            '</small></button>',
        )
        .join('')
      observer = new IntersectionObserver(
        (entries) => {
          for (const event of entries) {
            const img = event.target
            img.dataset.want = event.isIntersecting ? 'yes' : 'no'
            if (event.isIntersecting) load(img, +img.dataset.index, grid)
            else unload(img)
          }
        },
        { root, rootMargin: '85% 0px' },
      )
      const nodes = Array.from(root.children)
      nodes.forEach((node, i) => {
        observer.observe(node.firstElementChild)
        node.onclick = () => {
          update(i)
          if (grid) pages()
          else zoom()
        }
      })
      root.scrollTop = nodes[index].offsetTop - root.offsetTop
      update(index)
      root.onscroll = () => {
        if (grid || mode !== 'pages') return
        const line =
          root.getBoundingClientRect().top +
          Math.min(root.clientHeight * 0.3, 170)
        const i = nodes.findIndex(
          (n) => n.getBoundingClientRect().bottom > line,
        )
        if (i >= 0 && i !== index) update(i)
      }
    }
    function zoom() {
      reset('zoom')
      root.onscroll = null
      root.innerHTML =
        '<img draggable="false" alt="原图"><p>' +
        esc(pics[index].caption) +
        '</p>'
      const img = root.firstElementChild
      load(img, index)
      let scale = 1,
        x = 0,
        y = 0,
        last = 0,
        startX,
        startY,
        dragged = false,
        multi = false
      const points = new Map()
      function apply() {
        const factor = Math.min(
          root.clientWidth / pics[index].width,
          root.clientHeight / pics[index].height,
        )
        const bound = (value, max) => Math.max(-max, Math.min(max, value))
        x = bound(
          x,
          Math.max(
            0,
            (pics[index].width * factor * scale - root.clientWidth) / 2,
          ),
        )
        y = bound(
          y,
          Math.max(
            0,
            (pics[index].height * factor * scale - root.clientHeight) / 2,
          ),
        )
        img.style.transform =
          'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'
      }
      function resize(s, cx, cy) {
        const ratio = Math.min(8, Math.max(1, s)) / scale
        x = x * ratio + (cx - root.clientWidth / 2) * (1 - ratio)
        y = y * ratio + (cy - root.clientHeight / 2) * (1 - ratio)
        scale *= ratio
        apply()
      }
      function distance() {
        const [a, b] = points.values()
        return Math.max(
          1,
          Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        )
      }
      root.onpointerdown = (e) => {
        root.setPointerCapture(e.pointerId)
        points.set(e.pointerId, e)
        if (points.size === 1) {
          startX = e.clientX
          startY = e.clientY
          dragged = multi = false
        } else {
          multi = true
          clearTimeout(tapTimer)
        }
      }
      root.onpointermove = (e) => {
        const old = points.get(e.pointerId)
        if (!old) return
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 7)
          dragged = true
        const dist = points.size === 2 ? Math.max(1, distance()) : 1
        points.set(e.pointerId, e)
        if (points.size === 2) {
          const [a, b] = points.values()
          resize(
            (scale * distance()) / dist,
            (a.clientX + b.clientX) / 2,
            (a.clientY + b.clientY) / 2,
          )
        } else if (scale > 1) {
          x += e.clientX - old.clientX
          y += e.clientY - old.clientY
          apply()
        }
      }
      root.onpointercancel = (e) => points.delete(e.pointerId)
      root.onpointerup = (e) => {
        if (!points.delete(e.pointerId) || points.size || multi) return
        const dx = e.clientX - startX,
          dy = e.clientY - startY
        if (
          scale <= 1.001 &&
          Math.abs(dx) > 45 &&
          Math.abs(dx) > Math.abs(dy)
        ) {
          const next = index + (dx < 0 ? 1 : -1)
          if (next >= 0 && next < pics.length) {
            update(next)
            zoom()
          }
          return
        }
        if (dragged) return
        const now = performance.now()
        if (last && now - last < 300) {
          last = 0
          clearTimeout(tapTimer)
          resize(scale > 1 ? 1 : 2.5, e.clientX, e.clientY)
        } else {
          last = now
          tapTimer = setTimeout(() => d.classList.toggle('bare'), 300)
        }
      }
    }
    function close() {
      if (mode === 'pages') d.close()
      else pages()
    }
    buttons[0].onclick = close
    buttons[1].onclick = () => pages(mode !== 'grid')
    d.oncancel = (e) => {
      e.preventDefault()
      close()
    }
    d.onclose = () => reset('closed')
    pages()
  }

  return { view, before, after, back, add, fromTask, recover }
}
