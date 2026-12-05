export type TicketStatus = "Active" | "Due soon" | "Aged";
export type ItemCategory = "Gold" | "Silver" | "Diamond";
export type PaymentAllocationType = "Interest" | "Partial Principal" | "Settlement";
export type PaymentMode = "Cash" | "UPI";

export interface DemoShop {
  id: string;
  name: string;
  city: string;
  managerName: string;
  staffCount: number;
}

export interface DemoCustomer {
  id: string;
  name: string;
  phone: string;
  city: string;
  kycVerified: boolean;
}

export interface DemoTicket {
  id: string;
  ticketNumber: string;
  shopId: string;
  customerId: string;
  customerName: string;
  phone: string;
  pledgedItem: string;
  category: ItemCategory;
  purity: string;
  grossWeight: number;
  netWeight: number;
  principalAmount: number;
  principalPaid: number;
  monthlyInterestRate: number;
  interestAccrued: number;
  interestPaid: number;
  issueDate: string; // ISO YYYY-MM-DD
  dueDate: string; // ISO YYYY-MM-DD
  vaultSlot: string;
  status: TicketStatus;
}

export interface DemoPayment {
  id: string;
  receiptNumber: string;
  shopId: string;
  ticketNumber: string;
  customerName: string;
  date: string; // ISO YYYY-MM-DD
  amount: number;
  interestApplied: number;
  principalApplied: number;
  type: PaymentAllocationType;
  mode: PaymentMode;
}

export interface DemoReminder {
  id: string;
  shopId: string;
  ticketNumber: string;
  customerName: string;
  phone: string;
  dueDate: string; // ISO YYYY-MM-DD
  interestDue: number;
  status: "Pending" | "Sent";
}

export interface DemoTeamMember {
  id: string;
  shopId: string;
  name: string;
  role: "Owner" | "Manager" | "Counter Staff";
  permissions: string;
  lastActive: string;
}

export interface CashFlowPoint {
  label: string;
  collected: number;
  lent: number;
}

export const DEMO_TODAY = "2026-11-20";

export function formatINR(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `₹${safe.toLocaleString("en-IN")}`;
}

export function formatDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const day = parsed.getDate();
  const month = parsed.toLocaleString("en-IN", { month: "short" });
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export const DEMO_SHOPS: DemoShop[] = [
  {
    id: "shop-mylapore",
    name: "Sri Lakshmi Pawn Brokers",
    city: "Mylapore, Chennai",
    managerName: "Karthik Sundaram",
    staffCount: 4,
  },
  {
    id: "shop-tnagar",
    name: "Sri Lakshmi T. Nagar",
    city: "T. Nagar, Chennai",
    managerName: "Meenakshi Iyer",
    staffCount: 3,
  },
];

