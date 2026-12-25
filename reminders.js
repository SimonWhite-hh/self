export function alerts(day, tasks, opt, salary = false) {
  opt = { ...opt, quiet: opt.quiet?.slice(0, 5), end: opt.end?.slice(0, 5) }
  const events = new Map()
  function add(at, msg) {
    const d = new Date(at)
    d.setSeconds(0, 0)
    if (!Number.isFinite(+d)) return
    const clock = d.toTimeString().slice(0, 5)
    if (
      opt.quiet &&
      opt.end &&
      (opt.quiet > opt.end
        ? clock >= opt.quiet || clock < opt.end
        : clock >= opt.quiet && clock < opt.end)
    )
      return
    events.set(+d, { at: +d, msg })
  }
  const unfinished = tasks.filter((x) => !x.done)
  for (const t of [opt.morning, opt.evening])
    if (t) add(day + 'T' + t, '今天还有 ' + unfinished.length + ' 件安排')
  if (salary && opt.记账 === '开启') add(day + 'T09:00', '有周期收支待确认')
  for (const x of unfinished) {
    if (opt[x.kind === 'task' ? '待办' : x.group] !== '开启') continue
    const deadline = x.due?.slice(0, 10)
    if (deadline && day > deadline) continue
    const when = x.time
      ? day + 'T' + x.time
      : !deadline || deadline === day || x.repeat === '单次'
        ? x.due
        : undefined
    if (deadline && when > x.due) continue
    if (when)
      add(Date.parse(when) - Number(x.ahead || 0) * 60000, '有一项安排即将开始')
  }
  return [...events.values()].sort((a, b) => a.at - b.at)
}
