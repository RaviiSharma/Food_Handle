"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ApiEnvelope, MenuItem } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  CATEGORIES,
  LIMITS,
} from "@/lib/constants";
import { formatCurrency, isSafeImageSrc, thumb } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import ConfirmDialog from "./ConfirmDialog";
import EmptyState from "./EmptyState";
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
  const { items, setItems, setError, handleAuthFailure } = useAdminDashboard();
  const [form, setForm] = useState<MenuFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageFileName, setImageFileName] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  const [previewBroken, setPreviewBroken] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query),
    );
  }, [items, search]);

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

  function clearFileInput() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setImageFileName("");
    setPreviewBroken(false);
    clearFileInput();
  }

  function startEdit(item: MenuItem) {
    setEditingId(item._id);
    setForm({
      name: item.name || "",
      category: item.category === "Snack" ? "Snacks" : item.category || CATEGORIES[0],
      price: String(item.price ?? ""),
      description: item.description || "",
      image: item.image || "",
      available: item.available !== false,
    });
    setImageFileName(item.image ? "Current image" : "");
    setPreviewBroken(false);
    clearFileInput();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleImageChange(event: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = event.target.files?.[0];
    if (!file) return;

    const isAllowedMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(
      file.type,
    );
    if (!isAllowedMime) {
      clearFileInput();
      setError("Only JPG, PNG, WebP, or GIF image files are allowed.");
      return;
    }

    if (file.size > LIMITS.MAX_IMAGE_FILE_BYTES) {
      clearFileInput();
      setError("Image file size must be 5 MB or smaller.");
      return;
    }

    try {
      setUploadingImage(true);
      const dataUrl = await compressImageToDataUrl(file);
      if (dataUrl.length > LIMITS.MAX_IMAGE_DATA_LENGTH) {
        clearFileInput();
        setError("Compressed image is still too large. Please choose a smaller image.");
        return;
      }
      setForm((current) => ({ ...current, image: dataUrl }));
      setImageFileName(file.name);
      setPreviewBroken(false);
    } catch {
      clearFileInput();
      setError("Unable to read the selected image file.");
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
    setError("");

    const name = form.name.trim();
    const category = form.category.trim();
    const price = Number(form.price);
    const description = form.description.trim();
    const image = form.image.trim();

    if (!name) {
      setError("Food name is required.");
      return;
    }
    if (name.length < 2) {
      setError("Food name must contain at least 2 characters.");
      return;
    }
    if (name.length > LIMITS.MAX_NAME_LENGTH) {
      setError(`Food name cannot exceed ${LIMITS.MAX_NAME_LENGTH} characters.`);
      return;
    }
    if (!category) {
      setError("Food category is required.");
      return;
    }
    if (form.price === "" || !Number.isFinite(price)) {
      setError("Price must be a valid number.");
      return;
    }
    if (price <= 0) {
      setError("Price must be greater than ₹0.");
      return;
    }
    if (price > LIMITS.MAX_PRICE) {
      setError(`Price cannot exceed ₹${LIMITS.MAX_PRICE}.`);
      return;
    }
    if (description.length > LIMITS.MAX_DESCRIPTION_LENGTH) {
      setError(`Description cannot exceed ${LIMITS.MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }
    if (image && !isSafeImageSrc(image)) {
      setError("Please upload a valid JPG, PNG, WebP, or GIF image.");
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
      resetForm();
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(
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
        resetForm();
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
      <section className="card">
        <h2>{editingId ? "Edit Food Item" : "Add New Food"}</h2>
        <p className="card-sub">Create and manage your restaurant menu.</p>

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
                <div className="menu-thumb">
                  {safePreview ? (
                    <img
                      src={safePreview}
                      alt="Uploaded food preview"
                      onError={() => setPreviewBroken(true)}
                    />
                  ) : (
                    <span aria-hidden="true">🍽️</span>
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
                  className="btn btn-danger btn-sm"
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
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <div className="toolbar">
        <div className="toolbar-title-group">
          <h2>Menu Items</h2>
          <span className="badge badge-count tabular">
            {filteredItems.length} items
          </span>
        </div>

        <div className="search-wrap admin-search-box">
          <span className="search-glyph" aria-hidden="true">⌕</span>
          <input
            type="search"
            className="search-input search-input-sm"
            aria-label="Search menu items"
            placeholder="Search food..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              aria-label="Clear search"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon="🍔"
          title="No food items found"
          description="Add your first food item above or adjust your search."
        />
      ) : (
        <section className="table-card">
          <div className="table-scroll">
            <table className="data-table menu-table">
              <caption className="visually-hidden">
                Admin menu items catalog
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="col-thumb">Image</th>
                  <th scope="col">Item</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="col-right">Price</th>
                  <th scope="col" className="col-center">Status</th>
                  <th scope="col" className="col-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((item) => {
                  const safeImg = brokenImages.has(item._id)
                    ? ""
                    : thumb(item.image, 120);
                  return (
                    <tr key={item._id} className="admin-menu-row">
                      <td className="col-thumb">
                        <div className="menu-thumb menu-thumb-sm">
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
                            <span aria-hidden="true">🍽️</span>
                          )}
                        </div>
                      </td>
                      <td className="menu-cell-item">
                        <strong className="menu-cell-title">{item.name}</strong>
                        <p className="menu-cell-desc">
                          {item.description || "Freshly prepared."}
                        </p>
                      </td>
                      <td>
                        <span className="category-tag">{item.category}</span>
                      </td>
                      <td className="col-right tabular">
                        <strong className="menu-cell-price">
                          {formatCurrency(item.price)}
                        </strong>
                      </td>
                      <td className="col-center">
                        <span
                          className={`badge ${
                            item.available !== false
                              ? "badge-available"
                              : "badge-hidden"
                          }`}
                        >
                          {item.available !== false ? "Available" : "Hidden"}
                        </span>
                      </td>
                      <td className="col-right">
                        <div className="menu-row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => startEdit(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => setPendingDelete(item)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </section>
      )}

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
