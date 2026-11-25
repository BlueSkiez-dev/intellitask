/** Request-time date window used by My Focus grouping. Dates are ISO (UTC) strings. */
export function focusWindow(now = new Date()) {
  const day = 86400000;
  return {
    today: now.toISOString().slice(0, 10),
    weekOut: new Date(now.getTime() + 7 * day).toISOString().slice(0, 10),
    weekAgo: new Date(now.getTime() - 7 * day).toISOString(),
  };
}
