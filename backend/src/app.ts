import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";

import menuRoutes from "./routes/menuRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import tableRoutes from "./routes/tableRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";

import { getAllowedOrigins } from "./config/env.js";
import { rejectDangerousInput } from "./middleware/sanitize.js";
import { sendError } from "./utils/errors.js";

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    }),
  );

  app.use((_req, res, next) => {
    res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        console.error(`CORS blocked origin: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Order-Tracking-Token",
      ],
    }),
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(rejectDangerousInput);

  app.get("/", (_req, res) => {
    res.json({ ok: true, service: "G.VEG API" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/menu", menuRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/tables", tableRoutes);
  app.use("/api/invoices", invoiceRoutes);

  app.use((_req, res) => {
    sendError(res, 404, "API endpoint not found.");
  });

  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Server error:", err.message);

    if (err.message === "Not allowed by CORS") {
      sendError(res, 403, "Request blocked by server security policy.");
      return;
    }

    if (err instanceof SyntaxError && err.status === 400 && err.type === "entity.parse.failed") {
      sendError(res, 400, "Invalid JSON request.");
      return;
    }

    if (err.type === "entity.too.large") {
      sendError(res, 413, "Request payload is too large.");
      return;
    }

    sendError(res, 500, "Internal server error. Please try again.");
  });

  return app;
}
