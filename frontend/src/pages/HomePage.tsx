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
import { SpaceListing, SpaceType } from '../types/marketplace';
import {
  EmptyState,
  LoadingSkeletonCards,
  SpaceCard
} from '../components/SharedUI';

export const HomePage: React.FC = () => {
  const { publicConfig, configError } = useAuth();
  const navigate = useNavigate();

  const [locationKeyword, setLocationKeyword] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType | ''>('');
  const [minSqFt, setMinSqFt] = useState('');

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
    if (locationKeyword.trim()) params.set('q', locationKeyword.trim());
    if (spaceType) params.set('type', spaceType);
    if (minSqFt) params.set('minSqFt', minSqFt);
    navigate(`/spaces?${params.toString()}`);
  };

  return (
    <div>
      {configError && (
        <div className="container" style={{ paddingTop: 16 }}>
          <div className="alert alert-warning" style={{ marginBottom: 0 }}>
            <span>{configError}</span>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">
              <ShieldCheck size={15} /> Verified Godowns, Garages &amp; Commercial Storage
            </span>
            <h1>Turn Unused Commercial Space Into Flexible, On-Demand Storage</h1>
            <p>
              Discover nearby godowns, garages, shop storage areas, warehouses, and vacant
              commercial units for temporary or recurring storage—without rigid multi-year leases.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link to="/spaces" className="btn btn-secondary btn-lg">
                Find Storage Space <ArrowRight size={17} />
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

          <div className="hero-search-card">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>
              Search Available Storage
            </h2>
            <form onSubmit={handleHeroSearch}>
              <div className="form-group">
                <label className="form-label" htmlFor="hero-location">
                  City or Neighbourhood
                </label>
                <input
                  id="hero-location"
                  className="input"
                  type="text"
                  placeholder="e.g. Bhiwandi, Andheri, Industrial Area..."
                  value={locationKeyword}
                  onChange={(e) => setLocationKeyword(e.target.value)}
                />
              </div>

              <div className="grid-2">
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
                  <label className="form-label" htmlFor="hero-sqft">
                    Min Area (sq ft)
                  </label>
                  <input
                    id="hero-sqft"
                    className="input"
                    type="number"
                    min="0"
                    placeholder="e.g. 250"
                    value={minSqFt}
                    onChange={(e) => setMinSqFt(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-block btn-lg">
                <Search size={17} /> Search Available Spaces
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Space Categories */}
      <section className="page-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Storage Spaces Built for Every Need</h2>
              <p className="section-subtitle">
                From household overflow in lockable garages to palletised wholesale inventory in godowns.
              </p>
            </div>
            <Link to="/spaces" className="btn btn-outline btn-sm">
              Explore All Listings
            </Link>
          </div>

          <div className="grid-3">
            {SPACE_TYPE_OPTIONS.map((cat) => (
              <Link
                key={cat.value}
                to={`/spaces?type=${cat.value}`}
                className="card card-hover"
                style={{ color: 'inherit', textDecoration: 'none' }}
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

      {/* Featured Live Listings */}
      <section className="page-section" style={{ background: 'var(--surface)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Recently Approved Spaces</h2>
              <p className="section-subtitle">
                Live verified listings published directly from property owners.
              </p>
            </div>
            <Link to="/spaces" className="btn btn-primary btn-sm">
              View All Spaces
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
              title="No Spaces Published Yet"
              description="Approved godowns, garages, and commercial storage spaces will appear here automatically as property owners list them."
              action={
                <Link to="/list-space" className="btn btn-primary">
                  Be the First to List a Space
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

      {/* How It Works & Safeguards */}
      <section className="page-section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">How Unused Space Marketplace Works</h2>
              <p className="section-subtitle">
                Automated matching, transparent pricing, and verified settlement coordination.
              </p>
            </div>
          </div>

          <div className="grid-3">
            <div className="card">
              <Search size={24} color="var(--brand-primary)" />
              <h3 style={{ marginTop: 12 }}>1. Discover &amp; Estimate</h3>
              <p className="text-muted text-small">
                Filter spaces by area, square footage, access hours, and daily/weekly/monthly rates
                with instant, transparent fee calculation.
              </p>
            </div>
            <div className="card">
              <CalendarCheck size={24} color="var(--brand-accent)" />
              <h3 style={{ marginTop: 12 }}>2. Inspect &amp; Book</h3>
              <p className="text-muted text-small">
                Request a site inspection (synced automatically to Google Calendar) or submit a
                temporary or recurring booking directly to the host.
              </p>
            </div>
            <div className="card">
              <Lock size={24} color="var(--brand-primary)" />
              <h3 style={{ marginTop: 12 }}>3. Verify &amp; Store Safely</h3>
              <p className="text-muted text-small">
                Full street address is shared only after host approval. Admin verifies payment
                references before confirming move-in and recording host payouts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Transparency */}
      <section className="page-section-sm">
        <div className="container">
          <div className="card" style={{ background: 'var(--brand-primary-soft)', borderColor: '#bfdbfe' }}>
            <div className="grid-2" style={{ alignItems: 'center' }}>
              <div>
                <h2 style={{ marginTop: 0 }}>Zero Hidden Fees. Commission Only on Completed Rentals.</h2>
                <p className="text-muted">
                  Listing your godown, garage, or vacant shop storage is completely free. The
                  marketplace charges a transparent {publicConfig.hostCommissionPct}% host commission
                  and {publicConfig.renterServiceFeePct}% renter service fee only on verified
                  bookings.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 12 }}>
                  <span className="text-small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={16} color="var(--success)" /> KYC &amp; Ownership Review
                  </span>
                  <span className="text-small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={16} color="var(--success)" /> Audit-Logged Settlements
                  </span>
                  <span className="text-small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={16} color="var(--success)" /> Automated Renewal Reminders
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
                <Link to="/pricing" className="btn btn-outline">
                  Calculate Commission
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Create Free Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Genuine Reviews Notice & FAQs */}
      <section className="page-section">
        <div className="container grid-2">
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Verified Customer Reviews</h3>
            <p className="text-muted text-small">
              To maintain marketplace integrity, only renters who have completed a verified booking
              can publish a rating and review on that space listing. No unverified or promotional
              testimonials are displayed.
            </p>
            <Link to="/spaces" className="btn btn-outline btn-sm">
              Browse Verified Spaces
            </Link>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Quick FAQs</h3>
            <p className="text-small" style={{ marginBottom: 8 }}>
              <strong>Can I book for just a few days or recurring months?</strong>
              <br />
              <span className="text-muted">
                Yes. Hosts set daily, weekly, and monthly rates, and you can extend recurring
                bookings directly from your dashboard.
              </span>
            </p>
            <p className="text-small" style={{ marginBottom: 12 }}>
              <strong>When is the exact street address shared?</strong>
              <br />
              <span className="text-muted">
                Neighbourhood and city are public; the exact address and phone contact unlock only
                after the host approves your request.
              </span>
            </p>
            <Link to="/support" className="btn btn-outline btn-sm">
              More FAQs &amp; Support
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
