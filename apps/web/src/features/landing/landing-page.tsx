import * as React from "react";

import { FAQSection } from "./components/faq-section.js";
import { FeatureShowcase } from "./components/feature-showcase.js";
import { HeroSection } from "./components/hero-section.js";
import { InventoryRemindersSection } from "./components/inventory-reminders-section.js";
import { LandingFooter } from "./components/landing-footer.js";
import { LandingNavbar } from "./components/landing-navbar.js";
import { MultiShopSection } from "./components/multi-shop-section.js";
import { PaymentDemo } from "./components/payment-demo.js";
import { PricingSection } from "./components/pricing-section.js";
import { ProductPreview } from "./components/product-preview.js";
import { ResponsiveSection } from "./components/responsive-section.js";
import { StorySection } from "./components/story-section.js";
import { WorkflowSection } from "./components/workflow-section.js";
import { useAnalytics } from "./hooks/use-analytics.js";

export function LandingPage() {
  const [selectedFeatureTab, setSelectedFeatureTab] = React.useState<string>("customers");
  const { track } = useAnalytics();
  const hasTrackedView = React.useRef(false);

  React.useEffect(() => {
    if (hasTrackedView.current) return;
    hasTrackedView.current = true;
    track({ type: "landing_page_viewed", timestamp: Date.now() });
  }, [track]);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#20211F] selection:bg-[#EAF0E8] selection:text-[#242824]">
      {/* SECTION 01 — Navigation */}
      <LandingNavbar onSelectFeatureTab={(tabId) => setSelectedFeatureTab(tabId)} />

      <main id="main-content">
        {/* SECTION 02 — Hero */}
        <HeroSection />

        {/* SECTION 03 — Product introduction */}
        <ProductPreview />

        {/* SECTION 04 — The everyday business story */}
        <StorySection />

        {/* SECTION 05 — Interactive product capabilities */}
        <FeatureShowcase
          initialTab={selectedFeatureTab}
          onTabChange={(tabId) => setSelectedFeatureTab(tabId)}
        />

        {/* SECTION 06 — Product workflow */}
        <WorkflowSection />

        {/* SECTION 07 — Payment demonstration */}
        <PaymentDemo />

        {/* SECTION 08 — Inventory and reminders */}
        <InventoryRemindersSection />

        {/* SECTION 09 — Multiple shops and team */}
        <MultiShopSection />

        {/* SECTION 10 — Responsive experience */}
        <ResponsiveSection />

        {/* SECTION 11 — Pricing */}
        <PricingSection />

        {/* SECTION 12 — FAQ */}
        <FAQSection />

        {/* SECTION 13 — Final CTA */}
      </main>

      {/* SECTION 14 — Footer */}
      <LandingFooter />
    </div>
  );
}
