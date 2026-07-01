"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import styles from "../styles/page.module.css";

export default function Home() {
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    const checkApi = async () => {
      try {
        const res = await fetch("http://localhost:8000/");
        if (res.ok) {
          setApiStatus("online");
        } else {
          setApiStatus("offline");
        }
      } catch {
        setApiStatus("offline");
      }
    };
    checkApi();
  }, []);

  return (
    <main className={styles.landingContainer}>
      <div className={styles.heroContent}>
        <h1 className={styles.title}>
          Secure Task Management <br />
          <span className={styles.titleAccent}>Built For Scale</span>
        </h1>
        <p className={styles.description}>
          A robust, secure task organizer built using a modular FastAPI backend 
          and Next.js frontend, featuring JWT authentication, role-based access control, 
          and detailed metrics tracking.
        </p>

        <div className={styles.ctaGroup}>
          <Link href="/login" className={styles.primaryCta}>
            Sign In
          </Link>
          <Link href="/register" className={styles.secondaryCta}>
            Create Account
          </Link>
        </div>

        <div style={{ display: "flex", justifyContent: "center" }}>
          <div className={styles.statusContainer}>
            <span
              className={`${styles.statusDot} ${
                apiStatus === "checking"
                  ? styles.statusDotChecking
                  : apiStatus === "online"
                  ? styles.statusDotOnline
                  : styles.statusDotOffline
              }`}
            />
            <span>
              {apiStatus === "checking" && "Checking backend API connection..."}
              {apiStatus === "online" && "Backend API: Connected & Secure"}
              {apiStatus === "offline" && "Backend API: Offline (Make sure backend is running on :8000)"}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
