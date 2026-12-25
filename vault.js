const enc = new TextEncoder(),
  dec = new TextDecoder()
const random = (n) => crypto.getRandomValues(new Uint8Array(n))
const b64 = (a) => {
  let s = ''
  for (let i = 0; i < a.length; i += 8192)
    s += String.fromCharCode(...a.subarray(i, i + 8192))
  return btoa(s)
}
const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0))
export const uid = () => crypto.randomUUID()
export async function key(pass, salt) {
  const base = await crypto.subtle.importKey(
    'raw',
    enc.encode(pass),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 600000,
      hash: 'SHA-256',
    },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function seal(k, data) {
  const iv = random(12)
  return {
    v: 1,
    iv: b64(iv),
    body: b64(
      new Uint8Array(
        await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          k,
          enc.encode(JSON.stringify(data)),
        ),
      ),
    ),
  }
}
export async function openBox(k, box) {
  if (box.v !== 1) throw Error('版本不兼容')
  return JSON.parse(
    dec.decode(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: bytes(box.iv) },
        k,
        bytes(box.body),
      ),
    ),
  )
}
export function merge(a, b) {
  if (a['growth-reset-v16'] || b['growth-reset-v16']) {
    const clean = (records) =>
      Object.fromEntries(
        Object.entries(records).filter(([, r]) => !obsolete(r.data)),
      )
    a = clean(a)
    b = clean(b)
  }
  const left = a[fitnessResetId],
    right = b[fitnessResetId]
  if (left || right) {
    const marker = !left
      ? right
      : !right
        ? left
        : right.history.includes(left.rev)
          ? right
          : left.history.includes(right.rev)
            ? left
            : left.rev > right.rev
              ? left
              : right
    const current = (records) =>
      Object.fromEntries(
        Object.entries(records).filter(
          ([id, r]) =>
            id !== fitnessResetId &&
            (!fitnessKinds.has(r.data.kind) ||
              r.data.generation === marker.rev),
        ),
      )
    a = { ...current(a), [fitnessResetId]: marker }
    b = current(b)
  }
  const out = { ...a }
  for (const [id, r] of Object.entries(b)) {
    const l = out[id]
    if (!l || r.history.includes(l.rev)) out[id] = r
    else if (l.rev !== r.rev && !l.history.includes(r.rev)) {
      const [win, other] = [l, r].sort((x, y) => x.rev.localeCompare(y.rev))
      out[id] = win
      if (
        !out['conflict-' + other.rev] &&
        JSON.stringify(l.data) !== JSON.stringify(r.data)
      )
        out['conflict-' + other.rev] ??= { ...other, conflict: id }
    }
  }
  return out
}
const keys = new Map()
function group(data) {
  if (data.kind === 'note') return 6
  if (
    ['cycle', 'account', 'project', 'budget', 'tx', 'ledger-category'].includes(
      data.kind,
    )
  )
    return 4
}
async function packageRows(records, config, encrypt = seal) {
  for (const r of Object.values(records)) {
    const i = group(r.data),
      lock = config['lock' + i]
    if (!i || !lock) continue
    const k = keys.get(lock.salt)
    if (!k) throw Error('请先解锁受保护模块')
    r.data = { kind: 'sealed', module: i, lock, box: await encrypt(k, r.data) }
  }
  return records
}
async function reveal(records) {
  for (const r of Object.values(records)) {
    if (r.data.kind !== 'sealed') continue
    const { lock, box, module: i } = r.data
    prefs['lock' + i] ??= lock
    if (keys.has(lock.salt)) r.data = await openBox(keys.get(lock.salt), box)
  }
  return records
}
export async function moduleKey(i, pass, configure = false) {
  const name = 'lock' + i
  if (configure && !pass) {
    delete prefs[name]
    return
  }
  const salt = configure ? uid() : prefs[name].salt,
    k = await key(pass, salt)
  if (configure) prefs[name] = { salt, ...(await seal(k, true)) }
  else await openBox(k, prefs[name])
  keys.set(salt, k)
  await reveal(rows)
}
let db,
  master,
  queue = Promise.resolve(),
  busy = false
export let rows = {},
  prefs = {}
