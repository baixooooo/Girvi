import { ArrowLeft, Lock } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionContainer } from "../../components/shared/section-container.js";

export interface PlaceholderAuthPageProps {
  mode: "login" | "signup";
}

export function PlaceholderAuthPage({ mode }: PlaceholderAuthPageProps) {
  const isLogin = mode === "login";

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FAF9F6] px-4 py-12 sm:px-6">
      <SectionContainer>
        <div className="mx-auto max-w-md">
          {/* Back Link */}
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-semibold text-[#696D68] transition-colors hover:text-[#20211F]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Girvii Home</span>
          </Link>

          {/* Card */}
          <div className="shadow-card space-y-5 rounded-2xl border border-[#E4E4DF] bg-white p-6 text-center sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF0E8] text-[#52765F]">
              <Lock className="h-6 w-6" />
            </div>

            <div>
              <span className="mb-2 inline-block rounded-full bg-[#EAF0E8] px-3 py-1 text-xs font-semibold text-[#52765F]">
                Milestone 02 Preparation
              </span>
              <h1 className="font-heading text-2xl font-bold text-[#20211F]">
                {isLogin ? "Shop Owner Login" : "Create Your Shop Account"}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#696D68] sm:text-sm">
                Authentication infrastructure with Clerk is scheduled for Milestone 02. Navigation
                routes are linked and ready for authentication integration.
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-4 text-left text-xs text-[#20211F]">
              <div className="font-semibold text-[#52765F]">Planned Capabilities:</div>
              <div>• Phone number and SMS OTP login for shop owners</div>
              <div>• Secure staff credential delegation</div>
              <div>• Multi-tenant shop profile initialization</div>
            </div>

            <div className="pt-2">
              <Link
                to="/"
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#242824] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1B1E1B]"
              >
                Back to Landing Page
              </Link>
            </div>
          </div>
        </div>
      </SectionContainer>

      <div className="pt-8 text-center text-xs text-[#696D68]">
        © 2026 Girvii. Built for pawnshop owners. All rights reserved.
      </div>
    </div>
  );
}
