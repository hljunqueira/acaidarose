import { getActiveVacationNotice } from './storeVacation';

export interface OpeningDaySchedule {
  open: string;
  close: string;
  closed?: boolean;
}

export type OpeningHoursMap = Record<string, any> | string | null | undefined;

export interface StoreOpenStatus {
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
  closedToday?: boolean;
}

const WEEKDAY_MAP: Record<string, string> = {
  Sun: 'dom',
  Mon: 'seg',
  Tue: 'ter',
  Wed: 'qua',
  Thu: 'qui',
  Fri: 'sex',
  Sat: 'sab',
};

export function getStoreOpenStatus(openingHours: OpeningHoursMap): StoreOpenStatus | null {
  if (!openingHours) return null;

  let parsedHours: Record<string, any> | null = null;
  if (typeof openingHours === 'string') {
    try {
      parsedHours = JSON.parse(openingHours);
    } catch {
      return null;
    }
  } else if (typeof openingHours === 'object') {
    parsedHours = openingHours;
  }

  if (!parsedHours) return null;

  // Se a loja estiver em período de férias ativo, considera-se fechada
  if (getActiveVacationNotice(parsedHours)) {
    return { isOpen: false, closedToday: true };
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Lisbon',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hourCycle: 'h23',
    });
    const parts = formatter.formatToParts(new Date());
    const weekdayPart = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
    const dayKey = WEEKDAY_MAP[weekdayPart] || 'seg';
    const today = parsedHours[dayKey] as OpeningDaySchedule | undefined;

    if (!today || today.closed) {
      return { isOpen: false, closedToday: true };
    }

    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value);
    const hourPart = Number.isFinite(rawHour) ? rawHour % 24 : 0;
    const rawMinute = Number(parts.find((p) => p.type === 'minute')?.value);
    const minutePart = Number.isFinite(rawMinute) ? rawMinute : 0;
    const currentMinutes = hourPart * 60 + minutePart;

    const [openH, openM] = (today.open || '12:00').split(':').map(Number);
    const [closeH, closeM] = (today.close || '22:00').split(':').map(Number);
    if (
      !Number.isFinite(openH) ||
      !Number.isFinite(openM) ||
      !Number.isFinite(closeH) ||
      !Number.isFinite(closeM)
    ) {
      return null;
    }

    const openMinutes = openH * 60 + openM;
    const closeMinutes = closeH * 60 + closeM;

    const isOpen =
      closeMinutes >= openMinutes
        ? currentMinutes >= openMinutes && currentMinutes <= closeMinutes
        : currentMinutes >= openMinutes || currentMinutes <= closeMinutes;

    return {
      isOpen,
      openTime: today.open,
      closeTime: today.close,
      closedToday: false,
    };
  } catch {
    return null;
  }
}
