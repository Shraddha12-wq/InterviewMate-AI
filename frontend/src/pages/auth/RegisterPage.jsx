import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Briefcase, Eye, EyeOff, Lock, Mail, MessageSquareCode, User } from "lucide-react";
import { Alert, Button } from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";

const ROLE_SUGGESTIONS = [
  "Full-Stack Developer",
  "Frontend Developer",
  "Backend Engineer",
  "Data Scientist",
  "DevOps Engineer",
  "Product Manager",
];

const EXPERIENCE_LEVELS = ["Fresher", "Junior", "Mid-Level", "Senior"];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
    target_role: "Full-Stack Developer",
    experience_level: "Junior",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    }
  };

  const validate = () => {
    const errs = {};
    if (form.full_name.trim().length < 2) {
      errs.full_name = "Full name must be at least 2 characters.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = "Enter a valid email address.";
    }
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      errs.password = "Use at least 8 characters including a letter and a number.";
    }
    if (form.password !== form.confirm_password) {
      errs.confirm_password = "Passwords do not match.";
    }
    if (!form.target_role.trim()) {
      errs.target_role = "Target role is required.";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        target_role: form.target_role.trim(),
        experience_level: form.experience_level,
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed. Please check your details."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-lg">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-600/25">
            <MessageSquareCode className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-extrabold text-slate-900">
            InterviewMate <span className="text-brand-600">AI</span>
          </span>
        </Link>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Personalize your AI interview coaching and resume feedback.
          </p>

          {error && (
            <Alert type="error" className="mt-5" onClose={() => setError("")}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="label-base">
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="reg-name"
                  type="text"
                  value={form.full_name}
                  onChange={(e) => updateField("full_name", e.target.value)}
                  placeholder="Alex Rivera"
                  className="input-base pl-10"
                />
              </div>
              {fieldErrors.full_name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.full_name}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-email" className="label-base">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="reg-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="alex@example.com"
                  className="input-base pl-10"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-role" className="label-base">
                  Target Role
                </label>
                <div className="relative">
                  <Briefcase className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-role"
                    list="role-options"
                    value={form.target_role}
                    onChange={(e) => updateField("target_role", e.target.value)}
                    className="input-base pl-10"
                  />
                  <datalist id="role-options">
                    {ROLE_SUGGESTIONS.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>
                {fieldErrors.target_role && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.target_role}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-exp" className="label-base">
                  Experience Level
                </label>
                <select
                  id="reg-exp"
                  value={form.experience_level}
                  onChange={(e) => updateField("experience_level", e.target.value)}
                  className="input-base"
                >
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="label-base">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder="Min 8 chars + number"
                    className="input-base pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm" className="label-base">
                  Confirm Password
                </label>
                <input
                  id="reg-confirm"
                  type={showPassword ? "text" : "password"}
                  value={form.confirm_password}
                  onChange={(e) => updateField("confirm_password", e.target.value)}
                  placeholder="Re-enter password"
                  className="input-base"
                />
                {fieldErrors.confirm_password && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {fieldErrors.confirm_password}
                  </p>
                )}
              </div>
            </div>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              Create Account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
