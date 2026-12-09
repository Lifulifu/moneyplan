import type { AmountSegment, RateSegment, SetSegment } from '../model/types';

const EPS = 1e-9;

export function sortByAge<T extends { fromAge: number }>(segments: T[]): T[] {
  return [...segments].sort((a, b) => a.fromAge - b.fromAge);
}

// segments 須已依年齡排序；早於第一段的年齡沿用第一段。
export function segmentAt<T extends { fromAge: number }>(segments: T[], age: number): T {
  let current = segments[0];
  for (const segment of segments) {
    if (segment.fromAge > age + EPS) break;
    current = segment;
  }
  return current;
}

export function rateAt(segments: RateSegment[], age: number): number {
  return segments.length ? segmentAt(segments, age).value : 0;
}

export function setAt<T>(segments: SetSegment<T>[], age: number): T {
  return segmentAt(segments, age).value;
}

export function amountAt(segments: AmountSegment[], age: number, inflationIndex: number): number {
  if (!segments.length) return 0;
  const segment = segmentAt(segments, age);
  const years = Math.max(0, age - segment.fromAge);
  const real = segment.value * (1 + segment.growth) ** years;
  return segment.inflate ? real * inflationIndex : real;
}
