import type { NextFunction, Request, Response } from "express";

export function sendError(
  res: Response,
  status: number,
  message: string,
  extra?: Record<string, unknown>,
): Response {
  return res.status(status).json({
    success: false,
    message,
    ...extra,
  });
}

export function validationError(
  res: Response,
  message: string,
  field?: string,
): Response {
  return sendError(res, 400, message, field ? { field } : undefined);
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  status = 200,
  extra?: Record<string, unknown>,
): Response {
  return res.status(status).json({
    success: true,
    ...extra,
    data,
  });
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function getMongoErrorCode(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}
