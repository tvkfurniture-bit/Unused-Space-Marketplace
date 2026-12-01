import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Maximize2,
  ShieldCheck,
  Star,
  Warehouse
} from 'lucide-react';
import {
  formatCurrency,
  formatDateReadable,
  SPACE_TYPE_LABELS
} from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import {
  PriceCalculatorWidget,
  ShareButtons,
  SpaceCard
} from '../components/SharedUI';
import { BookingType, DurationUnit, SpaceListing } from '../types/marketplace';

function defaultStartDate(): string {
  const dt = new Date(Date.now() + 86400000);
  return dt.toISOString().substring(0, 10);
}

export const SpaceDetailPage: React.FC = () => {
  const { spaceId } = useParams<{ spaceId: string }>();
  const { user, publicConfig } = useAuth();
  const navigate = useNavigate();

  const [space, setSpace] = useState<SpaceListing | null>(null);
  const [relatedSpaces, setRelatedSpaces] = useState<SpaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  // Booking form state
  const [bookingType, setBookingType] = useState<BookingType>('TEMPORARY');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('MONTH');
  const [durationCount, setDurationCount] = useState(1);
  const [startDate, setStartDate] = useState(defaultStartDate());
  const [storagePurpose, setStoragePurpose] = useState('');
  const [inspectionRequested, setInspectionRequested] = useState(false);
  const [inspectionDateTime, setInspectionDateTime] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [createdBookingId, setCreatedBookingId] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!spaceId) return;
      setLoading(true);
      setError('');
      setCreatedBookingId('');
      setBookingError('');
      try {
        const res = await api.public.getSpaceDetails(spaceId);
        if (!active) return;
        setSpace(res);
        setActivePhotoIdx(0);
        if (res.pricePerMonth > 0) setDurationUnit('MONTH');
        else if (res.pricePerWeek > 0) setDurationUnit('WEEK');
        else if (res.pricePerDay > 0) setDurationUnit('DAY');

        // Load related approved spaces of the same category
        try {
          const rel = await api.public.searchSpaces({
            spaceType: res.spaceType,
            page: 1,
            pageSize: 4
          });
          if (active) {
            setRelatedSpaces(
              rel.items.filter((item) => item.spaceId !== res.spaceId).slice(0, 3)
            );
          }
        } catch {
          if (active) setRelatedSpaces([]);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load space details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [spaceId]);

  const enabledUnits = useMemo(() => {
    if (!space) return [] as DurationUnit[];
    const list: DurationUnit[] = [];
    if (space.pricePerDay > 0) list.push('DAY');
    if (space.pricePerWeek > 0) list.push('WEEK');
    if (space.pricePerMonth > 0) list.push('MONTH');
    return list;
  }, [space]);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!space) return;
    setBookingError('');
    setSubmitting(true);
    try {
      const booking = await api.bookings.create({
        spaceId: space.spaceId,
        bookingType,
        durationUnit,
        durationCount,
        startDate,
        inspectionRequested,
        inspectionDateTime: inspectionRequested ? inspectionDateTime : undefined,
        storagePurpose
      });
      setCreatedBookingId(booking.bookingId);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Could not submit booking request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-section-sm">
        <div className="skeleton" style={{ height: 320, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 180 }} />
      </div>
    );
  }

  if (error || !space) {
    return (
      <div className="container page-section-sm">
        <div className="alert alert-error">{error || 'Space listing not found.'}</div>
        <Link to="/spaces" className="btn btn-outline">
          <ArrowLeft size={16} /> Back to Browse
        </Link>
      </div>
    );
  }

  const activePhoto = space.images[activePhotoIdx]?.url || '';

  return (
    <div className="container page-section-sm">
      <div style={{ marginBottom: 16 }}>
        <Link to="/spaces" className="btn btn-outline btn-sm">
          <ArrowLeft size={15} /> Back to Spaces
        </Link>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left Column: Gallery, Specs, Reviews */}
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ height: 320, background: 'var(--surface-muted)', position: 'relative' }}>
              {activePhoto ? (
                <img
                  src={activePhoto}
                  alt={space.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <div className="space-card-placeholder">
                  <Warehouse size={48} />
                  <span>{SPACE_TYPE_LABELS[space.spaceType]}</span>
                </div>
              )}
              <span className="space-card-type-pill">{SPACE_TYPE_LABELS[space.spaceType]}</span>
            </div>

            {space.images.length > 1 && (
              <div style={{ display: 'flex', gap: 8, padding: 12, overflowX: 'auto' }}>
                {space.images.map((img, idx) => (
                  <button
                    key={img.driveFileId}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    style={{
                      padding: 0,
                      border:
                        idx === activePhotoIdx
                          ? '2px solid var(--brand-primary)'
                          : '1px solid var(--border)',
                      borderRadius: 6,
                      overflow: 'hidden',
                      width: 72,
                      height: 54,
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <img
                      src={img.url}
                      alt={`View ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <h1 style={{ margin: '0 0 6px', fontSize: '1.5rem' }}>{space.title}</h1>
                <div className="text-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={16} />
                  <span>{space.fullAddress}</span>
                </div>
              </div>
              {space.hostSummary?.kycVerified && (
                <span className="badge badge-success" style={{ height: 'fit-content' }}>
                  <ShieldCheck size={14} /> Verified Host KYC
                </span>
              )}
            </div>

            <div style={{ marginTop: 14 }}>
              <ShareButtons title={`Check out ${space.title} on ${publicConfig.appName}`} />
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '18px 0' }} />

            <h2 style={{ fontSize: '1.1rem', margin: '0 0 8px' }}>Space Overview</h2>
            <p style={{ margin: 0, whiteSpace: 'pre-line', color: 'var(--text-secondary)' }}>
              {space.description}
            </p>

            <div className="grid-3" style={{ marginTop: 20, gap: 12 }}>
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 8 }}>
                <div className="text-small text-muted">Floor Area</div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Maximize2 size={15} /> {space.areaSqFt.toLocaleString()} sq ft
                </div>
              </div>
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 8 }}>
                <div className="text-small text-muted">Ceiling Height</div>
                <div style={{ fontWeight: 700 }}>
                  {space.ceilingHeightFt > 0 ? `${space.ceilingHeightFt} ft` : 'Standard'}
                </div>
              </div>
              <div style={{ background: 'var(--surface-muted)', padding: 12, borderRadius: 8 }}>
                <div className="text-small text-muted">Access Hours</div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={15} /> {space.accessHours || 'Flexible'}
                </div>
              </div>
            </div>

            {space.amenities.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h3 style={{ fontSize: '0.98rem', margin: '0 0 8px' }}>Amenities &amp; Features</h3>
                <div className="chip-list">
                  {space.amenities.map((am) => (
                    <span key={am} className="chip">
                      {am}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {space.blackouts && space.blackouts.length > 0 && (
              <div className="alert alert-info" style={{ marginTop: 18, marginBottom: 0 }}>
                <Calendar size={18} />
                <div>
                  <strong>Scheduled Unavailable Windows:</strong>{' '}
                  {space.blackouts.map((b, i) => (
                    <span key={i}>
                      {b.startDate} to {b.endDate}
                      {i < (space.blackouts?.length || 0) - 1 ? '; ' : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Verified Reviews */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Verified Renter Reviews</h2>
              {space.reviewCount > 0 && (
                <span className="badge badge-info">
                  <Star size={13} /> {space.ratingAvg} / 5 ({space.reviewCount})
                </span>
              )}
            </div>

            {!space.reviews || space.reviews.length === 0 ? (
              <p className="text-muted text-small" style={{ margin: 0 }}>
                No verified reviews yet. Reviews appear automatically once renters complete a
                booking on this space.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {space.reviews.map((rev) => (
                  <div
                    key={rev.reviewId}
                    style={{
                      borderBottom: '1px solid var(--border)',
                      paddingBottom: 10
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong>{rev.reviewerName}</strong>
                      <span className="text-small text-muted">
                        {'★'.repeat(rev.rating)} ({formatDateReadable(rev.createdAt)})
                      </span>
                    </div>
                    <p className="text-small" style={{ margin: 0, color: 'var(--text-secondary)' }}>
                      {rev.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Pricing Calculator & Booking Form */}
        <aside className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
            <div>
              <span style={{ fontSize: '1.4rem', fontWeight: 700 }} className="tabular">
                {formatCurrency(space.pricePerMonth, publicConfig.currencySymbol)}
              </span>
              <span className="text-muted text-small"> / month</span>
            </div>
            <span className="text-small text-muted">Min stay: {space.minDurationDays} day(s)</span>
          </div>

          <div className="chip-list" style={{ marginBottom: 14 }}>
            {space.pricePerDay > 0 && (
              <span className="chip tabular">
                Day: {formatCurrency(space.pricePerDay, publicConfig.currencySymbol)}
              </span>
            )}
            {space.pricePerWeek > 0 && (
              <span className="chip tabular">
                Week: {formatCurrency(space.pricePerWeek, publicConfig.currencySymbol)}
              </span>
            )}
            <span className="chip tabular">
              Deposit: {formatCurrency(space.securityDeposit, publicConfig.currencySymbol)}
            </span>
          </div>

          {createdBookingId ? (
            <div className="alert alert-success" style={{ flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={20} />
                <strong>Booking Request Submitted!</strong>
              </div>
              <p style={{ margin: 0 }} className="text-small">
                Reference ID: <strong>{createdBookingId}</strong>. The space host has been notified
                and has 48 hours to approve.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={() => navigate('/dashboard')}
              >
                Track in My Dashboard
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateBooking}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="bk-type">
                    Storage Type
                  </label>
                  <select
                    id="bk-type"
                    className="select"
                    value={bookingType}
                    onChange={(e) => setBookingType(e.target.value as BookingType)}
                  >
                    <option value="TEMPORARY">Temporary</option>
                    <option value="RECURRING">Recurring</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="bk-unit">
                    Billing Unit
                  </label>
                  <select
                    id="bk-unit"
                    className="select"
                    value={durationUnit}
                    onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
                  >
                    {enabledUnits.map((u) => (
                      <option key={u} value={u}>
                        {u === 'DAY' ? 'Daily' : u === 'WEEK' ? 'Weekly' : 'Monthly'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="bk-start">
                    Move-In Date
                  </label>
                  <input
                    id="bk-start"
                    type="date"
                    className="input"
                    required
                    min={defaultStartDate()}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="bk-count">
                    Duration ({durationUnit.toLowerCase()}s)
                  </label>
                  <input
                    id="bk-count"
                    type="number"
                    min={1}
                    max={60}
                    className="input"
                    required
                    value={durationCount}
                    onChange={(e) => setDurationCount(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="bk-purpose">
                  What Will You Store?
                </label>
                <input
                  id="bk-purpose"
                  className="input"
                  required
                  minLength={5}
                  placeholder="e.g. Packaged retail cartons, household furniture"
                  value={storagePurpose}
                  onChange={(e) => setStoragePurpose(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={inspectionRequested}
                    onChange={(e) => setInspectionRequested(e.target.checked)}
                  />
                  <span className="text-small">Request site inspection before move-in (Calendar invite)</span>
                </label>
              </div>

              {inspectionRequested && (
                <div className="form-group">
                  <label className="form-label" htmlFor="bk-insp">
                    Preferred Inspection Date &amp; Time
                  </label>
                  <input
                    id="bk-insp"
                    type="datetime-local"
                    className="input"
                    required
                    value={inspectionDateTime}
                    onChange={(e) => setInspectionDateTime(e.target.value)}
                  />
                </div>
              )}

              <PriceCalculatorWidget
                space={space}
                startDate={startDate}
                durationUnit={durationUnit}
                durationCount={durationCount}
                renterFeePct={publicConfig.renterServiceFeePct}
                hostCommissionPct={publicConfig.hostCommissionPct}
                currencySymbol={publicConfig.currencySymbol}
              />

              <p className="text-small text-muted" style={{ margin: '10px 0' }}>
                {publicConfig.taxNote}
              </p>

              {bookingError && <div className="alert alert-error">{bookingError}</div>}

              {user ? (
                user.userId === space.hostId ? (
                  <div className="alert alert-info">You own this space listing.</div>
                ) : (
                  <button
                    type="submit"
                    className="btn btn-primary btn-block btn-lg"
                    disabled={submitting || publicConfig.maintenanceMode}
                  >
                    {submitting ? 'Submitting Request...' : 'Request Booking'}
                  </button>
                )
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  <Link to="/login" className="btn btn-primary btn-block btn-lg">
                    Sign In to Request Booking
                  </Link>
                  <Link to="/register" className="btn btn-outline btn-block btn-sm">
                    New Here? Create Free Account
                  </Link>
                </div>
              )}
            </form>
          )}
        </aside>
      </div>

      {/* Related Offerings */}
      {relatedSpaces.length > 0 && (
        <section style={{ marginTop: 42 }}>
          <h2 className="section-title" style={{ marginBottom: 16 }}>
            Similar {SPACE_TYPE_LABELS[space.spaceType]} Spaces
          </h2>
          <div className="grid-3">
            {relatedSpaces.map((rel) => (
              <SpaceCard
                key={rel.spaceId}
                space={rel}
                currencySymbol={publicConfig.currencySymbol}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
