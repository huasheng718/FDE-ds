export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLocalMonthDay(date: Date = new Date()): string {
  return formatLocalDate(date).slice(5);
}

export function addLocalDays(days: number, base: Date = new Date()): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}
