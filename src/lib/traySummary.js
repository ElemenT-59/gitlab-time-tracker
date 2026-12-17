import { addDays, formatHours, startOfDay, startOfWeek } from './dateUtils.js'

export function queryDates({ start, end }) {
  // GitLab's Time arguments are instants. Include the whole final local day.
  return {
    startDate: startOfDay(start).toISOString(),
    endDate: new Date(addDays(startOfDay(end), 1).getTime() - 1).toISOString(),
  }
}

function progress(seconds, targetHours) {
  const remaining = targetHours * 3600 - seconds
  const status = remaining <= 0
    ? 'норма выполнена'
    : 'осталось ' + (remaining < 60 ? 'меньше минуты' : formatHours(remaining))
  return `${formatHours(seconds)} (${status})`
}

export function traySummary(nodes, now) {
  const monday = startOfWeek(now)
  const today = startOfDay(now)
  const tomorrow = addDays(today, 1)
  let daySeconds = 0
  let weekSeconds = 0
  for (const node of nodes) {
    const spent = new Date(node.spentAt)
    if (spent >= monday && spent < tomorrow) {
      weekSeconds += node.timeSpent
      if (spent >= today) daySeconds += node.timeSpent
    }
  }
  return {
    status: 'ready',
    dayProgress: progress(daySeconds, 8),
    weekProgress: progress(weekSeconds, 40),
    synced: now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  }
}
