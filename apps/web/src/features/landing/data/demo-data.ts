export interface FictionalTicket {
  ticketNumber: string;
  customerName: string;
  phone: string;
  pledgedItem: string;
  grossWeight: number;
  netWeight: number;
  principalAmount: number;
  monthlyInterestRate: number; // e.g. 2.0%
  monthlyInterestAmount: number;
  issueDate: string;
  dueDate: string;
  vaultLocation: string;
  status: "Active" | "Aged" | "Closed";
}

export interface FictionalPayment {
  id: string;
  receiptNumber: string;
  date: string;
  ticketNumber: string;
  customerName: string;
  amount: number;
  type: "Interest" | "Partial Principal" | "Settlement";
  mode: "Cash" | "UPI";
}

export interface FictionalShop {
  id: string;
  name: string;
  location: string;
  activeTickets: number;
  totalPrincipal: number;
  monthlyInterest: number;
  staffCount: number;
  managerName: string;
  todayCollection: number;
}

export const DEMO_TICKETS: FictionalTicket[] = [
  {
    ticketNumber: "PN-1042",
    customerName: "Anandhi Ramanathan",
    phone: "+91 98401 23456",
    pledgedItem: "22K Gold Chain",
    grossWeight: 24.5,
    netWeight: 23.8,
    principalAmount: 25000,
    monthlyInterestRate: 2.0,
    monthlyInterestAmount: 500,
    issueDate: "15 Oct 2026",
    dueDate: "15 Nov 2026",
    vaultLocation: "Safe Box A-14",
    status: "Active",
  },
  {
    ticketNumber: "PN-1041",
    customerName: "Ramesh Kumar Patel",
    phone: "+91 97890 54321",
    pledgedItem: "22K Gold Bangles (Pair)",
    grossWeight: 42.0,
    netWeight: 41.2,
    principalAmount: 48000,
    monthlyInterestRate: 2.0,
    monthlyInterestAmount: 960,
    issueDate: "20 Oct 2026",
    dueDate: "20 Nov 2026",
    vaultLocation: "Safe Box B-02",
    status: "Active",
  },
  {
    ticketNumber: "PN-1040",
    customerName: "Sunita Devi Sharma",
    phone: "+91 94440 98765",
    pledgedItem: "Silver Puja Articles Set",
    grossWeight: 280.0,
    netWeight: 275.0,
    principalAmount: 12000,
    monthlyInterestRate: 2.5,
    monthlyInterestAmount: 300,
    issueDate: "28 Oct 2026",
    dueDate: "28 Nov 2026",
    vaultLocation: "Shelf C-08",
    status: "Active",
  },
  {
    ticketNumber: "PN-1039",
    customerName: "Rajesh Verma",
    phone: "+91 98840 11223",
    pledgedItem: "22K Gold Ring with Ruby",
    grossWeight: 14.8,
    netWeight: 13.5,
    principalAmount: 18500,
    monthlyInterestRate: 2.0,
    monthlyInterestAmount: 370,
    issueDate: "02 Nov 2026",
    dueDate: "02 Dec 2026",
    vaultLocation: "Safe Box A-09",
    status: "Active",
  },
  {
    ticketNumber: "PN-1038",
    customerName: "Meenakshi Sundaram",
    phone: "+91 99620 44556",
    pledgedItem: "22K Gold Bridal Necklace",
    grossWeight: 68.4,
    netWeight: 66.8,
    principalAmount: 75000,
    monthlyInterestRate: 1.75,
    monthlyInterestAmount: 1312,
    issueDate: "05 Nov 2026",
    dueDate: "05 Dec 2026",
    vaultLocation: "Safe Box A-01",
    status: "Active",
  },
];

export const DEMO_PAYMENTS: FictionalPayment[] = [
  {
    id: "pay-1",
    receiptNumber: "REC-8841",
    date: "20 Nov 2026",
    ticketNumber: "PN-1042",
    customerName: "Anandhi Ramanathan",
    amount: 1250,
    type: "Interest",
    mode: "UPI",
  },
  {
    id: "pay-2",
    receiptNumber: "REC-8840",
    date: "20 Nov 2026",
    ticketNumber: "PN-1036",
    customerName: "G. Venkatesh",
    amount: 15000,
    type: "Partial Principal",
    mode: "Cash",
  },
  {
    id: "pay-3",
    receiptNumber: "REC-8839",
    date: "19 Nov 2026",
    ticketNumber: "PN-1029",
    customerName: "P. Lakshmi",
    amount: 32400,
    type: "Settlement",
    mode: "Cash",
  },
  {
    id: "pay-4",
    receiptNumber: "REC-8838",
    date: "19 Nov 2026",
    ticketNumber: "PN-1041",
    customerName: "Ramesh Kumar Patel",
    amount: 960,
    type: "Interest",
    mode: "UPI",
  },
];

export const DEMO_SHOPS: FictionalShop[] = [
  {
    id: "shop-main",
    name: "Sri Lakshmi Jewellery & Pawnbrokers",
    location: "Main Bazaar Branch, Chennai",
    activeTickets: 142,
    totalPrincipal: 3840000,
    monthlyInterest: 92400,
    staffCount: 3,
    managerName: "R. Sundaram (Owner)",
    todayCollection: 34500,
  },
  {
    id: "shop-station",
    name: "Sri Lakshmi Pawnbrokers",
    location: "Station Road Branch, Tambaram",
    activeTickets: 89,
    totalPrincipal: 2160000,
    monthlyInterest: 51800,
    staffCount: 2,
    managerName: "P. Karthik (Branch Manager)",
    todayCollection: 18200,
  },
];
