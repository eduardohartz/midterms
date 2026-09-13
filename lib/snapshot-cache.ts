// Coalesce concurrent origin requests. A failed refresh keeps only the last successful value.
export function snapshotCache<T>(load: () => Promise<T>, ttl: number) {
  let value: T | undefined,
    expires = 0,
    inflight: Promise<T> | undefined;
  return async () => {
    if (value !== undefined && Date.now() < expires) return value;
    if (inflight) return inflight;
    inflight = load()
      .then((v) => {
        value = v;
        expires = Date.now() + ttl;
        return v;
      })
      .finally(() => {
        inflight = undefined;
      });
    return inflight;
  };
}
