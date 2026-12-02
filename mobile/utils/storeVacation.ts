export interface MobileVacationNotice {
  startDate: string;
  endDate: string;
  startFormatted: string;
  endFormatted: string;
  message: string;
}

function formatIsoDatePt(isoDate?: string | null): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function getLisbonTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Lisbon',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getActiveVacationNotice(openingHours: any): MobileVacationNotice | null {
  if (!openingHours) return null;
  try {
    const parsed = typeof openingHours === 'string' ? JSON.parse(openingHours) : openingHours;
    const vacation = parsed?.vacation;
    if (!vacation || !vacation.enabled || !vacation.startDate || !vacation.endDate) return null;

    const todayIso = getLisbonTodayIso();
    if (todayIso < vacation.startDate || todayIso > vacation.endDate) return null;

    const startFormatted = formatIsoDatePt(vacation.startDate);
    const endFormatted = formatIsoDatePt(vacation.endDate);
    const customMsg = String(vacation.message || '').trim();

    return {
      startDate: vacation.startDate,
      endDate: vacation.endDate,
      startFormatted,
      endFormatted,
      message: customMsg || `Em férias de ${startFormatted} a ${endFormatted}. Voltamos em breve!`,
    };
  } catch {
    return null;
  }
}

export function isProductTimeAvailable(availableHours: any): boolean {
  if (!availableHours) return true;
  try {
    const hours = typeof availableHours === 'string' ? JSON.parse(availableHours) : availableHours;
    if (!hours) return true;

    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Lisbon',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekdayPart = parts.find((p) => p.type === 'weekday')?.value || '';
    const currentDay = dayMap[weekdayPart] !== undefined ? dayMap[weekdayPart] : new Date().getDay();
    const hourPart = Number(parts.find((p) => p.type === 'hour')?.value) || 0;
    const minutePart = Number(parts.find((p) => p.type === 'minute')?.value) || 0;
    const currentMinutes = hourPart * 60 + minutePart;

    if (hours.byDay && typeof hours.byDay === 'object') {
      const dayIntervals = hours.byDay[currentDay];
      if (Array.isArray(dayIntervals) && dayIntervals.length > 0) {
        return dayIntervals.some((interval: any) => {
          const [startH, startM] = String(interval.start || '00:00').split(':').map(Number);
          const [endH, endM] = String(interval.end || '23:59').split(':').map(Number);
          return currentMinutes >= startH * 60 + startM && currentMinutes <= endH * 60 + endM;
        });
      }
      const hasAnyDayConfigured = Object.values(hours.byDay).some(
        (arr: any) => Array.isArray(arr) && arr.length > 0
      );
      if (hasAnyDayConfigured) return false;
      return true;
    }

    if (Array.isArray(hours.days)) {
      if (hours.days.length === 0) return true;
      if (!hours.days.includes(currentDay)) return false;
      const [startH, startM] = String(hours.startTime || '00:00').split(':').map(Number);
      const [endH, endM] = String(hours.endTime || '23:59').split(':').map(Number);
      return currentMinutes >= startH * 60 + startM && currentMinutes <= endH * 60 + endM;
    }

    return true;
  } catch {
    return true;
  }
}
