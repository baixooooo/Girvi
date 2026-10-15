import { AuthenticateWithRedirectCallback } from "@clerk/clerk-react";

export function SsoCallbackPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FAF9F6] px-4">
      <div className="flex flex-col items-center gap-3">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
        <p className="text-sm font-medium text-[#696D68]">Completing authentication...</p>
      </div>
      <AuthenticateWithRedirectCallback
        signInFallbackRedirectUrl="/app"
        signUpFallbackRedirectUrl="/app"
      />
    </div>
  );
}
