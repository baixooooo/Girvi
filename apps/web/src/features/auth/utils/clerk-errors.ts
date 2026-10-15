interface ClerkAPIError {
  code?: string;
  message?: string;
  longMessage?: string;
}

/**
 * Extracts a user-friendly error message from Clerk API errors or generic exceptions.
 */
export function getClerkErrorMessage(
  err: unknown,
  fallback = "An unexpected error occurred. Please try again.",
): string {
  const errorObj = err as {
    errors?: ClerkAPIError[];
    message?: string;
  };

  if (errorObj?.errors?.[0]?.longMessage) {
    return errorObj.errors[0].longMessage;
  }
  if (errorObj?.errors?.[0]?.message) {
    return errorObj.errors[0].message;
  }
  if (errorObj?.message) {
    return errorObj.message;
  }
  return fallback;
}
