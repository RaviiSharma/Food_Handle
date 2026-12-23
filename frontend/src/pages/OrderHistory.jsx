import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import api from "../api.js";

const PAGE_SIZE = 20;

const SORT_OPTIONS = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["name_asc", "Name A–Z"],
  ["name_desc", "Name Z–A"],
  ["price_asc", "Price Low–High"],
  ["price_desc", "Price High–Low"],
];

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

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

export default function OrderHistory({ items = [] }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [result, setResult] = useState({
    rows: [],
    kpis: { totalRevenue: 0, totalOrders: 0 },
    totalCount: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState("");
  const [error, setError] = useState("");

  const queryString = searchParams.toString();
  const pageValue = Number(searchParams.get("page") || 1);
  const page =
    Number.isSafeInteger(pageValue) && pageValue > 0
      ? pageValue
      : 1;
  const currentPageCount = Math.max(1, result.totalPages || 1);
  const selectedCategory = searchParams.get("category") || "";

  const categories = useMemo(() => {
    const values = new Set(
      items
        .map((item) => item.category?.trim())
        .filter(Boolean),
    );

    values.add("Uncategorized");

    if (selectedCategory) {
      values.add(selectedCategory);
    }

    return [...values].sort((a, b) => a.localeCompare(b));
  }, [items, selectedCategory]);

  useEffect(() => {
    const requestedPage = searchParams.get("page");

    if (
      requestedPage &&
      (!/^[1-9]\d*$/.test(requestedPage) ||
        !Number.isSafeInteger(Number(requestedPage)))
    ) {
      const normalizedParams = new URLSearchParams(searchParams);
      normalizedParams.set("page", "1");
      setSearchParams(normalizedParams, { replace: true });
    }
  }, [queryString, searchParams, setSearchParams]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(queryString);
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));

    async function loadHistory() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          `/orders/history?${params.toString()}`,
        );
        const data = response.data?.data;

        if (
          !data ||
          !Array.isArray(data.rows) ||
          !data.kpis
        ) {
          throw new Error("Invalid order history response.");
        }

        if (active) {
          setResult(data);
        }
      } catch (requestError) {
        console.error("Order history loading error:", requestError);

        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load order history. Please try again.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    const requestTimer = window.setTimeout(loadHistory, 180);

    return () => {
      active = false;
      window.clearTimeout(requestTimer);
    };
  }, [queryString, page]);

  function updateFilters(changes) {
    const nextParams = new URLSearchParams(searchParams);

    for (const [key, value] of Object.entries(changes)) {
      if (value) {
        nextParams.set(key, value);
      } else {
        nextParams.delete(key);
      }
    }

    nextParams.set("page", "1");
    setSearchParams(nextParams, { replace: true });
  }

  function resetFilters() {
    setSearchParams(
      new URLSearchParams([
        ["sort", "newest"],
        ["page", "1"],
      ]),
      { replace: true },
    );
  }

  function goToPage(nextPage) {
    if (nextPage < 1 || nextPage > currentPageCount) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("page", String(nextPage));
    setSearchParams(nextParams);
  }

  async function exportHistory(format) {
    try {
      setExporting(format);
      setError("");

      const params = new URLSearchParams(queryString);
      params.set("limit", String(PAGE_SIZE));
      params.set("export", "true");
      params.delete("page");

      const response = await api.get(
        `/orders/history?${params.toString()}`,
      );
      const data = response.data?.data;

      if (!data || !Array.isArray(data.rows) || !data.kpis) {
        throw new Error("Invalid order history export response.");
      }

      const { exportOrderHistoryExcel, exportOrderHistoryPdf } =
        await import("../utils/export.js");

      if (format === "excel") {
        await exportOrderHistoryExcel(data.rows, data.kpis);
      } else {
        await exportOrderHistoryPdf(data.rows, data.kpis);
      }
    } catch (exportError) {
      console.error("Order history export error:", exportError);

      setError(
        exportError.response?.data?.message ||
          "Unable to export order history. Please try again.",
      );
    } finally {
      setExporting("");
    }
  }

  const totalPages = Math.max(1, result.totalPages || 1);
  const firstVisiblePage = Math.max(
    1,
    Math.min(page - 2, totalPages - 4),
  );
  const lastVisiblePage = Math.min(totalPages, firstVisiblePage + 4);
  const visiblePages = Array.from(
    { length: lastVisiblePage - firstVisiblePage + 1 },
    (_, index) => firstVisiblePage + index,
  );

  return (
    <section className="order-history-page">
      <div className="history-summary-row">
        <div className="history-kpis">
          <article className="history-kpi-card">
            <span>Total Revenue</span>
            <strong>{currency.format(result.kpis.totalRevenue || 0)}</strong>
            <small>Excluding GST</small>
          </article>

          <article className="history-kpi-card">
            <span>Total Orders</span>
            <strong>{result.kpis.totalOrders || 0}</strong>
            <small>Completed orders</small>
          </article>
        </div>

        <div className="history-export-actions">
          <button
            type="button"
            className="secondary-admin-btn"
            onClick={() => exportHistory("excel")}
            disabled={Boolean(exporting)}
          >
            {exporting === "excel" ? "Preparing Excel..." : "Export Excel"}
          </button>
          <button
            type="button"
            className="primary-admin-btn"
            onClick={() => exportHistory("pdf")}
            disabled={Boolean(exporting)}
          >
            {exporting === "pdf" ? "Preparing PDF..." : "Export PDF"}
          </button>
        </div>
      </div>

      <div className="history-filters">
        <div className="history-filter-row">
          <label className="history-search">
            <span>Search item or order</span>
            <input
              type="search"
              maxLength={100}
              placeholder="Search by name"
              value={searchParams.get("search") || ""}
              onChange={(event) =>
                updateFilters({ search: event.target.value })
              }
            />
          </label>

          <label>
            <span>Category</span>
            <select
              value={selectedCategory}
              onChange={(event) =>
                updateFilters({ category: event.target.value })
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Min ₹</span>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={searchParams.get("minPrice") || ""}
              onChange={(event) =>
                updateFilters({ minPrice: event.target.value })
              }
            />
          </label>

          <label>
            <span>Max ₹</span>
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Any"
              value={searchParams.get("maxPrice") || ""}
              onChange={(event) =>
                updateFilters({ maxPrice: event.target.value })
              }
            />
          </label>
        </div>

        <div className="history-filter-row history-filter-row-secondary">
          <label>
            <span>From date</span>
            <input
              type="date"
              value={searchParams.get("fromDate") || ""}
              onChange={(event) =>
                updateFilters({ fromDate: event.target.value })
              }
            />
          </label>

          <label>
            <span>To date</span>
            <input
              type="date"
              value={searchParams.get("toDate") || ""}
              onChange={(event) =>
                updateFilters({ toDate: event.target.value })
              }
            />
          </label>

          <label>
            <span>Sort by</span>
            <select
              value={searchParams.get("sort") || "newest"}
              onChange={(event) =>
                updateFilters({ sort: event.target.value })
              }
            >
              {SORT_OPTIONS.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="history-reset-btn"
            onClick={resetFilters}
          >
            Reset
          </button>
        </div>
      </div>

      {error && (
        <div className="history-error" role="alert">
          {error}
        </div>
      )}

      <div className="history-table-card">
        <div className="history-table-heading">
          <div>
            <h2>Completed Order Items</h2>
            <p>{result.totalCount} matching items</p>
          </div>
          {loading && <span className="history-loading">Loading…</span>}
        </div>

        <div className="history-table-scroll">
          <table className="history-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Order name</th>
                <th scope="col">Date</th>
                <th scope="col">Category</th>
                <th scope="col">Price</th>
                <th scope="col">Qty</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {!loading && result.rows.length === 0 ? (
                <tr>
                  <td className="history-empty-cell" colSpan="7">
                    No completed order items match these filters.
                  </td>
                </tr>
              ) : (
                result.rows.map((row, index) => (
                  <tr
                    key={`${row.date}-${row.orderName}-${index}`}
                  >
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td className="history-item-name">{row.orderName}</td>
                    <td>{formatDate(row.date)}</td>
                    <td>{row.category}</td>
                    <td>{currency.format(row.price)}</td>
                    <td>{row.qty}</td>
                    <td className="history-amount">
                      {currency.format(row.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="history-pagination">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="history-page-buttons">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              ‹ Prev
            </button>
            {visiblePages.map((number) => (
              <button
                type="button"
                key={number}
                className={page === number ? "is-current" : ""}
                onClick={() => goToPage(number)}
                aria-current={page === number ? "page" : undefined}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              Next ›
            </button>
          </div>
        </footer>
      </div>
    </section>
  );
}
