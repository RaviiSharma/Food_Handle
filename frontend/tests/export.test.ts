import { describe, expect, it, vi } from "vitest";

const { textCalls, autoTableSpy } = vi.hoisted(() => ({
  textCalls: [] as string[],
  autoTableSpy: vi.fn(),
}));

vi.mock("jspdf", () => ({
  jsPDF: class MockJsPDF {
    internal = { pageSize: { getWidth: () => 297, getHeight: () => 210 } };
    lastAutoTable = { finalY: 50 };
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    text(value: string) {
      textCalls.push(value);
    }
    addPage() {}
    output() {
      return new Blob(["pdf"], { type: "application/pdf" });
    }
  },
}));

vi.mock("jspdf-autotable", () => ({
  default: autoTableSpy,
}));

import { exportOrderHistoryPdf } from "@/lib/export";

describe("exportOrderHistoryPdf", () => {
  it("uses ASCII Rs. currency (never ₹ glyph that breaks in Helvetica) and fits within printable width", async () => {
    textCalls.length = 0;
    autoTableSpy.mockClear();

    await exportOrderHistoryPdf(
      [
        {
          orderName: "Masala Dosa",
          date: "2025-01-01T10:00:00.000Z",
          category: "South Indian",
          price: 100,
          qty: 2,
          amount: 200,
        },
      ],
      { totalRevenue: 200, totalOrders: 1 },
    );

    const allText = textCalls.join(" ");
    expect(allText).toContain("Rs. 200.00");
    expect(allText).not.toContain("₹");

    expect(autoTableSpy).toHaveBeenCalledOnce();
    const options = autoTableSpy.mock.calls[0][1] as {
      body: Array<Array<string | number>>;
      tableWidth: number;
      columnStyles: Record<string, { cellWidth: number }>;
    };
    expect(options.body[0][4]).toBe("Rs. 100.00");
    expect(options.body[0][6]).toBe("Rs. 200.00");
    expect(options.tableWidth).toBe(273);

    const sumWidth = Object.values(options.columnStyles).reduce(
      (sum, style) => sum + style.cellWidth,
      0,
    );
    expect(sumWidth).toBe(273);
  });
});
