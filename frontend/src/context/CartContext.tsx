"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem, MenuItem } from "@/types";
import { STORAGE_KEYS } from "@/lib/constants";
import {
  readJsonStorage,
  readStorage,
  removeStorage,
  writeStorage,
} from "@/lib/storage";

export type CartMap = Record<string, CartItem>;

export interface CartContextValue {
  cart: CartMap;
  cartItems: CartItem[];
  totalItems: number;
  totalAmount: number;
  tableNumber: string;
  setTableNumber: (value: string) => void;
  addItem: (item: MenuItem) => void;
  decreaseItem: (item: Pick<MenuItem, "_id">) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartMap>({});
  const [tableNumber, setTableNumberState] = useState("");
  const [hydrated, setHydrated] = useState(false);

  // Hydrate after mount so SSR and initial client HTML always match
  useEffect(() => {
    const savedCart = readJsonStorage<CartMap>(STORAGE_KEYS.CART, {});
    setCart(savedCart && typeof savedCart === "object" && !Array.isArray(savedCart) ? savedCart : {});
    setTableNumberState(readStorage(STORAGE_KEYS.TABLE) ?? "");
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(STORAGE_KEYS.CART, JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (tableNumber) {
      writeStorage(STORAGE_KEYS.TABLE, tableNumber);
    } else {
      removeStorage(STORAGE_KEYS.TABLE);
    }
  }, [tableNumber, hydrated]);

  const setTableNumber = useCallback((value: string) => {
    setTableNumberState(value);
  }, []);

  const addItem = useCallback((item: MenuItem) => {
    setCart((current) => ({
      ...current,
      [item._id]: {
        ...item,
        quantity: (current[item._id]?.quantity ?? 0) + 1,
      },
    }));
  }, []);

  const decreaseItem = useCallback((item: Pick<MenuItem, "_id">) => {
    setCart((current) => {
      const existing = current[item._id];
      if (!existing) return current;
      const next = { ...current };
      const quantity = existing.quantity - 1;
      if (quantity <= 0) {
        delete next[item._id];
      } else {
        next[item._id] = { ...existing, quantity };
      }
      return next;
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    setCart((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart({});
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const cartItems = Object.values(cart);
    const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = cartItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    return {
      cart,
      cartItems,
      totalItems,
      totalAmount,
      tableNumber,
      setTableNumber,
      addItem,
      decreaseItem,
      removeItem,
      clearCart,
    };
  }, [cart, tableNumber, setTableNumber, addItem, decreaseItem, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return context;
}
