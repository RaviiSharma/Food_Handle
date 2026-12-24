"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { STORAGE_KEYS } from "@/lib/constants";
import { writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import AuthShell from "./AuthShell";
import LoadingState from "./LoadingState";

export default function AdminLoginView() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkSetup() {
      try {
        const response = await api.get<ApiEnvelope<never>>("/auth/setup-status");
        if (!active) return;
        if (response.data?.setupRequired === true) {
          router.replace("/admin/setup");
          return;
        }
      } catch (requestError) {
        if (!active) return;
        setError(
          getApiErrorMessage(requestError, "Unable to connect to the server."),
        );
      } finally {
        if (active) setCheckingSetup(false);
      }
    }

    void checkSetup();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError("");
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanUsername) {
      setError("Username is required.");
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }

    try {
      setLoading(true);
      const response = await api.post<ApiEnvelope<never>>("/auth/login", {
        username: cleanUsername,
        password,
      });

      const token = response.data?.token;
      if (!token) {
        throw new Error("Authentication token was not received.");
      }

      writeStorage(STORAGE_KEYS.ADMIN_TOKEN, token);
      if (response.data?.admin) {
        writeStorage(STORAGE_KEYS.ADMIN_USER, JSON.stringify(response.data.admin));
      }
      router.replace("/admin/orders");
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Unable to login. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkingSetup) {
    return <LoadingState fullPage title="Checking admin setup..." />;
  }

  return (
    <AuthShell
      eyebrow="Admin Panel"
      title="Admin Login"
      subtitle="Sign in to manage your restaurant."
      asideHeading="Serve faster with calm control."
      asideText="Track live table orders, keep your menu fresh, generate GST bills, and print table QR codes from one clean workspace."
      backHref="/menu"
      backLabel="← Back to G.VEG Menu"
    >
      <AlertBanner message={error} onDismiss={() => setError("")} />

      <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="field">
          <label htmlFor="login-username">Username</label>
          <input
            id="login-username"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            disabled={loading}
            placeholder="Enter username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="password-wrap">
            <input
              id="login-password"
              className="input"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={loading}
              placeholder="Enter password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          disabled={loading}
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </AuthShell>
  );
}
