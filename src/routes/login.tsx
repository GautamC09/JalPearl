import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  requestPasswordReset,
  resendSignupEmail,
  exchangeAuthCode,
  signInWithEmail,
  signUpWithEmail,
  updatePassword,
} from "../lib/auth.functions";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { TurnstileWidget } from "../components/auth/TurnstileWidget";
import { getPasswordChecks, getPasswordError } from "../lib/password-policy";
import { getFullNameError } from "../lib/auth-input-policy";

type AuthMode = "signin" | "signup" | "forgot" | "recover";
type AuthOperation = "signup" | "signin" | "forgot" | "recover" | "resend";

function parseMode(value: unknown): AuthMode {
  if (value === "signup" || value === "forgot" || value === "recover") {
    return value;
  }

  return "signin";
}

function safeRedirect(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\r\n]/.test(value)
  ) {
    return "/";
  }

  try {
    const target = new URL(value, "https://jalpearl.invalid");
    const decodedPath = decodeURIComponent(target.pathname);
    if (target.origin !== "https://jalpearl.invalid" || decodedPath === "/login") {
      return "/";
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}

function AuthPageFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-svh items-center overflow-hidden bg-background px-4 py-6 sm:px-6 sm:py-10 lg:px-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_20%,color-mix(in_oklab,var(--color-leaf)_10%,transparent),transparent_45%),radial-gradient(ellipse_at_85%_80%,color-mix(in_oklab,var(--color-crustacean)_8%,transparent),transparent_42%)]"
      />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,28rem)] lg:gap-16">
        <aside className="hidden min-h-[34rem] flex-col justify-between py-8 lg:flex">
          <Link to="/" className="inline-flex w-fit items-center gap-3 text-bone">
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-2xl border border-leaf/30 bg-leaf/10"
            >
              <span className="size-4 rounded-full border-2 border-leaf shadow-[0_0_1.25rem_color-mix(in_oklab,var(--color-leaf)_60%,transparent)]" />
            </span>
            <span className="font-display text-2xl italic">JalPearl</span>
          </Link>
          <div className="max-w-xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-leaf">
              Living ecosystems
            </p>
            <p className="font-display text-5xl leading-[1.08] text-bone xl:text-6xl">
              Bring a little <span className="italic text-leaf">nature</span> closer.
            </p>
            <p className="max-w-lg text-base leading-7 text-foreground/75">
              Explore shrimp, botanicals, and practical guides for building your own aquatic
              ecosystem.
            </p>
          </div>
          <p className="text-xs tracking-wide text-foreground/60">
            Thoughtful care starts with the right details.
          </p>
        </aside>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}

function mapAuthError(error: unknown, operation: AuthOperation) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "";
  const lowerMessage = message.toLowerCase();

  if (message === "RATE_LIMIT") {
    return "Too many attempts. Please wait a little while and try again.";
  }
  if (message === "EMAIL_DELIVERY") {
    return "We couldn't send the email. Please try again later or contact support.";
  }
  if (message === "CAPTCHA") {
    return "The security check could not be verified. Complete it again and retry.";
  }
  if (message === "WEAK_PASSWORD") {
    return "Choose a password that meets the requirements shown below.";
  }

  const localValidationMessages = [
    "Email address is required.",
    "Full name must be at least 2 characters.",
    "Full name must be 80 characters or fewer.",
    "Full name must include at least one letter.",
    "Passwords do not match.",
  ];
  if (localValidationMessages.includes(message)) return message;

  if (lowerMessage.includes("invalid login credentials")) {
    return "We couldn't sign you in. Check your email and password, then try again.";
  }

  if (lowerMessage.includes("email not confirmed")) {
    return "We couldn't sign you in. Check your email and password, then try again.";
  }

  if (lowerMessage.includes("user already registered")) {
    return "We couldn't create the account. Check your details and try again.";
  }

  if (lowerMessage.includes("password should be at least")) {
    return "Password must meet the minimum requirements.";
  }

  if (lowerMessage.includes("for security purposes")) {
    return "Please wait a moment before trying again.";
  }

  if (
    lowerMessage.includes("confirmation email") ||
    lowerMessage.includes("error sending email") ||
    lowerMessage.includes("smtp") ||
    lowerMessage.includes("email provider")
  ) {
    return "We couldn't send the email. Please try again later or contact support.";
  }

  if (
    lowerMessage.includes("rate limit") ||
    lowerMessage.includes("over_email_send_rate_limit") ||
    lowerMessage.includes("too many requests")
  ) {
    return "Too many attempts. Please wait a little while and try again.";
  }

  if (
    lowerMessage.includes("password") &&
    (lowerMessage.includes("weak") || lowerMessage.includes("least"))
  ) {
    return "Choose a password that meets the requirements shown below.";
  }

  if (message.startsWith("Password needs:")) return message;

  const genericMessages: Record<AuthOperation, string> = {
    signup: "We couldn't create the account. Check your details and try again.",
    signin: "We couldn't sign you in. Check your email and password, then try again.",
    forgot: "If an account uses that email, a reset link will be sent if available.",
    recover: "We couldn't update your password. Request a fresh reset link and try again.",
    resend: "We couldn't resend the confirmation email. Please try again later.",
  };
  return genericMessages[operation];
}

