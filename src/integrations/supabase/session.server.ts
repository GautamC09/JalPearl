import { createClient } from "@supabase/supabase-js";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { getIronSession } from "iron-session";
import type { Database } from "./types";

const COOKIE_NAME = "jalpearl-auth-v2";
const COOKIE_TTL = 60 * 60 * 24 * 7;

type SupabaseAuthSession = {
  supabaseAuth?: Record<string, string>;
};

export function isUnauthenticatedAuthError(error: {
  status?: number;
  name?: string;
  code?: string;
}) {
  return (
    error.status === 401 ||
    error.status === 403 ||
    error.name === "AuthSessionMissingError" ||
    ["bad_jwt", "user_not_found", "session_not_found", "session_expired"].includes(error.code ?? "")
  );
}

export async function createSessionSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const password = process.env.SESSION_SECRET;

  if (!url || !key || !password || password.length < 32) {
    throw new Error("Server authentication is not configured.");
  }

  const session = await getIronSession<SupabaseAuthSession>(
    { read: getCookie, write: setCookie },
    {
      cookieName: COOKIE_NAME,
      password,
      ttl: COOKIE_TTL,
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      },
    },
  );

  const authStorage = { ...session.supabaseAuth };
  let storageChanged = false;
  const storage = {
    getItem: async (key: string) => authStorage[key] ?? null,
    setItem: async (key: string, value: string) => {
      authStorage[key] = value;
      storageChanged = true;
    },
    removeItem: async (key: string) => {
      delete authStorage[key];
      storageChanged = true;
    },
  };

  const supabase = createClient<Database>(url, key, {
    auth: {
      storage,
      persistSession: true,
      autoRefreshToken: false,
      flowType: "pkce",
      detectSessionInUrl: false,
    },
  });

  const persistAuthStorage = async () => {
    if (!storageChanged) return;
    session.supabaseAuth = Object.keys(authStorage).length ? authStorage : undefined;
    await session.save();
    storageChanged = false;
  };

  return {
    supabase,
    session: { clear: () => session.destroy() },
    persistAuthStorage,
  };
}
