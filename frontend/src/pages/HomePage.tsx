import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Lock,
  Search,
  ShieldCheck,
  Warehouse
} from 'lucide-react';
import { SPACE_TYPE_OPTIONS } from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import {
  EmptyState,
  LoadingSkeletonCards,
  SpaceCard
} from '../components/SharedUI';
import { DurationUnit, SpaceListing, SpaceType } from '../types/marketplace';

export const HomePage: React.FC = () => {
  const { publicConfig, configError } = useAuth();
  const navigate = useNavigate();

  const [locationQuery, setLocationQuery] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType | ''>('');
  const [durationUnit, setDurationUnit] = useState<DurationUnit | ''>('');

  const [featuredSpaces, setFeaturedSpaces] = useState<SpaceListing[]>([]);
  const [loadingSpaces, setLoadingSpaces] = useState(true);
  const [spacesError, setSpacesError] = useState('');

  useEffect(() => {
    let active = true;
    const loadFeatured = async () => {
      try {
        const res = await api.public.searchSpaces({ page: 1, pageSize: 6, sortBy: 'newest' });
        if (active) {
          setFeaturedSpaces(res.items);
          setSpacesError('');
        }
      } catch (err) {
        if (active) {
          setSpacesError(err instanceof Error ? err.message : 'Unable to load spaces.');
        }
      } finally {
        if (active) setLoadingSpaces(false);
      }
    };
    loadFeatured();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (locationQuery.trim()) params.set('q', locationQuery.trim());
    if (spaceType) params.set('type', spaceType);
    if (durationUnit) params.set('duration', durationUnit);
    navigate(`/spaces?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">
              <ShieldCheck size={15} /> Verified Storage &amp; Commercial Space Marketplace
            </span>
            <h1>Turn Unused Space Into Storage. Book Flexible Capacity Near You.</h1>
            <p>
              Discover available godowns, garages, shop storage rooms, warehouses, and vacant
              commercial spaces. Built for temporary overflow or recurring monthly storage—with
              transparent pricing and verified coordination.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link to="/spaces" className="btn btn-secondary btn-lg">
                Browse Available Spaces <ArrowRight size={17} />
              </Link>
              <Link
                to="/list-space"
                className="btn btn-outline btn-lg"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}
              >
                List Your Idle Space
              </Link>
            </div>
          </div>

          <form className="hero-search-card" onSubmit={handleHeroSearch}>
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Find Storage Space</h2>
            <div className="form-group">
              <label className="form-label" htmlFor="hero-loc">
                City or Neighbourhood
              </label>
              <input
                id="hero-loc"
                className="input"
                placeholder="e.g. Industrial Estate, Okhla, Bhiwandi"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
              />
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="hero-type">
                  Space Type
                </label>
                <select
                  id="hero-type"
                  className="select"
                  value={spaceType}
                  onChange={(e) => setSpaceType(e.target.value as SpaceType | '')}
                >
                  <option value="">All Space Types</option>
                  {SPACE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="hero-dur">
                  Rental Flexibility
                </label>
                <select
                  id="hero-dur"
                  className="select"
                  value={durationUnit}
                  onChange={(e) => setDurationUnit(e.target.value as DurationUnit | '')}
                >
                  <option value="">Any Duration</option>
                  <option value="DAY">Daily (Temporary)</option>
                  <option value="WEEK">Weekly</option>
                  <option value="MONTH">Monthly (Recurring)</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg">
              <Search size={17} /> Search Available Spaces
            </button>
          </form>
        </div>
      </section>

      {configError && (
        <div className="container" style={{ marginTop: 20 }}>
          <div className="alert alert-warning">{configError}</div>
        </div>
      )}

      {/* Space Categories */}
      <section className="page-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Explore Storage Categories</h2>
              <p className="section-subtitle">
                Choose the exact space format that fits your inventory, equipment, or household goods.
              </p>
            </div>
          </div>

          <div className="grid-3">
            {SPACE_TYPE_OPTIONS.map((cat) => (
              <Link
                key={cat.value}
                to={`/spaces?type=${cat.value}`}
                className="card card-hover"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <Warehouse size={20} color="var(--brand-primary)" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{cat.label}</h3>
                </div>
                <p className="text-muted text-small" style={{ margin: 0 }}>
                  {cat.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Live Featured Spaces */}
      <section className="page-section" style={{ background: 'var(--surface-muted)' }}>
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Recently Approved Spaces</h2>
              <p className="section-subtitle">
                Live verified listings currently open for temporary or recurring bookings.
              </p>
            </div>
            <Link to="/spaces" className="btn btn-outline btn-sm">
              View All Listings <ArrowRight size={15} />
            </Link>
          </div>

          {loadingSpaces ? (
            <LoadingSkeletonCards count={3} />
          ) : spacesError ? (
            <div className="alert alert-info">
              <span>{spacesError}</span>
            </div>
          ) : featuredSpaces.length === 0 ? (
            <EmptyState
              title="No Approved Spaces Listed Yet"
              description="Property owners can register and submit idle godowns, garages, or warehouses for admin verification to appear here."
              action={
                <Link to="/list-space" className="btn btn-primary">
                  List the First Space
                </Link>
              }
            />
          ) : (
            <div className="grid-3">
              {featuredSpaces.map((sp) => (
                <SpaceCard
                  key={sp.spaceId}
                  space={sp}
                  currencySymbol={publicConfig.currencySymbol}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="page-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">How Unused Space Marketplace Works</h2>
              <p className="section-subtitle">
                Automated availability checks, transparent commission-only revenue, and structured handoffs.
              </p>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>For Renters &amp; Businesses</h3>
              <ol style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 10 }}>
                <li>
                  <strong>Search &amp; Calculate:</strong> Filter by city, square footage, and amenities with
                  instant fee previews.
                </li>
                <li>
                  <strong>Inspect or Request Booking:</strong> Schedule a calendar-synced inspection or
                  submit your dates directly.
                </li>
                <li>
                  <strong>Pay &amp; Move In:</strong> Once host approves, submit payment proof for admin
                  verification and receive full address &amp; move-in confirmation.
                </li>
              </ol>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0, color: 'var(--brand-accent)' }}>For Property Owners (Hosts)</h3>
              <ol style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 10 }}>
                <li>
                  <strong>List Unused Space:</strong> Upload photos, ownership proof, dimensions, and
                  daily/weekly/monthly rates—free to list.
                </li>
                <li>
                  <strong>Approve Requests:</strong> Review renter storage purpose and approve or
                  decline with zero double-booking risk.
                </li>
                <li>
                  <strong>Earn Net Payouts:</strong> Only {publicConfig.hostCommissionPct}% platform
                  commission on confirmed rentals; track settlements in your dashboard.
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Safeguards */}
      <section className="page-section" style={{ background: 'var(--surface-muted)' }}>
        <div className="container">
          <h2 className="section-title" style={{ marginBottom: 20 }}>
            Built-In Marketplace Safeguards
          </h2>
          <div className="grid-3">
            <div className="card">
              <ShieldCheck size={24} color="var(--brand-primary)" />
              <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Verified Listings &amp; KYC</h3>
              <p className="text-muted text-small" style={{ margin: 0 }}>
                Every space listing and owner KYC document goes through admin verification before
                appearing in public search.
              </p>
            </div>
            <div className="card">
              <Lock size={24} color="var(--brand-accent)" />
              <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Address &amp; Payment Protection</h3>
              <p className="text-muted text-small" style={{ margin: 0 }}>
                Exact street addresses and phone numbers stay masked until host approval, and every
                settlement is audit-logged.
              </p>
            </div>
            <div className="card">
              <CalendarCheck size={24} color="var(--brand-primary)" />
              <h3 style={{ margin: '10px 0 6px', fontSize: '1.05rem' }}>Automated Reminders</h3>
              <p className="text-muted text-small" style={{ margin: 0 }}>
                Google Calendar invites for inspections and move-ins, plus automated 7-day and 2-day
                renewal reminders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs & Verified Reviews Disclosure */}
      <section className="page-section">
        <div className="container grid-2">
          <div>
            <h2 className="section-title" style={{ marginBottom: 14 }}>
              Frequently Asked Questions
            </h2>
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="card">
                <strong>Does it cost anything to list an unused godown or garage?</strong>
                <p className="text-muted text-small" style={{ margin: '6px 0 0' }}>
                  No. Listing is free. A deterministic {publicConfig.hostCommissionPct}% commission
                  applies only when a rental booking is confirmed and settled.
                </p>
              </div>
              <div className="card">
                <strong>Can I rent for just a few days or recurring months?</strong>
                <p className="text-muted text-small" style={{ margin: '6px 0 0' }}>
                  Yes. Hosts can enable daily, weekly, and monthly tiers, and active renters can
                  extend recurring bookings directly from their dashboard.
                </p>
              </div>
              <div className="card">
                <strong>How are customer reviews verified?</strong>
                <p className="text-muted text-small" style={{ margin: '6px 0 0' }}>
                  Reviews can only be submitted by renters with a Completed booking on that exact
                  space—we never publish unverified or placeholder testimonials.
                </p>
              </div>
            </div>
          </div>

          <div className="card" style={{ background: 'var(--brand-primary-soft)', borderColor: '#bfdbfe' }}>
            <CheckCircle2 size={28} color="var(--brand-primary)" />
            <h2 style={{ margin: '12px 0 8px' }}>Have Vacant Commercial or Storage Space?</h2>
            <p className="text-muted">
              Register as a Space Host in minutes, set your own availability blackouts and pricing,
              and monetise idle square footage with transparent commission terms.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
              <Link to="/register?role=HOST" className="btn btn-primary">
                Register as Host
              </Link>
              <Link to="/pricing" className="btn btn-outline">
                Calculate Host Earnings
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
