"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { LIMITS, STORAGE_KEYS, USERNAME_PATTERN } from "@/lib/constants";
import { writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import Icon from "./Icon";
import AuthShell from "./AuthShell";
import LoadingState from "./LoadingState";

export default function AdminSetupView() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkSetup() {
      try {
        const response = await api.get<ApiEnvelope<never>>("/auth/setup-status");
        if (!active) return;
        if (response.data?.setupRequired !== true) {
          router.replace("/admin/login");
          return;
        }
      } catch (requestError) {
        if (!active) return;
        setError(
          getApiErrorMessage(requestError, "Unable to connect to the server."),
        );
      } finally {
        if (active) setChecking(false);
      }
    }

    void checkSetup();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    setError("");
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanUsername) {
      setError("Username is required.");
      return;
    }
    if (cleanUsername.length < LIMITS.MIN_USERNAME_LENGTH) {
      setError(
        `Username must contain at least ${LIMITS.MIN_USERNAME_LENGTH} characters.`,
      );
      return;
    }
    if (cleanUsername.length > LIMITS.MAX_USERNAME_LENGTH) {
      setError(
        `Username cannot exceed ${LIMITS.MAX_USERNAME_LENGTH} characters.`,
      );
      return;
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setError(
        "Username can contain only letters, numbers, dot, underscore and hyphen.",
      );
      return;
    }
    if (!password) {
      setError("Password is required.");
      return;
    }
    if (password.length < LIMITS.MIN_PASSWORD_LENGTH) {
      setError(
        `Password must contain at least ${LIMITS.MIN_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (password.length > LIMITS.MAX_PASSWORD_LENGTH) {
      setError(
        `Password cannot exceed ${LIMITS.MAX_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (!confirmPassword) {
      setError("Please confirm your password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setCreating(true);
      const response = await api.post<ApiEnvelope<never>>("/auth/setup", {
        username: cleanUsername,
        password,
        confirmPassword,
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
        getApiErrorMessage(
          requestError,
          "Unable to create admin account. Please try again.",
        ),
      );
    } finally {
      setCreating(false);
    }
  }

  if (checking) {
    return <LoadingState fullPage title="Checking setup status..." />;
  }

  return (
    <AuthShell
      eyebrow="First-time setup"
      title="Create Admin Account"
      subtitle="This account manages your menu, orders, bills, and table QR codes."
      asideHeading="Welcome to G.VEG Admin."
      asideText="Set up your primary administrator account once. Public signup is automatically locked afterwards for security."
      backHref="/admin/login"
      backLabel="Already have an admin account? Login"
      notice={
        <div className="auth-notice">
          <Icon name="shieldLock" size={17} />
          <div>
            <strong>One-time setup:</strong> After this account is created,
            public admin signup will be disabled.
          </div>
        </div>
      }
    >
      <AlertBanner message={error} onDismiss={() => setError("")} />

      <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="field">
          <label htmlFor="setup-username">Admin Username</label>
          <span id="setup-username-hint" className="field-hint">
            3–50 characters. Letters, numbers, dot, underscore and hyphen only.
          </span>
          <input
            id="setup-username"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={LIMITS.MAX_USERNAME_LENGTH}
            aria-describedby="setup-username-hint"
            disabled={creating}
            placeholder="e.g. admin"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="setup-password">Password</label>
          <span id="setup-password-hint" className="field-hint">
            Minimum 8 characters.
          </span>
          <input
            id="setup-password"
            className="input"
            type="password"
            autoComplete="new-password"
            maxLength={LIMITS.MAX_PASSWORD_LENGTH}
            aria-describedby="setup-password-hint"
            disabled={creating}
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="setup-confirm">Confirm Password</label>
          <input
            id="setup-confirm"
            className="input"
            type="password"
            autoComplete="new-password"
            maxLength={LIMITS.MAX_PASSWORD_LENGTH}
            disabled={creating}
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary btn-lg btn-block"
          disabled={creating}
        >
          {creating ? "Creating Account..." : "Create Admin Account"}
        </button>
      </form>
    </AuthShell>
  );
}
