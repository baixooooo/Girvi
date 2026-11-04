import { Bell, CheckCircle2, FileText, PieChart, ShieldCheck, Users, Vault } from "lucide-react";
import type React from "react";

export interface FeatureCapability {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  heading: string;
  tagline: string;
  description: string;
  bullets: string[];
  metricsLabel?: string;
  metricsValue?: string;
}

export const FEATURE_CAPABILITIES: FeatureCapability[] = [
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    heading: "Customers",
    tagline: "Know your customers, with every record in its right place.",
    description:
      "Maintain complete borrower profiles, verified phone contacts, address details, and lifetime pawn history without flipping through pages of physical registers.",
    bullets: [
      "Instant lookup by phone number, customer name, or ID reference",
      "Lifetime pledge history and on-time repayment track record",
      "Confidential customer details kept secure to your pawnshop",
    ],
    metricsLabel: "Verified profiles",
    metricsValue: "Instant search",
  },
  {
    id: "tickets",
    label: "Pawn tickets",
    icon: FileText,
    heading: "Pawn tickets",
    tagline: "Every pledge, neatly recorded.",
    description:
      "Generate sequential pawn tickets with your custom series, item descriptions, gross and net weights, agreed interest terms, and storage locker references.",
    bullets: [
      "Custom ticket numbering (e.g., PN-1042, Book B-series)",
      "Detailed collateral notes: purity, gross weight, net weight, stone deduction",
      "Clear terms, agreed loan value, and printable receipt structure",
    ],
    metricsLabel: "Ticket generation",
    metricsValue: "< 30 seconds",
  },
  {
    id: "payments",
    label: "Payments",
    icon: CheckCircle2,
    heading: "Payments",
    tagline: "Know what's paid and what's pending.",
    description:
      "Record monthly interest, partial principal payments, or complete settlements. Girvii calculates remaining balances immediately and prevents accounting discrepancies.",
    bullets: [
      "Split allocation: clears interest first, reduces principal with excess",
      "Accept Cash, UPI, or Bank transfers with instant receipt numbering",
      "Balanced journal entries that match your physical cash register at close",
    ],
    metricsLabel: "Discrepancies",
    metricsValue: "Zero calculation errors",
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Vault,
    heading: "Inventory",
    tagline: "Find the items you're holding.",
    description:
      "Assign every pledged jewellery piece to an exact safe, locker, shelf, or pouch reference. Conduct thorough physical vault audits in minutes, not days.",
    bullets: [
      "Exact safe, locker, shelf, and packet tracking for every pledge",
      "Filter long-running collateral (>180 days) for proactive management",
      "Fast vault audits with gross/net gold weight verification",
    ],
    metricsLabel: "Audit speed",
    metricsValue: "5x faster audits",
  },
  {
    id: "reminders",
    label: "Reminders",
    icon: Bell,
    heading: "Reminders",
    tagline: "Stay on top of important payment dates.",
    description:
      "Never miss an overdue pledge. View upcoming interest due dates and send polite, respectful payment reminders directly to customers before grace periods expire.",
    bullets: [
      "Daily view of interest installments and maturing pawn tickets",
      "Pre-formatted polite WhatsApp and SMS reminder drafts",
      "Reduces overdue loans and maintains warm customer relationships",
    ],
    metricsLabel: "On-time recovery",
    metricsValue: "+32% timely interest",
  },
  {
    id: "team",
    label: "Team",
    icon: ShieldCheck,
    heading: "Team",
    tagline: "Give everyone the access they need.",
    description:
      "Give counter staff, branch cashiers, and jewellery appraisers their own logins. Control who can record payments, generate tickets, or view overall shop profit.",
    bullets: [
      "Role-based permissions: Shop Owner, Branch Manager, Counter Cashier",
      "Restrict sensitive total revenue and profit summaries to owner",
      "Complete activity logs so you know who created each pawn ticket",
    ],
    metricsLabel: "Access control",
    metricsValue: "Role-based security",
  },
  {
    id: "reports",
    label: "Reports",
    icon: PieChart,
    heading: "Reports",
    tagline: "Understand how your business is doing.",
    description:
      "Review daily cash collections, total active principal, monthly interest earnings, and aged pledge distributions with zero manual ledger calculations.",
    bullets: [
      "Daily closing register: cash collected, loans disbursed, balance in drawer",
      "Monthly interest accruals and projected earnings overview",
      "Pledge aging analysis to spot dormant collateral early",
    ],
    metricsLabel: "Daily closing",
    metricsValue: "Instant cash tally",
  },
];
