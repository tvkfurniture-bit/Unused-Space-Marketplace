import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Lock, ShieldAlert, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/apiClient';

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setAuthenticatedSession } = useAuth();

  const initialRole = searchParams.get('role');
  const validRole =
    initialRole === 'HOST' || initialRole === 'BOTH' || initialRole === 'RENTER'
      ? initialRole
      : 'RENTER';

  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'RENTER' | 'HOST' | 'BOTH'>(validRole);
  const [referralCode, setReferralCode] = useState(searchParams.get('ref') || '');
  const [otp, setOtp] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await api.auth.register({
        fullName,
        email,
        phone,
        password,
        role,
        referralCode: referralCode.trim() || undefined
      });
      setNotice(res.emailNotice);
      setStep('OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.verifyEmailOtp({ email, otp });
      setAuthenticatedSession(res.token, res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.resendOtp(email);
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend verification code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 500, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <UserPlus size={22} color="var(--brand-primary)" />
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>
            {step === 'FORM' ? 'Create Your Account' : 'Verify Your Email'}
          </h1>
        </div>

        {notice && <div className="alert alert-info">{notice}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {step === 'FORM' ? (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-role">
                I want to use Unused Space Marketplace as a:
              </label>
              <select
                id="reg-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as 'RENTER' | 'HOST' | 'BOTH')}
              >
                <option value="RENTER">Renter (Looking for Storage Space)</option>
                <option value="HOST">Space Host (Listing Godown / Garage / Warehouse)</option>
                <option value="BOTH">Both (Rent &amp; List Spaces)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">
                Full Name
              </label>
              <input
                id="reg-name"
                className="input"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-email">
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="reg-phone">
                  Phone Number
                </label>
                <input
                  id="reg-phone"
                  className="input"
                  required
                  minLength={7}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-pwd">
                Password
              </label>
              <input
                id="reg-pwd"
                type="password"
                className="input"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <span className="form-hint">
                Minimum 8 characters, including both letters and numbers.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-ref">
                Referral Code (Optional)
              </label>
              <input
                id="reg-ref"
                className="input"
                placeholder="e.g. JOHN12AB"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? 'Creating Account...' : 'Register & Send Verification Code'}
            </button>

            <p className="text-small text-muted" style={{ textAlign: 'center', marginTop: 14, marginBottom: 0 }}>
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>
            <p className="text-muted text-small">
              Enter the 6-digit verification code sent to <strong>{email}</strong>.
            </p>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-otp">
                6-Digit Verification Code
              </label>
              <input
                id="reg-otp"
                className="input"
                required
                maxLength={6}
                minLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? 'Verifying...' : 'Verify & Continue to Dashboard'}
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleResend}
                disabled={busy}
              >
                Resend Code
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setStep('FORM')}
                disabled={busy}
              >
                Edit Email
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuthenticatedSession } = useAuth();

  const [mode, setMode] = useState<'LOGIN' | 'OTP' | 'RESET_REQ' | 'RESET_CONFIRM'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await api.auth.login({ email, password });
      setAuthenticatedSession(res.token, res.user);
      navigate('/dashboard');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        setMode('OTP');
        setNotice('Your email is not verified yet. Enter your verification code or resend a new one.');
      } else {
        setError(err instanceof Error ? err.message : 'Login failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.verifyEmailOtp({ email, otp });
      setAuthenticatedSession(res.token, res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.requestPasswordReset(email);
      setNotice(res.message);
      setMode('RESET_CONFIRM');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset code.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.confirmPasswordReset({ email, otp, newPassword });
      setNotice(res.message);
      setOtp('');
      setNewPassword('');
      setMode('LOGIN');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          {mode === 'RESET_REQ' || mode === 'RESET_CONFIRM' ? (
            <KeyRound size={22} color="var(--brand-primary)" />
          ) : (
            <Lock size={22} color="var(--brand-primary)" />
          )}
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>
            {mode === 'LOGIN' && 'Customer Sign In'}
            {mode === 'OTP' && 'Verify Your Email'}
            {mode === 'RESET_REQ' && 'Reset Password'}
            {mode === 'RESET_CONFIRM' && 'Enter Reset Code'}
          </h1>
        </div>

        {notice && <div className="alert alert-info">{notice}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {mode === 'LOGIN' && (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-pwd">
                Password
              </label>
              <input
                id="login-pwd"
                type="password"
                className="input"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? 'Signing In...' : 'Sign In'}
            </button>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 14
              }}
              className="text-small"
            >
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setNotice('');
                  setMode('RESET_REQ');
                }}
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  color: 'var(--brand-primary)',
                  cursor: 'pointer',
                  fontWeight: 600
                }}
              >
                Forgot password?
              </button>
              <Link to="/register">Create account</Link>
            </div>
          </form>
        )}

        {mode === 'OTP' && (
          <form onSubmit={handleVerifyOtp}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-otp">
                6-Digit Email Code
              </label>
              <input
                id="login-otp"
                className="input"
                required
                minLength={6}
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Verifying...' : 'Verify Email'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await api.auth.resendOtp(email);
                    setNotice(r.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Resend Code
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setMode('LOGIN')}
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}

        {mode === 'RESET_REQ' && (
          <form onSubmit={handleRequestReset}>
            <div className="form-group">
              <label className="form-label" htmlFor="rst-email">
                Account Email
              </label>
              <input
                id="rst-email"
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Sending...' : 'Send Reset Code'}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-block"
              style={{ marginTop: 10 }}
              onClick={() => setMode('LOGIN')}
            >
              Cancel
            </button>
          </form>
        )}

        {mode === 'RESET_CONFIRM' && (
          <form onSubmit={handleConfirmReset}>
            <div className="form-group">
              <label className="form-label" htmlFor="rst-otp">
                6-Digit Reset Code
              </label>
              <input
                id="rst-otp"
                className="input"
                required
                minLength={6}
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rst-pwd">
                New Password
              </label>
              <input
                id="rst-pwd"
                type="password"
                className="input"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Updating...' : 'Confirm Password Reset'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAuthenticatedSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.auth.login({
        email,
        password,
        requireAdminPortal: true
      });
      setAuthenticatedSession(res.token, res.user);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 440, margin: '0 auto', borderColor: '#cbd5e1' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <ShieldAlert size={22} color="var(--brand-accent)" />
          <h1 style={{ margin: 0, fontSize: '1.4rem' }}>Admin &amp; Operations Portal</h1>
        </div>
        <p className="text-small text-muted">
          Restricted access. All login attempts and administrative actions are audit-logged.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleAdminLogin}>
          <div className="form-group">
            <label className="form-label" htmlFor="adm-email">
              Administrator Email
            </label>
            <input
              id="adm-email"
              type="email"
              className="input"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adm-pwd">
              Password
            </label>
            <input
              id="adm-pwd"
              type="password"
              className="input"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-secondary btn-block btn-lg" disabled={busy}>
            {busy ? 'Authenticating...' : 'Sign In to Admin Centre'}
          </button>
        </form>
      </div>
    </div>
  );
};
