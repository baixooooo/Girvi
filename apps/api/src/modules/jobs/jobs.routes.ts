import { runJobInput } from "@girvii/contracts";
import { type NextFunction, type Request, type Response, Router } from "express";

import { UnauthorizedError, ValidationError } from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import { jobRunner } from "./job.runner.js";

export const jobsRouter: Router = Router();

const DEFAULT_DEV_SECRET = "girvii_dev_scheduler_secret_2026";

function authenticateScheduler(req: Request, _res: Response, next: NextFunction) {
  const secretHeader = req.header("X-Scheduler-Secret");
  const authHeader = req.header("Authorization");
  const configuredSecret = process.env.SCHEDULER_SECRET || (env.NODE_ENV !== "production" ? DEFAULT_DEV_SECRET : "");

  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  const provided = secretHeader || bearerToken;

  if (configuredSecret && provided === configuredSecret) {
    return next();
  }

  // Also permit platform_admin if signed in via standard session/token
  if (req.user && req.user.role === "platform_admin") {
    return next();
  }

  throw new UnauthorizedError("Invalid or missing scheduler authorization.");
}

jobsRouter.get("/", authenticateScheduler, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const jobs = await jobRunner.listJobs();
    res.json({ status: "success", data: jobs });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/run", authenticateScheduler, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = runJobInput.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid job run parameters.",
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      );
    }

    const { jobName, asOfDate, inactivityDays } = parsed.data;
    const result = await jobRunner.runJob(jobName, {
      asOfDate,
      inactivityDays,
      demoToken: req.header("X-Demo-Token") || undefined,
    });

    res.json({ status: "success", data: result });
  } catch (err) {
    next(err);
  }
});

jobsRouter.post("/:name/run", authenticateScheduler, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobName = req.params.name ?? "";
    const asOfDate = typeof req.body?.asOfDate === "string" ? req.body.asOfDate : undefined;
    const inactivityDays = typeof req.body?.inactivityDays === "number" ? req.body.inactivityDays : undefined;

    const result = await jobRunner.runJob(jobName, {
      asOfDate,
      inactivityDays,
      demoToken: req.header("X-Demo-Token") || undefined,
    });

    res.json({ status: "success", data: result });
  } catch (err) {
    next(err);
  }
});
