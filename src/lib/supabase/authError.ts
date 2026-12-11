/** True only when an auth failure means upstream is unreachable, not a missing/bad session. */
export function isTransientAuthError(error: { name?: string; status?: unknown }): boolean {
  const status = typeof error.status === "number" ? error.status : null;
  return status === 0 || (status !== null && status >= 500) || error.name === "AuthRetryableFetchError";
}
