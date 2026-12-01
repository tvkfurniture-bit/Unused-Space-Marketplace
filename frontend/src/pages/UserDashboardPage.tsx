import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarOff,
  Check,
  Edit2,
  PlusCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserCheck
} from 'lucide-react';
import {
  AMENITY_OPTIONS,
  formatCurrency,
  formatDateReadable,
  SPACE_TYPE_LABELS,
  SPACE_TYPE_OPTIONS
} from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import {
  ConfirmModal,
  EmptyState,
  FileUploader,
  ShareButtons,
  StatusBadge
} from '../components/SharedUI';
import {
  BookingRecord,
  NotificationItem,
  ReferralItem,
  SpaceListing,
  SpaceType,
  SupportTicket
} from '../types/marketplace';

type DashTab = 'OVERVIEW' | 'BOOKINGS' | 'SPACES' | 'REFERRALS' | 'NOTIFICATIONS' | 'PROFILE';
const VALID_TABS: DashTab[] = [
  'OVERVIEW',
  'BOOKINGS',
  'SPACES',
  'REFERRALS',
  'NOTIFICATIONS',
  'PROFILE'
];

export const UserDashboardPage: React.FC = () => {
  const { user, isHost, publicConfig, refreshProfile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveTabParam = useCallback((): DashTab => {
    const raw = (searchParams.get('tab') || 'OVERVIEW').toUpperCase() as DashTab;
    return VALID_TABS.includes(raw) ? raw : 'OVERVIEW';
  }, [searchParams]);

  const [tab, setTab] = useState<DashTab>(resolveTabParam);

  useEffect(() => {
    setTab(resolveTabParam());
  }, [resolveTabParam]);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [mySpaces, setMySpaces] = useState<SpaceListing[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [referralCode, setReferralCode] = useState('');
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState('');
  const [bannerSuccess, setBannerSuccess] = useState('');

  const [payBookingId, setPayBookingId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payProofId, setPayProofId] = useState('');

  const [reviewBookingId, setReviewBookingId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Create Space form state
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [spTitle, setSpTitle] = useState('');
  const [spType, setSpType] = useState<SpaceType>('GODOWN');
  const [spCity, setSpCity] = useState('');
  const [spArea, setSpArea] = useState('');
  const [spAddress, setSpAddress] = useState('');
  const [spSqFt, setSpSqFt] = useState(500);
  const [spHeight, setSpHeight] = useState(12);
  const [spDay, setSpDay] = useState(0);
  const [spWeek, setSpWeek] = useState(0);
  const [spMonth, setSpMonth] = useState(10000);
  const [spDeposit, setSpDeposit] = useState(5000);
  const [spMinDays, setSpMinDays] = useState(7);
  const [spHours, setSpHours] = useState('8:00 AM - 8:00 PM');
  const [spDesc, setSpDesc] = useState('');
  const [spAmenities, setSpAmenities] = useState<string[]>([]);
  const [spPhotos, setSpPhotos] = useState<Array<{ driveFileId: string; thumbnailUrl: string }>>([]);
  const [spOwnershipId, setSpOwnershipId] = useState('');
  const [aiEnhanceBusy, setAiEnhanceBusy] = useState(false);

  // Edit Space form state
  const [editSpace, setEditSpace] = useState<{
    spaceId: string;
    title: string;
    description: string;
    pricePerDay: number;
    pricePerWeek: number;
    pricePerMonth: number;
    securityDeposit: number;
    accessHours: string;
    amenities: string[];
  } | null>(null);

  // Blackout form state
  const [blkSpaceId, setBlkSpaceId] = useState('');
  const [blkStart, setBlkStart] = useState('');
  const [blkEnd, setBlkEnd] = useState('');
  const [blkReason, setBlkReason] = useState('');

  // Profile form state
  const [profName, setProfName] = useState(user?.fullName || '');
  const [profPhone, setProfPhone] = useState(user?.phone || '');
  const [profKycDoc, setProfKycDoc] = useState('');

  useEffect(() => {
    if (user) {
      setProfName(user.fullName);
      setProfPhone(user.phone);
    }
  }, [user]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBannerError('');
    try {
      const [bkRes, ntfRes, tktRes, refRes] = await Promise.all([
        api.bookings.getMyBookings(),
        api.user.getNotifications(),
        api.user.getSupportTickets(),
        api.user.getReferrals()
      ]);
      setBookings(bkRes);
      setNotifications(ntfRes);
      setTickets(tktRes);
      setReferralCode(refRes.referralCode);
      setReferrals(refRes.referrals);

      if (isHost) {
        const spRes = await api.host.getMySpaces();
        setMySpaces(spRes);
      } else {
        setMySpaces([]);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [isHost]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectTab = (next: DashTab) => {
    setTab(next);
    setSearchParams({ tab: next.toLowerCase() });
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.isRead !== true && n.isRead !== 'true').length,
    [notifications]
  );

  const activeBookingCount = useMemo(
    () => bookings.filter((b) => b.status === 'CONFIRMED_ACTIVE').length,
    [bookings]
  );

  const pendingHostDecisions = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.perspective === 'HOST' &&
          (b.status === 'PENDING_HOST' || b.status === 'INSPECTION_PENDING')
      ).length,
    [bookings]
  );

  const handleHostDecision = (bookingId: string, decision: 'APPROVE' | 'DECLINE') => {
    setConfirmState({
      open: true,
      title: decision === 'APPROVE' ? 'Approve Booking Request?' : 'Decline Booking Request?',
      message:
        decision === 'APPROVE'
          ? 'Approving reveals your full space address to the renter and prompts them to submit payment.'
          : 'This will decline the renter request and notify them.',
      danger: decision === 'DECLINE',
      onConfirm: async () => {
        await api.bookings.hostRespond(bookingId, decision);
        setBannerSuccess(`Booking ${bookingId} ${decision === 'APPROVE' ? 'approved' : 'declined'}.`);
        await loadAll();
      }
    });
  };

  const handleCancelBooking = (bookingId: string) => {
    setConfirmState({
      open: true,
      title: 'Cancel Booking?',
      message: 'Are you sure you want to cancel this booking request?',
      danger: true,
      onConfirm: async () => {
        await api.bookings.cancel(bookingId);
        setBannerSuccess(`Booking ${bookingId} cancelled.`);
        await loadAll();
      }
    });
  };

  const handleSubmitPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError('');
    setActionBusy(true);
    try {
      await api.bookings.submitPaymentProof({
        bookingId: payBookingId,
        paymentReference: payRef,
        paymentProofDriveId: payProofId
      });
      setBannerSuccess(`Payment proof submitted for ${payBookingId}. Awaiting admin verification.`);
      setPayBookingId('');
      setPayRef('');
      setPayProofId('');
      await loadAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not submit payment proof.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError('');
    setActionBusy(true);
    try {
      await api.bookings.submitReview({
        bookingId: reviewBookingId,
        rating: reviewRating,
        comment: reviewComment
      });
      setBannerSuccess('Thank you! Your verified review has been published.');
      setReviewBookingId('');
      setReviewComment('');
      await loadAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not submit review.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAiEnhance = async () => {
    setAiEnhanceBusy(true);
    setBannerError('');
    try {
      const res = await api.host.aiEnhanceListing({
        spaceType: spType,
        city: spCity,
        area: spArea,
        areaSqFt: spSqFt,
        amenities: spAmenities,
        rawNotes: spDesc || spTitle
      });
      setSpTitle(res.title);
      setSpDesc(res.description);
      setBannerSuccess(
        res.aiPowered
          ? 'Listing title and description enhanced via Gemini AI. Review before submitting.'
          : 'Listing copy formatted cleanly. Review before submitting.'
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'AI enhancer unavailable.');
    } finally {
      setAiEnhanceBusy(false);
    }
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setBannerError('');
    try {
      await api.host.createSpace({
        title: spTitle,
        spaceType: spType,
        description: spDesc,
        city: spCity,
        area: spArea,
        fullAddress: spAddress,
        areaSqFt: spSqFt,
        ceilingHeightFt: spHeight,
        pricePerDay: spDay,
        pricePerWeek: spWeek,
        pricePerMonth: spMonth,
        securityDeposit: spDeposit,
        minDurationDays: spMinDays,
        amenities: spAmenities,
        accessHours: spHours,
        imageDriveIds: spPhotos.map((p) => p.driveFileId),
        ownershipDocDriveId: spOwnershipId
      });
      setBannerSuccess('Space listing submitted for admin review!');
      setShowCreateSpace(false);
      setSpTitle('');
      setSpDesc('');
      setSpAddress('');
      setSpPhotos([]);
      setSpOwnershipId('');
      await loadAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not create listing.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveEditSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSpace) return;
    setActionBusy(true);
    setBannerError('');
    try {
      await api.host.updateSpace(editSpace);
      setBannerSuccess(`Updated space ${editSpace.spaceId}.`);
      setEditSpace(null);
      await loadAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update space.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAddBlackout = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setBannerError('');
    try {
      await api.host.addBlackout({
        spaceId: blkSpaceId,
        startDate: blkStart,
        endDate: blkEnd,
        reason: blkReason
      });
      setBannerSuccess('Unavailable blackout window added.');
      setBlkSpaceId('');
      setBlkStart('');
      setBlkEnd('');
      setBlkReason('');
      await loadAll();
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not add blackout.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setBannerError('');
    try {
      await api.user.updateProfile({
        fullName: profName,
        phone: profPhone,
        kycDocDriveId: profKycDoc || undefined
      });
      await refreshProfile();
      setProfKycDoc('');
      setBannerSuccess('Profile updated successfully.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setActionBusy(false);
    }
  };

  const referralShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#/register?ref=${referralCode}`
      : '';

  return (
    <div className="container page-section-sm">
      <div className="section-header" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="section-title">Welcome, {user?.fullName}</h1>
          <p className="section-subtitle">
            Role: <strong>{user?.role}</strong> &middot; KYC Status:{' '}
            <StatusBadge status={user?.kycStatus || 'UNVERIFIED'} />
          </p>
        </div>
        <Link to="/spaces" className="btn btn-primary btn-sm">
          Browse Storage Spaces
        </Link>
      </div>

      {bannerError && <div className="alert alert-error">{bannerError}</div>}
      {bannerSuccess && <div className="alert alert-success">{bannerSuccess}</div>}

      <div className="tabs-bar" role="tablist">
        {(
          [
            { id: 'OVERVIEW', label: 'Overview' },
            { id: 'BOOKINGS', label: `Bookings (${bookings.length})` },
            { id: 'SPACES', label: isHost ? `My Spaces (${mySpaces.length})` : 'Become a Host' },
            { id: 'REFERRALS', label: 'Referrals & Growth' },
            {
              id: 'NOTIFICATIONS',
              label: `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`
            },
            { id: 'PROFILE', label: 'Profile & KYC' }
          ] as Array<{ id: DashTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => selectTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 240 }} />
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {tab === 'OVERVIEW' && (
            <div>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">Active Rentals</div>
                  <div className="kpi-value">{activeBookingCount}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Total Bookings</div>
                  <div className="kpi-value">{bookings.length}</div>
                </div>
                {isHost && (
                  <>
                    <div className="kpi-card">
                      <div className="kpi-label">Listed Spaces</div>
                      <div className="kpi-value">{mySpaces.length}</div>
                    </div>
                    <div className="kpi-card">
                      <div className="kpi-label">Pending Host Decisions</div>
                      <div className="kpi-value" style={{ color: 'var(--warning)' }}>
                        {pendingHostDecisions}
                      </div>
                    </div>
                  </>
                )}
                <div className="kpi-card">
                  <div className="kpi-label">Unread Alerts</div>
                  <div className="kpi-value">{unreadCount}</div>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Next Actions</h2>
                  {user?.kycStatus !== 'VERIFIED' && (
                    <div className="alert alert-info">
                      <UserCheck size={18} />
                      <span>
                        Upload your ID in <strong>Profile &amp; KYC</strong> to earn a verified
                        badge.
                      </span>
                    </div>
                  )}
                  {pendingHostDecisions > 0 && (
                    <div className="alert alert-warning">
                      <span>
                        You have <strong>{pendingHostDecisions}</strong> incoming booking request(s)
                        awaiting decision.
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => selectTab('BOOKINGS')}
                    >
                      Manage Bookings
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => selectTab('SPACES')}
                    >
                      {isHost ? 'Manage My Spaces' : 'List Unused Space'}
                    </button>
                  </div>
                </div>

                <div className="card">
                  <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Recent Notifications</h2>
                  {notifications.length === 0 ? (
                    <p className="text-muted text-small">No notifications yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {notifications.slice(0, 4).map((n) => (
                        <div key={n.notificationId} style={{ borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                          <strong className="text-small">{n.title}</strong>
                          <div className="text-small text-muted">{n.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BOOKINGS */}
          {tab === 'BOOKINGS' && (
            <div style={{ display: 'grid', gap: 20 }}>
              {payBookingId && (
                <form className="card" onSubmit={handleSubmitPaymentProof} style={{ borderColor: 'var(--brand-primary)' }}>
                  <h3 style={{ marginTop: 0 }}>Submit Payment Proof for {payBookingId}</h3>
                  <p className="text-small text-muted">{publicConfig.paymentInstructions}</p>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="pay-ref">
                        UTR / Bank Transaction Reference
                      </label>
                      <input
                        id="pay-ref"
                        className="input"
                        required
                        minLength={4}
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                      />
                    </div>
                    <FileUploader
                      category="PAYMENT_PROOF"
                      label="Receipt Screenshot / PDF (Optional)"
                      onUploaded={(res) => setPayProofId(res.driveFileId)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary" disabled={actionBusy}>
                      {actionBusy ? 'Submitting...' : 'Submit Payment Verification'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setPayBookingId('')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {reviewBookingId && (
                <form className="card" onSubmit={handleSubmitReview} style={{ borderColor: 'var(--brand-accent)' }}>
                  <h3 style={{ marginTop: 0 }}>Leave Verified Review for {reviewBookingId}</h3>
                  <div className="form-group">
                    <label className="form-label" htmlFor="rev-rating">
                      Rating (1 to 5)
                    </label>
                    <select
                      id="rev-rating"
                      className="select"
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} Star{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="rev-comment">
                      Your Experience
                    </label>
                    <textarea
                      id="rev-comment"
                      className="textarea"
                      required
                      minLength={5}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-secondary" disabled={actionBusy}>
                      Publish Review
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => setReviewBookingId('')}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {bookings.length === 0 ? (
                <EmptyState
                  title="No Bookings Yet"
                  description="Explore verified storage spaces to submit an inspection or rental request."
                  action={
                    <Link to="/spaces" className="btn btn-primary">
                      Browse Spaces
                    </Link>
                  }
                />
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Booking</th>
                        <th>Role &amp; Counterparty</th>
                        <th>Dates &amp; Location</th>
                        <th>Financials</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.bookingId}>
                          <td>
                            <strong>{b.bookingId}</strong>
                            <div className="text-small text-muted">{b.spaceTitle}</div>
                            {b.inspectionRequested && b.inspectionDateTime && (
                              <div className="text-small" style={{ color: 'var(--info)' }}>
                                Inspection: {formatDateReadable(b.inspectionDateTime)}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-neutral">{b.perspective}</span>
                            <div className="text-small" style={{ marginTop: 4 }}>
                              {b.counterpartyName}
                            </div>
                            <div className="text-small text-muted">{b.counterpartyPhone}</div>
                          </td>
                          <td>
                            <div className="tabular">
                              {b.startDate} &rarr; {b.endDate}
                            </div>
                            <div className="text-small text-muted">{b.spaceLocation}</div>
                          </td>
                          <td className="tabular">
                            {b.perspective === 'HOST' ? (
                              <>
                                <div>
                                  Net: <strong>{formatCurrency(b.hostNetPayout, publicConfig.currencySymbol)}</strong>
                                </div>
                                <div className="text-small text-muted">
                                  Gross: {formatCurrency(b.baseSubtotal, publicConfig.currencySymbol)}
                                </div>
                              </>
                            ) : (
                              <>
                                <div>
                                  Total: <strong>{formatCurrency(b.totalRenterPayable, publicConfig.currencySymbol)}</strong>
                                </div>
                                <div className="text-small text-muted">
                                  Deposit: {formatCurrency(b.securityDeposit, publicConfig.currencySymbol)}
                                </div>
                              </>
                            )}
                          </td>
                          <td>
                            <StatusBadge status={b.status} />
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {b.perspective === 'HOST' &&
                                (b.status === 'PENDING_HOST' || b.status === 'INSPECTION_PENDING') && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => handleHostDecision(b.bookingId, 'APPROVE')}
                                    >
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      onClick={() => handleHostDecision(b.bookingId, 'DECLINE')}
                                    >
                                      Decline
                                    </button>
                                  </>
                                )}

                              {b.perspective === 'RENTER' &&
                                b.status === 'APPROVED_AWAITING_PAYMENT' && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => setPayBookingId(b.bookingId)}
                                  >
                                    Submit Payment Proof
                                  </button>
                                )}

                              {b.perspective === 'RENTER' && b.status === 'CONFIRMED_ACTIVE' && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Extend Storage by 1 Period?',
                                      message: `Creates a recurring follow-on booking starting ${b.endDate}.`,
                                      onConfirm: async () => {
                                        await api.bookings.requestExtension({
                                          bookingId: b.bookingId,
                                          durationUnit: b.durationUnit,
                                          durationCount: 1
                                        });
                                        setBannerSuccess('Extension booking request created!');
                                        await loadAll();
                                      }
                                    })
                                  }
                                >
                                  Extend 1 {b.durationUnit.toLowerCase()}
                                </button>
                              )}

                              {b.perspective === 'RENTER' &&
                                b.status === 'COMPLETED' &&
                                !b.hasReviewed && (
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setReviewBookingId(b.bookingId)}
                                  >
                                    <Star size={13} /> Leave Review
                                  </button>
                                )}

                              {['INSPECTION_PENDING', 'PENDING_HOST', 'APPROVED_AWAITING_PAYMENT'].includes(
                                b.status
                              ) && (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => handleCancelBooking(b.bookingId)}
                                >
                                  Cancel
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
            </div>
          )}

          {/* TAB 3: HOST SPACES */}
          {tab === 'SPACES' && (
            <div>
              {!isHost ? (
                <div className="card" style={{ maxWidth: 600 }}>
                  <h2 style={{ marginTop: 0 }}>Upgrade to Space Host</h2>
                  <p className="text-muted">
                    Your account is currently Renter-only. Enable Host capabilities to list unused
                    godowns, garages, or commercial spaces.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={async () => {
                      await api.user.updateProfile({ upgradeToHost: true });
                      await refreshProfile();
                      setBannerSuccess('Host capabilities enabled!');
                    }}
                  >
                    Enable Host Listings
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Your Listed Spaces</h2>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setShowCreateSpace((prev) => !prev)}
                    >
                      <PlusCircle size={16} /> {showCreateSpace ? 'Close Form' : 'Add New Space'}
                    </button>
                  </div>

                  {showCreateSpace && (
                    <form className="card" onSubmit={handleCreateSpace}>
                      <h3 style={{ marginTop: 0 }}>Create New Storage Listing</h3>
                      <div className="grid-2" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-type">
                            Space Category
                          </label>
                          <select
                            id="sp-type"
                            className="select"
                            value={spType}
                            onChange={(e) => setSpType(e.target.value as SpaceType)}
                          >
                            {SPACE_TYPE_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-title">
                            Listing Title
                          </label>
                          <input
                            id="sp-title"
                            className="input"
                            required
                            minLength={5}
                            placeholder="e.g. 600 sq ft Dry Ground-Floor Godown"
                            value={spTitle}
                            onChange={(e) => setSpTitle(e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-city">
                            City
                          </label>
                          <input
                            id="sp-city"
                            className="input"
                            required
                            value={spCity}
                            onChange={(e) => setSpCity(e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-area">
                            Locality / Industrial Area (Shown Publicly)
                          </label>
                          <input
                            id="sp-area"
                            className="input"
                            required
                            value={spArea}
                            onChange={(e) => setSpArea(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="sp-addr">
                          Full Street Address (Hidden Publicly Until Booking Approved)
                        </label>
                        <input
                          id="sp-addr"
                          className="input"
                          required
                          minLength={10}
                          value={spAddress}
                          onChange={(e) => setSpAddress(e.target.value)}
                        />
                      </div>

                      <div className="grid-4" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-sqft">
                            Area (sq ft)
                          </label>
                          <input
                            id="sp-sqft"
                            type="number"
                            min={10}
                            className="input"
                            required
                            value={spSqFt}
                            onChange={(e) => setSpSqFt(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-ht">
                            Ceiling Height (ft)
                          </label>
                          <input
                            id="sp-ht"
                            type="number"
                            min={0}
                            className="input"
                            value={spHeight}
                            onChange={(e) => setSpHeight(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-min">
                            Min Stay (days)
                          </label>
                          <input
                            id="sp-min"
                            type="number"
                            min={1}
                            className="input"
                            value={spMinDays}
                            onChange={(e) => setSpMinDays(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-hrs">
                            Access Hours
                          </label>
                          <input
                            id="sp-hrs"
                            className="input"
                            value={spHours}
                            onChange={(e) => setSpHours(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="grid-4" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-pm">
                            Monthly Rate ({publicConfig.currencySymbol})*
                          </label>
                          <input
                            id="sp-pm"
                            type="number"
                            min={100}
                            className="input"
                            required
                            value={spMonth}
                            onChange={(e) => setSpMonth(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-pw">
                            Weekly Rate (0=off)
                          </label>
                          <input
                            id="sp-pw"
                            type="number"
                            min={0}
                            className="input"
                            value={spWeek}
                            onChange={(e) => setSpWeek(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-pd">
                            Daily Rate (0=off)
                          </label>
                          <input
                            id="sp-pd"
                            type="number"
                            min={0}
                            className="input"
                            value={spDay}
                            onChange={(e) => setSpDay(Number(e.target.value))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="sp-dep">
                            Security Deposit
                          </label>
                          <input
                            id="sp-dep"
                            type="number"
                            min={0}
                            className="input"
                            value={spDeposit}
                            onChange={(e) => setSpDeposit(Number(e.target.value))}
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Amenities</label>
                        <div className="chip-list">
                          {AMENITY_OPTIONS.map((am) => {
                            const checked = spAmenities.includes(am);
                            return (
                              <label
                                key={am}
                                className="chip"
                                style={{
                                  cursor: 'pointer',
                                  background: checked ? 'var(--brand-primary-soft)' : undefined,
                                  color: checked ? 'var(--brand-primary)' : undefined
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSpAmenities((prev) =>
                                      prev.includes(am) ? prev.filter((x) => x !== am) : [...prev, am]
                                    )
                                  }
                                  style={{ marginRight: 5 }}
                                />
                                {am}
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="form-group">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label className="form-label" htmlFor="sp-desc">
                            Description (min 20 chars)
                          </label>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={handleAiEnhance}
                            disabled={aiEnhanceBusy}
                          >
                            <Sparkles size={14} /> {aiEnhanceBusy ? 'Enhancing...' : 'AI Enhance Copy'}
                          </button>
                        </div>
                        <textarea
                          id="sp-desc"
                          className="textarea"
                          required
                          minLength={20}
                          value={spDesc}
                          onChange={(e) => setSpDesc(e.target.value)}
                        />
                      </div>

                      <div className="grid-2" style={{ gap: 12 }}>
                        <div>
                          <FileUploader
                            category="SPACE_PHOTO"
                            label={`Space Photos (${spPhotos.length}/5 uploaded)`}
                            accept="image/*"
                            onUploaded={(res) =>
                              setSpPhotos((prev) =>
                                prev.length < 5
                                  ? [...prev, { driveFileId: res.driveFileId, thumbnailUrl: res.thumbnailUrl }]
                                  : prev
                              )
                            }
                          />
                          {spPhotos.length > 0 && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              {spPhotos.map((p) => (
                                <img
                                  key={p.driveFileId}
                                  src={p.thumbnailUrl}
                                  alt="Uploaded space"
                                  style={{ width: 56, height: 42, objectFit: 'cover', borderRadius: 4 }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <FileUploader
                          category="OWNERSHIP_DOC"
                          label="Property / Lease Ownership Proof (Private)"
                          onUploaded={(res) => setSpOwnershipId(res.driveFileId)}
                        />
                      </div>

                      <button type="submit" className="btn btn-primary btn-lg" disabled={actionBusy}>
                        {actionBusy ? 'Submitting Space...' : 'Submit Space for Verification'}
                      </button>
                    </form>
                  )}

                  {editSpace && (
                    <form className="card" onSubmit={handleSaveEditSpace} style={{ borderColor: 'var(--brand-primary)' }}>
                      <h3 style={{ marginTop: 0 }}>Edit Space: {editSpace.spaceId}</h3>
                      <div className="form-group">
                        <label className="form-label" htmlFor="ed-title">
                          Title
                        </label>
                        <input
                          id="ed-title"
                          className="input"
                          required
                          minLength={5}
                          value={editSpace.title}
                          onChange={(e) =>
                            setEditSpace((prev) => (prev ? { ...prev, title: e.target.value } : null))
                          }
                        />
                      </div>
                      <div className="grid-4" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="ed-pm">
                            Monthly Rate
                          </label>
                          <input
                            id="ed-pm"
                            type="number"
                            min={100}
                            className="input"
                            required
                            value={editSpace.pricePerMonth}
                            onChange={(e) =>
                              setEditSpace((prev) =>
                                prev ? { ...prev, pricePerMonth: Number(e.target.value) } : null
                              )
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="ed-pw">
                            Weekly Rate
                          </label>
                          <input
                            id="ed-pw"
                            type="number"
                            min={0}
                            className="input"
                            value={editSpace.pricePerWeek}
                            onChange={(e) =>
                              setEditSpace((prev) =>
                                prev ? { ...prev, pricePerWeek: Number(e.target.value) } : null
                              )
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="ed-pd">
                            Daily Rate
                          </label>
                          <input
                            id="ed-pd"
                            type="number"
                            min={0}
                            className="input"
                            value={editSpace.pricePerDay}
                            onChange={(e) =>
                              setEditSpace((prev) =>
                                prev ? { ...prev, pricePerDay: Number(e.target.value) } : null
                              )
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="ed-dep">
                            Security Deposit
                          </label>
                          <input
                            id="ed-dep"
                            type="number"
                            min={0}
                            className="input"
                            value={editSpace.securityDeposit}
                            onChange={(e) =>
                              setEditSpace((prev) =>
                                prev ? { ...prev, securityDeposit: Number(e.target.value) } : null
                              )
                            }
                          />
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="ed-hrs">
                          Access Hours
                        </label>
                        <input
                          id="ed-hrs"
                          className="input"
                          value={editSpace.accessHours}
                          onChange={(e) =>
                            setEditSpace((prev) =>
                              prev ? { ...prev, accessHours: e.target.value } : null
                            )
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="ed-desc">
                          Description
                        </label>
                        <textarea
                          id="ed-desc"
                          className="textarea"
                          required
                          minLength={20}
                          value={editSpace.description}
                          onChange={(e) =>
                            setEditSpace((prev) =>
                              prev ? { ...prev, description: e.target.value } : null
                            )
                          }
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={actionBusy}>
                          Save Changes
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setEditSpace(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {mySpaces.length === 0 ? (
                    <EmptyState
                      title="No Spaces Listed Yet"
                      description="Click Add New Space above to list an idle godown, garage, shop storage area, or warehouse."
                    />
                  ) : (
                    <div style={{ display: 'grid', gap: 16 }}>
                      {mySpaces.map((sp) => (
                        <div key={sp.spaceId} className="card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <Building2 size={18} color="var(--brand-primary)" />
                                <strong>{sp.title}</strong>
                                <StatusBadge status={sp.approvalStatus} />
                                <span className="badge badge-neutral">
                                  {SPACE_TYPE_LABELS[sp.spaceType]}
                                </span>
                              </div>
                              <div className="text-small text-muted" style={{ marginTop: 4 }}>
                                {sp.fullAddress} &middot; {sp.areaSqFt} sq ft &middot;{' '}
                                {formatCurrency(sp.pricePerMonth, publicConfig.currencySymbol)}/mo
                              </div>
                            </div>

                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() =>
                                  setEditSpace({
                                    spaceId: sp.spaceId,
                                    title: sp.title,
                                    description: sp.description,
                                    pricePerDay: sp.pricePerDay,
                                    pricePerWeek: sp.pricePerWeek,
                                    pricePerMonth: sp.pricePerMonth,
                                    securityDeposit: sp.securityDeposit,
                                    accessHours: sp.accessHours,
                                    amenities: sp.amenities
                                  })
                                }
                              >
                                <Edit2 size={14} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={async () => {
                                  await api.host.updateSpace({
                                    spaceId: sp.spaceId,
                                    isAvailable: !sp.isAvailable
                                  });
                                  await loadAll();
                                }}
                              >
                                {sp.isAvailable ? 'Pause Availability' : 'Mark Available'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() => setBlkSpaceId(sp.spaceId)}
                              >
                                <CalendarOff size={14} /> Add Blackout
                              </button>
                            </div>
                          </div>

                          {sp.blackouts && sp.blackouts.length > 0 && (
                            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                              <span className="text-small text-muted">Blackout windows: </span>
                              {sp.blackouts.map((blk) => (
                                <span key={blk.blackoutId} className="chip" style={{ marginRight: 6 }}>
                                  {blk.startDate} &rarr; {blk.endDate}
                                  {blk.blackoutId && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await api.host.deleteBlackout(blk.blackoutId!);
                                        await loadAll();
                                      }}
                                      style={{
                                        border: 0,
                                        background: 'none',
                                        cursor: 'pointer',
                                        marginLeft: 6,
                                        color: 'var(--danger)'
                                      }}
                                      aria-label="Delete blackout"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {blkSpaceId && (
                    <form className="card" onSubmit={handleAddBlackout} style={{ borderColor: 'var(--warning)' }}>
                      <h3 style={{ marginTop: 0 }}>Block Unavailable Dates for {blkSpaceId}</h3>
                      <div className="grid-3" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="blk-s">
                            Start Date
                          </label>
                          <input
                            id="blk-s"
                            type="date"
                            className="input"
                            required
                            value={blkStart}
                            onChange={(e) => setBlkStart(e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="blk-e">
                            End Date
                          </label>
                          <input
                            id="blk-e"
                            type="date"
                            className="input"
                            required
                            value={blkEnd}
                            onChange={(e) => setBlkEnd(e.target.value)}
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="blk-r">
                            Reason
                          </label>
                          <input
                            id="blk-r"
                            className="input"
                            placeholder="Maintenance / personal use"
                            value={blkReason}
                            onChange={(e) => setBlkReason(e.target.value)}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={actionBusy}>
                          Save Blackout
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setBlkSpaceId('')}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REFERRALS */}
          {tab === 'REFERRALS' && (
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="card">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Share2 size={20} color="var(--brand-primary)" /> Invite &amp; Earn Referral Credits
                </h2>
                <p className="text-muted text-small">
                  Share your personal link. When a referred renter completes their first rental,
                  your referral qualifies for{' '}
                  <strong>
                    {formatCurrency(publicConfig.referralRewardAmount, publicConfig.currencySymbol)}
                  </strong>{' '}
                  reward credit (subject to admin confirmation).
                </p>
                <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 8, marginBottom: 14, wordBreak: 'break-all' }}>
                  <code>{referralShareUrl}</code>
                </div>
                <ShareButtons
                  title={`Book or list storage on ${publicConfig.appName} using my invite code ${referralCode}`}
                  shareUrl={referralShareUrl}
                />
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Referral ID</th>
                      <th>Invited User</th>
                      <th>Reward Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referrals.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-muted">
                          No referrals tracked yet.
                        </td>
                      </tr>
                    ) : (
                      referrals.map((r) => (
                        <tr key={r.referralId}>
                          <td>{r.referralId}</td>
                          <td>{r.referredFirstName}</td>
                          <td className="tabular">
                            {formatCurrency(r.rewardAmount, publicConfig.currencySymbol)}
                          </td>
                          <td>
                            <StatusBadge status={r.status} />
                          </td>
                          <td>{formatDateReadable(r.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: NOTIFICATIONS & TICKETS */}
          {tab === 'NOTIFICATIONS' && (
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div className="card">
                <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Bell size={18} /> Notification Feed
                </h2>
                {notifications.length === 0 ? (
                  <p className="text-muted text-small">No notifications.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {notifications.map((n) => {
                      const read = n.isRead === true || n.isRead === 'true';
                      return (
                        <div
                          key={n.notificationId}
                          style={{
                            padding: 12,
                            borderRadius: 8,
                            background: read ? 'var(--surface)' : 'var(--brand-primary-soft)',
                            border: '1px solid var(--border)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong className="text-small">{n.title}</strong>
                            {!read && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={async () => {
                                  await api.user.markNotificationRead(n.notificationId);
                                  await loadAll();
                                }}
                              >
                                <Check size={12} /> Read
                              </button>
                            )}
                          </div>
                          <p className="text-small text-muted" style={{ margin: '4px 0 0' }}>
                            {n.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h2 style={{ margin: 0, fontSize: '1.1rem' }}>My Support Tickets</h2>
                  <Link to="/support" className="btn btn-outline btn-sm">
                    New Ticket
                  </Link>
                </div>
                {tickets.length === 0 ? (
                  <p className="text-muted text-small">No support tickets submitted.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {tickets.map((t) => (
                      <div key={t.ticketId} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <strong>{t.subject}</strong>
                          <StatusBadge status={t.status} />
                        </div>
                        <div className="text-small text-muted" style={{ marginTop: 4 }}>
                          {t.ticketId} &middot; {t.category}
                        </div>
                        {t.adminNotes && (
                          <div className="text-small" style={{ marginTop: 6, color: 'var(--brand-primary)' }}>
                            Admin note: {t.adminNotes}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: PROFILE & KYC */}
          {tab === 'PROFILE' && (
            <form className="card" style={{ maxWidth: 560 }} onSubmit={handleUpdateProfile}>
              <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={20} color="var(--brand-primary)" /> Account Profile &amp; KYC
              </h2>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input className="input" value={user?.email || ''} disabled />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-name">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  className="input"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-phone">
                  Phone Number
                </label>
                <input
                  id="prof-phone"
                  className="input"
                  required
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                />
              </div>

              <FileUploader
                category="KYC_DOC"
                label={`Upload Government / Business ID (Current status: ${user?.kycStatus})`}
                onUploaded={(res) => setProfKycDoc(res.driveFileId)}
              />

              <button type="submit" className="btn btn-primary" disabled={actionBusy}>
                {actionBusy ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>
          )}
        </>
      )}

      {confirmState && (
        <ConfirmModal
          open={confirmState.open}
          title={confirmState.title}
          message={confirmState.message}
          danger={confirmState.danger}
          busy={actionBusy}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            setActionBusy(true);
            setBannerError('');
            try {
              await confirmState.onConfirm();
              setConfirmState(null);
            } catch (err) {
              setBannerError(err instanceof Error ? err.message : 'Action failed.');
            } finally {
              setActionBusy(false);
            }
          }}
        />
      )}
    </div>
  );
};
