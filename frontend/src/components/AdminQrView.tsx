"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiEnvelope, TableQRCode } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { LIMITS, RESTAURANT } from "@/lib/constants";
import { extractList } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import Icon from "./Icon";

export default function AdminQrView() {
  const { setError, setRightAction, handleAuthFailure } = useAdminDashboard();
  const [count, setCount] = useState("10");
  const [qrCodes, setQrCodes] = useState<TableQRCode[]>([]);
  const [generating, setGenerating] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const countInputRef = useRef<HTMLInputElement>(null);

  const handleAddTableClick = useCallback(() => {
    setCount((current) => {
      const next = Math.min(LIMITS.MAX_QR_TABLES, Math.max(1, (Number(current) || 0) + 1));
      return String(next);
    });
    countInputRef.current?.focus();
  }, []);

  useEffect(() => {
    setRightAction(
      <button
        type="button"
        className="btn btn-secondary btn-xs topbar-pill-btn"
        onClick={handleAddTableClick}
      >
        + Add Table
      </button>,
    );
    return () => setRightAction(null);
  }, [setRightAction, handleAddTableClick]);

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

  async function exportQrPdf() {
    if (!qrCodes.length) {
      await generateQR();
      return;
    }
    try {
      setExportingPdf(true);
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const cols = 3;
      const cellW = 58;
      const cellH = 68;
      const startX = 16;
      const startY = 18;
      const perPage = 9;

      qrCodes.forEach((qr, index) => {
        if (index > 0 && index % perPage === 0) pdf.addPage();
        const slot = index % perPage;
        const col = slot % cols;
        const row = Math.floor(slot / cols);
        const x = startX + col * (cellW + 4);
        const y = startY + row * (cellH + 4);

        pdf.setDrawColor(229, 231, 235);
        pdf.roundedRect(x, y, cellW, cellH, 3, 3);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.text(`Table ${qr.tableNumber}`, x + cellW / 2, y + 8, { align: "center" });

        if (qr.dataUrl?.startsWith("data:image/png")) {
          pdf.addImage(qr.dataUrl, "PNG", x + 9, y + 12, 40, 40);
        }

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.text("Scan to view menu & order", x + cellW / 2, y + 58, { align: "center" });
        pdf.text(`${RESTAURANT.name}`, x + cellW / 2, y + 63, { align: "center" });
      });

      pdf.save(`g-veg-table-qrs-${qrCodes.length}.pdf`);
    } catch {
      setError("Unable to export QR PDF. Please try again.");
    } finally {
      setExportingPdf(false);
    }
  }

  const previewQr = qrCodes.find((q) => q.tableNumber === 7) ?? qrCodes[0];

  return (
    <>
      <p className="page-desc-muted qr-controls-card">
        Generate and manage printable table QR codes.
      </p>

      <div className="qr-action-strip qr-controls-card">
        <div className="qr-count-inline">
          <label htmlFor="qr-table-count" className="visually-hidden">
            Number of Tables
          </label>
          <input
            ref={countInputRef}
            id="qr-table-count"
            className="input input-xs tabular qr-count-field"
            type="number"
            min={1}
            max={LIMITS.MAX_QR_TABLES}
            value={count}
            onChange={(event) => setCount(event.target.value)}
            aria-label="Number of Tables"
          />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={generating || exportingPdf}
            onClick={() => void generateQR()}
          >
            {generating ? "Generating..." : "Generate QR Codes"}
          </button>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!qrCodes.length || exportingPdf}
          onClick={() => void exportQrPdf()}
        >
          <Icon name="fileText" size={16} /> {exportingPdf ? "Exporting..." : "Bulk Export PDF"}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!qrCodes.length}
          onClick={printQR}
        >
          <Icon name="printer" size={16} /> Print All
        </button>
      </div>

      {previewQr && (
        <section className="qr-preview-banner qr-controls-card" aria-label="Live scan preview">
          <div className="qr-preview-head">
            <span className="eyebrow">Live Scan Preview</span>
            <span className="qr-preview-active">Table {previewQr.tableNumber} Active</span>
          </div>

          <div className="qr-preview-body">
            <div className="qr-preview-code">
              {previewQr.dataUrl && (
                <img
                  src={previewQr.dataUrl}
                  alt={`Preview QR for Table ${previewQr.tableNumber}`}
                />
              )}
            </div>
            <div className="qr-preview-info">
              <strong>Table {previewQr.tableNumber}</strong>
              <p>Scan to view menu &amp; order • Works on iOS &amp; Android</p>
              <Link
                href={`/menu?table=${previewQr.tableNumber}`}
                className="qr-preview-link"
              >
                <Icon name="checkCircle" size={15} /> Scan-to-Table-{previewQr.tableNumber} verified • Test Scan Preview <Icon name="arrowRight" size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {qrCodes.length > 0 && (
        <>
          <div className="qr-grid">
            {qrCodes.map((qr) => (
              <article key={qr.tableNumber} className="qr-card">
                <div className="qr-card-head">
                  <h3>Table {qr.tableNumber}</h3>
                  <span className="badge badge-neutral">1 QR</span>
                </div>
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
                <p className="qr-url">Scan to order • /menu?table={qr.tableNumber}</p>
                <div className="qr-card-actions qr-download-btn">
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => downloadQR(qr.dataUrl, qr.tableNumber)}
                  >
                    <Icon name="download" size={15} /> Download
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={printQR}
                  >
                    <Icon name="printer" size={15} /> Print
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="qr-footer-strip qr-controls-card">
            <span>
              Tables 1 to {qrCodes.length} generated • Need custom table signs?
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={printQR}
            >
              Customize Sign
            </button>
          </div>
        </>
      )}
    </>
  );
}
