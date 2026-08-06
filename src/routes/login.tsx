import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

type AuthMode = "signin" | "signup" | "forgot" | "recover";

function parseMode(value: unknown): AuthMode {
  if (value === "signup" || value === "forgot" || value === "recover") {
    return value;
  }

  return "signin";
}

function safeRedirect(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }

  return value;
}

function mapAuthError(message: string) {
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("invalid login credentials")) {
    return "Incorrect email or password.";
  }

  if (lowerMessage.includes("email not confirmed")) {
    return "Please verify your email before signing in.";
  }

  if (lowerMessage.includes("user already registered")) {
    return "An account with that email already exists. Try signing in or resetting your password.";
  }

  if (lowerMessage.includes("password should be at least")) {
    return "Password must meet the minimum requirements.";
  }

  if (lowerMessage.includes("for security purposes")) {
    return "Please wait a moment before trying again.";
  }

  return message || "An error occurred during authentication";
}

function getPasswordChecks(password: string) {
  return [
    { label: "At least 8 characters", passed: password.length >= 8 },
    { label: "One uppercase letter", passed: /[A-Z]/.test(password) },
    { label: "One lowercase letter", passed: /[a-z]/.test(password) },
    { label: "One number", passed: /\d/.test(password) },
    { label: "One special character", passed: /[^A-Za-z0-9]/.test(password) },
  ];
}

function validateFullName(value: string) {
  const trimmed = value.trim();

  if (trimmed.length < 2) {
    return "Full name must be at least 2 characters.";
  }

  if (trimmed.length > 80) {
    return "Full name must be 80 characters or fewer.";
  }

  if (!/\p{L}/u.test(trimmed)) {
    return "Full name must include at least one letter.";
  }

  return null;
}

function validatePhoneNumber(value: string) {
  const cleaned = value.trim().replace(/[\s\-().]/g, "");

  if (!cleaned) {
    return "Phone number is required.";
  }

  if (/^\d{10}$/.test(cleaned)) {
    return null;
  }

  if (/^\+?[1-9]\d{7,14}$/.test(cleaned)) {
    return null;
  }

  return "Enter a valid phone number, such as +91XXXXXXXXXX or 9876543210.";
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

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: parseMode(search.mode),
    redirect: safeRedirect(search.redirect),
  }),
  component: Login,
});

