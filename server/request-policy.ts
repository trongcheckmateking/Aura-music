/** Same-origin policy for session-authenticated write operations. */
export function isAllowedWrite(req: Request): boolean {
  if (req.headers.get("x-aura") !== "1") return false;
  const site = req.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  return origin === null || origin === new URL(req.url).origin;
}
