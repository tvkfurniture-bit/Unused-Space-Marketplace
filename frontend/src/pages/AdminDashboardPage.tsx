import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { formatCurrency, formatDateReadable } from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import { ConfirmModal, StatusBadge } from '../components/SharedUI';
import {
  AdminDashboardPayload,
  TicketStatus,
  TransactionRecord,
  UserRole
} from '../types/marketplace';

type AdminTab =
  | 'OVERVIEW'
  | 'SPACES'
  | 'BOOKINGS'
  | 'USERS'
  | 'TICKETS'
  | 'REPORTS'
  | 'AUTOMATION'
  | 'GROWTH'
  | 'SETTINGS';

export const AdminDashboardPage: React.FC = () => {
  const { publicConfig, isSuperAdmin, refreshConfig } = useAuth();
  const [tab, setTab] = useState<AdminTab>('OVERVIEW');
  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const [docPreview, setDocPreview] = useState<{
    fileName: string;
    mimeType: string;
    dataUri: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketStatuses, setTicketStatuses] = useState<Record<string, TicketStatus>>({});
  const [triagePreview, setTriagePreview] = useState<string>('');

  const [aiDigest, setAiDigest] = useState<{
    aiPowered: boolean;
    summary: string;
    recommendations: string[];
  } | null>(null);

  const [fromDate, setFromDate] = useState('2025-01-01');
  const [toDate, setToDate] = useState(new Date().toISOString().substring(0, 10));
  const [reportData, setReportData] = useState<{
    summary: {
      transactionCount: number;
      totalGross: number;
      totalCommission: number;
      totalHostPayouts: number;
      totalSettledPayouts: number;
    };
    transactions: TransactionRecord[];
    csvExport: string;
  } | null>(null);

  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({
    CURRENCY_CODE: publicConfig.currencyCode,
    CURRENCY_SYMBOL: publicConfig.currencySymbol,
    HOST_COMMISSION_PCT: String(publicConfig.hostCommissionPct),
    RENTER_SERVICE_FEE_PCT: String(publicConfig.renterServiceFeePct),
    REFERRAL_REWARD_AMOUNT: String(publicConfig.referralRewardAmount),
    SUPPORT_EMAIL: publicConfig.supportEmail,
    PAYMENT_INSTRUCTIONS: publicConfig.paymentInstructions,
    TAX_NOTE: publicConfig.taxNote,
    SOCIAL_LINKEDIN: publicConfig.socialLinks.linkedin,
    SOCIAL_X: publicConfig.socialLinks.x,
    SOCIAL_INSTAGRAM: publicConfig.socialLinks.instagram,
    SOCIAL_FACEBOOK: publicConfig.socialLinks.facebook,
    MAINTENANCE_MODE: String(publicConfig.maintenanceMode)
  });

  // Keep settingsForm synchronised with live SystemSettings whenever publicConfig refreshes
  useEffect(() => {
    setSettingsForm({
      CURRENCY_CODE: publicConfig.currencyCode,
      CURRENCY_SYMBOL: publicConfig.currencySymbol,
      HOST_COMMISSION_PCT: String(publicConfig.hostCommissionPct),
      RENTER_SERVICE_FEE_PCT: String(publicConfig.renterServiceFeePct),
      REFERRAL_REWARD_AMOUNT: String(publicConfig.referralRewardAmount),
      SUPPORT_EMAIL: publicConfig.supportEmail,
      PAYMENT_INSTRUCTIONS: publicConfig.paymentInstructions,
      TAX_NOTE: publicConfig.taxNote,
      SOCIAL_LINKEDIN: publicConfig.socialLinks.linkedin,
      SOCIAL_X: publicConfig.socialLinks.x,
      SOCIAL_INSTAGRAM: publicConfig.socialLinks.instagram,
      SOCIAL_FACEBOOK: publicConfig.socialLinks.facebook,
      MAINTENANCE_MODE: String(publicConfig.maintenanceMode)
    });
  }, [publicConfig]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.admin.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOpenPrivateDoc = async (driveFileId: string) => {
    setError('');
    setBusy(true);
    try {
      const res = await api.files.getPrivateFile(driveFileId);
      setDocPreview({
        fileName: res.fileName,
        mimeType: res.mimeType,
        dataUri: res.dataUri
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load private document.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunReport = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.admin.getReports(fromDate, toDate);
      setReportData({
        summary: res.summary,
        transactions: res.transactions,
        csvExport: res.csvExport
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate report.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!reportData?.csvExport) return;
    const blob = new Blob([reportData.csvExport], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `usm_transactions_${fromDate}_to_${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api.admin.updateSettings(settingsForm);
      await refreshConfig();
      setSuccess('System settings updated and audit-logged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  const sym = publicConfig.currencySymbol;

  return (
    <div className="container page-section-sm">
      <div className="section-header" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={26} color="var(--brand-accent)" /> Admin Command Centre
          </h1>
          <p className="section-subtitle">
            Central marketplace moderation, settlement verification, automation monitoring, and
            audit controls.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={loadDashboard} disabled={loading}>
          <RefreshCw size={15} /> Refresh Data
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs-bar" role="tablist">
        {(
          [
            { id: 'OVERVIEW', label: 'Overview' },
            { id: 'SPACES', label: `Spaces (${data?.metrics.pendingSpaces || 0} pending)` },
            { id: 'BOOKINGS', label: `Bookings & Settlements (${data?.metrics.pendingPayments || 0})` },
            { id: 'USERS', label: `Users & KYC (${data?.metrics.pendingKyc || 0})` },
            { id: 'TICKETS', label: `Support (${data?.metrics.openTickets || 0})` },
            { id: 'REPORTS', label: 'Reports & CSV' },
            { id: 'AUTOMATION', label: 'Automation & Logs' },
            { id: 'GROWTH', label: 'Referrals' },
            { id: 'SETTINGS', label: 'Settings' }
          ] as Array<{ id: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : (
        <>
          {/* 1. OVERVIEW */}
          {tab === 'OVERVIEW' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Verified GMV</div>
                  <div className="kpi-value">{formatCurrency(data.metrics.verifiedGmv, sym)}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Earned Platform Commission</div>
                  <div className="kpi-value" style={{ color: 'var(--brand-accent)' }}>
                    {formatCurrency(data.metrics.earnedCommission, sym)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Unsettled Host Payouts</div>
                  <div className="kpi-value" style={{ color: 'var(--warning)' }}>
                    {formatCurrency(data.metrics.unsettledHostPayouts, sym)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Approved / Total Spaces</div>
                  <div className="kpi-value">
                    {data.metrics.approvedSpaces} / {data.metrics.totalSpaces}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Active Bookings</div>
                  <div className="kpi-value">{data.metrics.activeBookings}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Remaining Daily Email Quota</div>
                  <div className="kpi-value">{data.metrics.remainingEmailQuota}</div>
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={18} color="var(--brand-primary)" /> Operations Digest
                  </h2>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const digest = await api.admin.getAiDigest();
                        setAiDigest(digest);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Digest failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Generate Live Digest
                  </button>
                </div>
                {aiDigest && (
                  <div style={{ marginTop: 14 }}>
                    <p style={{ margin: '0 0 8px' }}>
                      <strong>{aiDigest.summary}</strong>{' '}
                      <span className="badge badge-neutral">
                        {aiDigest.aiPowered ? 'Gemini AI' : 'Deterministic'}
                      </span>
                    </p>
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {aiDigest.recommendations.map((rec, i) => (
                        <li key={i} className="text-small text-muted">
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. SPACES MODERATION */}
          {tab === 'SPACES' && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Space ID &amp; Title</th>
                    <th>Location &amp; Specs</th>
                    <th>Rates</th>
                    <th>Ownership Doc</th>
                    <th>Status</th>
                    <th>Moderation</th>
                  </tr>
                </thead>
                <tbody>
                  {data.spaces.map((sp) => (
                    <tr key={sp.spaceId}>
                      <td>
                        <strong>{sp.title}</strong>
                        <div className="text-small text-muted">
                          {sp.spaceId} &middot; {sp.spaceType}
                        </div>
                      </td>
                      <td>
                        <div>{sp.fullAddress}</div>
                        <div className="text-small text-muted">{sp.areaSqFt} sq ft</div>
                      </td>
                      <td className="tabular">
                        {formatCurrency(sp.pricePerMonth, sym)}/mo
                        <div className="text-small text-muted">
                          Deposit: {formatCurrency(sp.securityDeposit, sym)}
                        </div>
                      </td>
                      <td>
                        {sp.ownershipDocDriveId ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleOpenPrivateDoc(sp.ownershipDocDriveId!)}
                          >
                            <Eye size={14} /> View Doc
                          </button>
                        ) : (
                          <span className="text-small text-muted">None uploaded</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={sp.approvalStatus} />
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {sp.approvalStatus !== 'APPROVED' && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                await api.admin.moderateSpace(sp.spaceId, 'APPROVED');
                                setSuccess(`Approved ${sp.spaceId}`);
                                await loadDashboard();
                              }}
                            >
                              Approve
                            </button>
                          )}
                          {sp.approvalStatus !== 'REJECTED' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={async () => {
                                await api.admin.moderateSpace(sp.spaceId, 'REJECTED', 'Needs details');
                                setSuccess(`Rejected ${sp.spaceId}`);
                                await loadDashboard();
                              }}
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 3. BOOKINGS & SETTLEMENTS */}
          {tab === 'BOOKINGS' && (
            <div style={{ display: 'grid', gap: 24 }}>
              <div>
                <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Bookings Pipeline</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Booking ID</th>
                        <th>Dates</th>
                        <th>Financials</th>
                        <th>Payment Proof</th>
                        <th>Status</th>
                        <th>Admin Checkpoint</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.bookings.map((b) => (
                        <tr key={b.bookingId}>
                          <td>
                            <strong>{b.bookingId}</strong>
                            <div className="text-small text-muted">Space: {b.spaceId}</div>
                          </td>
                          <td className="tabular">
                            {b.startDate} &rarr; {b.endDate}
                          </td>
                          <td className="tabular">
                            <div>Gross: {formatCurrency(b.totalRenterPayable, sym)}</div>
                            <div className="text-small text-muted">
                              Comm: {formatCurrency(b.platformTotalCommission, sym)} | Host:{' '}
                              {formatCurrency(b.hostNetPayout, sym)}
                            </div>
                          </td>
                          <td>
                            {b.paymentReference && (
                              <div className="text-small">
                                Ref: <strong>{b.paymentReference}</strong>
                              </div>
                            )}
                            {b.paymentProofDriveId && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ marginTop: 4 }}
                                onClick={() => handleOpenPrivateDoc(b.paymentProofDriveId)}
                              >
                                <Eye size={13} /> Inspect Proof
                              </button>
                            )}
                          </td>
                          <td>
                            <StatusBadge status={b.status} />
                          </td>
                          <td>
                            {!isSuperAdmin ? (
                              <span className="text-small text-muted">ADMIN role required</span>
                            ) : (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {b.status === 'PAYMENT_SUBMITTED' && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() =>
                                        setConfirmState({
                                          open: true,
                                          title: 'Verify Payment & Confirm Booking?',
                                          message: `Confirming ${b.bookingId} recognises ${formatCurrency(
                                            b.platformTotalCommission,
                                            sym
                                          )} commission and creates a ledger entry.`,
                                          onConfirm: async () => {
                                            await api.admin.verifyPayment(b.bookingId, 'VERIFY');
                                            setSuccess(`Payment verified for ${b.bookingId}.`);
                                            await loadDashboard();
                                          }
                                        })
                                      }
                                    >
                                      Verify Payment
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      onClick={() =>
                                        setConfirmState({
                                          open: true,
                                          title: 'Reject Payment Proof?',
                                          message: 'Renter will be asked to upload valid proof.',
                                          danger: true,
                                          onConfirm: async () => {
                                            await api.admin.verifyPayment(b.bookingId, 'REJECT');
                                            setSuccess(`Payment rejected for ${b.bookingId}.`);
                                            await loadDashboard();
                                          }
                                        })
                                      }
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                {b.status === 'CONFIRMED_ACTIVE' && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() =>
                                      setConfirmState({
                                        open: true,
                                        title: 'Mark Rental Completed?',
                                        message: `Marks ${b.bookingId} as COMPLETED and triggers any eligible referral qualification.`,
                                        onConfirm: async () => {
                                          await api.admin.completeAndSettle({
                                            bookingId: b.bookingId,
                                            markBookingCompleted: true
                                          });
                                          setSuccess(`Booking ${b.bookingId} marked COMPLETED.`);
                                          await loadDashboard();
                                        }
                                      })
                                    }
                                  >
                                    Mark Completed
                                  </button>
                                )}
                                {['INSPECTION_PENDING', 'PENDING_HOST', 'APPROVED_AWAITING_PAYMENT', 'PAYMENT_SUBMITTED', 'CONFIRMED_ACTIVE'].includes(
                                  b.status
                                ) && (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    onClick={() =>
                                      setConfirmState({
                                        open: true,
                                        title: 'Admin Cancel Booking?',
                                        message: `Cancel ${b.bookingId} and notify both parties?`,
                                        danger: true,
                                        onConfirm: async () => {
                                          await api.bookings.cancel(b.bookingId);
                                          setSuccess(`Booking ${b.bookingId} cancelled by Admin.`);
                                          await loadDashboard();
                                        }
                                      })
                                    }
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Host Payout Settlements</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Txn ID &amp; Booking</th>
                        <th>Gross</th>
                        <th>Commission</th>
                        <th>Host Payout</th>
                        <th>Payout Status</th>
                        <th>Settle Payout</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.transactions.map((t) => (
                        <tr key={t.txnId}>
                          <td>
                            <strong>{t.txnId}</strong>
                            <div className="text-small text-muted">{t.bookingId}</div>
                          </td>
                          <td className="tabular">{formatCurrency(t.grossAmount, sym)}</td>
                          <td className="tabular">{formatCurrency(t.platformCommission, sym)}</td>
                          <td className="tabular">
                            <strong>{formatCurrency(t.hostPayoutAmount, sym)}</strong>
                          </td>
                          <td>
                            <StatusBadge status={t.hostPayoutStatus} />
                            {t.hostPayoutRef && (
                              <div className="text-small text-muted">Ref: {t.hostPayoutRef}</div>
                            )}
                          </td>
                          <td>
                            {t.hostPayoutStatus !== 'SETTLED' && isSuperAdmin ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <input
                                  className="input"
                                  style={{ width: 140, padding: '5px 8px' }}
                                  placeholder="Payout UTR/Ref"
                                  value={payoutRefs[t.txnId] || ''}
                                  onChange={(e) =>
                                    setPayoutRefs((prev) => ({ ...prev, [t.txnId]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Confirm Host Payout Settled?',
                                      message: `Record payout of ${formatCurrency(
                                        t.hostPayoutAmount,
                                        sym
                                      )} for ${t.bookingId}?`,
                                      onConfirm: async () => {
                                        await api.admin.completeAndSettle({
                                          bookingId: t.bookingId,
                                          settleHostPayout: true,
                                          hostPayoutRef: payoutRefs[t.txnId] || ''
                                        });
                                        setSuccess(`Host payout settled for ${t.bookingId}.`);
                                        await loadDashboard();
                                      }
                                    })
                                  }
                                >
                                  Settle
                                </button>
                              </div>
                            ) : (
                              <span className="text-small text-muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. USERS & KYC */}
          {tab === 'USERS' && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Email &amp; KYC</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.userId}>
                      <td>
                        <strong>{u.fullName}</strong>
                        <div className="text-small text-muted">
                          {u.email} &middot; {u.phone}
                        </div>
                      </td>
                      <td>
                        {isSuperAdmin ? (
                          <select
                            className="select"
                            style={{ width: 120, padding: '4px 8px' }}
                            value={u.role}
                            onChange={async (e) => {
                              await api.admin.updateUser({
                                userId: u.userId,
                                role: e.target.value as UserRole
                              });
                              setSuccess(`Updated role for ${u.email}`);
                              await loadDashboard();
                            }}
                          >
                            {(['RENTER', 'HOST', 'BOTH', 'OPS', 'ADMIN'] as UserRole[]).map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        ) : (
                          u.role
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <StatusBadge status={u.kycStatus} />
                          {!u.emailVerified && isSuperAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={async () => {
                                await api.admin.updateUser({
                                  userId: u.userId,
                                  emailVerified: true
                                });
                                setSuccess(`Manually verified email for ${u.email}`);
                                await loadDashboard();
                              }}
                            >
                              Verify Email
                            </button>
                          )}
                        </div>
                        {u.kycDocDriveId && (
                          <div style={{ marginTop: 6, display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleOpenPrivateDoc(u.kycDocDriveId)}
                            >
                              <Eye size={13} /> Doc
                            </button>
                            {u.kycStatus !== 'VERIFIED' && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={async () => {
                                  await api.admin.verifyKyc(u.userId, 'VERIFIED');
                                  await loadDashboard();
                                }}
                              >
                                Verify KYC
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={u.status} />
                      </td>
                      <td>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              u.status === 'ACTIVE' ? 'btn-danger' : 'btn-secondary'
                            }`}
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title:
                                  u.status === 'ACTIVE' ? 'Suspend User Account?' : 'Activate User?',
                                message: `Change status for ${u.email}?`,
                                danger: u.status === 'ACTIVE',
                                onConfirm: async () => {
                                  await api.admin.updateUser({
                                    userId: u.userId,
                                    status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
                                  });
                                  await loadDashboard();
                                }
                              })
                            }
                          >
                            {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 5. SUPPORT TICKETS */}
          {tab === 'TICKETS' && (
            <div style={{ display: 'grid', gap: 16 }}>
              {triagePreview && (
                <div className="alert alert-info" style={{ whiteSpace: 'pre-line' }}>
                  <Sparkles size={18} />
                  <div>
                    <strong>AI Triage Suggestion:</strong>
                    <div>{triagePreview}</div>
                  </div>
                </div>
              )}
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ticket &amp; Sender</th>
                      <th>Subject &amp; Message</th>
                      <th>Status</th>
                      <th>Resolution Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.tickets.map((t) => (
                      <tr key={t.ticketId}>
                        <td>
                          <strong>{t.ticketId}</strong>
                          <div className="text-small text-muted">
                            {t.name} ({t.email})
                          </div>
                          <div className="text-small text-muted">AI: {t.aiCategorySuggestion}</div>
                        </td>
                        <td style={{ maxWidth: 320 }}>
                          <strong>{t.subject}</strong>
                          <p className="text-small text-muted" style={{ margin: '4px 0' }}>
                            {t.message}
                          </p>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              const tr = await api.admin.triageTicket(t.ticketId);
                              setTriagePreview(
                                `Category: ${tr.category} | Priority: ${tr.priority}\nDraft Reply: ${tr.draftReply}`
                              );
                            }}
                          >
                            <Sparkles size={13} /> Draft AI Reply
                          </button>
                        </td>
                        <td>
                          <StatusBadge status={t.status} />
                          <select
                            className="select"
                            style={{ marginTop: 6, padding: '4px 8px' }}
                            value={ticketStatuses[t.ticketId] || t.status}
                            onChange={(e) =>
                              setTicketStatuses((prev) => ({
                                ...prev,
                                [t.ticketId]: e.target.value as TicketStatus
                              }))
                            }
                          >
                            {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as TicketStatus[]).map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td>
                          <input
                            className="input"
                            style={{ marginBottom: 6 }}
                            placeholder="Admin resolution note"
                            value={
                              ticketNotes[t.ticketId] !== undefined
                                ? ticketNotes[t.ticketId]
                                : t.adminNotes
                            }
                            onChange={(e) =>
                              setTicketNotes((prev) => ({ ...prev, [t.ticketId]: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await api.admin.updateSupportTicket({
                                ticketId: t.ticketId,
                                status: ticketStatuses[t.ticketId] || t.status,
                                adminNotes:
                                  ticketNotes[t.ticketId] !== undefined
                                    ? ticketNotes[t.ticketId]
                                    : t.adminNotes
                              });
                              setSuccess(`Ticket ${t.ticketId} updated.`);
                              await loadDashboard();
                            }}
                          >
                            Update Ticket
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. FINANCIAL REPORTS */}
          {tab === 'REPORTS' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="card">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileText size={20} color="var(--brand-primary)" /> Deterministic Commission Ledger
                  Report
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="rep-from">
                      From Date
                    </label>
                    <input
                      id="rep-from"
                      type="date"
                      className="input"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="rep-to">
                      To Date
                    </label>
                    <input
                      id="rep-to"
                      type="date"
                      className="input"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </div>
                  <button type="button" className="btn btn-primary" onClick={handleRunReport} disabled={busy}>
                    Generate Report
                  </button>
                  {reportData && (
                    <button type="button" className="btn btn-secondary" onClick={handleDownloadCsv}>
                      <Download size={15} /> Export CSV
                    </button>
                  )}
                </div>

                {reportData && (
                  <>
                    <div className="kpi-grid" style={{ marginTop: 20 }}>
                      <div className="kpi-card">
                        <div className="kpi-label">Transactions</div>
                        <div className="kpi-value">{reportData.summary.transactionCount}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Gross Volume</div>
                        <div className="kpi-value">{formatCurrency(reportData.summary.totalGross, sym)}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Platform Commission</div>
                        <div className="kpi-value">
                          {formatCurrency(reportData.summary.totalCommission, sym)}
                        </div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Settled Host Payouts</div>
                        <div className="kpi-value">
                          {formatCurrency(reportData.summary.totalSettledPayouts, sym)}
                        </div>
                      </div>
                    </div>

                    {reportData.transactions.length > 0 && (
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Txn ID</th>
                              <th>Booking</th>
                              <th>Gross</th>
                              <th>Commission</th>
                              <th>Host Payout</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportData.transactions.map((t) => (
                              <tr key={t.txnId}>
                                <td>{t.txnId}</td>
                                <td>{t.bookingId}</td>
                                <td className="tabular">{formatCurrency(t.grossAmount, sym)}</td>
                                <td className="tabular">
                                  {formatCurrency(t.platformCommission, sym)}
                                </td>
                                <td className="tabular">
                                  {formatCurrency(t.hostPayoutAmount, sym)}
                                </td>
                                <td>
                                  <StatusBadge status={t.hostPayoutStatus} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* 7. AUTOMATION & AUDIT / ERROR LOGS */}
          {tab === 'AUTOMATION' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="card">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Activity size={20} color="var(--brand-primary)" /> Manual Trigger Controls
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={!isSuperAdmin || busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.admin.runMaintenance('HOURLY');
                        setSuccess('Hourly expiry sweep executed.');
                        await loadDashboard();
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Run 48h Expiry Sweep
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={!isSuperAdmin || busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.admin.runMaintenance('DAILY');
                        setSuccess('Daily session purge & renewal reminders executed.');
                        await loadDashboard();
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Run Daily Reminders &amp; Purge
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={!isSuperAdmin || busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await api.admin.runMaintenance('BACKUP');
                        setSuccess('Full Google Drive CSV backup snapshot created.');
                        await loadDashboard();
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Run Drive Backup Now
                  </button>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Recent Audit Trail</h3>
                  <div style={{ display: 'grid', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                    {data.auditLogs.map((a) => (
                      <div key={a.logId} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
                        <strong className="text-small">{a.action}</strong>{' '}
                        <span className="text-small text-muted">
                          by {a.actorUserId} ({a.entityType}:{a.entityId})
                        </span>
                        <div className="text-small text-muted">{formatDateReadable(a.timestamp)}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Error Logs</h3>
                  {data.errorLogs.length === 0 ? (
                    <p className="text-small text-muted">Zero recorded errors.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                      {data.errorLogs.map((er) => (
                        <div key={er.errorId} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong className="text-small">{er.sourceFunction}</strong>
                            {er.resolved !== true && er.resolved !== 'true' ? (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={async () => {
                                  await api.admin.resolveError(er.errorId);
                                  await loadDashboard();
                                }}
                              >
                                Mark Resolved
                              </button>
                            ) : (
                              <span className="badge badge-success">Resolved</span>
                            )}
                          </div>
                          <div className="text-small" style={{ color: 'var(--danger)' }}>
                            {er.errorMessage}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 8. REFERRALS */}
          {tab === 'GROWTH' && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Referral ID</th>
                    <th>Referrer</th>
                    <th>Qualifying Booking</th>
                    <th>Reward</th>
                    <th>Status</th>
                    <th>Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {data.referrals.map((r) => (
                    <tr key={r.referralId}>
                      <td>{r.referralId}</td>
                      <td>{r.referrerUserId}</td>
                      <td>{r.qualifyingBookingId || 'Pending 1st completion'}</td>
                      <td className="tabular">{formatCurrency(r.rewardAmount, sym)}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                      <td>
                        {isSuperAdmin && r.status === 'QUALIFIED' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await api.admin.approveReferral(r.referralId, 'REWARD_APPROVED');
                              await loadDashboard();
                            }}
                          >
                            Approve Reward
                          </button>
                        )}
                        {isSuperAdmin && r.status === 'REWARD_APPROVED' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await api.admin.approveReferral(r.referralId, 'REWARD_PAID');
                              await loadDashboard();
                            }}
                          >
                            Mark Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 9. SYSTEM SETTINGS */}
          {tab === 'SETTINGS' && (
            <form className="card" style={{ maxWidth: 680 }} onSubmit={handleSaveSettings}>
              <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Settings size={20} color="var(--brand-primary)" /> Platform System Settings
              </h2>
              {!isSuperAdmin && (
                <div className="alert alert-warning">
                  Only Super Admin (`ADMIN`) accounts can modify system settings.
                </div>
              )}

              <div className="grid-2" style={{ gap: 12 }}>
                {Object.keys(settingsForm).map((key) => (
                  <div className="form-group" key={key}>
                    <label className="form-label" htmlFor={`set-${key}`}>
                      {key}
                    </label>
                    {key === 'MAINTENANCE_MODE' ? (
                      <select
                        id={`set-${key}`}
                        className="select"
                        value={settingsForm[key]}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                      >
                        <option value="false">false (Marketplace Open)</option>
                        <option value="true">true (Pause New Bookings)</option>
                      </select>
                    ) : (
                      <input
                        id={`set-${key}`}
                        className="input"
                        value={settingsForm[key]}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                      />
                    )}
                  </div>
                ))}
              </div>

              <button type="submit" className="btn btn-primary" disabled={!isSuperAdmin || busy}>
                {busy ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          )}
        </>
      )}

      {/* Private Drive Document Modal */}
      {docPreview && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 720 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ wordBreak: 'break-all' }}>{docPreview.fileName}</strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setDocPreview(null)}
              >
                Close
              </button>
            </div>
            {docPreview.mimeType.startsWith('image/') ? (
              <img src={docPreview.dataUri} alt={docPreview.fileName} style={{ maxHeight: '70vh', margin: '0 auto' }} />
            ) : (
              <iframe
                title={docPreview.fileName}
                src={docPreview.dataUri}
                style={{ width: '100%', height: '68vh', border: '1px solid var(--border)' }}
              />
            )}
          </div>
        </div>
      )}

      {confirmState && (
        <ConfirmModal
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          danger={confirmState.danger}
          busy={busy}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            setBusy(true);
            setError('');
            try {
              await confirmState.onConfirm();
              setConfirmState(null);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Action failed.');
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
};