function store(id, value) {
  return new Promise((ok, no) => {
    const t = db.transaction(
      'vault',
      value === undefined ? 'readonly' : 'readwrite',
    )
    const s = t.objectStore('vault'),
      r = value === undefined ? s.get(id) : s.put(value, id)
    t.oncomplete = () => ok(r.result)
    t.onabort = () => no(t.error || Error('本机存储操作中断，请重试'))
  })
}
export async function init() {
  db = await new Promise((ok, no) => {
    const r = indexedDB.open('shiri', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('vault')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
  return !!(await store('main'))
}

import { baselineDate, effectiveRule } from './fitness.js'
const baselineId = 'week-version-' + baselineDate
function addLegacyBaseline(records) {
  const active = Object.entries(records).filter(
    ([, r]) => !r.conflict && !r.data.deleted,
  )
  const week = active
    .filter(
      ([, r]) =>
        r.data.kind === 'week' && /^[一二三四五六日]$/.test(r.data.day),
    )
    .map(([id, r]) => ({ ...r.data, id }))
  if (!week.length && !active.some(([, r]) => r.data.kind === 'training-cycle'))
    return false
  let changed = false
  if (!records[baselineId]) {
    records[baselineId] = {
      rev: uid(),
      history: [],
      data: {
        kind: 'week-version',
        date: baselineDate,
        week,
        generation: records[fitnessResetId]?.rev,
      },
    }
    changed = true
  }
  const versions = Object.values(records)
    .filter(
      (r) => !r.conflict && !r.data.deleted && r.data.kind === 'week-version',
    )
    .map((r) => r.data)
  for (const [id, r] of active) {
    if (
      r.data.kind !== 'training-cycle' ||
      r.data.mode !== '周循环' ||
      Array.isArray(r.data.week)
    )
      continue
    const version = effectiveRule(versions, r.data.date)
    records[id] = {
      ...r,
      rev: uid(),
      history: [...r.history, r.rev],
      data: { ...r.data, week: version?.week || week },
    }
    changed = true
  }
  return changed
}
async function upgradeSchedule(k, data, old) {
  if (!addLegacyBaseline(data.rows)) return
  const box = { ...(await seal(k, data)), device: true, nativeKey: !!old.nativeKey, at: Date.now() }
  // Preserve the exact encrypted input and publish its successor atomically.
  await new Promise((resolve, reject) => {
    const tx = db.transaction('vault', 'readwrite'),
      s = tx.objectStore('vault')
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error || Error('训练计划升级中断，请重新打开'))
    const r = s.get('main')
    r.onsuccess = () => {
      if (r.result?.body !== old.body) {
        tx.abort()
        return
      }
      const backup = s.get('beforeScheduleUpgrade')
      backup.onsuccess = () => {
        try {
          if (!backup.result) s.put(old, 'beforeScheduleUpgrade')
          s.put(box, 'main')
        } catch (error) {
          try {
            tx.abort()
          } catch {
            /* Already aborted by storage. */
          }
          reject(error)
        }
      }
    }
  })
}
export async function openDevice(pass) {
  let old = await store('main')
  let k, data
  const native = window.Native?.vaultSecret
  let nativeKey, binding
  if (native) {
    const secret = window.Native.vaultSecret()
    if (!secret) throw Error('本机安全密钥不可用')
    nativeKey = await crypto.subtle.importKey('raw', bytes(secret), 'AES-GCM', false, ['encrypt','decrypt'])
    binding = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(secret))))
    const prior = await store('deviceBinding25')
    if (prior && prior !== binding) throw Error('此数据属于另一台设备，请使用主动备份恢复')
  }
  if (old?.device) {
    k = old.nativeKey ? nativeKey : await store('deviceKey')
    if (!k) throw Error('本机密钥不可用，请保留数据并检查备份')
    data = await openBox(k, old)
  } else {
    if (old && pass === undefined) return false
    data = old
      ? await openBox(await key(pass, old.salt), old)
      : { rows: {}, prefs: { recovery: b64(random(32)) } }
    k = nativeKey || await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    )
    const box = { device: true, nativeKey: !!nativeKey, at: Date.now(), ...(await seal(k, data)) }
    if (JSON.stringify(await openBox(k, box)) !== JSON.stringify(data))
      throw Error('迁移校验失败')
    // Check the prior revision and commit the device key and ciphertext together.
    await new Promise((resolve, reject) => {
      const tx = db.transaction('vault', 'readwrite'),
        s = tx.objectStore('vault')
      tx.oncomplete = resolve
      tx.onabort = () =>
        reject(tx.error || Error('数据已变更或写入中断，请重试'))
      const r = s.get('main')
      r.onsuccess = () => {
        if (r.result?.body !== old?.body) {
          tx.abort()
          return
        }
        try {
          if (!nativeKey) s.add(k, 'deviceKey')
          if (binding) s.put(binding, 'deviceBinding25')
          s.put(box, 'main')
        } catch {
          tx.abort()
        }
      }
    })
    old = box
  }
  if (nativeKey && !old.nativeKey) {
    // Read and verify every local ciphertext before swapping keys in one transaction.
    // Portable backups have their own salt and remain independent of this key.
    const originals = await new Promise((resolve, reject) => {
      const tx = db.transaction('vault', 'readonly')
      const entries = []
      const cursor = tx.objectStore('vault').openCursor()
      cursor.onsuccess = () => {
        const item = cursor.result
        if (item) { entries.push([item.key, item.value]); item.continue() }
      }
      tx.oncomplete = () => resolve(entries)
      tx.onabort = () => reject(tx.error)
    })
    const replacements = []
    for (const [id, box] of originals) {
      if (String(id).startsWith('photo:')) {
        const photoId = id.slice(6)
        const replacement = await mediaCrypt(nativeKey, photoId, await readMedia(k, photoId, box))
        await readMedia(nativeKey, photoId, replacement)
        replacements.push([id, replacement])
      } else if (box?.v === 1 && box.body && !box.salt) {
        const payload = await openBox(k, box)
        const replacement = { ...box, ...(await seal(nativeKey, payload)), nativeKey: true }
        await openBox(nativeKey, replacement)
        replacements.push([id, replacement])
      }
    }
    await new Promise((resolve, reject) => {
      const tx = db.transaction('vault','readwrite')
      const collection = tx.objectStore('vault')
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error || Error('安全升级中断，原数据已保留'))
      const prior = collection.get('main')
      prior.onsuccess = () => {
        if (prior.result?.body !== old.body) { tx.abort(); return }
        for (const [id, box] of replacements) collection.put(box, id)
        collection.put(binding, 'deviceBinding25')
        collection.delete('deviceKey')
      }
    })
    old = replacements.find(([id]) => id === 'main')[1]
    k = nativeKey
  }
  await upgradeSchedule(k, data, old)
  if (binding) await store('deviceBinding25', binding)
  master = { k, nativeKey: !!old.nativeKey }
  rows = data.rows
  prefs = data.prefs
  return true
}
export function put(data, id = uid()) {
  const old = rows[id]
  if (rows[fitnessResetId] && fitnessKinds.has(data.kind))
    data = { ...data, generation: rows[fitnessResetId].rev }
  rows[id] = { data, rev: uid(), history: old ? [...old.history, old.rev] : [] }
  return id
}
// The check queue keeps one write in flight and at most one mergeable
// check snapshot behind it. Each click has already changed rows in memory.
let pendingChecks = null
const queuedSnapshots = new Set()
function checkSnapshot() {
  return {
    // packageRows seals private data by replacing each wrapper's data field.
    rows: Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, { ...r }])),
    prefs: structuredClone(prefs),
  }
}
function afterCheckPaint() {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      resolve()
    }
    const onVisibility = () => { if (document.hidden) finish() }
    const timer = setTimeout(finish, 42)
    document.addEventListener('visibilitychange', onVisibility)
    if (document.hidden) finish()
    else requestAnimationFrame(() => setTimeout(finish, 0))
  })
}
export function saveCheck(id) {
  if (pendingChecks && pendingChecks.source === rows) {
    // Only the record touched by this click changed. Avoid enumerating the
    // whole vault and making another encrypted copy for every rapid tap.
    if (id && rows[id]) pendingChecks.snapshot.rows[id] = { ...rows[id] }
    else Object.assign(pendingChecks.snapshot, checkSnapshot())
    return pendingChecks.done
  }
  const batch = { source: rows, snapshot: checkSnapshot() }
  pendingChecks = batch
  batch.done = enqueue(batch.snapshot, afterCheckPaint(), () => {
    if (pendingChecks === batch) pendingChecks = null
  })
  return batch.done
}
export function save() {
  // A regular save is a barrier: subsequent checks must not merge into an
  // earlier snapshot in front of this write.
  pendingChecks = null
  return enqueue(structuredClone({ rows, prefs }))
}
export function rollbackCheck(id, failed, previous) {
  // A newer tap supersedes the failed write. Never roll it back.
  if (rows[id] !== failed) return false
  if (previous) rows[id] = previous
  else delete rows[id]
  // A different record might have been checked while this write was running.
  // Keep its queued copy consistent with the rollback of this record.
  for (const snapshot of queuedSnapshots) {
    if (snapshot.rows[id]?.rev !== failed.rev) continue
    if (previous) snapshot.rows[id] = { ...previous }
    else delete snapshot.rows[id]
  }
  return true
}
// Large snapshots contain inline journal photos. Serialize and encrypt
// them in a dedicated worker so the touch thread can render while saving.
let checkWorker, checkWorkerReady = false, checkWorkerUnavailable = false
function largeCheckSnapshot(snapshot) {
  const records = Object.values(snapshot.rows)
  if (records.length > 400) return true
  let size = 0
  for (const {data} of records) {
    size += (data.body?.length || 0) + (data.box?.body?.length || 0)
    for (const img of Array.isArray(data.images) ? data.images : []) size += typeof img === 'string' ? img.length : 0
    if (size > 1024 * 1024) return true
  }
  return false
}
function sealInCheckWorker(key, data) {
  if (checkWorkerUnavailable || typeof Worker !== 'function') return seal(key, data)
  try {
    if (!checkWorker) {
      checkWorkerReady = false
      checkWorker = new Worker(new URL('./vault-seal-worker.js', import.meta.url), {type:'module'})
    }
  } catch {
    checkWorkerUnavailable = true
    return seal(key, data)
  }
  const worker = checkWorker
  return new Promise((resolve, reject) => {
    let timer
    const cleanup = () => {
      clearTimeout(timer)
      worker.onmessage = worker.onerror = worker.onmessageerror = null
    }
    const fallback = () => {
      cleanup()
      worker.terminate()
      checkWorker = null
      checkWorkerReady = false
      checkWorkerUnavailable = true
      seal(key, data).then(resolve, reject)
    }
    worker.onmessage = ({data: result}) => {
      if (result.ready) {
        checkWorkerReady = true
        clearTimeout(timer)
        timer = setTimeout(fallback, 20000)
        return
      }
      cleanup()
      if (result.ok) resolve(result.box)
      else reject(Error(result.error || '加密保存失败'))
    }
    worker.onerror = e => {e.preventDefault(); fallback()}
    worker.onmessageerror = fallback
    timer = setTimeout(fallback, checkWorkerReady ? 20000 : 2500)
    try {
      worker.postMessage({key, data})
    } catch {
      fallback()
    }
  })
}
function enqueue(snapshot, afterPaint, beforeWrite) {
  queuedSnapshots.add(snapshot)
  queue = queue
    .catch(() => {})
    .then(async () => {
      if (afterPaint) await afterPaint
      beforeWrite?.()
      queuedSnapshots.delete(snapshot)
      const encrypt = beforeWrite && largeCheckSnapshot(snapshot) ? sealInCheckWorker : seal
      await packageRows(snapshot.rows, snapshot.prefs, encrypt)
      const box = {
        at: Date.now(),
        ...(await encrypt(master.k, snapshot)),
        device: true,
        nativeKey: master?.nativeKey || false,
      }
      await store('main', box)
      // Once main is committed, a failed optional daily copy cannot turn
      // a successfully saved check into a false "failed" state.
      if (Object.keys(snapshot.rows).length &&
          (!localStorage.snapshot || Date.now() - Number(localStorage.snapshot) > 86400000)) {
        try {
          await store('auto' + (Math.floor(Date.now() / 86400000) % 7), box)
          localStorage.snapshot = Date.now()
        } catch (error) {
          console.warn('Daily backup failed', error)
        }
      }
    })
  return queue
}
export async function backup(secret = prefs.recovery) {
  const salt = uid(),
    k = await key(secret, salt),
    records = await packageRows(structuredClone(rows), prefs)
  return {
    media: await packMedia(records, k),
    ...(await seal(k, {
      rows: records,
      prefs: {
        recovery: prefs.recovery,
        lock4: prefs.lock4,
        lock6: prefs.lock6,
      },
      time: Date.now(),
    })),
    salt,
  }
}
export async function snapshotWeeks(box, secret) {
  const snapshot = await openBox(
    box.device ? master.k : await key(secret, box.salt),
    box,
  )
  return Object.values(snapshot.rows)
    .filter((r) => !r.conflict && !r.data.deleted && r.data.kind === 'week')
    .map((r) => r.data)
}
export async function restore(box, secret) {
  const k = box.device ? master.k : await key(secret, box.salt)
  const data = await openBox(k, box)
  await unpackMedia(data.rows || {}, box, k)
  if (
    !data.rows ||
    !data.prefs?.recovery ||
    Object.values(data.rows).some(
      (r) =>
        !r.data ||
        !r.rev ||
        !Array.isArray(r.history) ||
        (r.data.kind === 'note' && !Array.isArray(r.data.images)),
    )
  )
    throw Error('无效备份')
  if (busy) throw Error('同步中，请稍后再试')
  await queue
  await store('beforeRestore', await store('main'))
  const prev = { rows, prefs }
  try {
    addLegacyBaseline(data.rows)
    rows = data.rows
    prefs = { ...data.prefs }
    keys.clear()
    await save()
  } catch (e) {
    rows = prev.rows
    prefs = prev.prefs
    throw e
  }
}
export async function localCopy(name) {
  return store(name)
}
export async function sync(manual = true) {
  if (busy || !prefs.url) return
  busy = true
  try {
    const url = new URL(prefs.url)
    if (url.protocol !== 'https:') throw Error('请使用 HTTPS')
    const headers = {
      Authorization:
        'Basic ' + b64(enc.encode(prefs.account + ':' + prefs.token)),
    }
    const request = (opts) =>
      fetch(url, {
        ...opts,
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
      })
    const res = await request({ headers })
    if (res.ok) {
      const tag = res.headers.get('etag')
      if (!tag) throw Error('存储服务未提供 ETag，已停止覆盖')
      headers['If-Match'] = tag
      const box = await res.json(),
        remoteKey = await key(prefs.recovery, box.salt),
        remote = await openBox(remoteKey, box)
      await unpackMedia(remote.rows, box, remoteKey)
      for (const i of [4, 6]) {
        const name = 'lock' + i,
          l = prefs[name],
          r = remote.prefs[name]
        if (l && r && l.salt !== r.salt)
          throw Error('两端独立锁不同，请先恢复同一份备份')
        if (r && !l) prefs[name] = r
        if (prefs[name] && !keys.has(prefs[name].salt)) {
          const combined = [
            ...Object.values(rows),
            ...Object.values(remote.rows),
          ]
          if (combined.some((x) => group(x.data) === i))
            throw Error('同步前请先解锁隐私模块')
        }
      }
      const incoming = await reveal(remote.rows)
      const combined = merge(rows, incoming)
      const unchanged =
        Object.keys(combined).length === Object.keys(incoming).length &&
        Object.keys(combined).every(
          (id) => combined[id].rev === incoming[id]?.rev,
        ) &&
        [4, 6].every(
          (i) => prefs['lock' + i]?.salt === remote.prefs['lock' + i]?.salt,
        )
      addLegacyBaseline(combined)
      rows = combined
      if (!manual && unchanged) {
        prefs.lastSync = Date.now()
        await save()
        return
      }
      await save()
    } else if (res.status === 404) headers['If-None-Match'] = '*'
    else throw Error('读取失败 ' + res.status)
    const result = await request({
      method: 'PUT',
      headers,
      body: JSON.stringify(await backup()),
    })
    if (!result.ok)
      throw Error(
        result.status === 507
          ? '容量不足，已保留本地记录'
          : '待重试 ' + result.status,
      )
    prefs.lastSync = Date.now()
    await save()
  } finally {
    busy = false
  }
}

