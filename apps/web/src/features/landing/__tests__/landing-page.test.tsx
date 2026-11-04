import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { FAQSection } from "../components/faq-section.js";
import { FeatureShowcase } from "../components/feature-showcase.js";
import { HeroSection } from "../components/hero-section.js";
import { LandingNavbar } from "../components/landing-navbar.js";
import { MultiShopSection } from "../components/multi-shop-section.js";
import { PaymentDemo } from "../components/payment-demo.js";
import { WorkflowSection } from "../components/workflow-section.js";
import { LandingPage } from "../landing-page.js";

function renderWithRouter(ui: React.ReactElement, { route = "/" } = {}) {
  return {
    user: userEvent.setup(),
    ...render(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>),
  };
}

describe("Landing Page — Milestone 01 Acceptance Tests", () => {
  it("renders hero content correctly", () => {
    renderWithRouter(<HeroSection />);

    expect(
      screen.getByRole("heading", { name: /a better way to run your pawnshop\./i, level: 1 }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/manage your customers, pawn tickets, payments and everyday business/i),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /get started for free/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /take a product tour/i })).toBeInTheDocument();

    // Verify hero illustration is present with correct accessible description
    expect(screen.getByAltText(/pawnshop owner/i)).toBeInTheDocument();
  });

  it("navigates primary CTA to /signup", () => {
    renderWithRouter(<HeroSection />);

    const primaryCta = screen.getByRole("link", { name: /get started for free/i });
    expect(primaryCta).toHaveAttribute("href", "/signup");
  });

  it("opens and closes the mobile menu", async () => {
    const { user } = renderWithRouter(<LandingNavbar />);

    const openTrigger = screen.getByRole("button", { name: /open navigation menu/i });
    expect(openTrigger).toBeInTheDocument();
    expect(openTrigger).toHaveAttribute("aria-expanded", "false");

    // Open mobile menu
    await user.click(openTrigger);
    const closeTrigger = screen.getByRole("button", { name: /close navigation menu/i });
    expect(closeTrigger).toHaveAttribute("aria-expanded", "true");

    const mobileNav = document.getElementById("mobile-navigation-menu");
    expect(mobileNav).toBeInTheDocument();

    // Close mobile menu
    await user.click(closeTrigger);
    expect(screen.getByRole("button", { name: /open navigation menu/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("provides accessible keyboard navigation for the product dropdown", async () => {
    const { user } = renderWithRouter(<LandingNavbar />);

    const dropdownTrigger = screen.getByRole("button", { name: /product/i });
    expect(dropdownTrigger).toHaveAttribute("aria-expanded", "false");

    // Press Enter to open dropdown
    await user.click(dropdownTrigger);
    expect(dropdownTrigger).toHaveAttribute("aria-expanded", "true");

    const menu = screen.getByRole("menu");
    expect(menu).toBeInTheDocument();
    expect(screen.getByText("Pawn tickets")).toBeInTheDocument();
    expect(screen.getByText("Payments")).toBeInTheDocument();
    expect(screen.getByText("Inventory")).toBeInTheDocument();

    // Press Escape to close dropdown
    await user.keyboard("{Escape}");
    expect(dropdownTrigger).toHaveAttribute("aria-expanded", "false");
  });

  it("switches content when feature tabs are selected", async () => {
    const { user } = renderWithRouter(<FeatureShowcase />);

    // Initially Customers is displayed
    expect(
      screen.getByText(/know your customers, with every record in its right place\./i),
    ).toBeInTheDocument();

    // Click Pawn tickets tab
    const ticketsTab = screen.getByRole("tab", { name: /pawn tickets/i });
    await user.click(ticketsTab);
    await waitFor(() => {
      expect(screen.getByText(/every pledge, neatly recorded\./i)).toBeInTheDocument();
    });

    // Click Payments tab
    const paymentsTab = screen.getByRole("tab", { name: /payments/i });
    await user.click(paymentsTab);
    await waitFor(() => {
      expect(screen.getByText(/know what's paid and what's pending\./i)).toBeInTheDocument();
    });

    // Click Inventory tab
    const inventoryTab = screen.getByRole("tab", { name: /inventory/i });
    await user.click(inventoryTab);
    await waitFor(() => {
      expect(screen.getByText(/find the items you're holding\./i)).toBeInTheDocument();
    });
  });

  it("toggles questions in the FAQ accordion", async () => {
    const { user } = renderWithRouter(<FAQSection />);

    // Check default open question
    expect(screen.getByText(/what is girvii\?/i)).toBeInTheDocument();

    // Click on "Can I manage multiple pawnshops?"
    const multiShopQuestion = screen.getByRole("button", {
      name: /can i manage multiple pawnshops\?/i,
    });
    expect(multiShopQuestion).toHaveAttribute("aria-expanded", "false");

    await user.click(multiShopQuestion);
    expect(multiShopQuestion).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/you can manage multiple shop branches under one single owner account\./i),
    ).toBeInTheDocument();
  });

  it("updates fictional state correctly in the payment demo", async () => {
    const { user } = renderWithRouter(<PaymentDemo />);

    // Initially shows principal ₹25,000 and interest ₹1,250
    expect(screen.getByTestId("principal-outstanding")).toHaveTextContent("₹25,000");
    expect(screen.getByTestId("interest-outstanding")).toHaveTextContent("₹1,250");

    // Click quick pill "Pay Interest (₹1,250)" which directly executes payment
    const payInterestBtn = screen.getByRole("button", { name: /pay interest \(₹1,250\)/i });
    await user.click(payInterestBtn);

    // Wait for local state update
    await waitFor(() => {
      expect(screen.getByText(/payment of ₹1,250 recorded successfully/i)).toBeInTheDocument();
    });

    // Interest is now ₹0, principal remains ₹25,000
    expect(screen.getByTestId("interest-outstanding")).toHaveTextContent("₹0");
    expect(screen.getByTestId("principal-outstanding")).toHaveTextContent("₹25,000");
  });

  it("prevents repeated rapid submissions from duplicating payments", async () => {
    const { user } = renderWithRouter(<PaymentDemo />);

    const payInterestBtn = screen.getByRole("button", { name: /pay interest \(₹1,250\)/i });
    await user.click(payInterestBtn);

    // Button should be disabled during submission
    expect(payInterestBtn).toBeDisabled();

    await waitFor(() => {
      expect(screen.getByText(/payment of ₹1,250 recorded successfully/i)).toBeInTheDocument();
    });
  });

  it("resets payment demonstration values correctly", async () => {
    const { user } = renderWithRouter(<PaymentDemo />);

    // Pay full settlement
    const fullSettlementBtn = screen.getByRole("button", {
      name: /full settlement \(₹26,250\)/i,
    });
    await user.click(fullSettlementBtn);

    await waitFor(() => {
      expect(screen.getByText(/payment of ₹26,250 recorded successfully/i)).toBeInTheDocument();
    });

    // Both should be ₹0
    expect(screen.getByTestId("principal-outstanding")).toHaveTextContent("₹0");
    expect(screen.getByTestId("interest-outstanding")).toHaveTextContent("₹0");

    // Click Reset demo
    const resetBtn = screen.getByRole("button", { name: /reset demo/i });
    await user.click(resetBtn);

    // Should be restored to ₹25,000 and ₹1,250
    expect(screen.getByTestId("principal-outstanding")).toHaveTextContent("₹25,000");
    expect(screen.getByTestId("interest-outstanding")).toHaveTextContent("₹1,250");
  });

  it("switches shop locations in the multi-shop demonstration", async () => {
    const { user } = renderWithRouter(<MultiShopSection />);

    // Initially Main shop is active
    expect(screen.getAllByText(/sri lakshmi jewellery & pawnbrokers/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/main bazaar branch, chennai/i).length).toBeGreaterThan(0);

    // Click Branch 2 (Station Road Branch, Tambaram)
    const branch2Btn = screen.getByRole("button", {
      name: /station road branch, tambaram/i,
    });
    await user.click(branch2Btn);

    // Branch 2 is now selected
    await waitFor(() => {
      expect(screen.getByText(/p\. karthik \(branch manager\)/i)).toBeInTheDocument();
    });
    expect(screen.getAllByText(/station road branch, tambaram/i).length).toBeGreaterThan(0);
  });

  it("renders four stages with minimal typography in the workflow section", async () => {
    const { user } = renderWithRouter(<WorkflowSection />);

    // Section heading
    expect(
      screen.getByRole("heading", { name: /from the first pledge to the final payment\./i }),
    ).toBeInTheDocument();

    // Four plain typography stage headings
    expect(screen.getAllByText(/01/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/add a customer/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/02/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/create a pawn ticket/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/03/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/record repayments/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/04/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/return pledged items/i).length).toBeGreaterThan(0);

    // Initial Stage 01 visual content is present
    expect(screen.getAllByText(/anandhi ramanathan/i).length).toBeGreaterThan(0);

    // Click Stage 02 heading to switch active visual
    const stage2Heading = screen.getAllByText(/create a pawn ticket/i)[0]!;
    await user.click(stage2Heading);

    await waitFor(() => {
      expect(screen.getAllByText(/ticket #pn-1042/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/22k gold chain/i).length).toBeGreaterThan(0);
    });
  });

  it("renders all 14 sections on the full landing page", () => {
    renderWithRouter(<LandingPage />);

    // Section 01: Nav
    expect(screen.getByRole("banner")).toBeInTheDocument();

    // Section 02: Hero
    expect(
      screen.getByRole("heading", { name: /a better way to run your pawnshop\./i }),
    ).toBeInTheDocument();

    // Section 03: Product Preview
    expect(
      screen.getByRole("heading", { name: /your entire business, in one place\./i }),
    ).toBeInTheDocument();

    // Section 04: Story
    expect(
      screen.getByRole("heading", {
        name: /running a pawnshop is enough work\. managing it shouldn't be\./i,
      }),
    ).toBeInTheDocument();

    // Section 05: Feature Showcase
    expect(
      screen.getByRole("heading", { name: /everything your shop needs\./i }),
    ).toBeInTheDocument();

    // Section 06: Workflow
    expect(
      screen.getByRole("heading", { name: /from the first pledge to the final payment\./i }),
    ).toBeInTheDocument();

    // Section 07: Payment Demo
    expect(
      screen.getByRole("heading", { name: /try recording a repayment\./i }),
    ).toBeInTheDocument();

    // Section 08: Inventory & Reminders
    expect(
      screen.getByRole("heading", { name: /stay on top of what matters\./i }),
    ).toBeInTheDocument();

    // Section 09: Multi Shop
    expect(
      screen.getByRole("heading", { name: /one account\. all your shops\./i }),
    ).toBeInTheDocument();

    // Section 10: Responsive Announcement
    expect(
      screen.getByRole("heading", { name: /designed for your shop\. soon, in your pocket\./i }),
    ).toBeInTheDocument();

    // Section 11: Pricing
    expect(screen.getByRole("heading", { name: /a simple beginning\./i })).toBeInTheDocument();

    // Section 12: FAQ
    expect(
      screen.getByRole("heading", { name: /frequently asked questions\./i }),
    ).toBeInTheDocument();

    // Section 13: Final CTA
    expect(
      screen.getByRole("heading", { name: /your business deserves a little more clarity\./i }),
    ).toBeInTheDocument();

    // Section 14: Footer
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });
});
