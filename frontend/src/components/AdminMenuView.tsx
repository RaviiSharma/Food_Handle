"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ApiEnvelope, MenuItem } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  CATEGORIES,
  LIMITS,
} from "@/lib/constants";
import { resolveCategoryDisplay } from "@/lib/category";
import {
  formatCurrency,
  isSafeImageSrc,
  thumb,
} from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import ConfirmDialog from "./ConfirmDialog";
import DietaryDot from "./DietaryDot";
import EmptyState from "./EmptyState";
import Icon from "./Icon";
import Pagination from "./Pagination";

interface MenuFormState {
  name: string;
  category: string;
  price: string;
  description: string;
  image: string;
  available: boolean;
}

const EMPTY_FORM: MenuFormState = {
  name: "",
  category: CATEGORIES[0],
  price: "",
  description: "",
  image: "",
  available: true,
};

const PAGE_SIZE = LIMITS.MENU_PAGE_SIZE;
const MAX_UPLOAD_DIMENSION = 800;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === "image/gif" || rawDataUrl.length <= 200_000) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(
          1,
          MAX_UPLOAD_DIMENSION / Math.max(img.width, img.height, 1),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
        const compressed = canvas.toDataURL(outputType, 0.82);
        resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export default function AdminMenuView() {
  const { items, setItems, setError, setRightAction, handleAuthFailure } =
    useAdminDashboard();
  const [form, setForm] = useState<MenuFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageFileName, setImageFileName] = useState("");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  const [previewBroken, setPreviewBroken] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const formDialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  const clearFileInput = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const resetForm = useCallback(() => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormError("");
    setImageFileName("");
    setPreviewBroken(false);
    clearFileInput();
  }, [clearFileInput]);

  const openCreateModal = useCallback(() => {
    resetForm();
    setModalOpen(true);
  }, [resetForm]);

  // Register compact "+ Item" button in the top bar matching screenshot 1
  useEffect(() => {
    setRightAction(
      <button
        type="button"
        className="btn btn-secondary btn-xs topbar-pill-btn"
        onClick={openCreateModal}
      >
        <Icon name="plus" size={15} /> Item
      </button>,
    );
    return () => setRightAction(null);
  }, [setRightAction, openCreateModal]);

  useEffect(() => {
    const dialog = formDialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  const resolvedItems = useMemo(
    () =>
      items.map((item) => ({
        item,
        meta: resolveCategoryDisplay(item.category, item.name),
      })),
    [items],
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { meta } of resolvedItems) {
      counts.set(meta.category, (counts.get(meta.category) ?? 0) + 1);
    }
    return counts;
  }, [resolvedItems]);

  const categoryChips = useMemo(
    () => [
      { label: "All", count: items.length },
      ...CATEGORIES.map((label) => ({
        label,
        count: categoryCounts.get(label) ?? 0,
      })),
    ],
    [categoryCounts, items.length],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return resolvedItems.filter(({ item, meta }) => {
      const matchCategory =
        activeCategory === "All" || meta.category === activeCategory;
      const matchSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        meta.category.toLowerCase().includes(query) ||
        meta.rawCategory.toLowerCase().includes(query) ||
        meta.tag.toLowerCase().includes(query);
      return matchCategory && matchSearch;
    });
  }, [resolvedItems, search, activeCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  function closeModal() {
    setModalOpen(false);
    resetForm();
  }

  function startEdit(item: MenuItem) {
    const resolved = resolveCategoryDisplay(item.category, item.name);
    setEditingId(item._id);
    setForm({
      name: item.name || "",
      category: resolved.category,
      price: String(item.price ?? ""),
      description: item.description || "",
      image: item.image || "",
      available: item.available !== false,
    });
    setFormError("");
    setImageFileName(item.image ? "Current image" : "");
    setPreviewBroken(false);
    clearFileInput();
    setModalOpen(true);
  }

  async function toggleAvailability(item: MenuItem) {
    const nextAvailable = item.available === false;
    try {
      setTogglingId(item._id);
      setError("");
      const response = await api.put<ApiEnvelope<MenuItem> | MenuItem>(
        `/menu/${item._id}`,
        { available: nextAvailable },
      );
      const updated =
        response.data && "data" in response.data && response.data.data
          ? response.data.data
          : { ...item, available: nextAvailable };
      setItems((current) =>
        current.map((entry) => (entry._id === item._id ? updated : entry)),
      );
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(
        getApiErrorMessage(requestError, "Unable to update availability."),
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFormError("");
    setError("");
    const file = event.target.files?.[0];
    if (!file) return;

    const isAllowedMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(
      file.type,
    );
    if (!isAllowedMime) {
      clearFileInput();
      setFormError("Only JPG, PNG, WebP, or GIF image files are allowed.");
      return;
    }

    if (file.size > LIMITS.MAX_IMAGE_FILE_BYTES) {
      clearFileInput();
      setFormError("Image file size must be 5 MB or smaller.");
      return;
    }

    try {
      setUploadingImage(true);
      const dataUrl = await compressImageToDataUrl(file);
      if (dataUrl.length > LIMITS.MAX_IMAGE_DATA_LENGTH) {
        clearFileInput();
        setFormError("Compressed image is still too large. Please choose a smaller image.");
        return;
      }
      setForm((current) => ({ ...current, image: dataUrl }));
      setImageFileName(file.name);
      setPreviewBroken(false);
    } catch {
      clearFileInput();
      setFormError("Unable to read the selected image file.");
    } finally {
      setUploadingImage(false);
    }
  }

  function removeImage() {
    setForm((current) => ({ ...current, image: "" }));
    setImageFileName("");
    setPreviewBroken(false);
    clearFileInput();
  }

  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setError("");

    const name = form.name.trim();
    const category = form.category.trim();
    const price = Number(form.price);
    const description = form.description.trim();
    const image = form.image.trim();

    if (!name) {
      setFormError("Food name is required.");
      return;
    }
    if (name.length < 2) {
      setFormError("Food name must contain at least 2 characters.");
      return;
    }
    if (name.length > LIMITS.MAX_NAME_LENGTH) {
      setFormError(`Food name cannot exceed ${LIMITS.MAX_NAME_LENGTH} characters.`);
      return;
    }
    if (!category) {
      setFormError("Food category is required.");
      return;
    }
    if (form.price === "" || !Number.isFinite(price)) {
      setFormError("Price must be a valid number.");
      return;
    }
    if (price <= 0) {
      setFormError("Price must be greater than ₹0.");
      return;
    }
    if (price > LIMITS.MAX_PRICE) {
      setFormError(`Price cannot exceed ₹${LIMITS.MAX_PRICE}.`);
      return;
    }
    if (description.length > LIMITS.MAX_DESCRIPTION_LENGTH) {
      setFormError(`Description cannot exceed ${LIMITS.MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }
    if (image && !isSafeImageSrc(image)) {
      setFormError("Please upload a valid JPG, PNG, WebP, or GIF image.");
      return;
    }

    const payload = {
      name,
      category,
      price,
      description,
      image,
      available: form.available,
    };

    try {
      setSaving(true);
      if (editingId) {
        const response = await api.put<ApiEnvelope<MenuItem> | MenuItem>(
          `/menu/${editingId}`,
          payload,
        );
        const updated =
          response.data && "data" in response.data && response.data.data
            ? response.data.data
            : (response.data as MenuItem);
        setItems((current) =>
          current.map((item) => (item._id === editingId ? updated : item)),
        );
        setBrokenImages((current) => {
          if (!current.has(editingId)) return current;
          const next = new Set(current);
          next.delete(editingId);
          return next;
        });
      } else {
        const response = await api.post<ApiEnvelope<MenuItem> | MenuItem>(
          "/menu",
          payload,
        );
        const created =
          response.data && "data" in response.data && response.data.data
            ? response.data.data
            : (response.data as MenuItem);
        setItems((current) => [created, ...current]);
        setPage(1);
      }
      closeModal();
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setFormError(
        getApiErrorMessage(requestError, "Unable to save food item. Please try again."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      setDeleting(true);
      setError("");
      await api.delete(`/menu/${pendingDelete._id}`);
      setItems((current) =>
        current.filter((item) => item._id !== pendingDelete._id),
      );
      if (editingId === pendingDelete._id) {
        closeModal();
      }
      setPendingDelete(null);
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to delete food item. Please try again.",
        ),
      );
    } finally {
      setDeleting(false);
    }
  }

  const safePreview = !previewBroken ? thumb(form.image, 240) : "";

  return (
    <>
      <div className="search-wrap">
        <Icon className="search-glyph" name="search" size={17} />
        <input
          ref={searchInputRef}
          type="search"
          className="search-input search-input-sm"
          aria-label="Search menu items"
          placeholder="Search dishes, categories..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        {search ? (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onClick={() => {
              setSearch("");
              setPage(1);
            }}
          >
            <Icon name="x" size={15} />
          </button>
        ) : (
          <button
            type="button"
            className="search-filter-icon"
            aria-label="Focus menu search"
            onClick={() => searchInputRef.current?.focus()}
          >
            ⊞
          </button>
        )}
      </div>

      <div className="filter-chips" role="group" aria-label="Filter menu by category">
        {categoryChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            className={`chip${activeCategory === chip.label ? " is-active" : ""}`}
            aria-pressed={activeCategory === chip.label}
            onClick={() => {
              setActiveCategory(chip.label);
              setPage(1);
            }}
          >
            {chip.label} <span className="chip-count tabular">{chip.count}</span>
          </button>
        ))}
      </div>

      <div className="list-meta-row">
        <strong className="tabular">
          {filteredItems.length} {filteredItems.length === 1 ? "Item" : "Items"} in{" "}
          {activeCategory === "All" ? "All Categories" : activeCategory}
        </strong>
        <button
          type="button"
          className="text-action-crimson"
          onClick={() => setActiveCategory("All")}
        >
          {activeCategory === "All" ? "All Categories" : "Clear Filter"}
        </button>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon="utensils"
          title="No food items found"
          description="Add your first food item or adjust your search."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
              + Add New Item
            </button>
          }
        />
      ) : (
        <>
          <div className="dish-rows-list">
            {pagedItems.map(({ item, meta }) => {
              const safeImg = brokenImages.has(item._id)
                ? ""
                : thumb(item.image, 120);
              const isAvailable = item.available !== false;

              return (
                <article key={item._id} className="dish-row-card">
                  <div className="dish-row-thumb">
                    {safeImg ? (
                      <img
                        src={safeImg}
                        alt={item.name}
                        loading="lazy"
                        onError={() =>
                          setBrokenImages((current) => {
                            const next = new Set(current);
                            next.add(item._id);
                            return next;
                          })
                        }
                      />
                    ) : (
                      <Icon name="utensils" size={20} />
                    )}
                    <DietaryDot type={meta.dietaryType} className="thumb-diet-dot" />
                  </div>

                  <div className="dish-row-meta">
                    <h3>{item.name}</h3>
                    <p className="tabular dish-row-sub">
                      <span>{formatCurrency(item.price)}</span>
                      <span aria-hidden="true">•</span>
                      <span>{meta.category}</span>
                      {meta.tag !== "Veg" && (
                        <span className={`inline-diet-tag tag-${meta.tag.toLowerCase()}`}>
                          {meta.tag}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="dish-row-controls">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isAvailable}
                      aria-label={`Toggle availability for ${item.name}`}
                      className={`toggle-switch${isAvailable ? " is-on" : ""}`}
                      disabled={togglingId === item._id}
                      onClick={() => void toggleAvailability(item)}
                    >
                      <span className="toggle-knob" />
                    </button>

                    <button
                      type="button"
                      className="icon-btn-subtle"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => startEdit(item)}
                    >
                      <Icon name="pencil" size={15} />
                    </button>

                    <button
                      type="button"
                      className="icon-btn-subtle icon-btn-danger"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setPendingDelete(item)}
                    >
                      <Icon name="x" size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="menu-footer-action">
            <button
              type="button"
              className="btn btn-primary menu-add-btn"
              onClick={openCreateModal}
            >
              + Add New Item
            </button>
          </div>

          <section className="table-card pagination-only-card">
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </section>
        </>
      )}

      {/* Add / Edit Food Modal Sheet */}
      <dialog
        ref={formDialogRef}
        className="app-dialog app-dialog-wide is-sheet"
        aria-labelledby={headingId}
        onCancel={(event) => {
          event.preventDefault();
          if (!saving) closeModal();
        }}
      >
        <div className="dialog-inner">
          <div className="dialog-head">
            <div>
              <span className="eyebrow">{editingId ? "Edit dish" : "New dish"}</span>
              <h2 id={headingId}>{editingId ? "Edit Food Item" : "Add New Food"}</h2>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close food form"
              disabled={saving}
              onClick={closeModal}
            >
              <Icon name="x" size={17} />
            </button>
          </div>

          {formError && (
            <div className="alert" role="alert">
              <Icon name="alertTriangle" size={16} />
              <p className="alert-body">{formError}</p>
            </div>
          )}

          <form onSubmit={(event) => void saveItem(event)} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="menu-name">Food Name *</label>
                <input
                  id="menu-name"
                  className="input"
                  value={form.name}
                  maxLength={LIMITS.MAX_NAME_LENGTH}
                  placeholder="e.g. Paneer Tikka"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="menu-category">Category *</label>
                <select
                  id="menu-category"
                  className="select"
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, category: event.target.value }))
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="menu-price">Price (₹) *</label>
                <input
                  id="menu-price"
                  className="input tabular"
                  type="number"
                  min="1"
                  max={LIMITS.MAX_PRICE}
                  step="0.01"
                  placeholder="e.g. 120"
                  value={form.price}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, price: event.target.value }))
                  }
                />
              </div>

              <div className="field">
                <label htmlFor="menu-image">Food Image</label>
                <input
                  ref={fileInputRef}
                  id="menu-image"
                  className="input file-input"
                  type="file"
                  accept="image/*"
                  aria-describedby="menu-image-hint"
                  disabled={uploadingImage || saving}
                  onChange={(event) => void handleImageChange(event)}
                />
                <span id="menu-image-hint" className="field-hint">
                  JPG, PNG, WebP, or GIF only (max 5 MB).
                </span>
              </div>

              {form.image && (
                <div className="form-span-all upload-preview-row">
                  <div className="menu-thumb menu-thumb-sm">
                    {safePreview ? (
                      <img
                        src={safePreview}
                        alt="Uploaded food preview"
                        onError={() => setPreviewBroken(true)}
                      />
                    ) : (
                      <Icon name="utensils" size={20} />
                    )}
                  </div>
                  <div className="upload-preview-meta">
                    <strong>{imageFileName || "Selected image"}</strong>
                    <span className="field-hint">
                      {uploadingImage ? "Processing image..." : "Ready to save with item"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-xs"
                    onClick={removeImage}
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="field form-span-all">
                <label htmlFor="menu-description">Description</label>
                <textarea
                  id="menu-description"
                  className="textarea"
                  rows={2}
                  maxLength={LIMITS.MAX_DESCRIPTION_LENGTH}
                  placeholder="Short description of the food..."
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
                <span className="field-hint tabular">
                  {form.description.length}/{LIMITS.MAX_DESCRIPTION_LENGTH}
                </span>
              </div>

              <div className="form-span-all">
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.available}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        available: event.target.checked,
                      }))
                    }
                  />
                  <span>Available for customers</span>
                </label>
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={saving || uploadingImage}
              >
                {saving ? "Saving..." : editingId ? "Update Food" : "Create Food"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={saving}
                onClick={closeModal}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete food item?"
        message={
          pendingDelete
            ? `Remove "${pendingDelete.name}" from the menu? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Item"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
