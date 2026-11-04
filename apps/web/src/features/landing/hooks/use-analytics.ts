import * as React from "react";

export type AnalyticsEvent =
  | { type: "landing_page_viewed"; timestamp: number }
  | { type: "primary_cta_clicked"; location: "nav" | "hero" | "pricing" | "final_cta" }
  | { type: "product_tour_clicked" }
  | { type: "feature_tab_selected"; tabId: string }
  | { type: "demo_payment_completed"; amount: number; remainingPrincipal: number }
  | { type: "demo_payment_reset" }
  | { type: "pricing_viewed" }
  | { type: "faq_expanded"; question: string }
  | { type: "signup_cta_clicked"; location: string };

export function useAnalytics() {
  const track = React.useCallback((event: AnalyticsEvent) => {
    // Typed analytics hook ready for future provider (e.g. PostHog)
    // In development mode, logs non-sensitive event structures
    if (import.meta.env.DEV) {
      console.log("[Analytics Event]", event.type, event);
    }
  }, []);

  return { track };
}