const fitnessResetId = 'fitness-reset-generation'
const fitnessKinds = new Set([
  'week',
  'week-version',
  'routine',
  'training-combo',
  'training-cycle',
  'session',
  'training-actual',
  'training-target',
])
function fitnessEntries() {
  return Object.entries(rows).filter(([, r]) => fitnessKinds.has(r.data.kind))
}
export function fitnessSummary() {
  const labels = {
    week: '周模板',
    'week-version': '周模板版本',
    routine: '部位模板',
    'training-combo': '组合模板',
    'training-cycle': '周期规则',
    session: '单日记录',
    'training-actual': '已保留的打卡',
    'training-target': '动作目标',
  }
  const totals = new Map()
  for (const [, r] of fitnessEntries()) {
    const label = labels[r.data.kind]
    totals.set(label, (totals.get(label) || 0) + 1)
  }
  return [...totals].map(([name, count]) => name + ' ' + count).join('、')
}
export const fitnessCount = () => fitnessEntries().length
export async function modifyFitness(restore) {
  if (busy) throw Error('同步进行中，请稍后重试')
  busy = true
  try {
    await queue
    const previous = Object.fromEntries(fitnessEntries()),
      next = { ...rows }
    const box = restore
      ? await store('fitnessSnapshot')
      : await seal(master.k, previous)
    if (!box) throw Error('尚无健身快照')
    const saved = await openBox(master.k, box)
    if (!restore && JSON.stringify(saved) !== JSON.stringify(previous))
      throw Error('快照校验失败')
    const last = rows[fitnessResetId],
      generation = uid()
    next[fitnessResetId] = {
      rev: generation,
      history: last ? [...last.history, last.rev] : [],
      data: { kind: 'fitness-reset' },
    }
    for (const [id, r] of Object.entries(previous))
      next[id] = {
        rev: uid(),
        history: [...r.history, r.rev],
        data: { kind: 'purged' },
      }
    if (restore)
      for (const [id, r] of Object.entries(saved)) {
        const current = next[id]
        next[id] = {
          ...r,
          data: { ...r.data, generation },
          rev: uid(),
          history: [
            ...new Set([
              ...r.history,
              r.rev,
              ...(current?.history || []),
              ...(current ? [current.rev] : []),
            ]),
          ],
        }
      }
    const payload = {
      rows: await packageRows(structuredClone(next), prefs),
      prefs,
    }
    const main = {
      device: true,
        nativeKey: master?.nativeKey || false,
      at: Date.now(),
      ...(await seal(master.k, payload)),
    }
    await new Promise((ok, no) => {
      const tx = db.transaction('vault', 'readwrite'),
        s = tx.objectStore('vault')
      tx.oncomplete = ok
      tx.onabort = () => no(tx.error || Error('写入中断'))
      if (!restore) s.put(box, 'fitnessSnapshot')
      s.put(main, 'main')
    })
    rows = next
  } finally {
    busy = false
  }
}