function Login() {
  const { mode, redirect } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { session } = useAuth();
  const navigate = useNavigate();

  const isSignIn = mode === "signin";
  const isSignUp = mode === "signup";
  const isForgot = mode === "forgot";
  const isRecover = mode === "recover";
  const requiresPasswordConfirmation = isSignUp || isRecover;
  const loginRedirect = buildLoginUrl("signin", redirect);
  const appOrigin = typeof window === "undefined" ? "" : window.location.origin;
  const verificationRedirect = appOrigin ? `${appOrigin}${loginRedirect}` : loginRedirect;
  const recoveryRedirect = appOrigin
    ? `${appOrigin}${buildLoginUrl("recover", redirect)}`
    : buildLoginUrl("recover", redirect);

  useEffect(() => {
    if (session && !isRecover) {
      void navigate({ to: redirect });
    }
  }, [isRecover, navigate, redirect, session]);

  useEffect(() => {
    setError(null);
    setNotice(null);
    setCapsLockOn(false);
    setShowPassword(false);
  }, [mode]);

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

    setLoading(true);
    setError(null);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: targetEmail,
        options: {
          emailRedirectTo: verificationRedirect,
        },
      });

      if (resendError) {
        throw resendError;
      }

      setNotice(`Verification email sent again to ${targetEmail}.`);
    } catch (authError: unknown) {
      const message =
        authError instanceof Error ? authError.message : "Unable to resend the verification email.";
      setError(mapAuthError(message));
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (isSignUp) {
        const trimmedEmail = email.trim().toLowerCase();
        const trimmedFullName = fullName.trim();
        const trimmedPhoneNumber = phoneNumber.trim();
        const fullNameError = validateFullName(trimmedFullName);
        const phoneError = validatePhoneNumber(trimmedPhoneNumber);
        const passwordRequirements = getPasswordChecks(password);
        const passwordError = passwordRequirements.find((rule) => !rule.passed);

        if (!trimmedEmail) {
          throw new Error("Email address is required.");
        }

        if (fullNameError) {
          throw new Error(fullNameError);
        }

        if (phoneError) {
          throw new Error(phoneError);
        }

        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters long.");
        }

        if (passwordError) {
          throw new Error(`Password needs: ${passwordError.label.toLowerCase()}.`);
        }

        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        const { error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: verificationRedirect,
            data: {
              full_name: trimmedFullName,
              phone_number: trimmedPhoneNumber,
              address: address.trim() || null,
            },
          },
        });

        if (error) throw error;

        setPendingVerificationEmail(trimmedEmail);
        setNotice(`Check your inbox at ${trimmedEmail} to verify your email.`);
      } else {
        if (isForgot) {
          const trimmedEmail = email.trim().toLowerCase();

          if (!trimmedEmail) {
            throw new Error("Email address is required.");
          }

          const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
            redirectTo: recoveryRedirect,
          });

          if (error) throw error;

          setNotice(`We sent a password reset link to ${trimmedEmail}.`);
        } else if (isRecover) {
          if (password.length < 8) {
            throw new Error("Password must be at least 8 characters long.");
          }

          const passwordMismatchError = password !== confirmPassword;

          if (passwordMismatchError) {
            throw new Error("Passwords do not match.");
          }

          const { error } = await supabase.auth.updateUser({
            password,
          });

          if (error) throw error;

          setNotice("Your password has been updated. Redirecting now.");
          void navigate({ to: redirect, replace: true });
        } else {
          const { error } = await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          });

          if (error) throw error;
          void navigate({ to: redirect, replace: true });
        }
      }
    } catch (authError: unknown) {
      const message =
        authError instanceof Error ? authError.message : "An error occurred during authentication";
      setError(mapAuthError(message));
    } finally {
      setLoading(false);
    }
  };

  if (session && !isRecover) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">Redirecting you back to your account...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8">
        <div className="text-left">
          <button
            type="button"
            onClick={() => void navigate({ to: "/" })}
            className="text-sm text-muted-foreground hover:text-foreground underline"
          >
            Back to home
          </button>
        </div>
        <div>
          <h2 className="mt-6 text-center text-3xl font-bold tracking-tight text-foreground">
            {authTitle}
          </h2>
          <p className="mt-3 text-center text-sm text-muted-foreground">{authSubtitle}</p>
        </div>

        {(notice || (isSignUp && pendingVerificationEmail)) && (
          <div className="space-y-3 rounded-2xl border border-leaf/20 bg-leaf/5 p-4 text-sm text-foreground">
            {notice && <p>{notice}</p>}
            {isSignUp && pendingVerificationEmail && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-muted-foreground">
                  Didn&apos;t get it? You can resend the verification email.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void resendVerification()}
                  disabled={loading}
                >
                  Resend verification
                </Button>
              </div>
            )}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleAuth}>
          <div className="space-y-4 rounded-md shadow-sm">
            <div>
              <Label htmlFor="email-address">Email address</Label>
              <Input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                disabled={loading}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1"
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
                    className="text-xs text-muted-foreground underline hover:text-foreground"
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
                  className="mt-1"
                  placeholder={isRecover ? "Create a new password" : "••••••••"}
                />
                {capsLockOn && <p className="mt-2 text-xs text-amber-600">Caps Lock is on.</p>}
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
                  className="mt-1"
                  placeholder={isSignUp ? "Repeat your password" : "Repeat your new password"}
                />
              </div>
            )}

            {isSignUp && (
              <>
                <div>
                  <Label htmlFor="full-name">Full Name</Label>
                  <Input
                    id="full-name"
                    name="full-name"
                    type="text"
                    autoComplete="name"
                    required
                    disabled={loading}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1"
                    placeholder="Your full name"
                  />
                </div>
                <div>
                  <Label htmlFor="phone-number">Phone Number</Label>
                  <Input
                    id="phone-number"
                    name="phone-number"
                    type="tel"
                    autoComplete="tel"
                    required
                    disabled={loading}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="mt-1"
                    placeholder="+91XXXXXXXXXX or 9876543210"
                  />
                </div>
                <div>
                  <Label htmlFor="address">Address (Optional)</Label>
                  <Input
                    id="address"
                    name="address"
                    type="text"
                    autoComplete="street-address"
                    disabled={loading}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1"
                    placeholder="Optional"
                  />
                </div>
              </>
            )}

            {(isSignUp || isRecover) && (
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">Password requirements</p>
                <ul className="mt-3 space-y-2">
                  {passwordChecks.map((rule) => (
                    <li key={rule.label} className={rule.passed ? "text-leaf" : ""}>
                      {rule.passed ? "✓" : "•"} {rule.label}
                    </li>
                  ))}
                </ul>
                {isSignUp && (
                  <p className="mt-3 text-xs">
                    Use a strong password now so you do not have to reset it later.
                  </p>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive text-center">
              {error}
            </div>
          )}

          <div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading
                ? "Processing..."
                : isSignUp
                  ? "Create Account"
                  : isForgot
                    ? "Send Reset Link"
                    : isRecover
                      ? "Update Password"
                      : "Sign In"}
            </Button>
          </div>

          <div className="text-center">
            {isSignIn && (
              <div className="space-y-2 text-sm">
                <button
                  type="button"
                  onClick={() => goToMode("signup")}
                  className="text-muted-foreground underline hover:text-foreground"
                >
                  Don&apos;t have an account? Sign up
                </button>
                <div>
                  <button
                    type="button"
                    onClick={() => goToMode("forgot")}
                    className="text-muted-foreground underline hover:text-foreground"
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
                className="text-sm text-muted-foreground underline hover:text-foreground"
              >
                Already have an account? Sign in
              </button>
            )}

            {isForgot && (
              <button
                type="button"
                onClick={() => goToMode("signin")}
                className="text-sm text-muted-foreground underline hover:text-foreground"
              >
                Back to sign in
              </button>
            )}

            {isRecover && (
              <button
                type="button"
                onClick={() => goToMode("signin")}
                className="text-sm text-muted-foreground underline hover:text-foreground"
              >
                Return to sign in
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
