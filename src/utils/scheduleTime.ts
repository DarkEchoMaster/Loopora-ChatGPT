export function toLocalDateTimeInputValue(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function fromLocalDateTimeInputValue(value: string): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export interface SchedulePreset {
  id: string;
  label: string;
  ms: number;
}

export function getQuickSchedulePresets(nowMs: number = Date.now()): SchedulePreset[] {
  const in15Min = nowMs + 15 * 60 * 1000;
  const in1Hour = nowMs + 60 * 60 * 1000;

  const nowDate = new Date(nowMs);
  const laterToday = new Date(nowMs);
  // Pick 5:00 PM today, or 3 hours ahead (top of the hour) if already past 2:00 PM, capped at 11:00 PM
  const targetLaterHour = Math.min(23, Math.max(17, nowDate.getHours() + 3));
  laterToday.setHours(targetLaterHour, 0, 0, 0);
  if (laterToday.getTime() <= nowMs + 45 * 60 * 1000) {
    laterToday.setTime(nowMs + 3 * 60 * 60 * 1000);
    laterToday.setMinutes(0, 0, 0);
  }
  const isStillToday =
    laterToday.getFullYear() === nowDate.getFullYear() &&
    laterToday.getMonth() === nowDate.getMonth() &&
    laterToday.getDate() === nowDate.getDate();

  const tomorrowMorning = new Date(nowMs);
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(9, 0, 0, 0);

  const nextWeek = new Date(nowMs);
  nextWeek.setDate(nextWeek.getDate() + 7);
  nextWeek.setHours(9, 0, 0, 0);

  return [
    { id: '15m', label: 'In 15 min', ms: in15Min },
    { id: '1h', label: 'In 1 hour', ms: in1Hour },
    {
      id: 'later-today',
      label: isStillToday ? 'Later today' : 'Tomorrow eve',
      ms: laterToday.getTime()
    },
    { id: 'tomorrow-am', label: 'Tomorrow 9 AM', ms: tomorrowMorning.getTime() },
    { id: 'next-week', label: 'Next week', ms: nextWeek.getTime() }
  ];
}

export function formatScheduledDateTime(ms: number): string {
  const d = new Date(ms);
  const datePart = d.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const timePart = d.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  });
  return `${datePart} at ${timePart}`;
}

export function formatScheduleCountdown(ms: number, nowMs: number = Date.now()): string {
  const diff = ms - nowMs;
  if (diff <= 0) return 'Publishing now';
  const totalMinutes = Math.ceil(diff / 60000);
  if (totalMinutes < 1) return 'In less than a minute';
  if (totalMinutes < 60) return `In ${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0 ? `In ${totalHours}h ${remMinutes}m` : `In ${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `In ${days}d ${remHours}h` : `In ${days}d`;
}

export function formatRelativeUpdated(ms: number, nowMs: number = Date.now()): string {
  const diff = Math.max(0, nowMs - ms);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Updated just now';
  if (mins < 60) return `Updated ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Updated ${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Updated ${days}d ago`;
  return `Updated ${new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export function getScheduledDateParts(value: string, fallbackMs: number = Date.now() + 60 * 60 * 1000) {
  const parsed = fromLocalDateTimeInputValue(value);
  const ms = parsed ?? fallbackMs;
  const d = new Date(ms);
  return {
    ms,
    year: d.getFullYear(),
    month: d.getMonth(),
    day: d.getDate(),
    hours24: d.getHours(),
    minutes: d.getMinutes()
  };
}

export function setScheduleYMD(value: string, year: number, monthIndex: number, day: number): string {
  const parts = getScheduledDateParts(value);
  const d = new Date(parts.ms);
  d.setFullYear(year, monthIndex, day);
  return toLocalDateTimeInputValue(d.getTime());
}

export function setScheduleHM(value: string, hours24: number, minutes: number): string {
  const parts = getScheduledDateParts(value);
  const d = new Date(parts.ms);
  d.setHours(hours24, minutes, 0, 0);
  return toLocalDateTimeInputValue(d.getTime());
}

export function shiftScheduleDays(value: string, deltaDays: number): string {
  const parts = getScheduledDateParts(value);
  const d = new Date(parts.ms);
  d.setDate(d.getDate() + deltaDays);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  if (d.getTime() < todayStart.getTime()) {
    const now = new Date();
    d.setFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return toLocalDateTimeInputValue(d.getTime());
}

export function shiftScheduleMinutes(value: string, deltaMinutes: number): string {
  const parts = getScheduledDateParts(value);
  const nextMs = parts.ms + deltaMinutes * 60 * 1000;
  return toLocalDateTimeInputValue(nextMs);
}

export function formatShortScheduleDay(ms: number, nowMs: number = Date.now()): string {
  const target = new Date(ms);
  const today = new Date(nowMs);
  const tomorrow = new Date(nowMs);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (
    target.getFullYear() === today.getFullYear() &&
    target.getMonth() === today.getMonth() &&
    target.getDate() === today.getDate()
  ) {
    return 'Today';
  }
  if (
    target.getFullYear() === tomorrow.getFullYear() &&
    target.getMonth() === tomorrow.getMonth() &&
    target.getDate() === tomorrow.getDate()
  ) {
    return 'Tomorrow';
  }
  return target.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

export function formatShortScheduleTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  });
}

