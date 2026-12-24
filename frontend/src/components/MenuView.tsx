"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ApiEnvelope, MenuItem } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { CATEGORIES, RESTAURANT, STORAGE_KEYS } from "@/lib/constants";
import { isOfficialCategory, resolveCategoryDisplay } from "@/lib/category";
import {
  extractList,
  formatCurrency,
  thumb,
} from "@/lib/format";
import { readJsonStorage, writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import CustomerHeader from "./CustomerHeader";
import DietaryDot from "./DietaryDot";
import EmptyState from "./EmptyState";
import Icon from "./Icon";
import LoadingState from "./LoadingState";
import QuantityStepper from "./QuantityStepper";

export default function MenuView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const qrTable = searchParams.get("table");
  const categoryFromUrl = searchParams.get("category");

  const normalizedUrlCategory = useMemo(() => {
    if (!categoryFromUrl || categoryFromUrl === "All") return "All";
    return isOfficialCategory(categoryFromUrl)
      ? categoryFromUrl
      : resolveCategoryDisplay(categoryFromUrl).category;
  }, [categoryFromUrl]);

  const { cartItems, totalItems, totalAmount, addItem, decreaseItem, setTableNumber } =
    useCart();

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [category, setCategory] = useState(normalizedUrlCategory);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const cached = readJsonStorage<MenuItem[]>(STORAGE_KEYS.MENU_CACHE, []);
    if (Array.isArray(cached) && cached.length > 0) {
      setMenu(cached);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (qrTable) {
      setTableNumber(qrTable);
    }
  }, [qrTable, setTableNumber]);

  useEffect(() => {
    setCategory(normalizedUrlCategory);
  }, [normalizedUrlCategory]);

  useEffect(() => {
    let active = true;

    async function loadMenu(showLoader: boolean) {
      try {
        if (showLoader) setLoading((current) => current);
        const response = await api.get<MenuItem[] | ApiEnvelope<MenuItem[]>>("/menu");
        const data = extractList(response.data);
        if (!active) return;
        setMenu(data);
        writeStorage(STORAGE_KEYS.MENU_CACHE, JSON.stringify(data));
        setError("");
      } catch (requestError) {
        if (!active) return;
        setError(
          getApiErrorMessage(requestError, "Unable to load menu. Please try again."),
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMenu(true);
    const interval = window.setInterval(() => {
      if (!document.hidden) void loadMenu(false);
    }, 60_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const categories = useMemo(() => ["All", ...CATEGORIES] as const, []);

  function handleCategoryChange(nextCategory: string) {
    setCategory(nextCategory);
    const params = new URLSearchParams();
    if (qrTable) params.set("table", qrTable);
    if (nextCategory !== "All") params.set("category", nextCategory);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const resolvedMenu = useMemo(
    () =>
      menu.map((item) => ({
        item,
        meta: resolveCategoryDisplay(item.category, item.name),
      })),
    [menu],
  );

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return resolvedMenu.filter(({ item, meta }) => {
      const matchCategory = category === "All" || meta.category === category;
      const matchSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        (item.description ?? "").toLowerCase().includes(query) ||
        meta.category.toLowerCase().includes(query) ||
        meta.rawCategory.toLowerCase().includes(query) ||
        meta.tag.toLowerCase().includes(query);
      return matchCategory && matchSearch;
    });
  }, [resolvedMenu, category, search]);

  const cartQuantityMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) {
      map.set(item._id, item.quantity);
    }
    return map;
  }, [cartItems]);

  if (loading) {
    return (
      <LoadingState
        fullPage
        title="Loading menu..."
        description="The first visit can take up to a minute."
      />
    );
  }

  return (
    <div className="site-shell">
      <CustomerHeader active="menu" showTabs />

      <div className="page-container">
        <section className="promo-strip" aria-label="Menu highlight">
          <div className="promo-strip-text">
            <h1>
              {RESTAURANT.tagline}
            </h1>
            <p>Handcrafted vegetarian &amp; specialty dishes prepared fresh to order</p>
          </div>
          {qrTable && (
            <div className="table-pill">
              <Icon name="table" size={15} /> Table {qrTable}
            </div>
          )}
        </section>

        <main id="main-content" className="menu-main">
          <div className="search-wrap">
            <Icon className="search-glyph" name="search" size={17} />
            <input
              type="search"
              className="search-input"
              aria-label="Search menu"
              placeholder="Search food..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoComplete="off"
            />
            {search && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => setSearch("")}
              >
                <Icon name="x" size={15} />
              </button>
            )}
          </div>

          <div className="category-bar" role="group" aria-label="Menu categories">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip${category === cat ? " is-active" : ""}`}
                aria-pressed={category === cat}
                onClick={() => handleCategoryChange(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {error && (
            <div className="stack-gap-sm">
              <AlertBanner message={error} onDismiss={() => setError("")} />
            </div>
          )}

          {!error && (
            <div className="menu-meta">
              <div>
                <strong>{category === "All" ? "All Items" : category}</strong>
                <span className="tabular">
                  • {visibleItems.length}{" "}
                  {visibleItems.length === 1 ? "item" : "items"}
                </span>
              </div>
              {search && <span>Search: &ldquo;{search}&rdquo;</span>}
            </div>
          )}

          {visibleItems.length === 0 ? (
            <EmptyState
              icon="utensils"
              title="No food found"
              description={
                search
                  ? `No food found for "${search}".`
                  : `No items available in ${category}.`
              }
              action={
                (search || category !== "All") && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setSearch("");
                      handleCategoryChange("All");
                    }}
                  >
                    View All Food
                  </button>
                )
              }
            />
          ) : (
            <div className="food-grid">
              {visibleItems.map(({ item, meta }) => {
                const quantity = cartQuantityMap.get(item._id) ?? 0;
                const safeImg = brokenImages.has(item._id)
                  ? ""
                  : thumb(item.image);

                return (
                  <article key={item._id} className="food-card">
                    <div className="food-media">
                      {safeImg ? (
                        <img
                          src={safeImg}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setBrokenImages((current) => {
                              const next = new Set(current);
                              next.add(item._id);
                              return next;
                            })
                          }
                        />
                      ) : (
                        <Icon name="utensils" size={24} />
                      )}
                      <DietaryDot type={meta.dietaryType} className="food-diet-badge" />
                      {meta.tag !== "Veg" && (
                        <span className={`food-tag-badge tag-${meta.tag.toLowerCase()}`}>
                          {meta.tag}
                        </span>
                      )}
                    </div>

                    <div className="food-body">
                      <h3>{item.name}</h3>
                      <div className="food-footer">
                        <strong className="price-tag tabular">
                          {formatCurrency(item.price)}
                        </strong>

                        {quantity === 0 ? (
                          <button
                            type="button"
                            className="btn btn-outline-crimson btn-xs"
                            onClick={() => addItem(item)}
                          >
                            + Add
                          </button>
                        ) : (
                          <QuantityStepper
                            name={item.name}
                            quantity={quantity}
                            onDecrease={() => decreaseItem(item)}
                            onIncrease={() => addItem(item)}
                          />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {totalItems > 0 && (
        <Link href="/order" className="floating-cart">
          <span className="floating-cart-meta tabular">
            {totalItems} {totalItems === 1 ? "item" : "items"} •{" "}
            {formatCurrency(totalAmount)}
          </span>
          <span className="floating-cart-cta">
            <Icon name="shoppingCart" size={17} /> View Cart <Icon name="arrowRight" size={16} />
          </span>
        </Link>
      )}
    </div>
  );
}
