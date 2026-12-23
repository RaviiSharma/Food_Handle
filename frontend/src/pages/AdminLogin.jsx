import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import api from "../api.js";

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [error, setError] = useState("");

  // ======================================================
  // CHECK SETUP STATUS
  // ======================================================

  useEffect(() => {
    let mounted = true;

    async function checkSetup() {
      try {
        const response = await api.get(
          "/auth/setup-status",
        );

        if (!mounted) return;

        const setupRequired =
          response.data?.setupRequired === true;

        if (setupRequired) {
          navigate("/admin/setup", {
            replace: true,
          });

          return;
        }
      } catch (error) {
        console.error(
          "Setup status error:",
          error,
        );

        if (!mounted) return;

        setError(
          error.response?.data?.message ||
            "Unable to connect to the server.",
        );
      } finally {
        if (mounted) {
          setCheckingSetup(false);
        }
      }
    }

    checkSetup();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  // ======================================================
  // LOGIN
  // ======================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    const cleanUsername = username
      .trim()
      .toLowerCase();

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

      const response = await api.post(
        "/auth/login",
        {
          username: cleanUsername,
          password,
        },
      );

      const token = response.data?.token;

      if (!token) {
        throw new Error(
          "Authentication token was not received.",
        );
      }

      // ==================================================
      // STORE TOKEN
      // ==================================================

      localStorage.setItem(
        "adminToken",
        token,
      );

      // Optional user information
      const admin = response.data?.admin;

      if (admin) {
        localStorage.setItem(
          "adminUser",
          JSON.stringify(admin),
        );
      }

      // ==================================================
      // REDIRECT
      // ==================================================

      const from =
        location.state?.from?.pathname;

      if (
        from &&
        from.startsWith("/admin") &&
        from !== "/admin/login" &&
        from !== "/admin/setup"
      ) {
        navigate(from, {
          replace: true,
        });
      } else {
        navigate("/admin/orders", {
          replace: true,
        });
      }
    } catch (error) {
      console.error(
        "Admin login error:",
        error,
      );

      setError(
        error.response?.data?.message ||
          "Unable to login. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  // ======================================================
  // LOADING SETUP CHECK
  // ======================================================

  if (checkingSetup) {
    return (
      <div style={styles.page}>
        <div style={styles.card}>
          <div style={styles.logo}>🍽️</div>

          <h1 style={styles.title}>
            G.VEG
          </h1>

          <p style={styles.subtitle}>
            Checking admin setup...
          </p>

          <div style={styles.loader} />
        </div>
      </div>
    );
  }

  // ======================================================
  // PAGE
  // ======================================================

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {/* BRAND */}

        <div style={styles.logo}>🍽️</div>

        <h1 style={styles.title}>
          G.VEG
        </h1>

        <p style={styles.subtitle}>
          Admin Panel
        </p>

        <div style={styles.divider} />

        <h2 style={styles.heading}>
          Admin Login
        </h2>

        <p style={styles.description}>
          Sign in to manage your restaurant.
        </p>

        {/* ERROR */}

        {error && (
          <div style={styles.error}>
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* FORM */}

        <form
          onSubmit={handleSubmit}
          style={styles.form}
        >
          {/* USERNAME */}

          <div style={styles.field}>
            <label style={styles.label}>
              Username
            </label>

            <input
              type="text"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value)
              }
              placeholder="Enter username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              disabled={loading}
              style={styles.input}
            />
          </div>

          {/* PASSWORD */}

          <div style={styles.field}>
            <label style={styles.label}>
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              placeholder="Enter password"
              autoComplete="current-password"
              disabled={loading}
              style={styles.input}
            />
          </div>

          {/* BUTTON */}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              opacity: loading ? 0.65 : 1,
            }}
          >
            {loading
              ? "Signing in..."
              : "Sign In"}
          </button>
        </form>

        <Link
          to="/"
          style={styles.backLink}
        >
          ← Back to G.VEG
        </Link>
      </div>
    </div>
  );
}

// ======================================================
// STYLES
// ======================================================

const styles = {
  page: {
    minHeight: "100vh",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    boxSizing: "border-box",
    background:
      "linear-gradient(135deg, #8d0801 0%, #d62828 100%)",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  card: {
    width: "100%",
    maxWidth: "420px",
    background: "#ffffff",
    border: "1px solid #e7e7ea",
    borderRadius: "18px",
    padding: "36px",
    boxSizing: "border-box",
    boxShadow:
      "0 18px 50px rgba(0, 0, 0, 0.08)",
  },

  logo: {
    width: "56px",
    height: "56px",
    margin: "0 auto 14px",
    borderRadius: "15px",
    display: "grid",
    placeItems: "center",
    background: "#c1121f",
    color: "#ffffff",
    fontSize: "27px",
  },

  title: {
    margin: 0,
    textAlign: "center",
    color: "#c1121f",
    fontSize: "26px",
    fontWeight: 800,
    letterSpacing: "-0.6px",
  },

  subtitle: {
    margin: "5px 0 0",
    textAlign: "center",
    color: "#777780",
    fontSize: "13px",
  },

  divider: {
    height: "1px",
    background: "#eeeeef",
    margin: "26px 0",
  },

  heading: {
    margin: 0,
    color: "#18181b",
    fontSize: "21px",
    fontWeight: 750,
  },

  description: {
    margin: "6px 0 20px",
    color: "#777780",
    fontSize: "13px",
  },

  error: {
    display: "flex",
    gap: "9px",
    alignItems: "flex-start",
    padding: "12px 13px",
    marginBottom: "17px",
    borderRadius: "10px",
    border: "1px solid #fecaca",
    background: "#fff1f2",
    color: "#991b1b",
    fontSize: "13px",
    lineHeight: 1.45,
  },

  form: {
    display: "flex",
    flexDirection: "column",
    gap: "17px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    fontSize: "13px",
    fontWeight: 700,
    color: "#303038",
  },

  input: {
    width: "100%",
    minHeight: "46px",
    padding: "0 13px",
    boxSizing: "border-box",
    border: "1px solid #dcdce1",
    borderRadius: "9px",
    outline: "none",
    background: "#ffffff",
    color: "#18181b",
    fontSize: "14px",
  },

  button: {
    width: "100%",
    minHeight: "47px",
    border: 0,
    borderRadius: "9px",
    background: "#c1121f",
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: 750,
    cursor: "pointer",
    marginTop: "3px",
  },

  backLink: {
    display: "block",
    marginTop: "22px",
    textAlign: "center",
    color: "#66666e",
    fontSize: "13px",
    textDecoration: "none",
  },

  loader: {
    width: "22px",
    height: "22px",
    margin: "22px auto 0",
    border: "3px solid #e5e5e7",
    borderTopColor: "#c1121f",
    borderRadius: "50%",
    animation: "none",
  },
};