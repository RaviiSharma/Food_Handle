import QRCode from "qrcode";
import type { Request, Response } from "express";
import { LIMITS } from "../config/constants.js";
import { getPrimaryClientUrl } from "../config/env.js";
import { sendError } from "../utils/errors.js";
import { parsePositiveInteger } from "../utils/validation.js";

export async function getTableQRCodes(req: Request, res: Response): Promise<Response> {
  try {
    const rawCount = req.query.count;
    if (rawCount === undefined || rawCount === null || rawCount === "") {
      return sendError(res, 400, "Number of tables is required.");
    }

    const parsed = parsePositiveInteger(
      rawCount,
      "Number of tables",
      1,
      LIMITS.MAX_QR_TABLES,
    );

    if ("error" in parsed) {
      return sendError(
        res,
        400,
        parsed.error === `Number of tables cannot exceed ${LIMITS.MAX_QR_TABLES}.`
          ? `You can generate a maximum of ${LIMITS.MAX_QR_TABLES} table QR codes at once.`
          : parsed.error,
      );
    }

    const baseUrl = getPrimaryClientUrl().replace(/\/+$/, "");
    const count = parsed.value;
    const tables = await Promise.all(
      Array.from({ length: count }, async (_, index) => {
        const tableNumber = index + 1;
        const url = `${baseUrl}/menu?table=${tableNumber}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 500,
          margin: 2,
          errorCorrectionLevel: "M",
        });
        return { tableNumber, url, dataUrl };
      }),
    );

    return res.status(200).json({
      success: true,
      count: tables.length,
      data: tables,
    });
  } catch (error) {
    console.error("Table QR generation error:", error);
    return sendError(
      res,
      500,
      "Unable to generate table QR codes. Please try again.",
    );
  }
}
