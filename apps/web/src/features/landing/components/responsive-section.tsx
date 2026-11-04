import { Smartphone } from "lucide-react";

import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";

export function ResponsiveSection() {
  return (
    <section className="border-b border-[#E4E4DF] bg-[#FAF9F6] py-12 sm:py-16">
      <SectionContainer>
        <Reveal>
          <div className="shadow-card mx-auto max-w-2xl space-y-4 rounded-2xl border border-[#E4E4DF] bg-white p-6 text-center sm:p-8">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF0E8] text-[#52765F]">
              <Smartphone className="h-5 w-5" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-bold tracking-tight text-[#20211F] sm:text-2xl">
                Designed for your shop. Soon, in your pocket.
              </h2>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-[#696D68] sm:text-sm">
                A dedicated mobile experience is planned for a future release. Girvii's operational
                workspace is currently desktop-first for fast counter operations.
              </p>
            </div>

            <div className="pt-2 text-[11px] text-[#696D68]">
              The Girvii public website is fully responsive across mobile, tablet and desktop
              browsers.
            </div>
          </div>
        </Reveal>
      </SectionContainer>
    </section>
  );
}
