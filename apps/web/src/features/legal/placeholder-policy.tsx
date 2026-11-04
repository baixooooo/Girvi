import { ArrowLeft, Shield } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionContainer } from "../../components/shared/section-container.js";

export interface PlaceholderLegalPageProps {
  type: "privacy" | "terms";
}

export function PlaceholderLegalPage({ type }: PlaceholderLegalPageProps) {
  const isPrivacy = type === "privacy";

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 py-12 sm:px-6">
      <SectionContainer>
        <div className="mx-auto max-w-2xl">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-xs font-semibold text-[#696D68] transition-colors hover:text-[#20211F]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Girvii Home</span>
          </Link>

          <div className="shadow-card space-y-6 rounded-2xl border border-[#E4E4DF] bg-white p-6 sm:p-10">
            <div className="flex items-center gap-3 border-b border-[#E4E4DF] pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EAF0E8] text-[#52765F]">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-heading text-2xl font-bold text-[#20211F]">
                  {isPrivacy ? "Privacy Policy" : "Terms of Service"}
                </h1>
                <p className="text-xs text-[#696D68]">Girvii 2.0 • Effective 20 November 2026</p>
              </div>
            </div>

            <div className="space-y-4 text-xs leading-relaxed text-[#20211F] sm:text-sm">
              <h2 className="font-heading text-base font-bold text-[#20211F]">
                1. Data Protection & Small Business Privacy
              </h2>
              <p className="text-[#696D68]">
                Girvii respects the confidentiality of pawnshop operations. Customer records, loan
                amounts, and collateral gold weights entered by pawnshop owners remain strictly
                isolated and accessible only to verified shop personnel.
              </p>

              <h2 className="font-heading text-base font-bold text-[#20211F]">
                2. Borrower Confidentiality
              </h2>
              <p className="text-[#696D68]">
                Borrower records are maintained by the respective pawnshop. Girvii does not sell,
                lease, or share customer contact lists or transaction histories with third parties.
              </p>

              <h2 className="font-heading text-base font-bold text-[#20211F]">
                3. Early Access Terms
              </h2>
              <p className="text-[#696D68]">
                During early access, Girvii core software is provided free of charge for Indian
                pawnshop owners. Any future billing or premium add-ons will be communicated with
                advance notification.
              </p>
            </div>

            <div className="border-t border-[#E4E4DF] pt-4">
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-lg bg-[#242824] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B1E1B]"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </SectionContainer>
    </div>
  );
}
