export function formatWan(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 10000) return `${(value / 10000).toFixed(2)} 億`;
  return `${Math.round(value).toLocaleString('zh-TW')} 萬`;
}

export function formatAxis(value: number): string {
  if (Math.abs(value) >= 10000) return `${+(value / 10000).toFixed(1)} 億`;
  return `${value.toLocaleString('zh-TW')} 萬`;
}

export function formatAge(age: number | null): string {
  if (age === null) return '未達成';
  return `${+age.toFixed(1)} 歲`;
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
