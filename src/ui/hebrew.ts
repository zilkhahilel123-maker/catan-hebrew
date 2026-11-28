export function isFemalePlayer(name?: string | null): boolean {
  return name === 'דנה' || name === 'תמר';
}

export function getTokenDotsCount(num: number): number {
  return Math.max(0, 6 - Math.abs(7 - num));
}

export function isHighProbToken(num: number | null): boolean {
  return num === 6 || num === 8;
}
