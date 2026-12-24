// Never answers "trust all": a visitor could then send any IP they like
export function parseProxyHops(value: string | undefined): number {
  const hops = Number(value ?? 0);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a whole number, 0 or more');
  }

  return hops;
}
