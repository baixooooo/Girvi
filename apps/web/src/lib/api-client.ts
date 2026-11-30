import axios from "axios";

import { env } from "./env.js";

let authTokenGetter: (() => Promise<string | null>) | null = null;
let activeDemoToken: string | null = null;
let activeAdminToken: string | null = null;
let demoVersion = 0;

export function getDemoVersion() {
  return demoVersion;
}

export function setAuthTokenGetter(getter: () => Promise<string | null>) {
  authTokenGetter = getter;
}

export function setAdminToken(token: string | null) {
  activeAdminToken = token;
  if (typeof window !== "undefined") {
    if (token) {
      sessionStorage.setItem("girvii_admin_token", token);
    } else {
      sessionStorage.removeItem("girvii_admin_token");
    }
  }
}

export function getAdminToken(): string | null {
  if (activeAdminToken) return activeAdminToken;
  if (typeof window !== "undefined") {
    try {
      return sessionStorage.getItem("girvii_admin_token");
    } catch {
      return null;
    }
  }
  return null;
}

export function setDemoToken(token: string | null) {
  demoVersion += 1;
  activeDemoToken = token;
  if (typeof window !== "undefined") {
    if (token) {
      sessionStorage.setItem("girvii_demo_token", token);
    } else {
      sessionStorage.removeItem("girvii_demo_token");
    }
  }
}

export function getDemoToken(): string | null {
  if (activeDemoToken) return activeDemoToken;
  if (typeof window !== "undefined") {
    try {
      return sessionStorage.getItem("girvii_demo_token");
    } catch {
      return null;
    }
  }
  return null;
}

export const apiClient = axios.create({
  baseURL: env.VITE_API_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

apiClient.interceptors.request.use(async (config) => {
  // 1. Inject isolated demo session token if active
  const demoToken = getDemoToken();
  if (demoToken) {
    config.headers["X-Demo-Token"] = demoToken;
  }

  // 2. Inject admin session token or PIN if active
  const adminToken = getAdminToken();
  if (adminToken) {
    config.headers["X-Admin-Token"] = adminToken;
    config.headers.Authorization = `Bearer ${adminToken}`;
    return config;
  }

  // 3. Inject Clerk JWT bearer token if available
  if (authTokenGetter) {
    try {
      const token = await authTokenGetter();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Continue without token if retrieval fails
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    return Promise.reject(error);
  },
);
