import { Router } from "express";

import { demoController } from "./demo.controller.js";

export const demoRouter: Router = Router();

// Public / Authenticated guest session entry point
demoRouter.post("/session", (req, res, next) => {
  demoController.createSession(req, res, next);
});

// Demo workspace data retrieval
demoRouter.get("/workspace", (req, res, next) => {
  demoController.getWorkspace(req, res, next);
});

// Isolated demo workspace reset
demoRouter.post("/reset", (req, res, next) => {
  demoController.resetWorkspace(req, res, next);
});
