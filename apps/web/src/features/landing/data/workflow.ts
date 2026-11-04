import type { EditorialAssetConfig } from "./images.js";
import { LANDING_IMAGES } from "./images.js";

export interface WorkflowStage {
  step: string;
  title: string;
  description: string;
  image?: EditorialAssetConfig;
}

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    step: "01",
    title: "Add a customer",
    description: "Keep customer information organized.",
    image: LANDING_IMAGES.customerWelcome,
  },
  {
    step: "02",
    title: "Create a pawn ticket",
    description: "Record pledged items and agreed loan terms.",
    image: LANDING_IMAGES.pledgedJewellery,
  },
  {
    step: "03",
    title: "Record repayments",
    description: "Track payments and outstanding balances.",
    image: LANDING_IMAGES.paymentReceived,
  },
  {
    step: "04",
    title: "Return pledged items",
    description: "Complete the pledge and return the jewellery once all dues are settled.",
    image: LANDING_IMAGES.pledgedJewellery,
  },
];
