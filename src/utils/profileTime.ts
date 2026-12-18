const profileTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})
export function formatProfileTime(value: string) {
  return profileTimeFormatter.format(new Date(value)).replaceAll('/', '-')
}
