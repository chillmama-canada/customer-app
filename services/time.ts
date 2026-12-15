// All customer-facing times are shown in Vancouver time (OPEN-QUESTIONS.md,
// decided 2026-12-13) — the business operates there, and a booking at "9am"
// means 9am in Vancouver even if the phone is set to another time zone.
export const BUSINESS_TIME_ZONE = 'America/Vancouver';

// "Tue, Dec 15, 9:00 AM"
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// "9:00 AM"
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: BUSINESS_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  });
}

// "Tue, Dec 15"
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}
