import type { NextFunction, Request, Response } from "express";
import { hasDangerousKeys } from "../utils/validation.js";
import { sendError } from "../utils/errors.js";

// Express 5 exposes req.query as a getter; inspect payloads and reject operator/prototype keys
export function rejectDangerousInput(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (
    hasDangerousKeys(req.body) ||
    hasDangerousKeys(req.query) ||
    hasDangerousKeys(req.params)
  ) {
    sendError(res, 400, "Invalid characters in request payload.");
    return;
  }
  next();
}
