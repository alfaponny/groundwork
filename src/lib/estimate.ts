export const HOUR_ESTIMATE = {
  small: { min: 8, max: 25 },
  medium: { min: 30, max: 60 },
  large: { min: 70, max: 120 },
  open: { min: 130, max: 220 },
} as const;

export const HOURS_PER_WEEK = {
  parttime: 20,
  fulltime: 40,
} as const;

export type ProjectSize = keyof typeof HOUR_ESTIMATE;
export type Speed = keyof typeof HOURS_PER_WEEK;
export type Range = { min: number; max: number };

export function hoursFor(size: ProjectSize): Range {
  return HOUR_ESTIMATE[size];
}

export function weeksFor(size: ProjectSize, speed: Speed): Range | null {
  if (size === 'open') return null;

  const amountHours = hoursFor(size);
  const perWeek = HOURS_PER_WEEK[speed];

  return {
    min: Math.ceil(amountHours.min / perWeek),
    max: Math.ceil(amountHours.max / perWeek),
  };
}
