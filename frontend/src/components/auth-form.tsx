"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { BrandMark } from "@/components/brand-mark";
import {
  ApiError,
  loginLearner,
  registerLearner,
  type ValidationErrors,
} from "@/lib/api";

interface AuthFormProps {
  mode: "register" | "login";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { status, setSession } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  const isRegister = mode === "register";
  const showDemo = !isRegister && process.env.NEXT_PUBLIC_DEMO_ENABLED === "true";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = isRegister
        ? await registerLearner({ name, email, password })
        : await loginLearner({ email, password });

      setSession(response.token, response.learner);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) {
          setFieldErrors(err.errors);
        }
        setFormError(err.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-0 text-surface-6">
      <header className="h-14 border-b border-surface-2 bg-surface-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" />
          <Link
            href={isRegister ? "/login" : "/register"}
            className="text-[13px] font-medium text-surface-5 transition-colors duration-150 hover:text-surface-6"
          >
            {isRegister ? "Log in instead" : "Register"}
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[400px] rounded-[6px] border border-surface-2 bg-surface-white p-6 sm:p-7">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-surface-6">
            {isRegister ? "Register as a Learner" : "Log in to Pathforge"}
          </h1>
          <p className="mt-1.5 text-[13px] leading-5 text-surface-5">
            {isRegister
              ? "Register to save your Roadmaps and learning progress."
              : "Resume your Roadmaps, review QuickCheck scores, and revisit WeakTopics."}
          </p>

          {showDemo && (
            <button
              type="button"
              disabled={submitting || status === "authenticated"}
              onClick={() => {
                setEmail("demo@pathforge.example");
                setPassword("PathforgeDemo2026!");
                setFormError(null);
                setFieldErrors({});
              }}
              className="mt-4 rounded-[5px] border border-surface-3 px-3 py-2 text-sm font-medium hover:bg-surface-1 disabled:opacity-60"
            >
              Fill in demo credentials
            </button>
          )}

          {formError && (
            <div
              role="alert"
              className="mt-5 rounded-[5px] border border-weak-border bg-weak-bg px-3.5 py-2.5 text-[13px] text-weak"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {isRegister && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-[13px] font-medium text-surface-6"
                >
                  Name
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.name?.length)}
                  aria-describedby={
                    fieldErrors.name?.length ? "auth-name-error" : undefined
                  }
                  placeholder="Ada Lovelace"
                  className="mt-1.5 h-10 w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 text-sm text-surface-6 placeholder:text-surface-5 transition-colors duration-150 focus:border-surface-6 focus:outline-none"
                />
                {fieldErrors.name?.[0] && (
                  <p id="auth-name-error" className="mt-1.5 text-xs text-weak">
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[13px] font-medium text-surface-6"
              >
                Email
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(fieldErrors.email?.length)}
                aria-describedby={
                  fieldErrors.email?.length ? "auth-email-error" : undefined
                }
                placeholder="ada@example.com"
                className="mt-1.5 h-10 w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 text-sm text-surface-6 placeholder:text-surface-5 transition-colors duration-150 focus:border-surface-6 focus:outline-none"
              />
              {fieldErrors.email?.[0] && (
                <p id="auth-email-error" className="mt-1.5 text-xs text-weak">
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[13px] font-medium text-surface-6"
              >
                Password
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                required
                minLength={isRegister ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password?.length)}
                aria-describedby={
                  fieldErrors.password?.length
                    ? "auth-password-error"
                    : undefined
                }
                placeholder={isRegister ? "Minimum 8 characters" : "Enter password"}
                className="mt-1.5 h-10 w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 text-sm text-surface-6 placeholder:text-surface-5 transition-colors duration-150 focus:border-surface-6 focus:outline-none"
              />
              {fieldErrors.password?.[0] && (
                <p id="auth-password-error" className="mt-1.5 text-xs text-weak">
                  {fieldErrors.password[0]}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || status === "authenticated"}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-[5px] bg-surface-6 px-4 text-sm font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? isRegister
                  ? "Registering…"
                  : "Logging in…"
                : isRegister
                  ? "Register"
                  : "Log in"}
            </button>
          </form>

          <p className="mt-5 border-t border-surface-2 pt-4 text-[13px] text-surface-5">
            {isRegister ? "Already registered? " : "New to Pathforge? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-surface-6 underline underline-offset-4 transition-opacity duration-150 hover:opacity-75"
            >
              {isRegister ? "Log in" : "Register"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
