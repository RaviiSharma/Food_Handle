"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ApiEnvelope, OrderHistoryResponse } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import {
  CATEGORIES,
  HISTORY_SORT_OPTIONS,
  LIMITS,
  POSITIVE_INT_PATTERN,
} from "@/lib/constants";
import { formatCurrency, formatDateTimeIST } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import AlertBanner from "./AlertBanner";
import Icon from "./Icon";
import Pagination from "./Pagination";

const PAGE_SIZE = LIMITS.HISTORY_PAGE_SIZE;

const EMPTY_RESULT: OrderHistoryResponse = {
  rows: [],
  kpis: { totalRevenue: 0, totalOrders: 0 },
  totalCount: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 0,
};

export default function OrderHistoryView() {
  const { setRightAction, handleAuthFailure } = useAdminDashboard();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [result, setResult] = useState<OrderHistoryResponse>(EMPTY_RESULT);
  const [loading, setLoading] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [exporting, setExporting] = useState<"" | "excel" | "pdf">("");
  const [error, setError] = useState("");

  useEffect(() => {
    setRightAction(null);
  }, [setRightAction]);

  const queryString = searchParams.toString();
  const rawPage = Number(searchParams.get("page") || 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const selectedCategory = searchParams.get("category") || "";
  const totalPages = Math.max(1, result.totalPages || 1);

  const categories = useMemo(() => {
    const values = new Set<string>(CATEGORIES);
    values.add("Uncategorized");
    if (selectedCategory) values.add(selectedCategory);
    return [...values];
  }, [selectedCategory]);

  function replaceParams(next: URLSearchParams) {
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  useEffect(() => {
    const requestedPage = searchParams.get("page");
    if (
      requestedPage &&
      (!POSITIVE_INT_PATTERN.test(requestedPage) ||
        !Number.isSafeInteger(Number(requestedPage)))
    ) {
      const normalized = new URLSearchParams(searchParams.toString());
      normalized.set("page", "1");
      replaceParams(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(queryString);
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));

    async function loadHistory() {
      try {
        setLoading(true);
        setError("");
        const response = await api.get<ApiEnvelope<OrderHistoryResponse>>(
          `/orders/history?${params.toString()}`,
        );
        const data = response.data?.data;
        if (!data || !Array.isArray(data.rows) || !data.kpis) {
          throw new Error("Invalid order history response.");
        }
        if (active) setResult(data);
      } catch (requestError) {
        if (handleAuthFailure(requestError)) return;
        if (active) {
          setError(
            getApiErrorMessage(
              requestError,
              "Unable to load order history. Please try again.",
            ),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    const timer = window.setTimeout(() => void loadHistory(), 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [queryString, page, handleAuthFailure]);

  function updateFilters(changes: Record<string, string>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.set("page", "1");
    replaceParams(next);
  }

  function resetFilters() {
    replaceParams(
      new URLSearchParams([
        ["sort", "newest"],
        ["page", "1"],
      ]),
    );
  }

  function goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > totalPages) return;
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(nextPage));
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  async function exportHistory(format: "excel" | "pdf") {
    try {
      setExporting(format);
      setError("");
      const params = new URLSearchParams(queryString);
      params.set("limit", String(PAGE_SIZE));
      params.set("export", "true");
      params.delete("page");

      const response = await api.get<ApiEnvelope<OrderHistoryResponse>>(
        `/orders/history?${params.toString()}`,
      );
      const data = response.data?.data;
      if (!data || !Array.isArray(data.rows) || !data.kpis) {
        throw new Error("Invalid order history export response.");
      }

      const { exportOrderHistoryExcel, exportOrderHistoryPdf } = await import(
        "@/lib/export"
      );
      if (format === "excel") {
        await exportOrderHistoryExcel(data.rows, data.kpis);
      } else {
        await exportOrderHistoryPdf(data.rows, data.kpis);
      }
    } catch (exportError) {
      if (handleAuthFailure(exportError)) return;
      setError(
        getApiErrorMessage(
          exportError,
          "Unable to export order history. Please try again.",
        ),
      );
    } finally {
      setExporting("");
    }
  }

  return (
    <>
      <section className="kpi-2x2 kpi-2col" aria-label="Order history summary">
        <article className="kpi-mini">
          <span className="kpi-mini-label">
            <span className="kpi-mini-icon" aria-hidden="true">₹</span> Total Revenue
          </span>
          <strong className="kpi-mini-val tabular">
            {formatCurrency(result.kpis.totalRevenue)}
          </strong>
          <small className="kpi-mini-sub">Excl. GST</small>
        </article>
        <article className="kpi-mini">
          <span className="kpi-mini-label">
            <span className="kpi-mini-icon" aria-hidden="true"><Icon name="clipboardList" size={15} /></span> Total Orders
          </span>
          <strong className="kpi-mini-val tabular">{result.kpis.totalOrders}</strong>
          <small className="kpi-mini-sub">Completed</small>
        </article>
      </section>

      <div className="export-row-2col">
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-block"
          disabled={Boolean(exporting)}
          onClick={() => void exportHistory("excel")}
        >
          <Icon name="fileSpreadsheet" size={16} />
          {exporting === "excel" ? "Preparing Excel..." : "Export Excel"}
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm btn-block"
          disabled={Boolean(exporting)}
          onClick={() => void exportHistory("pdf")}
        >
          <Icon name="fileText" size={16} />
          {exporting === "pdf" ? "Preparing PDF..." : "Export PDF"}
        </button>
      </div>

      <div className="search-wrap">
        <Icon className="search-glyph" name="search" size={17} />
        <input
          id="history-search"
          className="search-input search-input-sm"
          type="search"
          maxLength={100}
          aria-label="Search item or order"
          placeholder="Search by item or order..."
          value={searchParams.get("search") || ""}
          onChange={(event) => updateFilters({ search: event.target.value })}
        />
        <button
          type="button"
          className={`search-filter-icon${showAdvanced ? " is-active" : ""}`}
          aria-label="Toggle date and price filters"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((current) => !current)}
        >
          ⊞
        </button>
      </div>

      <div className="compact-dropdown-row">
        <select
          id="history-category"
          className="chip-select"
          aria-label="Category"
          value={selectedCategory}
          onChange={(event) => updateFilters({ category: event.target.value })}
        >
          <option value="">All Categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`chip-select-btn${showAdvanced ? " is-active" : ""}`}
          onClick={() => setShowAdvanced((current) => !current)}
        >
          Min–Max ₹ <Icon name="chevronDown" size={14} />
        </button>

        <select
          id="history-sort"
          className="chip-select"
          aria-label="Sort by"
          value={searchParams.get("sort") || "newest"}
          onChange={(event) => updateFilters({ sort: event.target.value })}
        >
          {HISTORY_SORT_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {showAdvanced && (
        <section className="card compact-filter-drawer" aria-label="Additional filters">
          <div className="history-filter-grid">
            <div className="field">
              <label htmlFor="history-min">Min ₹</label>
              <input
                id="history-min"
                className="input tabular"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={searchParams.get("minPrice") || ""}
                onChange={(event) =>
                  updateFilters({ minPrice: event.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="history-max">Max ₹</label>
              <input
                id="history-max"
                className="input tabular"
                type="number"
                min="0"
                step="0.01"
                placeholder="Any"
                value={searchParams.get("maxPrice") || ""}
                onChange={(event) =>
                  updateFilters({ maxPrice: event.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="history-from">From date</label>
              <input
                id="history-from"
                className="input"
                type="date"
                value={searchParams.get("fromDate") || ""}
                onChange={(event) =>
                  updateFilters({ fromDate: event.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="history-to">To date</label>
              <input
                id="history-to"
                className="input"
                type="date"
                value={searchParams.get("toDate") || ""}
                onChange={(event) =>
                  updateFilters({ toDate: event.target.value })
                }
              />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-soft btn-xs" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        </section>
      )}

      {error && <AlertBanner message={error} onDismiss={() => setError("")} />}

      <div className="list-meta-row">
        <div className="title-with-pill">
          <h2>Completed Order Items</h2>
          <span className="badge badge-neutral tabular">
            {result.totalCount} matching items
          </span>
        </div>
        {loading && <span className="spinner spinner-sm" aria-label="Loading history" />}
      </div>

      <section className="table-card">
        <div className="table-scroll">
          <table className="data-table history-compact-table">
            <caption className="visually-hidden">
              Completed order line items matching selected filters
            </caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Order Name</th>
                <th scope="col">Date</th>
                <th scope="col" className="hide-mobile">Category</th>
                <th scope="col" className="hide-mobile col-right">Price</th>
                <th scope="col" className="hide-mobile col-center">Qty</th>
                <th scope="col" className="col-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {!loading && result.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty-cell">
                    No completed order items match these filters.
                  </td>
                </tr>
              ) : (
                result.rows.map((row, index) => (
                  <tr key={`${row.date}-${row.orderName}-${index}`}>
                    <td className="tabular muted-cell">
                      {String((page - 1) * PAGE_SIZE + index + 1).padStart(2, "0")}
                    </td>
                    <td className="history-name-cell">
                      <strong>{row.orderName}</strong>
                    </td>
                    <td className="history-date-cell">
                      {formatDateTimeIST(row.date)}
                    </td>
                    <td className="hide-mobile">{row.category}</td>
                    <td className="hide-mobile col-right tabular">
                      {formatCurrency(row.price)}
                    </td>
                    <td className="hide-mobile col-center tabular">{row.qty}</td>
                    <td className="amount-cell col-right tabular">
                      {formatCurrency(row.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={goToPage}
        />
      </section>
    </>
  );
}
