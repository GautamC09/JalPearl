import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl, setResponseHeader } from "@tanstack/react-start/server";
import {
  createSessionSupabaseClient,
  isUnauthenticatedAuthError,
} from "../integrations/supabase/session.server";
import { getPasswordError } from "./password-policy";
import { getFullNameError } from "./auth-input-policy";

type AuthRequest = {
  email: string;
  password?: string;
  captchaToken?: string;
  redirectTo?: string;
  fullName?: string;
};

type AuthFailureCode =
  | "RATE_LIMIT"
  | "EMAIL_DELIVERY"
  | "CAPTCHA"
  | "WEAK_PASSWORD"
  | "AUTH_FAILED";

function safeAuthFailure(error: { message: string } | null): AuthFailureCode | null {
  if (!error) return null;
  const message = error.message.toLowerCase();
  if (
    message.includes("rate limit") ||
    message.includes("too many") ||
    message.includes("for security purposes")
  )
    return "RATE_LIMIT";
  if (message.includes("captcha")) return "CAPTCHA";
  if (
    message.includes("smtp") ||
    message.includes("email provider") ||
    message.includes("error sending email")
  )
    return "EMAIL_DELIVERY";
  if (
    message.includes("password") &&
    (message.includes("weak") ||
      message.includes("least") ||
      message.includes("should be at least"))
  )
    return "WEAK_PASSWORD";
  return "AUTH_FAILED";
}

function validateAuthRequest(input: unknown): AuthRequest {
  if (typeof input !== "object" || input === null || !("email" in input)) {
    throw new Error("Invalid authentication request.");
  }
  const value = input as Record<string, unknown>;
  if (typeof value.email !== "string") {
    throw new Error("Invalid authentication request.");
  }
  const email = value.email.trim();
  if (!email || email.length > 254) throw new Error("Invalid authentication request.");
  for (const field of ["password", "captchaToken", "redirectTo", "fullName"] as const) {
    if (value[field] !== undefined && typeof value[field] !== "string") {
      throw new Error("Invalid authentication request.");
    }
  }
  if (typeof value.captchaToken === "string" && value.captchaToken.length > 2048) {
    throw new Error("Invalid authentication request.");
  }
  if (typeof value.password === "string" && value.password.length > 1024) {
    throw new Error("Invalid authentication request.");
  }
  if (typeof value.fullName === "string" && value.fullName.length > 80) {
    throw new Error("Invalid authentication request.");
  }
  return {
    ...value,
    email: email.toLowerCase(),
    ...(typeof value.fullName === "string" ? { fullName: value.fullName.trim() } : {}),
  } as AuthRequest;
}

function validateSignUpRequest(input: unknown): AuthRequest {
  const value = validateAuthRequest(input);
  const fullNameError = getFullNameError(value.fullName ?? "");
  if (fullNameError) throw new Error(fullNameError);
  const passwordError = getPasswordError(value.password ?? "");
  if (passwordError) throw new Error(passwordError);
  return value;
}

function validateRedirectTo(value: string | undefined) {
  if (!value) return undefined;
  const requestOrigin = getRequestUrl().origin;
  const configuredUrl = process.env.APP_URL;
  if (process.env.NODE_ENV === "production" && !configuredUrl) {
    throw new Error("Authentication redirect configuration is missing.");
  }
  let target: URL;
  let configuredOrigin: string;
  try {
    target = new URL(value);
    const configured = configuredUrl ? new URL(configuredUrl) : null;
    if (process.env.NODE_ENV === "production" && configured?.protocol !== "https:") {
      throw new Error();
    }
    configuredOrigin = configured?.origin ?? requestOrigin;
  } catch {
    throw new Error("Invalid authentication redirect.");
  }
  const developmentOriginAllowed =
    process.env.NODE_ENV !== "production" && target.origin === requestOrigin;
  if (
    target.username ||
    target.password ||
    target.hash ||
    (target.origin !== configuredOrigin && !developmentOriginAllowed) ||
    target.pathname !== "/login"
  ) {
    throw new Error("Invalid authentication redirect.");
  }
  return target.toString();
}

export const getCurrentAuth = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { supabase, session, persistAuthStorage } = await createSessionSupabaseClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    if (isUnauthenticatedAuthError(sessionError)) {
      await session.clear();
      return null;
    }
    await persistAuthStorage();
    throw sessionError;
  }
  if (!sessionData.session) return null;

  let result: Awaited<ReturnType<typeof supabase.auth.getUser>>;
  try {
    result = await supabase.auth.getUser();
  } catch (error) {
    await persistAuthStorage();
    throw error;
  }

  const { data, error } = result;
  if (error) {
    if (isUnauthenticatedAuthError(error)) {
      await session.clear();
      return null;
    }
    await persistAuthStorage();
    throw error;
  }
  await persistAuthStorage();
  if (!data.user) {
    await session.clear();
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    userMetadata: data.user.user_metadata,
    isAdmin: profile?.role === "admin",
  };
});

export const signInWithEmail = createServerFn({ method: "POST" })
  .validator(validateAuthRequest)
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password ?? "",
      options: data.captchaToken ? { captchaToken: data.captchaToken } : undefined,
    });
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const signUpWithEmail = createServerFn({ method: "POST" })
  .validator(validateSignUpRequest)
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password ?? "",
      options: {
        emailRedirectTo: validateRedirectTo(data.redirectTo),
        data: { full_name: data.fullName },
        ...(data.captchaToken ? { captchaToken: data.captchaToken } : {}),
      },
    });
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const resendSignupEmail = createServerFn({ method: "POST" })
  .validator(validateAuthRequest)
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: data.email,
      options: {
        emailRedirectTo: validateRedirectTo(data.redirectTo),
        ...(data.captchaToken ? { captchaToken: data.captchaToken } : {}),
      },
    });
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const requestPasswordReset = createServerFn({ method: "POST" })
  .validator(validateAuthRequest)
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: validateRedirectTo(data.redirectTo),
      ...(data.captchaToken ? { captchaToken: data.captchaToken } : {}),
    });
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const updatePassword = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("password" in input) ||
      typeof input.password !== "string" ||
      input.password.length > 1024
    ) {
      throw new Error("Invalid password update.");
    }
    const passwordError = getPasswordError(input.password);
    if (passwordError) throw new Error(passwordError);
    return { password: input.password };
  })
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.updateUser({ password: data.password });
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const exchangeAuthCode = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("code" in input) ||
      typeof input.code !== "string" ||
      input.code.length > 4096
    ) {
      throw new Error("Invalid authentication callback.");
    }
    return { code: input.code };
  })
  .handler(async ({ data }) => {
    const { supabase, persistAuthStorage } = await createSessionSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(data.code);
    await persistAuthStorage();
    return { error: safeAuthFailure(error) };
  });

export const signOutCurrentUser = createServerFn({ method: "POST" }).handler(async () => {
  const { supabase, session } = await createSessionSupabaseClient();
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Clear the local encrypted session even if Supabase's revocation endpoint is unreachable.
  } finally {
    await session.clear();
  }
  return { error: null };
});
