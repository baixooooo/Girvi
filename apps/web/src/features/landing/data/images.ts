export interface EditorialAssetConfig {
  id: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  aspectRatio: string; // e.g. "4/3", "3/2", "4/5", "1/1"
  objectFit: "cover" | "contain";
  objectPosition?: string;
  priority?: "high" | "low" | "auto";
  caption?: string;
}

export const LANDING_IMAGES = {
  hero: {
    id: "hero",
    src: "/images/landing/hero.webp",
    alt: "Pawnshop owner sitting at his wooden desk working on a computer",
    width: 1482,
    height: 1516,
    aspectRatio: "1482/1516",
    objectFit: "contain",
    priority: "high",
  },
  heroOwner: {
    id: "hero-owner",
    src: "/images/landing/hero.webp",
    alt: "Pawnshop owner sitting at his wooden desk working on a computer",
    width: 1482,
    height: 1516,
    aspectRatio: "1482/1516",
    objectFit: "contain",
    priority: "high",
  },
  traditionalLedger: {
    id: "traditional-ledger",
    src: "/landing/traditional.webp",
    alt: "Pawnshop owner maintaining traditional pawn registers",
    width: 2048,
    height: 1529,
    aspectRatio: "2048/1529",
    objectFit: "contain",
  },
  pledgedJewellery: {
    id: "pledged-jewellery",
    src: "/images/landing/Jeweler.webp",
    alt: "Pledged 22K gold necklace and jewellery packets being weighed and verified",
    width: 1500,
    height: 1000,
    aspectRatio: "3/2",
    objectFit: "cover",
  },
  customerWelcome: {
    id: "customer-welcome",
    src: "/images/landing/customer-welcome.webp",
    alt: "Pawnshop owner warmly receiving customer at the counter",
    width: 1200,
    height: 900,
    aspectRatio: "4/3",
    objectFit: "cover",
  },
  paymentReceived: {
    id: "payment-received",
    src: "/images/landing/payment-received.webp",
    alt: "Counter transaction receipt generation with clear principal and interest allocation",
    width: 1200,
    height: 900,
    aspectRatio: "4/3",
    objectFit: "cover",
  },
  customerReminder: {
    id: "customer-reminder",
    src: "/images/landing/remainder.webp",
    alt: "Smartphone reminder card showing polite, warm upcoming payment notification",
    width: 1000,
    height: 1250,
    aspectRatio: "4/5",
    objectFit: "cover",
  },
  ownerDoodle: {
    id: "owner-doodle",
    src: "/images/landing/owner-doodle.webp",
    alt: "Minimalist brand vignette of thoughtful small-business pawnshop owner",
    width: 800,
    height: 800,
    aspectRatio: "1/1",
    objectFit: "contain",
  },
  closingTheShop: {
    id: "closing-the-shop",
    src: "/images/landing/closing-the-shop.webp",
    alt: "Pawnshop owner locking the wooden shop shutter with brass padlock at sunset",
    width: 1500,
    height: 1000,
    aspectRatio: "3/2",
    objectFit: "cover",
  },
} as const satisfies Record<string, EditorialAssetConfig>;

export type LandingImageKey = keyof typeof LANDING_IMAGES;
