import {
  customerInput,
  issueLoanInput,
  operationsListQuery,
  pawnDraftInput,
  type PermissionCode,
  postPaymentInput,
  releaseCollateralInput,
  reportQueryInput,
  settleLoanInput,
  shopSettingsInput,
  uploadSignatureInput,
} from "@girvii/contracts";
import { type NextFunction, type Request, type Response, Router } from "express";
import type { ZodType, ZodTypeDef } from "zod";

import { UnauthorizedError, ValidationError } from "../../common/errors/app-error.js";
import {
  blockDemoSideEffects,
  requireApproval,
  requireAuth,
  requirePermission,
  requireShopMember,
  resolveUser,
} from "../../middleware/auth.js";
import { operationsRepository as records, type OperationsScope } from "./operations.repository.js";

export const operationsRouter: Router = Router({ mergeParams: true });

operationsRouter.use(requireAuth, resolveUser, requireApproval, requireShopMember());

function parse<T>(schema: ZodType<T, ZodTypeDef, unknown>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new ValidationError(
      "Check the submitted fields.",
      result.error.issues.map((issue) => ({
        message: issue.message,
        field: issue.path.join("."),
        code: issue.code,
      })),
    );
  return result.data;
}

function operation<T>(
  permission: PermissionCode | null,
  handle: (scope: OperationsScope, req: Request) => Promise<T>,
  status = 200,
) {
  return [
    ...(permission ? [requirePermission(permission)] : []),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!req.user || !req.params.shopId) throw new UnauthorizedError();
        const data = await handle(
          { user: req.user, shopId: req.params.shopId, demoToken: req.demoToken },
          req,
        );
        res.status(status).json({ status: "success", data });
      } catch (error) {
        next(error);
      }
    },
  ] as const;
}

operationsRouter.get("/notifications", ...operation(null, (scope) => records.notifications(scope)));
operationsRouter.post(
  "/notifications/read",
  blockDemoSideEffects,
  ...operation(null, (scope) => records.readNotifications(scope)),
);
operationsRouter.post(
  "/notifications/:id/read",
  blockDemoSideEffects,
  ...operation(null, (scope, req) => records.readNotifications(scope, req.params.id ?? "")),
);

operationsRouter.get(
  "/settings",
  ...operation("settings:read", (scope) => records.getShopSettings(scope)),
);
operationsRouter.patch(
  "/settings",
  blockDemoSideEffects,
  ...operation("settings:update", (scope, req) =>
    records.updateShopSettings(scope, parse(shopSettingsInput, req.body)),
  ),
);

operationsRouter.get(
  "/dashboard",
  ...operation("dashboard:read", (scope, req) =>
    records.getDashboard(
      scope,
      typeof req.query.period === "string" ? req.query.period : "this_month",
    ),
  ),
);

operationsRouter.get(
  "/reports",
  ...operation("reports:read", (scope, req) =>
    records.getReports(scope, parse(reportQueryInput, req.query)),
  ),
);

operationsRouter.post(
  "/uploads/sign",
  ...operation("pawns:create", async (scope, req) =>
    records.createUploadSignature(scope, parse(uploadSignatureInput, req.body)),
  ),
);

operationsRouter.get(
  "/team/invitations",
  blockDemoSideEffects,
  ...operation("employees:read", (scope, req) =>
    records.listInvitations(scope, parse(operationsListQuery, req.query)),
  ),
);

operationsRouter.get(
  "/team",
  blockDemoSideEffects,
  ...operation("employees:read", (scope, req) =>
    records.listTeam(scope, parse(operationsListQuery, req.query)),
  ),
);

operationsRouter.get(
  "/customers",
  ...operation("customers:read", (scope, req) =>
    records.listCustomers(scope, parse(operationsListQuery, req.query)),
  ),
);
operationsRouter.get(
  "/customers/:id",
  ...operation("customers:read", (scope, req) => records.getCustomer(scope, req.params.id ?? "")),
);
operationsRouter.post(
  "/customers",
  ...operation(
    "customers:create",
    (scope, req) => records.createCustomer(scope, parse(customerInput, req.body)),
    201,
  ),
);
operationsRouter.patch(
  "/customers/:id",
  ...operation("customers:update", (scope, req) =>
    records.updateCustomer(scope, req.params.id ?? "", parse(customerInput, req.body)),
  ),
);
operationsRouter.get(
  "/pawns",
  ...operation("pawns:read", (scope, req) =>
    records.listPawns(scope, parse(operationsListQuery, req.query)),
  ),
);
operationsRouter.get(
  "/pawns/:id",
  ...operation("pawns:read", (scope, req) => records.getPawn(scope, req.params.id ?? "")),
);
operationsRouter.post(
  "/pawns",
  ...operation(
    "pawns:create",
    (scope, req) => records.createPawn(scope, parse(pawnDraftInput, req.body)),
    201,
  ),
);

operationsRouter.post(
  "/pawns/:id/issue",
  ...operation(
    "pawns:create",
    (scope, req) => {
      const parsed = parse(issueLoanInput, { ...req.body, pawnDraftId: req.params.id });
      const idempotencyKey = req.header("Idempotency-Key") || undefined;
      return records.issueLoan(scope, parsed, idempotencyKey);
    },
    201,
  ),
);

operationsRouter.get(
  "/loans/:id",
  ...operation("pawns:read", (scope, req) => records.getLoan(scope, req.params.id ?? "")),
);

operationsRouter.get(
  "/loans/:id/quote",
  ...operation("pawns:read", (scope, req) =>
    records.getLoanQuote(
      scope,
      req.params.id ?? "",
      typeof req.query.asOfDate === "string" ? req.query.asOfDate : undefined,
    ),
  ),
);

operationsRouter.post(
  "/loans/:id/settle",
  ...operation("pawns:update", (scope, req) => {
    const parsed = parse(settleLoanInput, req.body);
    const idempotencyKey = req.header("Idempotency-Key") || undefined;
    return records.settleLoan(scope, req.params.id ?? "", parsed, idempotencyKey);
  }),
);

operationsRouter.post(
  "/loans/:id/release-collateral",
  ...operation("inventory:release", (scope, req) => {
    const parsed = parse(releaseCollateralInput, req.body);
    const idempotencyKey = req.header("Idempotency-Key") || undefined;
    return records.releaseCollateral(scope, req.params.id ?? "", parsed, idempotencyKey);
  }),
);

operationsRouter.get(
  "/inventory",
  ...operation("inventory:read", (scope, req) =>
    records.listInventory(scope, {
      ...parse(operationsListQuery, req.query),
      metal: typeof req.query.metal === "string" ? req.query.metal : undefined,
      category: typeof req.query.category === "string" ? req.query.category : undefined,
    }),
  ),
);

operationsRouter.get(
  "/payments",
  ...operation("payments:read", (scope, req) =>
    records.listPayments(scope, parse(operationsListQuery, req.query)),
  ),
);

operationsRouter.post(
  "/payments",
  ...operation(
    "payments:create",
    (scope, req) => {
      const parsed = parse(postPaymentInput, req.body);
      const idempotencyKey = req.header("Idempotency-Key") || undefined;
      return records.createPayment(scope, parsed, idempotencyKey);
    },
    201,
  ),
);
