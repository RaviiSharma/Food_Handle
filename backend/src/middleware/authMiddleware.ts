import jwt, { type JwtPayload } from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { getJwtSecret } from "../config/env.js";
import { sendError } from "../utils/errors.js";

export interface AdminTokenPayload extends JwtPayload {
  id: string;
  username: string;
  role: "admin";
}

declare global {
  namespace Express {
    interface Request {
      admin?: AdminTokenPayload;
    }
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authorization = req.headers.authorization;

  if (!authorization) {
    sendError(res, 401, "Admin login required.");
    return;
  }

  if (!authorization.startsWith("Bearer ")) {
    sendError(res, 401, "Invalid authorization format.");
    return;
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    sendError(res, 401, "Admin login required.");
    return;
  }

  let secret: string;
  try {
    secret = getJwtSecret();
  } catch (error) {
    console.error("JWT_SECRET configuration error:", (error as Error).message);
    sendError(res, 500, "Authentication service is not configured.");
    return;
  }

  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });

    if (!decoded || typeof decoded !== "object") {
      sendError(res, 401, "Invalid authentication token.");
      return;
    }

    const payload = decoded as Partial<AdminTokenPayload>;
    if (payload.role !== "admin") {
      sendError(res, 403, "Access denied. Admin permission required.");
      return;
    }

    req.admin = payload as AdminTokenPayload;
    next();
  } catch (error) {
    const err = error as Error;
    console.error("Admin authentication error:", err.message);

    if (err.name === "TokenExpiredError") {
      sendError(res, 401, "Your admin session has expired. Please login again.");
      return;
    }
    if (err.name === "JsonWebTokenError") {
      sendError(res, 401, "Invalid admin authentication token.");
      return;
    }
    sendError(res, 401, "Authentication failed. Please login again.");
  }
}
