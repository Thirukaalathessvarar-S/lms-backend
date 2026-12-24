const POINT_DECIMALS = 6;

// The same number of decimals as the database column
export function roundPoints(points: number): number {
  return Number(points.toFixed(POINT_DECIMALS));
}
