"use client";

import React from "react";
import styles from "../styles/components.module.css";

interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  role: string;
}

interface NavbarProps {
  user: UserProfile | null;
  onLogout: () => void;
}

export default function Navbar({ user, onLogout }: NavbarProps) {
  return (
    <nav className={styles.navbar}>
      <div className={styles.logoContainer} onClick={() => { window.location.href = "/"; }}>
        <span>AuraTask</span>
      </div>
      
      {user && (
        <div className={styles.userMenu}>
          <div className={styles.userInfo}>
            <span className={styles.userName}>
              {user.full_name || user.email.split("@")[0]}
            </span>
            <span
              className={`${styles.userRoleBadge} ${
                user.role === "admin" ? styles.roleAdmin : styles.roleUser
              }`}
            >
              {user.role}
            </span>
          </div>
          <button onClick={onLogout} className={styles.logoutBtn}>
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