export const INITIAL_TICKETS: DemoTicket[] = [
  {
    id: "t-1042",
    ticketNumber: "PN-1042",
    shopId: "shop-mylapore",
    customerId: "c-1",
    customerName: "Anandhi Ramanathan",
    phone: "+91 98401 23456",
    pledgedItem: "22K Gold Thali Chain",
    category: "Gold",
    purity: "22K",
    grossWeight: 24.5,
    netWeight: 23.8,
    principalAmount: 145000,
    principalPaid: 0,
    monthlyInterestRate: 1.5,
    interestAccrued: 4350,
    interestPaid: 2175,
    issueDate: "2026-09-20",
    dueDate: "2026-11-22",
    vaultSlot: "A-01",
    status: "Due soon",
  },
  {
    id: "t-1041",
    ticketNumber: "PN-1041",
    shopId: "shop-mylapore",
    customerId: "c-2",
    customerName: "Ramesh Kumar Patel",
    phone: "+91 97890 54321",
    pledgedItem: "22K Gold Bangles (Pair)",
    category: "Gold",
    purity: "22K",
    grossWeight: 32.0,
    netWeight: 31.4,
    principalAmount: 180000,
    principalPaid: 20000,
    monthlyInterestRate: 1.5,
    interestAccrued: 5400,
    interestPaid: 5400,
    issueDate: "2026-09-10",
    dueDate: "2026-12-10",
    vaultSlot: "A-04",
    status: "Active",
  },
  {
    id: "t-1040",
    ticketNumber: "PN-1040",
    shopId: "shop-mylapore",
    customerId: "c-3",
    customerName: "Suresh Babu Naidu",
    phone: "+91 94441 88776",
    pledgedItem: "Silver Puja Thali Set",
    category: "Silver",
    purity: "925",
    grossWeight: 480.0,
    netWeight: 472.5,
    principalAmount: 38000,
    principalPaid: 0,
    monthlyInterestRate: 2.0,
    interestAccrued: 2280,
    interestPaid: 760,
    issueDate: "2026-08-05",
    dueDate: "2026-11-05",
    vaultSlot: "B-02",
    status: "Aged",
  },
  {
    id: "t-1039",
    ticketNumber: "PN-1039",
    shopId: "shop-mylapore",
    customerId: "c-4",
    customerName: "Kavitha Subramanian",
    phone: "+91 98842 11223",
    pledgedItem: "22K Gold Haram Necklace",
    category: "Gold",
    purity: "22K",
    grossWeight: 46.2,
    netWeight: 44.0,
    principalAmount: 265000,
    principalPaid: 15000,
    monthlyInterestRate: 1.5,
    interestAccrued: 7950,
    interestPaid: 7950,
    issueDate: "2026-09-28",
    dueDate: "2026-12-28",
    vaultSlot: "A-09",
    status: "Active",
  },
  {
    id: "t-1038",
    ticketNumber: "PN-1038",
    shopId: "shop-mylapore",
    customerId: "c-5",
    customerName: "Muruganandam V.",
    phone: "+91 99400 77412",
    pledgedItem: "18K Diamond Studs",
    category: "Diamond",
    purity: "18K",
    grossWeight: 6.4,
    netWeight: 5.8,
    principalAmount: 72000,
    principalPaid: 0,
    monthlyInterestRate: 1.75,
    interestAccrued: 2520,
    interestPaid: 1260,
    issueDate: "2026-09-21",
    dueDate: "2026-11-21",
    vaultSlot: "B-05",
    status: "Due soon",
  },
  {
    id: "t-1037",
    ticketNumber: "PN-1037",
    shopId: "shop-mylapore",
    customerId: "c-6",
    customerName: "Deepa Venkataraman",
    phone: "+91 98410 66554",
    pledgedItem: "22K Gold Kadas (2 pcs)",
    category: "Gold",
    purity: "22K",
    grossWeight: 28.4,
    netWeight: 28.0,
    principalAmount: 160000,
    principalPaid: 0,
    monthlyInterestRate: 1.5,
    interestAccrued: 4800,
    interestPaid: 4800,
    issueDate: "2026-10-02",
    dueDate: "2027-01-02",
    vaultSlot: "A-12",
    status: "Active",
  },
  {
    id: "t-2018",
    ticketNumber: "PN-2018",
    shopId: "shop-tnagar",
    customerId: "c-7",
    customerName: "Lakshmi Narayanan",
    phone: "+91 98409 33110",
    pledgedItem: "22K Gold Oddiyanam Belt",
    category: "Gold",
    purity: "22K",
    grossWeight: 68.0,
    netWeight: 66.5,
    principalAmount: 390000,
    principalPaid: 40000,
    monthlyInterestRate: 1.5,
    interestAccrued: 11700,
    interestPaid: 11700,
    issueDate: "2026-09-12",
    dueDate: "2026-12-12",
    vaultSlot: "T-01",
    status: "Active",
  },
  {
    id: "t-2017",
    ticketNumber: "PN-2017",
    shopId: "shop-tnagar",
    customerId: "c-8",
    customerName: "Arjun Deshmukh",
    phone: "+91 97901 44552",
    pledgedItem: "22K Gold Signet Ring",
    category: "Gold",
    purity: "22K",
    grossWeight: 12.2,
    netWeight: 12.2,
    principalAmount: 68000,
    principalPaid: 0,
    monthlyInterestRate: 1.5,
    interestAccrued: 2040,
    interestPaid: 1020,
    issueDate: "2026-09-23",
    dueDate: "2026-11-23",
    vaultSlot: "T-03",
    status: "Due soon",
  },
];

export const INITIAL_PAYMENTS: DemoPayment[] = [
  {
    id: "pay-1",
    receiptNumber: "REC-8824",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1041",
    customerName: "Ramesh Kumar Patel",
    date: "2026-11-20",
    amount: 25400,
    interestApplied: 5400,
    principalApplied: 20000,
    type: "Partial Principal",
    mode: "UPI",
  },
  {
    id: "pay-2",
    receiptNumber: "REC-8823",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1037",
    customerName: "Deepa Venkataraman",
    date: "2026-11-20",
    amount: 4800,
    interestApplied: 4800,
    principalApplied: 0,
    type: "Interest",
    mode: "Cash",
  },
  {
    id: "pay-3",
    receiptNumber: "REC-8822",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1039",
    customerName: "Kavitha Subramanian",
    date: "2026-11-18",
    amount: 22950,
    interestApplied: 7950,
    principalApplied: 15000,
    type: "Partial Principal",
    mode: "UPI",
  },
  {
    id: "pay-4",
    receiptNumber: "REC-8821",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1042",
    customerName: "Anandhi Ramanathan",
    date: "2026-10-20",
    amount: 2175,
    interestApplied: 2175,
    principalApplied: 0,
    type: "Interest",
    mode: "Cash",
  },
  {
    id: "pay-5",
    receiptNumber: "REC-8820",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1038",
    customerName: "Muruganandam V.",
    date: "2026-10-21",
    amount: 1260,
    interestApplied: 1260,
    principalApplied: 0,
    type: "Interest",
    mode: "UPI",
  },
  {
    id: "pay-6",
    receiptNumber: "REC-8819",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1040",
    customerName: "Suresh Babu Naidu",
    date: "2026-09-05",
    amount: 760,
    interestApplied: 760,
    principalApplied: 0,
    type: "Interest",
    mode: "Cash",
  },
  {
    id: "pay-7",
    receiptNumber: "REC-9104",
    shopId: "shop-tnagar",
    ticketNumber: "PN-2018",
    customerName: "Lakshmi Narayanan",
    date: "2026-11-20",
    amount: 51700,
    interestApplied: 11700,
    principalApplied: 40000,
    type: "Partial Principal",
    mode: "UPI",
  },
  {
    id: "pay-8",
    receiptNumber: "REC-9103",
    shopId: "shop-tnagar",
    ticketNumber: "PN-2017",
    customerName: "Arjun Deshmukh",
    date: "2026-10-23",
    amount: 1020,
    interestApplied: 1020,
    principalApplied: 0,
    type: "Interest",
    mode: "Cash",
  },
];

