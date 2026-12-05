import * as React from "react";

import {
  DEMO_SHOPS,
  DEMO_TEAM,
  DEMO_TODAY,
  type DemoPayment,
  type DemoReminder,
  type DemoShop,
  type DemoTeamMember,
  type DemoTicket,
  deriveShopMetrics,
  INITIAL_PAYMENTS,
  INITIAL_REMINDERS,
  INITIAL_TICKETS,
  type PaymentMode,
} from "./demo-data.js";

interface DemoWorkspaceContextValue {
  shops: DemoShop[];
  activeShopId: string;
  setActiveShopId: (shopId: string) => void;
  activeShop: DemoShop;
  tickets: DemoTicket[];
  payments: DemoPayment[];
  reminders: DemoReminder[];
  team: DemoTeamMember[];
  metrics: ReturnType<typeof deriveShopMetrics>;
  recordPayment: (input: {
    ticketNumber: string;
    amount: number;
    mode: PaymentMode;
  }) => DemoPayment | null;
  markReminderSent: (reminderId: string) => void;
  resetDemo: () => void;
}

const DemoWorkspaceContext = React.createContext<DemoWorkspaceContextValue | null>(null);

const FALLBACK_SHOP: DemoShop = {
  id: "shop-mylapore",
  name: "Sri Lakshmi Pawn Brokers",
  city: "Mylapore, Chennai",
  managerName: "Karthik Sundaram",
  staffCount: 4,
};

export function DemoWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeShopId, setActiveShopId] = React.useState<string>(
    DEMO_SHOPS[0]?.id ?? FALLBACK_SHOP.id,
  );
  const [tickets, setTickets] = React.useState<DemoTicket[]>(INITIAL_TICKETS);
  const [payments, setPayments] = React.useState<DemoPayment[]>(INITIAL_PAYMENTS);
  const [reminders, setReminders] = React.useState<DemoReminder[]>(INITIAL_REMINDERS);

  const activeShop = React.useMemo<DemoShop>(
    () => DEMO_SHOPS.find((s) => s.id === activeShopId) ?? DEMO_SHOPS[0] ?? FALLBACK_SHOP,
    [activeShopId],
  );

  const shopTickets = React.useMemo(
    () => tickets.filter((t) => t.shopId === activeShopId),
    [tickets, activeShopId],
  );

  const shopPayments = React.useMemo(
    () => payments.filter((p) => p.shopId === activeShopId),
    [payments, activeShopId],
  );

  const shopReminders = React.useMemo(
    () => reminders.filter((r) => r.shopId === activeShopId),
    [reminders, activeShopId],
  );

  const shopTeam = React.useMemo(
    () => DEMO_TEAM.filter((m) => m.shopId === activeShopId),
    [activeShopId],
  );

  const metrics = React.useMemo(
    () => deriveShopMetrics(activeShopId, tickets, payments),
    [activeShopId, tickets, payments],
  );

  const recordPayment = React.useCallback(
    ({
      ticketNumber,
      amount,
      mode,
    }: {
      ticketNumber: string;
      amount: number;
      mode: PaymentMode;
    }): DemoPayment | null => {
      const target = tickets.find((t) => t.ticketNumber === ticketNumber);
      if (!target || amount <= 0) return null;

      const interestDue = Math.max(0, target.interestAccrued - target.interestPaid);
      const principalDue = Math.max(0, target.principalAmount - target.principalPaid);
      const interestApplied = Math.min(amount, interestDue);
      const remaining = Math.max(0, amount - interestApplied);
      const principalApplied = Math.min(remaining, principalDue);
      const totalApplied = interestApplied + principalApplied;

      if (totalApplied <= 0) return null;

      const type: DemoPayment["type"] =
        principalApplied >= principalDue && interestApplied >= interestDue
          ? "Settlement"
          : principalApplied > 0
            ? "Partial Principal"
            : "Interest";

      const newPayment: DemoPayment = {
        id: `pay-${Date.now()}`,
        receiptNumber: `REC-${8825 + payments.length}`,
        shopId: target.shopId,
        ticketNumber: target.ticketNumber,
        customerName: target.customerName,
        date: DEMO_TODAY,
        amount: totalApplied,
        interestApplied,
        principalApplied,
        type,
        mode,
      };

      setTickets((prev) =>
        prev.map((t) =>
          t.ticketNumber === ticketNumber
            ? {
                ...t,
                interestPaid: t.interestPaid + interestApplied,
                principalPaid: t.principalPaid + principalApplied,
                status: t.interestPaid + interestApplied >= t.interestAccrued ? "Active" : t.status,
              }
            : t,
        ),
      );
      setPayments((prev) => [newPayment, ...prev]);

      return newPayment;
    },
    [tickets, payments.length],
  );

  const markReminderSent = React.useCallback((reminderId: string) => {
    setReminders((prev) => prev.map((r) => (r.id === reminderId ? { ...r, status: "Sent" } : r)));
  }, []);

  const resetDemo = React.useCallback(() => {
    setTickets(INITIAL_TICKETS);
    setPayments(INITIAL_PAYMENTS);
    setReminders(INITIAL_REMINDERS);
  }, []);

  const value = React.useMemo<DemoWorkspaceContextValue>(
    () => ({
      shops: DEMO_SHOPS,
      activeShopId,
      setActiveShopId,
      activeShop,
      tickets: shopTickets,
      payments: shopPayments,
      reminders: shopReminders,
      team: shopTeam,
      metrics,
      recordPayment,
      markReminderSent,
      resetDemo,
    }),
    [
      activeShopId,
      activeShop,
      shopTickets,
      shopPayments,
      shopReminders,
      shopTeam,
      metrics,
      recordPayment,
      markReminderSent,
      resetDemo,
    ],
  );

  return <DemoWorkspaceContext.Provider value={value}>{children}</DemoWorkspaceContext.Provider>;
}

export function useDemoWorkspace() {
  const ctx = React.useContext(DemoWorkspaceContext);
  if (!ctx) {
    throw new Error("useDemoWorkspace must be used inside DemoWorkspaceProvider");
  }
  return ctx;
}
