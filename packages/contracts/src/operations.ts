import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).default("");
const phone = z
  .string()
  .trim()
  .max(20)
  .refine((value) => {
    if (!value) return true;
    return /^(?:(?:\+91|0)?[6-9][0-9]{9}|\+91[1-5][0-9]{9}|0[1-5][0-9]{9})$/.test(
      value.replace(/[()\s-]/g, ""),
    );
  }, "Enter a valid Indian phone number.")
  .default("");

export const customerInput = z
  .object({
    name: z.string().trim().min(1, "Enter the customer's name.").max(150),
    phone,
    address: optionalText(400),
    city: optionalText(100),
    notes: optionalText(1000),
  })
  .strict();

export const shopSettingsInput = z
  .object({
    name: z.string().trim().min(2, "Enter a shop name.").max(100),
  })
  .strict();

export const pawnDraftInput = z
  .object({
    customerId: z.string().min(1).max(128),
    reference: z.string().trim().min(1, "Enter the ticket reference.").max(80),
    principalPaise: z.string().regex(/^[1-9][0-9]{0,13}$/, "Enter a positive principal amount."),
    rate: z
      .string()
      .trim()
      .regex(/^(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,4})?$/, "Enter the agreed interest rate."),
    ratePeriod: z.enum(["monthly", "annual"]),
    pledgeDate: z.string().date(),
    items: z
      .array(
        z
          .object({
            description: z.string().trim().min(1, "Describe the pledged item.").max(200),
            metal: z.enum(["gold", "silver", "other"]),
            grossWeight: z
              .string()
              .trim()
              .regex(
                /^(?:[0-9]{1,7}(?:\.[0-9]{1,3})?)?$/,
                "Use grams with up to three decimal places.",
              )
              .default(""),
            purity: optionalText(40),
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict();

export const operationsListQuery = z.object({
  q: z.string().trim().max(150).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  customerId: z.string().min(1).max(128).optional(),
});

export type CustomerInput = z.infer<typeof customerInput>;
export type CustomerRecord = CustomerInput & { id: string; createdAt: string };
export type PawnDraftInput = z.infer<typeof pawnDraftInput>;
export type PawnDraft = PawnDraftInput & { id: string; createdAt: string };
export type OperationsListQuery = z.infer<typeof operationsListQuery>;
export interface ShopTeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ShopInvitationRecord {
  id: string;
  email: string;
  role: "manager" | "cashier" | "appraiser";
  expiresAt: string;
  status: "pending" | "accepted" | "revoked" | "expired";
}

export interface WorkspaceNotification {
  id: string;
  kind: "team_joined";
  createdAt: string;
  readAt: string | null;
}

export interface NotificationFeed {
  items: WorkspaceNotification[];
  unreadCount: number;
}

export interface OperationsPage<T> {
  records: T[];
  page: number;
  hasNext: boolean;
}