// Growth originals are immutable and content-addressed. Device snapshots only
// need references. Portable backups carry individually authenticated copies.
async function digest(data) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
}
async function mediaCrypt(k, id, buffer) {
  const iv = random(12)
  const body = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(id) },
    k,
    buffer,
  )
  return { iv, body }
}
async function readMedia(k, id, box) {
  if (!box) throw Error('图片缺失，操作已停止')
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: box.iv, additionalData: enc.encode(id) },
    k,
    box.body,
  )
  if ((await digest(data)) !== id) throw Error('图片校验失败')
  return data
}
async function stash(buffer) {
  const id = await digest(buffer)
  await store('photo:' + id, await mediaCrypt(master.k, id, buffer))
  return id
}
export async function importPhoto(file) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type))
    throw Error('请选择 JPG、PNG、WebP 或 GIF 图片')
  const img = await createImageBitmap(file)
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 480 / Math.max(img.width, img.height))
  const width = img.width,
    height = img.height
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  try {
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  } finally {
    img.close()
  }
  const thumb = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.85),
  )
  if (!thumb) throw Error('无法生成预览')
  return {
    id: await stash(await file.arrayBuffer()),
    thumb: await stash(await thumb.arrayBuffer()),
    type: file.type,
    previewType: thumb.type,
    width,
    height,
    caption: '',
  }
}
export async function photoBlob(pic, preview = false) {
  const id = preview ? pic.thumb : pic.id
  return new Blob([await readMedia(master.k, id, await store('photo:' + id))], {
    type: preview ? pic.previewType : pic.type,
  })
}
function mediaIds(records) {
  const ids = new Set()
  for (const { data } of Object.values(records)) {
    if (!['growth', 'growth-log'].includes(data.kind)) continue
    for (const pic of [data.cover, ...(data.photos || [])].filter(Boolean)) {
      ids.add(pic.id)
      ids.add(pic.thumb)
    }
  }
  return ids
}
async function packMedia(records, k) {
  const media = {}
  for (const id of mediaIds(records)) {
    const buffer = await readMedia(master.k, id, await store('photo:' + id))
    const { iv, body } = await mediaCrypt(k, id, buffer)
    media[id] = { iv: b64(iv), body: b64(new Uint8Array(body)) }
  }
  return media
}
async function unpackMedia(records, box, k) {
  for (const id of mediaIds(records)) {
    if (box.device) {
      await readMedia(master.k, id, await store('photo:' + id))
      continue
    }
    const item = box.media?.[id]
    if (!item) throw Error('缺少原图或缩略图，未替换记录')
    await stash(
      await readMedia(k, id, { iv: bytes(item.iv), body: bytes(item.body) }),
    )
  }
}
const obsolete = (d) => d.kind === 'learn' || d.kind === 'study'
export const legacyGrowth = () =>
  Object.values(rows).some((r) => obsolete(r.data))
