import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, Sparkles } from 'lucide-react';
import { AMENITY_OPTIONS, SPACE_TYPE_OPTIONS } from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import {
  EmptyState,
  LoadingSkeletonCards,
  SpaceCard
} from '../components/SharedUI';
import { DurationUnit, SpaceListing, SpaceType } from '../types/marketplace';

export const SpacesBrowsePage: React.FC = () => {
  const { publicConfig } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [locationKeyword, setLocationKeyword] = useState(searchParams.get('q') || '');
  const [spaceType, setSpaceType] = useState<SpaceType | ''>(
    (searchParams.get('type') as SpaceType) || ''
  );
  const [minSqFt, setMinSqFt] = useState(searchParams.get('minSqFt') || '');
  const [maxPriceMonth, setMaxPriceMonth] = useState(searchParams.get('maxPrice') || '');
  const [amenity, setAmenity] = useState(searchParams.get('amenity') || '');
  const [durationUnit, setDurationUnit] = useState<DurationUnit | ''>(
    (searchParams.get('duration') as DurationUnit) || ''
  );
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Math.max(1, parseInt(searchParams.get('page') || '1', 10)));

  const [aiQuery, setAiQuery] = useState('');
  const [aiStatus, setAiStatus] = useState('');
  const [aiBusy, setAiBusy] = useState(false);

  const [spaces, setSpaces] = useState<SpaceListing[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSpaces = useCallback(
    async (overridePage?: number) => {
      setLoading(true);
      setError('');
      try {
        const targetPage = overridePage !== undefined ? overridePage : page;
        const res = await api.public.searchSpaces({
          locationKeyword: locationKeyword.trim() || undefined,
          spaceType: spaceType || undefined,
          minSqFt: minSqFt ? Number(minSqFt) : undefined,
          maxPriceMonth: maxPriceMonth ? Number(maxPriceMonth) : undefined,
          amenity: amenity || undefined,
          durationUnit: durationUnit || undefined,
          sortBy,
          page: targetPage,
          pageSize: 9
        });
        setSpaces(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to search spaces.');
      } finally {
        setLoading(false);
      }
    },
    [locationKeyword, spaceType, minSqFt, maxPriceMonth, amenity, durationUnit, sortBy, page]
  );

  useEffect(() => {
    fetchSpaces();
  }, [fetchSpaces]);

  const syncUrlParams = (nextPage = 1) => {
    const params = new URLSearchParams();
    if (locationKeyword.trim()) params.set('q', locationKeyword.trim());
    if (spaceType) params.set('type', spaceType);
    if (minSqFt) params.set('minSqFt', minSqFt);
    if (maxPriceMonth) params.set('maxPrice', maxPriceMonth);
    if (amenity) params.set('amenity', amenity);
    if (durationUnit) params.set('duration', durationUnit);
    if (sortBy !== 'newest') params.set('sort', sortBy);
    if (nextPage > 1) params.set('page', String(nextPage));
    setSearchParams(params);
  };

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    syncUrlParams(1);
    fetchSpaces(1);
  };

  const handleReset = () => {
    setLocationKeyword('');
    setSpaceType('');
    setMinSqFt('');
    setMaxPriceMonth('');
    setAmenity('');
    setDurationUnit('');
    setSortBy('newest');
    setPage(1);
    setAiQuery('');
    setAiStatus('');
    setSearchParams({});
  };

  const handleAiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiBusy(true);
    setAiStatus('');
    try {
      const res = await api.public.aiParseSearch(aiQuery.trim());
      const f = res.filters || {};
      setLocationKeyword(f.locationKeyword || '');
      setSpaceType(f.spaceType || '');
      setMinSqFt(f.minSqFt ? String(f.minSqFt) : '');
      setDurationUnit(f.durationUnit || '');
      setPage(1);
      setAiStatus(
        res.aiPowered
          ? 'Smart filters applied via Gemini AI.'
          : 'Smart keyword filters applied.'
      );
    } catch (err) {
      setAiStatus(err instanceof Error ? err.message : 'Smart filter extraction failed.');
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="container page-section-sm">
      <div className="section-header">
        <div>
          <h1 className="section-title">Browse Available Storage Spaces</h1>
          <p className="section-subtitle">
            Filter verified godowns, garages, shop storage areas, warehouses, and vacant commercial
            spaces.
          </p>
        </div>
      </div>

      {/* Natural-Language Smart Search */}
      <form
        onSubmit={handleAiSearch}
        className="card"
        style={{
          marginBottom: 20,
          background: 'var(--brand-primary-soft)',
          borderColor: '#bfdbfe'
        }}
      >
        <label className="form-label" htmlFor="ai-nl-search" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={16} color="var(--brand-primary)" />
          Smart Natural-Language Finder {publicConfig.aiConfigured ? '(Gemini Assisted)' : '(Keyword Assisted)'}
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <input
            id="ai-nl-search"
            className="input"
            style={{ flex: '1 1 280px' }}
            placeholder='Try: "Need 400 sq ft garage near Indiranagar for 3 months"'
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={aiBusy}>
            {aiBusy ? 'Parsing...' : 'Apply Smart Filters'}
          </button>
        </div>
        {aiStatus && (
          <div className="text-small" style={{ marginTop: 8, color: 'var(--brand-primary)' }}>
            {aiStatus}
          </div>
        )}
      </form>

      {/* Structured Filter Bar */}
      <form onSubmit={handleApplyFilters} className="card" style={{ marginBottom: 24 }}>
        <div className="grid-4" style={{ gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-loc">
              City / Area / Keyword
            </label>
            <input
              id="f-loc"
              className="input"
              placeholder="City or locality"
              value={locationKeyword}
              onChange={(e) => setLocationKeyword(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-type">
              Space Type
            </label>
            <select
              id="f-type"
              className="select"
              value={spaceType}
              onChange={(e) => setSpaceType(e.target.value as SpaceType | '')}
            >
              <option value="">All Types</option>
              {SPACE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-sqft">
              Min Area (sq ft)
            </label>
            <input
              id="f-sqft"
              type="number"
              min={0}
              className="input"
              placeholder="e.g. 300"
              value={minSqFt}
              onChange={(e) => setMinSqFt(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-budget">
              Max Monthly Rate ({publicConfig.currencySymbol})
            </label>
            <input
              id="f-budget"
              type="number"
              min={0}
              className="input"
              placeholder="e.g. 25000"
              value={maxPriceMonth}
              onChange={(e) => setMaxPriceMonth(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-amenity">
              Amenity
            </label>
            <select
              id="f-amenity"
              className="select"
              value={amenity}
              onChange={(e) => setAmenity(e.target.value)}
            >
              <option value="">Any Amenity</option>
              {AMENITY_OPTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-dur">
              Billing Option
            </label>
            <select
              id="f-dur"
              className="select"
              value={durationUnit}
              onChange={(e) => setDurationUnit(e.target.value as DurationUnit | '')}
            >
              <option value="">Any Billing Option</option>
              <option value="DAY">Daily Available</option>
              <option value="WEEK">Weekly Available</option>
              <option value="MONTH">Monthly Available</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="f-sort">
              Sort By
            </label>
            <select
              id="f-sort"
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Newest Listed</option>
              <option value="price_asc">Monthly Price: Low to High</option>
              <option value="price_desc">Monthly Price: High to Low</option>
              <option value="area_desc">Largest Space First</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <Search size={15} /> Filter
            </button>
            <button type="button" className="btn btn-outline" onClick={handleReset} title="Reset">
              <RotateCcw size={15} />
            </button>
          </div>
        </div>
      </form>

      {/* Results Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16
        }}
      >
        <span className="text-muted text-small">
          Showing <strong>{spaces.length}</strong> of <strong>{total}</strong> verified space(s)
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <LoadingSkeletonCards count={6} />
      ) : spaces.length === 0 ? (
        <EmptyState
          title="No Matching Spaces Found"
          description="Try broadening your city/area search, clearing minimum square-footage filters, or resetting all filters."
          action={
            <button type="button" className="btn btn-primary" onClick={handleReset}>
              Reset All Filters
            </button>
          }
        />
      ) : (
        <>
          <div className="grid-3">
            {spaces.map((sp) => (
              <SpaceCard
                key={sp.spaceId}
                space={sp}
                currencySymbol={publicConfig.currencySymbol}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12,
                marginTop: 28
              }}
            >
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page <= 1}
                onClick={() => {
                  const p = page - 1;
                  setPage(p);
                  syncUrlParams(p);
                }}
              >
                Previous
              </button>
              <span className="text-small text-muted">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= totalPages}
                onClick={() => {
                  const p = page + 1;
                  setPage(p);
                  syncUrlParams(p);
                }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
