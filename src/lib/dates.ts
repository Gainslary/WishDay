export interface ComputedDateInfo {
  nextDateStr: string;
  daysLeft: number;
  isToday: boolean;
  isPastOneTime: boolean;
  yearsCount: number | null;
}

function parseYMD(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function makeLocalDate(year: number, month: number, day: number): Date {
  // 处理 2 月 29 日在非闰年回退到 2 月 28 日
  const candidate = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (candidate.getMonth() !== month - 1) {
    return new Date(year, month - 1, 28, 0, 0, 0, 0);
  }
  return candidate;
}

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeDateCountdown(
  dateStr: string,
  isRecurring: boolean,
  now = new Date()
): ComputedDateInfo {
  const parsed = parseYMD(dateStr);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

  if (!parsed) {
    return {
      nextDateStr: dateStr,
      daysLeft: 9999,
      isToday: false,
      isPastOneTime: false,
      yearsCount: null,
    };
  }

  if (!isRecurring) {
    const target = makeLocalDate(parsed.year, parsed.month, parsed.day);
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    return {
      nextDateStr: formatYMD(target),
      daysLeft: diffDays,
      isToday: diffDays === 0,
      isPastOneTime: diffDays < 0,
      yearsCount: null,
    };
  }

  let targetYear = today.getFullYear();
  let nextDate = makeLocalDate(targetYear, parsed.month, parsed.day);

  if (nextDate.getTime() < today.getTime()) {
    targetYear += 1;
    nextDate = makeLocalDate(targetYear, parsed.month, parsed.day);
  }

  const diffDays = Math.round((nextDate.getTime() - today.getTime()) / 86400000);
  const yearsCount = targetYear - parsed.year;

  return {
    nextDateStr: formatYMD(nextDate),
    daysLeft: diffDays,
    isToday: diffDays === 0,
    isPastOneTime: false,
    yearsCount: yearsCount > 0 ? yearsCount : null,
  };
}

export function formatChineseDate(dateStr: string): string {
  const parsed = parseYMD(dateStr);
  if (!parsed) return dateStr;
  return `${parsed.year}年${parsed.month}月${parsed.day}日`;
}

export function formatShortMonthDay(dateStr: string): string {
  const parsed = parseYMD(dateStr);
  if (!parsed) return dateStr;
  return `${parsed.month}月${parsed.day}日`;
}
