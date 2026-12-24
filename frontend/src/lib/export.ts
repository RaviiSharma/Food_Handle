import type { OrderHistoryKpis, OrderHistoryRow } from "@/types";
import { formatDateTimeIST, neutralizeSpreadsheetFormula } from "./format";

const COLUMNS = ["#", "Order name", "Date", "Category", "Price", "Qty", "Amount"];

// jsPDF's standard Helvetica font does not contain the Unicode ₹ glyph (renders as superscript ¹).
// Use plain ASCII "Rs. " with standard en-IN grouping for crisp PDF rendering.
function formatPdfCurrency(value: number | undefined): string {
  const num = Number(value || 0);
  const formatted = (Number.isFinite(num) ? num : 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `Rs. ${formatted}`;
}

function validateExportData(rows: OrderHistoryRow[], kpis: OrderHistoryKpis): void {
  if (!Array.isArray(rows) || !kpis) {
    throw new Error("Order history export data is incomplete.");
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createFilename(extension: "xlsx" | "pdf"): string {
  return `order-history-${new Date().toISOString().slice(0, 10)}.${extension}`;
}

export async function exportOrderHistoryExcel(
  rows: OrderHistoryRow[],
  kpis: OrderHistoryKpis,
): Promise<void> {
  validateExportData(rows, kpis);

  const excelModule = await import("exceljs");
  const ExcelJS = excelModule.default || excelModule;
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Order History");

  worksheet.mergeCells("A1:G1");
  worksheet.getCell("A1").value = "Completed Order History";
  worksheet.getCell("A1").font = { bold: true, size: 16 };

  worksheet.getRow(2).values = [
    "Total Revenue (excluding GST)",
    Number(kpis.totalRevenue || 0),
    "",
    "Total Orders",
    Number(kpis.totalOrders || 0),
  ];
  worksheet.getRow(2).font = { bold: true };

  worksheet.addRow([]);
  const headerRow = worksheet.addRow(COLUMNS);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFB52A30" },
  };

  rows.forEach((row, index) => {
    worksheet.addRow([
      index + 1,
      neutralizeSpreadsheetFormula(row.orderName || "Order item"),
      row.date ? new Date(row.date) : "",
      neutralizeSpreadsheetFormula(row.category || "Uncategorized"),
      Number(row.price || 0),
      Number(row.qty || 0),
      Number(row.amount || 0),
    ]);
  });

  const footerStart = worksheet.rowCount + 2;
  worksheet.getCell(`A${footerStart}`).value = "Total Revenue (excluding GST)";
  worksheet.getCell(`B${footerStart}`).value = Number(kpis.totalRevenue || 0);
  worksheet.getCell(`D${footerStart}`).value = "Total Orders";
  worksheet.getCell(`E${footerStart}`).value = Number(kpis.totalOrders || 0);
  worksheet.getRow(footerStart).font = { bold: true };

  worksheet.columns = [
    { width: 8 },
    { width: 30 },
    { width: 24 },
    { width: 22 },
    { width: 16, style: { numFmt: '"₹"#,##0.00' } },
    { width: 10 },
    { width: 18, style: { numFmt: '"₹"#,##0.00' } },
  ];
  worksheet.getColumn(3).numFmt = "dd mmm yyyy hh:mm";

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    createFilename("xlsx"),
  );
}

export async function exportOrderHistoryPdf(
  rows: OrderHistoryRow[],
  kpis: OrderHistoryKpis,
): Promise<void> {
  validateExportData(rows, kpis);

  const [pdfModule, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const { jsPDF } = pdfModule;
  const autoTable = autoTableModule.default;

  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const marginX = 12;
  const printableWidth = pageWidth - marginX * 2;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.setTextColor(36, 27, 27);
  pdf.text("Completed Order History", marginX, 16);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(80, 68, 68);
  pdf.text(
    `Total Revenue (excluding GST): ${formatPdfCurrency(kpis.totalRevenue)}`,
    marginX,
    23,
  );
  pdf.text(
    `Total Orders: ${Number(kpis.totalOrders || 0)}`,
    pageWidth - marginX,
    23,
    { align: "right" },
  );

  // Explicit widths summing strictly to printableWidth (273mm on A4 landscape)
  const fixedWidths = {
    index: 12,
    date: 44,
    category: 40,
    price: 34,
    qty: 16,
    amount: 36,
  };
  const orderNameWidth = Math.max(
    40,
    printableWidth -
      fixedWidths.index -
      fixedWidths.date -
      fixedWidths.category -
      fixedWidths.price -
      fixedWidths.qty -
      fixedWidths.amount,
  );

  autoTable(pdf, {
    head: [COLUMNS],
    body: rows.map((row, index) => [
      index + 1,
      row.orderName || "Order item",
      row.date ? formatDateTimeIST(row.date) : "",
      row.category || "Uncategorized",
      formatPdfCurrency(row.price),
      Number(row.qty || 0),
      formatPdfCurrency(row.amount),
    ]),
    startY: 29,
    tableWidth: printableWidth,
    margin: { left: marginX, right: marginX, top: 14, bottom: 14 },
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [181, 42, 48],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: fixedWidths.index, halign: "center" },
      1: { cellWidth: orderNameWidth, halign: "left" },
      2: { cellWidth: fixedWidths.date, halign: "left" },
      3: { cellWidth: fixedWidths.category, halign: "left" },
      4: { cellWidth: fixedWidths.price, halign: "right" },
      5: { cellWidth: fixedWidths.qty, halign: "center" },
      6: { cellWidth: fixedWidths.amount, halign: "right" },
    },
    didParseCell(hookData) {
      if (hookData.section === "head") {
        if (hookData.column.index === 0 || hookData.column.index === 5) {
          hookData.cell.styles.halign = "center";
        } else if (hookData.column.index === 4 || hookData.column.index === 6) {
          hookData.cell.styles.halign = "right";
        }
      }
    },
  });

  const lastTable = (pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let footerY = (lastTable?.finalY ?? 30) + 10;

  if (footerY > pageHeight - 12) {
    pdf.addPage();
    footerY = 18;
  }

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(36, 27, 27);
  pdf.text(
    `Total Revenue (excluding GST): ${formatPdfCurrency(kpis.totalRevenue)}`,
    marginX,
    footerY,
  );
  pdf.text(
    `Total Orders: ${Number(kpis.totalOrders || 0)}`,
    pageWidth - marginX,
    footerY,
    { align: "right" },
  );

  downloadBlob(pdf.output("blob"), createFilename("pdf"));
}
