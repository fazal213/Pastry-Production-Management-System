// Authentication forms share one layout; reset and OAuth are handled through the API.
import { useState, useEffect, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "./api";
import { Logo, ErrorBox } from "./components";
import type { User } from "./types";
import PasswordField from "./PasswordField";

export default function Auth({
  mode,
  onLogin,
}: {
  mode: "login" | "signup" | "forgot" | "reset";
  onLogin: (u: User) => void;
}) {
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [code, setCode] = useState(""),
    [remember, setRemember] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    api<{
      google: boolean;
    }>("/auth/providers")
      .then((v) => setGoogle(v.google))
      .catch(() => {});
  }, []);
  async function googleLogin() {
    setError("");
    try {
      const r = await api<{
        url: string;
      }>("/auth/google/start", "POST", { intent: mode, code });
      window.location.assign(r.url);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const nav = useNavigate();
  const login = mode === "login",
    signup = mode === "signup",
    forgot = mode === "forgot",
    reset = mode === "reset";
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (reset) {
        if (password !== confirm) throw new Error("Passwords do not match");
        await api("/auth/reset", "POST", {
          token: params.get("token"),
          password,
        });
        nav("/login");
      } else if (forgot) {
        const r = await api<{
          message: string;
        }>("/auth/forgot", "POST", { email });
        setMessage(r.message);
      } else {
        const u = await api<User>(
          signup ? "/auth/signup" : "/auth/login",
          "POST",
          signup
            ? { name, email, password, code }
            : { email, password, remember },
        );
        onLogin(u);
        nav("/" + (u.role === "ADMIN" ? "admin" : "clerk") + "/dashboard");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <div className="auth-brand">
        <Logo />
      </div>
      <div className="auth-form">
        <Logo />
        <h1>
          {login
            ? "Log in to your account"
            : signup
              ? "Create an account"
              : forgot
                ? "Forgot password?"
                : "Reset your password"}
        </h1>
        <p className="muted center">
          {login
            ? "Welcome back! Please enter your details."
            : signup
              ? "Enter your details and employee invitation code."
              : forgot
                ? "Enter your email and we will send reset instructions."
                : "Choose a new password for your account."}
        </p>
        <form onSubmit={submit}>
          <ErrorBox
            error={
              error ||
              (params.get("oauth") === "failed"
                ? "Google sign-in failed or the account is not linked. Use password sign-in or contact the administrator."
                : "")
            }
          />
          {message && <p className="notice">{message}</p>}
          {signup && (
            <label>
              Name*
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Enter your name"
                autoComplete="name"
              />
            </label>
          )}
          {!reset && (
            <label>
              Email{signup ? "*" : ""}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                autoComplete="email"
              />
            </label>
          )}

          {/* Password field for Login, Signup and Reset Password */}
          {!forgot && (
            <PasswordField
              label={signup ? "Password*" : "Password"}
              required
              minLength={signup || reset ? 8 : undefined}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={login ? "••••••••" : "Create a password"}
              autoComplete={login ? "current-password" : "new-password"}
              hint={!login ? "Must be at least 8 characters." : undefined}
            />
          )}

          {/* Independent visibility control for confirmation password */}
          {reset && (
            <PasswordField
              label="Confirm password"
              required
              minLength={8}
              maxLength={128}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirm your password"
              autoComplete="new-password"
            />
          )}

          {signup && (
            <label>
              Employee invitation code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          {login && (
            <div className="spread">
              <label className="inline">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />{" "}
                Remember for 30 days
              </label>
              <Link to="/forgot-password">Forgot password</Link>
            </div>
          )}
          <button className="primary full" disabled={busy}>
            {busy
              ? "Please wait…"
              : login
                ? "Sign in"
                : signup
                  ? "Get started"
                  : forgot
                    ? "Send reset link"
                    : "Reset password"}
          </button>
        </form>
        {(login || signup) && (
          <button
            className="outline full"
            disabled={!google || busy}
            onClick={googleLogin}
            title={
              google ? "Continue with Google" : "Google OAuth is not configured"
            }
          >
            {" "}
            <span className="google">G</span> {login ? "Sign in" : "Sign up"}{" "}
            with Google
          </button>
        )}
        <p className="muted center auth-bottom">
          {login ? (
            <>
              Don't have an account? <Link to="/signup">Sign up</Link>
            </>
          ) : signup ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <Link to="/login">← Back to log in</Link>
          )}
        </p>
      </div>
    </main>
  );
}
