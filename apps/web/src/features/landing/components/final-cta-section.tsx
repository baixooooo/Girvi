import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { Reveal, Section } from "./primitives.js";

export function FinalCtaSection() {
  return (
    <Section className="bg-[#242824] text-white">
      <Reveal>
        <div className="mx-auto flex max-w-[680px] flex-col items-center text-center">
          <h2 className="font-heading text-[32px] font-semibold leading-[1.15] tracking-[-0.03em] text-white sm:text-[48px]">
            Bring every pawn ticket and day-end balance into one register.
          </h2>
          <div className="mt-8">
            <Link
              to="/signup"
              className="group inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-[14px] font-semibold text-[#242824] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#EAF0E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#242824] active:scale-[0.98]"
            >
              Get started
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[2px]" />
            </Link>
          </div>
          <p className="mt-4 text-[14px] text-[#C8CCC6]">
            Desktop browser first, responsive on tablet and mobile. No card required.
          </p>
        </div>
      </Reveal>
    </Section>
  );
}
