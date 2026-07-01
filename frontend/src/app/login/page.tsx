"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "../../utils/api";
import Toast, { ToastMessage } from "../../components/Toast";
import styles from "../../styles/auth.module.css";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    // Show session expired notification if redirected
    if (searchParams.get("expired") === "true") {
      addToast("Your session has expired. Please sign in again.", "error");
    }
  }, [searchParams]);

  const addToast = (message: string, type: "success" | "error") => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => removeToast(id), 5000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("username", email);
      formData.append("password", password);

      const response = await api.post<{ access_token: string; token_type: string }>(
        "/auth/login",
        formData
      );

      // Store JWT token
      localStorage.setItem("token", response.access_token);

      // Fetch user profile info
      const userProfile = await api.get<any>("/auth/me");
      localStorage.setItem("user", JSON.stringify(userProfile));

      addToast("Login successful!", "success");
      
      // Redirect to dashboard
      setTimeout(() => {
        router.push("/dashboard");
      }, 800);
    } catch (err: any) {
      const apiErr = err as ApiError;
      setError(apiErr.message || "Invalid credentials.");
      addToast(apiErr.message || "Login failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.authContainer}>
      <Toast toasts={toasts} onClose={removeToast} />
      
      <div className={styles.authCard}>
        <div className={styles.authHeader}>
          <h2 className={styles.authTitle}>Welcome Back</h2>
          <p className={styles.authSubtitle}>Access your dashboard securely</p>
        </div>

        {error && <div className={styles.errorMessage}>{error}</div>}

        <form onSubmit={handleSubmit} className={styles.authForm}>
          <div className={styles.inputGroup}>
            <label htmlFor="email" className={styles.label}>Email Address</label>
            <input
              id="email"
              type="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={styles.input}
            />
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="password" className={styles.label}>Password</label>
            <input
              id="password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={styles.input}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={styles.submitButton}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className={styles.authFooter}>
          Don&apos;t have an account?
          <Link href="/register" className={styles.authLink}>
            Sign Up
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  return (
    <Suspense fallback={
      <div className={styles.authContainer}>
        <div className={styles.authCard}>
          <p className={styles.authSubtitle}>Syncing secure gateway...</p>
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
