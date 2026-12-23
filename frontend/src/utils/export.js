const COLUMNS = [
  "#",
  "Order name",
  "Date",
  "Category",
  "Price",
  "Qty",
  "Amount",
];

const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function formatDate(value) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function validateExportData(rows, kpis) {
  if (!Array.isArray(rows) || !kpis) {
    throw new Error("Order history export data is incomplete.");
  }
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function createFilename(extension) {
  return `order-history-${new Date().toISOString().slice(0, 10)}.${extension}`;
}

export async function exportOrderHistoryExcel(rows, kpis) {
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
    fgColor: { argb: "FF202124" },
  };

  rows.forEach((row, index) => {
    worksheet.addRow([
      index + 1,
      row.orderName || "Order item",
      row.date ? new Date(row.date) : "",
      row.category || "Uncategorized",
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

export async function exportOrderHistoryPdf(rows, kpis) {
  validateExportData(rows, kpis);

  const [pdfModule, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const { jsPDF } = pdfModule;
  const autoTable = autoTableModule.default;
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();

  pdf.setFontSize(16);
  pdf.text("Completed Order History", 14, 16);
  pdf.setFontSize(10);
  pdf.text(
    `Total Revenue (excluding GST): ${formatCurrency(kpis.totalRevenue)}`,
    14,
    24,
  );
  pdf.text(
    `Total Orders: ${Number(kpis.totalOrders || 0)}`,
    pageWidth - 14,
    24,
    { align: "right" },
  );

  autoTable(pdf, {
    head: [COLUMNS],
    body: rows.map((row, index) => [
      index + 1,
      row.orderName || "Order item",
      row.date ? formatDate(row.date) : "",
      row.category || "Uncategorized",
      formatCurrency(row.price),
      Number(row.qty || 0),
      formatCurrency(row.amount),
    ]),
    startY: 30,
    margin: { left: 12, right: 12 },
    styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [32, 33, 36] },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: "auto" },
      2: { cellWidth: 42 },
      3: { cellWidth: 38 },
      4: { cellWidth: 30, halign: "right" },
      5: { cellWidth: 18, halign: "right" },
      6: { cellWidth: 32, halign: "right" },
    },
  });

  let footerY = pdf.lastAutoTable.finalY + 10;

  if (footerY > pdf.internal.pageSize.getHeight() - 10) {
    pdf.addPage();
    footerY = 18;
  }

  pdf.setFontSize(10);
  pdf.text(
    `Total Revenue (excluding GST): ${formatCurrency(kpis.totalRevenue)}    Total Orders: ${Number(kpis.totalOrders || 0)}`,
    14,
    footerY,
  );
  downloadBlob(pdf.output("blob"), createFilename("pdf"));
}
