"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { GalaxyReportCanvas } from "@/components/GalaxyReportCanvas";

export function AdminLoginScreen({ nextPath = "/" }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // 3D interactive card tilt + dynamic spotlight sheen
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 50, hovering: false });
  const [formFocused, setFormFocused] = useState(false);

  const handleCardMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = formFocused ? 0 : (0.5 - py) * 6;
    const ry = formFocused ? 0 : (px - 0.5) * 7;
    setTilt({
      rx,
      ry,
      sx: px * 100,
      sy: py * 100,
      hovering: true,
    });
  };

  const handleCardLeave = () => {
    setTilt({ rx: 0, ry: 0, sx: 50, sy: 50, hovering: false });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          remember,
          next: nextPath,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid email or password.");
        setShakeKey((k) => k + 1);
        setSubmitting(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.replace(data.redirectTo || "/");
        router.refresh();
      }, 450);
    } catch {
      setError("Network error while signing in. Please try again.");
      setShakeKey((k) => k + 1);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-2 bg-[#040612] text-slate-100 overflow-x-hidden">
      {/* Side 2 (Top on mobile, Right on desktop): Animated 3D Galaxy with Floating Reports */}
      <section className="order-1 lg:order-2 relative border-b lg:border-b-0 lg:border-l border-white/10">
        <GalaxyReportCanvas />
      </section>

      {/* Side 1 (Bottom on mobile, Left on desktop): Animated 3D Cosmic Glass Login Form */}
      <section className="order-2 lg:order-1 relative flex items-center justify-center p-5 sm:p-10 overflow-hidden bg-[#060918]">
        {/* Animated Aurora Mesh Orbs */}
        <div
          aria-hidden="true"
          className="login-aurora-orb login-aurora-orb-1"
        />
        <div
          aria-hidden="true"
          className="login-aurora-orb login-aurora-orb-2"
        />
        <div
          aria-hidden="true"
          className="login-aurora-orb login-aurora-orb-3"
        />

        {/* Subtle Perspective Grid Floor */}
        <div
          aria-hidden="true"
          className="login-grid-backdrop absolute inset-0 pointer-events-none"
        />

        {/* 3D Perspective Stage */}
        <div
          className="relative z-10 w-full max-w-[430px]"
          style={{ perspective: "1400px" }}
        >
          <div
            key={shakeKey}
            onMouseMove={handleCardMove}
            onMouseLeave={handleCardLeave}
            onFocusCapture={() => {
              setFormFocused(true);
              setTilt((prev) => ({ ...prev, rx: 0, ry: 0 }));
            }}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setFormFocused(false);
              }
            }}
            className={`login-card-tilt relative rounded-[26px] p-[1.5px] ${
              error ? "login-shake" : ""
            }`}
            style={{
              transform: formFocused
                ? "none"
                : tilt.rx !== 0 || tilt.ry !== 0
                  ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                  : "none",
              transition: tilt.hovering && !formFocused
                ? "transform 110ms ease-out"
                : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {/* Animated Rotating Conic Neon Border (non-interactive behind card) */}
            <div
              aria-hidden="true"
              className="login-neon-ring pointer-events-none z-0 absolute inset-0 rounded-[26px] overflow-hidden"
            />

            {/* Frosted Glass Card Surface */}
            <div className="relative z-10 rounded-[24.5px] bg-slate-950/88 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_30px_90px_rgba(2,6,23,0.85)] overflow-hidden">
              {/* Dynamic Specular Cursor Spotlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none z-0 absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: tilt.hovering ? 1 : 0.35,
                  background: `radial-gradient(320px circle at ${tilt.sx}% ${tilt.sy}%, rgba(56,189,248,0.16), transparent 65%)`,
                }}
              />

              {/* Interactive Card Content (flat hit-test plane for crisp input typing) */}
              <div className="relative z-10 space-y-6">
                {/* Brand Emblem & Title */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-12 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-violet-600 flex items-center justify-center shadow-[0_12px_28px_rgba(56,189,248,0.42)] ring-1 ring-white/30">
                      <Building2 className="h-6 w-6 text-white" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-base font-bold tracking-tight text-white">
                          Report Studio
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-400/15 border border-sky-300/30 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          ADMIN
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Multi-Property PMS Command Vault
                      </p>
                    </div>
                  </div>

                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">
                      Welcome Back
                    </h1>
                    <p className="text-xs text-slate-400 mt-1">
                      Sign in with your administrator credentials to manage all
                      connected hotels and reports.
                    </p>
                  </div>
                </div>

                {/* Error Alert */}
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200 font-medium"
                  >
                    {error}
                  </div>
                )}

                {/* Success State */}
                {success && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200 font-medium flex items-center gap-2"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Access verified — launching Report Studio...</span>
                  </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Admin Email
                    </span>
                    <div className="relative group">
                      <Mail
                        className="h-4 w-4 text-slate-400 group-focus-within:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors"
                        aria-hidden="true"
                      />
                      <input
                        type="email"
                        name="email"
                        autoComplete="username"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@yourdomain.com"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.05] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/80 focus:bg-white/[0.08] focus:ring-2 focus:ring-sky-400/20 transition-all"
                      />
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Password
                    </span>
                    <div className="relative group">
                      <Lock
                        className="h-4 w-4 text-slate-400 group-focus-within:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors"
                        aria-hidden="true"
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.05] pl-10 pr-11 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/80 focus:bg-white/[0.08] focus:ring-2 focus:ring-sky-400/20 transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <div className="flex items-center justify-between pt-0.5 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 rounded border-white/25 bg-white/10 accent-sky-400"
                      />
                      <span>Keep me signed in (7 days)</span>
                    </label>
                    <span className="text-[11px] text-slate-500">AES-256 Session</span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || success}
                    className="login-submit-btn w-full h-11 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying Credentials...</span>
                      </>
                    ) : success ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Vault Unlocked</span>
                      </>
                    ) : (
                      <>
                        <span>Sign In to Admin Studio</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                {/* Subtle Client Footer */}
                <div className="pt-4 border-t border-white/10 text-center space-y-1">
                  <p className="text-[11px] text-slate-400">
                    Protected workspace · Unauthorized access is blocked
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Hotel clients? Open your private{" "}
                    <span className="text-sky-300 font-medium">/portal</span> link
                    sent by your administrator.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
