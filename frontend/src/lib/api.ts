import axios, { AxiosError } from "axios";
import { STORAGE_KEYS } from "./constants";
import { readStorage, removeStorage } from "./storage";

const baseURL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = readStorage(STORAGE_KEYS.ADMIN_TOKEN);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: unknown) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      removeStorage(STORAGE_KEYS.ADMIN_TOKEN);
    }
    return Promise.reject(error);
  },
);

export function getApiErrorStatus(error: unknown): number | undefined {
  if (axios.isAxiosError(error)) {
    return error.response?.status;
  }
  return undefined;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ message?: unknown }>;
    const message = axiosErr.response?.data?.message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
  }
  return fallback;
}

export function isAuthError(error: unknown): boolean {
  const status = getApiErrorStatus(error);
  return status === 401 || status === 403;
}

export default api;
