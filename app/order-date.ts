const timeZone = "America/Guayaquil";
const relativeTime = new Intl.RelativeTimeFormat("es-EC", { numeric: "always" });
const dateFormat = new Intl.DateTimeFormat("es-EC", { timeZone, day: "numeric", month: "long", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("es-EC", { timeZone, hour: "numeric", minute: "2-digit", hourCycle: "h23" });
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

function localDay(date: Date) {
  const parts = dayFormat.formatToParts(date);
  const part = (type: string) => Number(parts.find(value => value.type === type)?.value);
  return Date.UTC(part("year"), part("month") - 1, part("day"));
}

function capitalize(value: string) {
  return value.charAt(0).toLocaleUpperCase("es-EC") + value.slice(1);
}

export function formatOrderCreationDate(createdAt: string) {
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
  return dateFormat.format(date) + " a las " + timeFormat.format(date);
}

export function formatOrderCreationTime(createdAt: string, now = Date.now()) {
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return "Fecha no disponible";
  const elapsed = Math.max(0, now - date.getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "Hace unos segundos";
  if (minutes < 60) return capitalize(relativeTime.format(-minutes, "minute"));
  const days = (localDay(new Date(now)) - localDay(date)) / 86400000;
  if (days <= 0) return capitalize(relativeTime.format(-Math.floor(minutes / 60), "hour"));
  if (days === 1) return "Ayer a las " + timeFormat.format(date);
  return formatOrderCreationDate(createdAt);
}
