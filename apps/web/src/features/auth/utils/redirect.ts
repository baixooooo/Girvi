/**
 * Validates and sanitizes a redirect URL to prevent open redirect vulnerabilities.
 * Only allows relative paths starting with a single '/' and rejects protocol-relative URLs or external schemes.
 */
export function getSafeRedirectUrl<T extends string | null = string>(
  target: string | null | undefined,
  fallback: T = "/app" as T,
): string | T {
  if (!target) {
    return fallback;
  }

  const trimmed = target.trim();

  // Reject empty string
  if (trimmed.length === 0) {
    return fallback;
  }

  // Must begin with a single '/'
  if (!trimmed.startsWith("/")) {
    return fallback;
  }

  // Reject protocol-relative URLs like '//evil.com'
  if (trimmed.startsWith("//")) {
    return fallback;
  }

  // Reject backslash escapes like '/\evil.com'
  if (trimmed.startsWith("/\\")) {
    return fallback;
  }

  // Reject URLs containing protocol schemes like '/redirect?url=http://...'
  if (trimmed.includes("://")) {
    return fallback;
  }

  return trimmed;
}
