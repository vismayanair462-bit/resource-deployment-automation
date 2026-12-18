
import { useState } from "react";
import {
  Users,
  FileSpreadsheet,
  MapPin,
  ShieldCheck,
  Workflow
} from "lucide-react";

import { loginUser } from "../services/api";
import { useAuth } from "../context/AuthContext";

function Login() {
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await loginUser({ email, password });
      login(response.data);
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        "Unable to log in. Please try again.";

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">

      {/* LEFT BRANDING PANEL */}
      <section className="login-brand-panel">
        <div className="brand-logo">
          <div className="brand-logo-icon">
            <Workflow size={22} />
          </div>
          <span>APEXON</span>
        </div>

        <div className="brand-content">
          <span className="brand-eyebrow">
            RESOURCE MANAGEMENT PLATFORM
          </span>

          <h1>
            Resource Deployment
            <br />
            <span>Automation.</span>
          </h1>

          <p>
            Simplifying monthly resource deployment,
            employee mapping and communication through
            one centralized platform.
          </p>

          <div className="brand-feature-cards">
            <div className="brand-feature-card feature-one">
              <div className="feature-icon purple-icon">
                <FileSpreadsheet size={20} />
              </div>
              <div>
                <strong>Resource Processing</strong>
                <small>Automated monthly reports</small>
              </div>
            </div>

            <div className="brand-feature-card feature-two">
              <div className="feature-icon green-icon">
                <Users size={20} />
              </div>
              <div>
                <strong>Employee Mapping</strong>
                <small>Centralized employee records</small>
              </div>
            </div>

            <div className="brand-feature-card feature-three">
              <div className="feature-icon orange-icon">
                <MapPin size={20} />
              </div>
              <div>
                <strong>Deployment Tracking</strong>
                <small>Accurate location mapping</small>
              </div>
            </div>
          </div>
        </div>

        <div className="brand-footer">
          <ShieldCheck size={17} />
          <span>Secure access. Simplified operations.</span>
        </div>
      </section>

      {/* RIGHT LOGIN PANEL */}
      <section className="login-form-panel">
        <form className="login-form" onSubmit={handleSubmit}>

          <div className="login-welcome">
            <h2>Welcome Back</h2>
            <p>Sign in to continue where you left off.</p>
          </div>

          {error && (
            <div className="login-error">{error}</div>
          )}

          <div className="login-field">
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              autoComplete="username"
              required
            />
          </div>

          <div className="login-field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>

          <div className="login-security-note">
            <ShieldCheck size={15} />
            <span>Your account is protected with secure authentication.</span>
          </div>
        </form>
      </section>

    </div>
  );
}

export default Login;
