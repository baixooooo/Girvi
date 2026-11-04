export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    id: "what-is-girvii",
    question: "What is Girvii?",
    answer:
      "Girvii is modern management software built specifically for Indian pawnshop owners. It replaces handwritten paper registers with a calm, organized digital workspace for tracking customer pledges, loan principal, monthly interest, partial repayments, and physical collateral in your vault.",
  },
  {
    id: "who-is-it-for",
    question: "Who is Girvii designed for?",
    answer:
      "Girvii is designed for independent pawnshop owners, gold loan shopkeepers, jewellers offering pledge services, and their counter employees. Whether you run a single neighborhood shop or multiple branches across town, Girvii fits your daily counter workflow.",
  },
  {
    id: "manage-multiple-shops",
    question: "Can I manage multiple pawnshops?",
    answer:
      "Yes. You can manage multiple shop branches under one single owner account. Switch between shops with one click to review daily cash books, pledge volumes, staff activity, and outstanding loans for each location.",
  },
  {
    id: "employee-access",
    question: "Can my employees use Girvii?",
    answer:
      "Yes. You can create separate logins for your branch managers, counter cashiers, and appraisers. You decide what each team member can see and do — for example, allowing cashiers to record everyday payments while keeping total business profits private to the owner.",
  },
  {
    id: "existing-ticket-numbers",
    question: "Can I use my existing pawn ticket numbers?",
    answer:
      "Yes. You can continue using your shop's existing ticket numbering sequence or book series (e.g., Book B #1042). You don't have to alter your numbering habits or disrupt your ongoing paper records when adopting Girvii.",
  },
  {
    id: "partial-repayments",
    question: "Can Girvii track partial repayments?",
    answer:
      "Yes. Girvii cleanly handles monthly interest payments, partial principal reductions, and final settlements. Every payment generates a receipt reference and automatically updates running balances so you and your borrower always have complete clarity.",
  },
  {
    id: "access-from-phone",
    question: "Can I access Girvii from my phone?",
    answer:
      "Yes. Girvii is designed to work smoothly in any modern web browser on your smartphone, tablet, laptop, or desktop computer. You can look up a customer's loan balance or locate a pledged item in the vault directly from your mobile device.",
  },
  {
    id: "download-or-print",
    question: "Can I download or print my records?",
    answer:
      "Direct printing and PDF statement downloads are planned for our upcoming release. You will be able to print traditional pawn receipts and export periodic register summaries directly from your account.",
  },
  {
    id: "is-girvii-free",
    question: "Is Girvii free?",
    answer:
      "Yes. Girvii is currently free to use for small-business pawnshop owners getting started. There are no setup fees, monthly subscription charges during our introductory period, or credit card requirements.",
  },
  {
    id: "how-to-get-started",
    question: "How do I get started?",
    answer:
      "Simply click 'Get started for free' to create your shop account. You can enter your shop details and begin recording customer pledges in just a few minutes.",
  },
];