export const INITIAL_REMINDERS: DemoReminder[] = [
  {
    id: "rem-1",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1040",
    customerName: "Suresh Babu Naidu",
    phone: "+91 94441 88776",
    dueDate: "2026-11-05",
    interestDue: 1520,
    status: "Pending",
  },
  {
    id: "rem-2",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1038",
    customerName: "Muruganandam V.",
    phone: "+91 99400 77412",
    dueDate: "2026-11-21",
    interestDue: 1260,
    status: "Pending",
  },
  {
    id: "rem-3",
    shopId: "shop-mylapore",
    ticketNumber: "PN-1042",
    customerName: "Anandhi Ramanathan",
    phone: "+91 98401 23456",
    dueDate: "2026-11-22",
    interestDue: 2175,
    status: "Pending",
  },
  {
    id: "rem-4",
    shopId: "shop-tnagar",
    ticketNumber: "PN-2017",
    customerName: "Arjun Deshmukh",
    phone: "+91 97901 44552",
    dueDate: "2026-11-23",
    interestDue: 1020,
    status: "Pending",
  },
];

export const DEMO_TEAM: DemoTeamMember[] = [
  {
    id: "tm-1",
    shopId: "shop-mylapore",
    name: "Rajeshwari Venkat",
    role: "Owner",
    permissions: "Full audit, rates, vault, staff",
    lastActive: "Online now",
  },
  {
    id: "tm-2",
    shopId: "shop-mylapore",
    name: "Karthik Sundaram",
    role: "Manager",
    permissions: "Pledges, repayments, releases",
    lastActive: "12m ago",
  },
  {
    id: "tm-3",
    shopId: "shop-mylapore",
    name: "Prakash N.",
    role: "Counter Staff",
    permissions: "New tickets, interest receipts",
    lastActive: "1h ago",
  },
  {
    id: "tm-4",
    shopId: "shop-tnagar",
    name: "Meenakshi Iyer",
    role: "Manager",
    permissions: "Pledges, repayments, releases",
    lastActive: "Online now",
  },
];

export const CASH_FLOW_7D: CashFlowPoint[] = [
  { label: "14 Nov", collected: 18500, lent: 42000 },
  { label: "15 Nov", collected: 24200, lent: 35000 },
  { label: "16 Nov", collected: 14800, lent: 28000 },
  { label: "17 Nov", collected: 31400, lent: 60000 },
  { label: "18 Nov", collected: 22950, lent: 45000 },
  { label: "19 Nov", collected: 27600, lent: 38000 },
  { label: "20 Nov", collected: 30200, lent: 50000 },
];

export const CASH_FLOW_30D: CashFlowPoint[] = [
  { label: "Wk 1", collected: 112000, lent: 195000 },
  { label: "Wk 2", collected: 138400, lent: 240000 },
  { label: "Wk 3", collected: 124900, lent: 185000 },
  { label: "Wk 4", collected: 169650, lent: 298000 },
];

export const DEMO_TICKETS = INITIAL_TICKETS;

export function deriveTicketBalances(ticket: DemoTicket) {
  const outstandingPrincipal = Math.max(0, ticket.principalAmount - ticket.principalPaid);
  const outstandingInterest = Math.max(0, ticket.interestAccrued - ticket.interestPaid);
  const totalBalance = outstandingPrincipal + outstandingInterest;
  return { outstandingPrincipal, outstandingInterest, totalBalance };
}

export function deriveShopMetrics(shopId: string, tickets: DemoTicket[], payments: DemoPayment[]) {
  const shopTickets = tickets.filter((t) => t.shopId === shopId);
  const shopPayments = payments.filter((p) => p.shopId === shopId);

  const outstandingPrincipal = shopTickets.reduce(
    (sum, t) => sum + Math.max(0, t.principalAmount - t.principalPaid),
    0,
  );
  const interestCollected = shopPayments.reduce((sum, p) => sum + p.interestApplied, 0);
  const activeTicketsCount = shopTickets.length;
  const todaysCollections = shopPayments
    .filter((p) => p.date === DEMO_TODAY)
    .reduce((sum, p) => sum + p.amount, 0);

  const categoryCounts: Record<ItemCategory, number> = {
    Gold: 0,
    Silver: 0,
    Diamond: 0,
  };
  for (const t of shopTickets) {
    categoryCounts[t.category] += 1;
  }

  return {
    outstandingPrincipal,
    interestCollected,
    activeTicketsCount,
    todaysCollections,
    categoryCounts,
  };
}