export async function resetGrowth() {
  if (!legacyGrowth()) return
  if (busy) throw Error('请在同步完成后重试')
  if (
    Object.values(rows).some(
      (r) => r.data.kind === 'sealed' && r.data.module === 6,
    )
  )
    throw Error('请先解锁小记，再重试成长升级')
  busy = true
  try {
    await queue
    const before = await store('main')
    const saved = await openBox(master.k, before)
    if (Object.keys(rows).some((id) => saved.rows[id]?.rev !== rows[id].rev))
      throw Error('记录尚未保存')
    const names = new Set(
      Object.values(rows)
        .filter((r) => r.data.kind === 'learn')
        .map((r) => r.data.name),
    )
    const next = { ...rows },
      timers = []
    for (const [id, r] of Object.entries(rows)) {
      if (obsolete(r.data)) {
        delete next[id]
        timers.push('timer' + id)
      } else if (
        r.data.kind === 'note' &&
        r.data.link &&
        names.has(r.data.link) &&
        !r.data.growthId
      ) {
        next[id] = {
          ...r,
          data: { ...r.data, link: '' },
          rev: uid(),
          history: [...r.history, r.rev],
        }
      }
    }
    next['growth-reset-v16'] ??= {
      rev: uid(),
      history: [],
      data: { kind: 'growth-reset' },
    }
    const payload = {
      rows: await packageRows(structuredClone(next), prefs),
      prefs,
    }
    const main = {
      device: true,
        nativeKey: master?.nativeKey || false,
      at: Date.now(),
      ...(await seal(master.k, payload)),
    }
    const backupId = 'growth-before-' + uid()
    await new Promise((ok, no) => {
      const tx = db.transaction('vault', 'readwrite'),
        s = tx.objectStore('vault')
      tx.oncomplete = ok
      tx.onabort = () => no(tx.error || Error('重置中断，原记录保留'))
      s.put(before, backupId)
      s.put(backupId, 'growth-backup-id')
      s.put(main, 'main')
    })
    rows = next
    timers.forEach((id) => localStorage.removeItem(id))
  } finally {
    busy = false
  }
}
export async function previousGrowth() {
  const id = await store('growth-backup-id')
  if (!id) return null
  const box = await store(id)
  const data = await openBox(master.k, box)
  return Object.entries(data.rows)
    .filter(([, r]) => obsolete(r.data) && !r.data.deleted && !r.conflict)
    .map(([id, r]) => ({ ...r.data, id }))
}
