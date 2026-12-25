export const basicParts = ['住宿', '交通', '餐饮', '娱乐', '购物', '其他']
export const categories = {
  支出: [
    '餐饮',
    '交通',
    '住宿',
    '娱乐',
    '购物',
    '日用',
    '居住',
    '学习',
    '医疗',
    '人情',
    '其他',
  ],
  收入: ['工资', '奖金', '兼职', '理财', '礼金', '其他'],
}
export function statusOf(plan, day) {
  if (plan.archived) return '已归档'
  if (plan.end && day > plan.end) return '已结束'
  return plan.date > day ? '未开始' : '进行中'
}
export function planOf(tx, projects) {
  if (tx.projectId) return projects.find((p) => p.id === tx.projectId)
  if (!tx.project) return
  const matches = projects.filter((p) => p.name === tx.project)
  if (matches.length === 1) return matches[0]
}
export function partLimits(plan) {
  const parts = new Map(basicParts.map((name) => [name, 0]))
  for (const line of (plan.parts || '').split('\n')) {
    const match = line.trim().match(/^(.+?)\s+([0-9.]+)$/)
    if (match) parts.set(match[1], Number(match[2]) || 0)
  }
  for (const part of plan.limits || []) parts.set(part.name, part.limit)
  return parts
}
export const newest = (a, b) =>
  b.date.localeCompare(a.date) ||
  (b.time || '').localeCompare(a.time || '') ||
  (b.created || 0) - (a.created || 0)
export const validAmount = (n) =>
  Number.isSafeInteger(Math.round(Number(n) * 100)) &&
  Number(n) > 0 &&
  /^\d+(?:\.\d{1,2})?$/.test(String(n))
