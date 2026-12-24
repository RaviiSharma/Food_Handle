"use client";

import { useState } from "react";
import type { ApiEnvelope, TableQRCode } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { LIMITS } from "@/lib/constants";
import { extractList } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";

export default function AdminQrView() {
  const { setError, handleAuthFailure } = useAdminDashboard();
  const [count, setCount] = useState("10");
  const [qrCodes, setQrCodes] = useState<TableQRCode[]>([]);
  const [generating, setGenerating] = useState(false);

  async function generateQR() {
    setError("");
    const parsed = Number(count);

    if (count.trim() === "" || !Number.isInteger(parsed)) {
      setError("Please enter a valid number of tables.");
      return;
    }
    if (parsed < 1) {
      setError("Number of tables must be at least 1.");
      return;
    }
    if (parsed > LIMITS.MAX_QR_TABLES) {
      setError(
        `You can generate a maximum of ${LIMITS.MAX_QR_TABLES} table QR codes at once.`,
      );
      return;
    }

    try {
      setGenerating(true);
      const response = await api.get<TableQRCode[] | ApiEnvelope<TableQRCode[]>>(
        `/tables/qr?count=${parsed}`,
      );
      setQrCodes(extractList(response.data));
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(
        getApiErrorMessage(requestError, "Unable to generate table QR codes."),
      );
    } finally {
      setGenerating(false);
    }
  }

  function downloadQR(dataUrl: string | undefined, tableNumber: number) {
    if (!dataUrl || !dataUrl.startsWith("data:image/")) {
      setError(`QR image for Table ${tableNumber} is unavailable.`);
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `g-veg-table-${tableNumber}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function printQR() {
    if (!qrCodes.length) {
      setError("Generate QR codes before printing.");
      return;
    }
    window.print();
  }

  return (
    <>
      <section className="card qr-controls-card">
        <div className="qr-controls">
          <div>
            <h2>Generate Table QR Codes</h2>
            <p className="card-sub">
              Each QR code opens the menu with its table number automatically.
            </p>
          </div>

          <div className="qr-form-row">
            <div className="field">
              <label htmlFor="qr-table-count">Number of Tables</label>
              <input
                id="qr-table-count"
                className="input tabular"
                type="number"
                min={1}
                max={LIMITS.MAX_QR_TABLES}
                value={count}
                onChange={(event) => setCount(event.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={generating}
              onClick={() => void generateQR()}
            >
              {generating ? "Generating..." : "Generate QR Codes"}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!qrCodes.length}
              onClick={printQR}
            >
              🖨️ Print
            </button>
          </div>
        </div>
      </section>

      {qrCodes.length > 0 && (
        <>
          <div className="toolbar qr-result-head">
            <div>
              <h2>Generated QR Codes</h2>
              <p>{qrCodes.length} table QR codes ready.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={printQR}>
              🖨️ Print All
            </button>
          </div>

          <div className="qr-grid">
            {qrCodes.map((qr) => (
              <article key={qr.tableNumber} className="qr-card">
                <h3>Table {qr.tableNumber}</h3>
                <div className="qr-img-box">
                  {qr.dataUrl ? (
                    <img
                      src={qr.dataUrl}
                      alt={`QR code for Table ${qr.tableNumber}`}
                    />
                  ) : (
                    <span>QR unavailable</span>
                  )}
                </div>
                <p className="qr-url">/menu?table={qr.tableNumber}</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm btn-block qr-download-btn"
                  onClick={() => downloadQR(qr.dataUrl, qr.tableNumber)}
                >
                  ↓ Download QR
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  );
}
