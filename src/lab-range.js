// Printed lab intervals are a separate comparison; generic badges and patterns do not use them.
export function labStatus(value, range) {
  if (range.low != null && (value < range.low || value === range.low && range.lowInclusive === false)) return 'low';
  if (range.high != null && (value > range.high || value === range.high && range.highInclusive === false)) return 'high';
  return 'normal';
}

export function formatLabRange(range) {
  if (range.low == null) return `${range.highInclusive ? '≤' : '<'} ${range.high}`;
  if (range.high == null) return `${range.lowInclusive ? '≥' : '>'} ${range.low}`;
  return `${range.low} - ${range.high}`;
}
