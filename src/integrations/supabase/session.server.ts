import { createClient } from "@supabase/supabase-js";
import { useSession } from "@tanstack/react-start/server";
import type { Database } from "./types";

const COOKIE_NAME = "jalpearl-auth";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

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

  // TanStack's useSession is a server cookie API, not a React hook.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const session = await useSession<{ supabaseAuth?: Record<string, string> }>({
    name: COOKIE_NAME,
    password,
    maxAge: COOKIE_MAX_AGE,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  });

  const authStorage = { ...session.data.supabaseAuth };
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
    await session.update({
      supabaseAuth: Object.keys(authStorage).length ? authStorage : undefined,
    });
    storageChanged = false;
  };

  return { supabase, session, persistAuthStorage };
}
