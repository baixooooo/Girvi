import * as React from "react";

import { HeroSection } from "./components/hero-section.js";
import { LandingFooter } from "./components/landing-footer.js";
import { LandingNavbar } from "./components/landing-navbar.js";
import { DemoWorkspaceProvider } from "./data/demo-context.js";
import { useAnalytics } from "./hooks/use-analytics.js";

const RepaymentFlowSection = React.lazy(() =>
  import("./components/repayment-flow-section.js").then((m) => ({
    default: m.RepaymentFlowSection,
  })),
);
const FeatureSections = React.lazy(() =>
  import("./components/feature-sections.js").then((m) => ({
    default: m.FeatureSections,
  })),
);
const MultiShopSection = React.lazy(() =>
  import("./components/multi-shop-section.js").then((m) => ({
    default: m.MultiShopSection,
  })),
);
const PricingSection = React.lazy(() =>
  import("./components/pricing-section.js").then((m) => ({
    default: m.PricingSection,
  })),
);
const FAQSection = React.lazy(() =>
  import("./components/faq-section.js").then((m) => ({
    default: m.FAQSection,
  })),
);
const FinalCtaSection = React.lazy(() =>
  import("./components/final-cta-section.js").then((m) => ({
    default: m.FinalCtaSection,
  })),
);

export function LandingPage() {
  const { track } = useAnalytics();
  const hasTrackedView = React.useRef(false);

  React.useEffect(() => {
    if (hasTrackedView.current) return;
    hasTrackedView.current = true;
    track({ type: "landing_page_viewed", timestamp: Date.now() });
  }, [track]);

  return (
    <DemoWorkspaceProvider>
      <div className="min-h-screen bg-[#FAF9F6] text-[#20211F] selection:bg-[#EAF0E8] selection:text-[#242824]">
        <LandingNavbar />

        <main id="main-content">
          <HeroSection />

          <React.Suspense fallback={null}>
            <RepaymentFlowSection />
            <FeatureSections />
            <MultiShopSection />
            <PricingSection />
            <FAQSection />
            <FinalCtaSection />
          </React.Suspense>
        </main>

        <LandingFooter />
      </div>
    </DemoWorkspaceProvider>
  );
}