function buildLoginUrl(mode: AuthMode, redirect: string) {
  const params = new URLSearchParams();

  if (mode !== "signin") {
    params.set("mode", mode);
  }

  if (redirect !== "/") {
    params.set("redirect", redirect);
  }

  const query = params.toString();

  return query ? `/login?${query}` : "/login";
}

function getPublicAppOrigin() {
  const configuredOrigin = import.meta.env.VITE_APP_URL?.trim();

  if (configuredOrigin) {
    try {
      const configuredUrl = new URL(configuredOrigin);
      const isLocalHttp =
        !import.meta.env.PROD &&
        configuredUrl.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(configuredUrl.hostname);
      if (configuredUrl.protocol === "https:" || isLocalHttp) return configuredUrl.origin;
    } catch {
      // Fall back to the current browser origin when the optional setting is invalid.
    }
  }

  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }

  return "";
}

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: parseMode(search.mode),
    redirect: safeRedirect(search.redirect),
    code: typeof search.code === "string" ? search.code : "",
    authError: typeof search.error === "string" ? search.error : "",
    authErrorCode: typeof search.error_code === "string" ? search.error_code : "",
  }),
  component: Login,
});

function Login() {
  const { mode, redirect, code, authError, authErrorCode } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [resendCaptchaRequested, setResendCaptchaRequested] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaWidgetKey, setCaptchaWidgetKey] = useState(0);
  const processedCode = useRef("");
  const { session, loading: sessionLoading, refreshAuth } = useAuth();
  const navigate = useNavigate();

  const isSignIn = mode === "signin";
  const isSignUp = mode === "signup";
  const isForgot = mode === "forgot";
  const isRecover = mode === "recover";
  const captchaSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";
  const captchaEnabled = Boolean(captchaSiteKey);
  const resetCaptcha = useCallback(() => {
    setCaptchaToken("");
    setCaptchaWidgetKey((key) => key + 1);
  }, []);
  const requiresPasswordConfirmation = isSignUp || isRecover;
  const loginRedirect = buildLoginUrl("signin", redirect);
  const appOrigin = getPublicAppOrigin();
  const verificationRedirect = appOrigin ? `${appOrigin}${loginRedirect}` : loginRedirect;
  const recoveryRedirect = appOrigin
    ? `${appOrigin}${buildLoginUrl("recover", redirect)}`
    : buildLoginUrl("recover", redirect);

  useEffect(() => {
    if (session && !isRecover && !code) {
      void navigate({ to: redirect });
    }
  }, [code, isRecover, navigate, redirect, session]);

  useEffect(() => {
    setError(null);
    setNotice(null);
    setPendingVerificationEmail("");
    setResendCaptchaRequested(false);
    setPasswordUpdated(false);
    setCapsLockOn(false);
    setShowPassword(false);
    resetCaptcha();
  }, [mode, resetCaptcha]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    if (authError || authErrorCode || hashParams.has("error") || hashParams.has("error_code")) {
      setError("This email link is invalid or expired. Request a fresh link and try again.");
    }
  }, [authError, authErrorCode]);

  useEffect(() => {
    if (!code || processedCode.current === code) return;
    processedCode.current = code;
    let active = true;
    void exchangeAuthCode({ data: { code } })
      .then(async ({ error: exchangeError }) => {
        if (!active) return;
        if (exchangeError) {
          setError("This email link is invalid or expired. Request a fresh link and try again.");
          void navigate({ to: "/login", search: { mode, redirect }, replace: true });
          return;
        }
        await refreshAuth();
        void navigate({
          to: "/login",
          search: { mode, redirect },
          replace: true,
        });
      })
      .catch(() => {
        if (active) {
          setError("This email link is invalid or expired. Request a fresh link and try again.");
          void navigate({ to: "/login", search: { mode, redirect }, replace: true });
        }
      });
    return () => {
      active = false;
    };
  }, [code, mode, navigate, redirect, refreshAuth]);

  const passwordChecks = getPasswordChecks(password);

  const authTitle =
    mode === "signup"
      ? "Create an account"
      : mode === "forgot"
        ? "Reset your password"
        : mode === "recover"
          ? "Set a new password"
          : "Sign in to your account";

  const authSubtitle =
    mode === "signup"
      ? "Create your JalPearl account and confirm your email before signing in."
      : mode === "forgot"
        ? "We will send a password reset email to your inbox."
        : mode === "recover"
          ? "Choose a fresh password to finish the reset."
          : "Use your email and password to continue.";

  const goToMode = (nextMode: AuthMode) => {
    void navigate({ to: buildLoginUrl(nextMode, redirect) });
  };

  const resendVerification = async () => {
    const targetEmail = pendingVerificationEmail || email.trim();

    if (!targetEmail) {
      setError("Enter the email address you used for sign up first.");
      return;
    }

    if (captchaEnabled && !captchaToken) {
      setError("Complete the security check before continuing.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error: resendError } = await resendSignupEmail({
        data: {
          email: targetEmail,
          redirectTo: verificationRedirect,
          ...(captchaEnabled ? { captchaToken } : {}),
        },
      });

      if (resendError) {
        throw resendError;
      }

      setNotice(`Verification email sent again to ${targetEmail}.`);
    } catch (authError: unknown) {
      const message =
        authError instanceof Error ? authError.message : "Unable to resend the verification email.";
      setError(mapAuthError(authError ?? message, "resend"));
    } finally {
      resetCaptcha();
      setResendCaptchaRequested(false);
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const operation: AuthOperation = isSignUp
      ? "signup"
      : isForgot
        ? "forgot"
        : isRecover
          ? "recover"
          : "signin";

    if (captchaEnabled && !isRecover && !captchaToken) {
      setError("Complete the security check before continuing.");
      return;
    }

    setLoading(true);

    try {
      if (isSignUp) {
        const trimmedEmail = email.trim().toLowerCase();
        const trimmedFullName = fullName.trim();
        const fullNameError = getFullNameError(trimmedFullName);
        const passwordError = getPasswordError(password);

        if (!trimmedEmail) {
          throw new Error("Email address is required.");
        }

        if (fullNameError) {
          throw new Error(fullNameError);
        }

        if (passwordError) {
          throw new Error(passwordError);
        }

        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        const { error } = await signUpWithEmail({
          data: {
            email: trimmedEmail,
            password,
            redirectTo: verificationRedirect,
            fullName: trimmedFullName,
            ...(captchaEnabled ? { captchaToken } : {}),
          },
        });

        if (error) throw error;

        setPendingVerificationEmail(trimmedEmail);
        setResendCaptchaRequested(false);
        setPassword("");
        setConfirmPassword("");
        setShowPassword(false);
        setNotice(null);
      } else {
        if (isForgot) {
          const trimmedEmail = email.trim().toLowerCase();

          if (!trimmedEmail) {
            throw new Error("Email address is required.");
          }

          const { error } = await requestPasswordReset({
            data: {
              email: trimmedEmail,
              redirectTo: recoveryRedirect,
              ...(captchaEnabled ? { captchaToken } : {}),
            },
          });

          if (error) throw error;

          setNotice(
            "If an account uses that email, a password reset link will be sent if available.",
          );
        } else if (isRecover) {
          const passwordError = getPasswordError(password);
          if (passwordError) {
            throw new Error(passwordError);
          }

          const passwordMismatchError = password !== confirmPassword;

          if (passwordMismatchError) {
            throw new Error("Passwords do not match.");
          }

          const { error } = await updatePassword({
            data: { password },
          });

          if (error) throw error;

          setPassword("");
          setConfirmPassword("");
          setPasswordUpdated(true);
        } else {
          const { error } = await signInWithEmail({
            data: {
              email: email.trim().toLowerCase(),
              password,
              ...(captchaEnabled ? { captchaToken } : {}),
            },
          });

          if (error) throw error;
          await refreshAuth();
          void navigate({ to: redirect, replace: true });
        }
      }
    } catch (authError: unknown) {
      setError(mapAuthError(authError, operation));
    } finally {
      resetCaptcha();
      setLoading(false);
    }
  };

  if (session && !isRecover) {
    return (
      <AuthPageFrame>
        <div className="rounded-3xl border border-white/10 bg-card/95 p-6 text-center shadow-2xl sm:p-8">
          <p role="status" aria-live="polite" className="text-sm text-foreground/75">
            Redirecting you back to your account…
          </p>
        </div>
      </AuthPageFrame>
    );
  }

  if (isRecover && (code || (sessionLoading && !session))) {
    return (
      <AuthPageFrame>
        <div className="rounded-3xl border border-white/10 bg-card/95 p-6 text-center shadow-2xl sm:p-8">
          <p role="status" aria-live="polite" className="text-sm text-foreground/75">
            Checking your password reset link…
          </p>
        </div>
      </AuthPageFrame>
    );
  }

  if (isRecover && passwordUpdated) {
    return (
      <AuthPageFrame>
        <section
          aria-labelledby="password-updated-title"
          className="space-y-5 rounded-3xl border border-leaf/25 bg-card/95 p-6 text-center shadow-2xl sm:p-8"
        >
          <div role="status" aria-live="polite" className="space-y-2">
            <h1 id="password-updated-title" className="text-2xl font-bold text-foreground">
              Password updated
            </h1>
            <p className="text-sm text-foreground/75">Your new password is ready to use.</p>
          </div>
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            onClick={() => void navigate({ to: redirect, replace: true })}
          >
            Continue
          </Button>
        </section>
      </AuthPageFrame>
    );
  }

  if (isRecover && !code && !sessionLoading && !session) {
    return (
      <AuthPageFrame>
        <section className="space-y-5 rounded-3xl border border-white/10 bg-card/95 p-6 text-center shadow-2xl sm:p-8">
          <h1 className="text-2xl font-bold text-foreground">Reset link expired</h1>
          <p role="alert" aria-live="assertive" className="text-sm text-foreground/75">
            {error ??
              "This password reset link is invalid or has expired. Request a new link to continue."}
          </p>
          <Button
            type="button"
            className="min-h-12 w-full text-base"
            onClick={() => goToMode("forgot")}
          >
            Request a new reset link
          </Button>
          <button
            type="button"
            onClick={() => goToMode("signin")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
          >
            Back to sign in
          </button>
        </section>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame>
      <section className="rounded-3xl border border-white/10 bg-card/95 p-5 shadow-2xl backdrop-blur sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-bone lg:hidden"
          >
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-xl border border-leaf/30 bg-leaf/10"
            >
              <span className="size-3 rounded-full border-2 border-leaf" />
            </span>
            <span className="font-display text-xl italic">JalPearl</span>
          </Link>
          <Link
            to="/"
            className="ml-auto inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
          >
            Back to store
          </Link>
        </div>
        <div className="mb-7 mt-6 space-y-2 text-left sm:mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-leaf">
            {isSignUp ? "Join JalPearl" : isForgot ? "Account recovery" : "Your account"}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {authTitle}
          </h1>
          <p className="max-w-sm text-sm leading-6 text-foreground/75">{authSubtitle}</p>
        </div>

        {isSignUp && pendingVerificationEmail ? (
          <section
            aria-labelledby="verification-title"
            className="space-y-5 rounded-2xl border border-leaf/25 bg-leaf/5 p-5 sm:p-6"
          >
            <div role="status" aria-live="polite" className="space-y-2 text-left">
              <h3 id="verification-title" className="text-xl font-semibold text-foreground">
                Check your inbox
              </h3>
              <p className="text-sm text-foreground/75">We sent a verification link to</p>
              <p className="break-all font-medium text-foreground">{pendingVerificationEmail}</p>
              <p className="text-sm leading-6 text-foreground/75">
                Open the link to verify your email, then return here to sign in.
              </p>
            </div>

            {notice && (
              <p role="status" aria-live="polite" className="text-center text-sm text-leaf">
                {notice}
              </p>
            )}

            {captchaEnabled && resendCaptchaRequested && (
              <TurnstileWidget
                key={`${mode}-${captchaWidgetKey}`}
                siteKey={captchaSiteKey}
                onToken={setCaptchaToken}
              />
            )}

            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-center text-sm font-medium text-destructive-foreground"
              >
                {error}
              </div>
            )}

            <div className="space-y-3">
              <Button
                type="button"
                variant="secondary"
                className="min-h-12 w-full text-base"
                onClick={() => {
                  if (captchaEnabled && !resendCaptchaRequested) {
                    setResendCaptchaRequested(true);
                    setError(null);
                    return;
                  }
                  void resendVerification();
                }}
                disabled={loading || (captchaEnabled && resendCaptchaRequested && !captchaToken)}
              >
                {loading
                  ? "Sending..."
                  : captchaEnabled && !resendCaptchaRequested
                    ? "Resend verification email"
                    : "Send verification email again"}
              </Button>
              {captchaEnabled && resendCaptchaRequested && !captchaToken && (
                <p className="text-center text-sm leading-6 text-foreground/75">
                  Complete the security check to send the email again.
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setPendingVerificationEmail("");
                  setResendCaptchaRequested(false);
                  setNotice(null);
                  setError(null);
                  setPassword("");
                  setConfirmPassword("");
                }}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
              >
                Use a different email address
              </button>
              <button
                type="button"
                onClick={() => goToMode("signin")}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
              >
                Back to sign in
              </button>
            </div>
          </section>
        ) : (
          <>
            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 rounded-2xl border border-leaf/25 bg-leaf/5 p-4 text-sm leading-6 text-foreground"
              >
                {notice}
              </div>
            )}

            <form className="space-y-6" onSubmit={handleAuth} aria-busy={loading}>
              <div className="space-y-5">
                <div>
                  <Label htmlFor="email-address">Email address</Label>
                  <Input
                    id="email-address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    disabled={loading}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-2 min-h-12 rounded-xl border-white/20 bg-background/60 px-4 text-base focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    placeholder="you@example.com"
                  />
                </div>

                {!isForgot && (
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="password">{isRecover ? "New password" : "Password"}</Label>
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        aria-controls={
                          requiresPasswordConfirmation ? "password confirm-password" : "password"
                        }
                        className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                      >
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={isSignIn ? "current-password" : "new-password"}
                      required={!isForgot}
                      disabled={loading}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                      onKeyUp={(e) => setCapsLockOn(e.getModifierState("CapsLock"))}
                      aria-describedby={
                        requiresPasswordConfirmation ? "password-requirements" : undefined
                      }
                      className="mt-2 min-h-12 rounded-xl border-white/20 bg-background/60 px-4 text-base focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      placeholder={isRecover ? "Create a new password" : "Enter your password"}
                    />
                    {capsLockOn && (
                      <p
                        role="status"
                        aria-live="polite"
                        className="mt-2 text-sm font-medium text-amber-300"
                      >
                        Caps Lock is on.
                      </p>
                    )}
                  </div>
                )}

                {requiresPasswordConfirmation && (
                  <div>
                    <Label htmlFor="confirm-password">
                      {isSignUp ? "Confirm password" : "Confirm new password"}
                    </Label>
                    <Input
                      id="confirm-password"
                      name="confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      disabled={loading}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-2 min-h-12 rounded-xl border-white/20 bg-background/60 px-4 text-base focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      placeholder={isSignUp ? "Repeat your password" : "Repeat your new password"}
                    />
                  </div>
                )}

                {isSignUp && (
                  <div>
                    <Label htmlFor="full-name">Full name</Label>
                    <Input
                      id="full-name"
                      name="full-name"
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      required
                      disabled={loading}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-2 min-h-12 rounded-xl border-white/20 bg-background/60 px-4 text-base focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      placeholder="Your full name"
                    />
                  </div>
                )}

                {(isSignUp || isRecover) && (
                  <div
                    id="password-requirements"
                    className="rounded-2xl border border-white/10 bg-background/45 p-4 text-sm text-foreground/75"
                  >
                    <p className="font-medium text-foreground">Password requirements</p>
                    <ul className="mt-3 space-y-2.5">
                      {passwordChecks.map((rule) => (
                        <li
                          key={rule.label}
                          className={`flex items-center gap-2 ${rule.passed ? "text-leaf" : "text-foreground/75"}`}
                        >
                          <span aria-hidden="true" className="w-4 text-center">
                            {rule.passed ? "✓" : "○"}
                          </span>
                          <span>{rule.label}</span>
                          <span className="sr-only">{rule.passed ? " — met" : " — not met"}</span>
                        </li>
                      ))}
                    </ul>
                    {isSignUp && (
                      <p className="mt-3 text-sm leading-6 text-foreground/70">
                        Choose a password that you haven’t used elsewhere.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {captchaEnabled && !isRecover && (
                <TurnstileWidget
                  key={`${mode}-${captchaWidgetKey}`}
                  siteKey={captchaSiteKey}
                  onToken={setCaptchaToken}
                />
              )}

              {error && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive-foreground"
                >
                  {error}
                </div>
              )}

              <div>
                <Button
                  type="submit"
                  className="min-h-12 w-full rounded-xl text-base"
                  disabled={loading}
                  aria-busy={loading}
                >
                  {loading
                    ? isSignUp
                      ? "Creating your account…"
                      : isForgot
                        ? "Sending reset link…"
                        : isRecover
                          ? "Updating your password…"
                          : "Signing in…"
                    : isSignUp
                      ? "Create Account"
                      : isForgot
                        ? "Send Reset Link"
                        : isRecover
                          ? "Update Password"
                          : "Sign In"}
                </Button>
              </div>

              <div className="space-y-1 border-t border-white/10 pt-4 text-center">
                {isSignIn && (
                  <div className="space-y-2 text-sm">
                    <button
                      type="button"
                      onClick={() => goToMode("signup")}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                    >
                      Don&apos;t have an account? Sign up
                    </button>
                    <div>
                      <button
                        type="button"
                        onClick={() => goToMode("forgot")}
                        className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </div>
                )}

                {isSignUp && (
                  <button
                    type="button"
                    onClick={() => goToMode("signin")}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  >
                    Already have an account? Sign in
                  </button>
                )}

                {isForgot && (
                  <button
                    type="button"
                    onClick={() => goToMode("signin")}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  >
                    Back to sign in
                  </button>
                )}

                {isRecover && (
                  <button
                    type="button"
                    onClick={() => goToMode("signin")}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-sm text-foreground/75 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                  >
                    Return to sign in
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </section>
    </AuthPageFrame>
  );
}
