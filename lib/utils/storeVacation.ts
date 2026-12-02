export interface StoreVacationConfig {
  enabled: boolean
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  message?: string | null
}

export interface ActiveVacationNotice {
  startDate: string
  endDate: string
  startFormatted: string
  endFormatted: string
  message: string
}

export function formatIsoDatePt(isoDate?: string | null): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || ''
  const [y, m, d] = isoDate.split('-')
  return `${d}/${m}/${y}`
}

export function getLisbonTodayIso(): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Lisbon',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    return formatter.format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

/**
 * Avalia se uma unidade possui aviso de férias ativo na data atual (fuso Europe/Lisbon).
 * Armazenado em `tenants.opening_hours.vacation` (JSONB).
 */
export function getActiveVacationNotice(openingHours: any): ActiveVacationNotice | null {
  if (!openingHours) return null
  try {
    const parsed = typeof openingHours === 'string' ? JSON.parse(openingHours) : openingHours
    const vacation: StoreVacationConfig | undefined = parsed?.vacation
    if (!vacation || !vacation.enabled) return null
    if (!vacation.startDate || !vacation.endDate) return null

    const todayIso = getLisbonTodayIso()
    if (todayIso < vacation.startDate || todayIso > vacation.endDate) {
      return null
    }

    const startFormatted = formatIsoDatePt(vacation.startDate)
    const endFormatted = formatIsoDatePt(vacation.endDate)
    const customMsg = (vacation.message || '').trim()

    return {
      startDate: vacation.startDate,
      endDate: vacation.endDate,
      startFormatted,
      endFormatted,
      message:
        customMsg ||
        `Em férias de ${startFormatted} a ${endFormatted}. Voltamos em breve!`,
    }
  } catch {
    return null
  }
}
