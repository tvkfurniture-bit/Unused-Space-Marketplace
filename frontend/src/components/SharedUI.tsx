import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Copy,
  MapPin,
  Maximize2,
  Share2,
  ShieldCheck,
  Star,
  Upload,
  Warehouse
} from 'lucide-react';
import {
  calculateBookingPricing,
  computeBookingWindow,
  formatCurrency,
  SPACE_TYPE_LABELS,
  STATUS_BADGE_MAP
} from '../config/appConfig';
import { api, prepareUploadFile } from '../services/apiClient';
import { DurationUnit, SpaceListing } from '../types/marketplace';

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const meta = STATUS_BADGE_MAP[status] || { label: status, tone: 'neutral' };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="empty-state">
    <Warehouse size={34} style={{ margin: '0 auto 10px', opacity: 0.6 }} />
    <h3 style={{ margin: '0 0 6px', color: 'var(--text-primary)' }}>{title}</h3>
    <p style={{ margin: '0 0 16px', maxWidth: 460, marginLeft: 'auto', marginRight: 'auto' }}>
      {description}
    </p>
    {action}
  </div>
);

export const LoadingSkeletonCards: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="grid-3">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="space-card">
        <div className="skeleton" style={{ height: 190, borderRadius: 0 }} />
        <div className="space-card-body">
          <div className="skeleton" style={{ height: 20, width: '75%' }} />
          <div className="skeleton" style={{ height: 14, width: '55%' }} />
          <div className="skeleton" style={{ height: 32, width: '100%', marginTop: 12 }} />
        </div>
      </div>
    ))}
  </div>
);

export const SpaceCard: React.FC<{
  space: SpaceListing;
  currencySymbol?: string;
}> = ({ space, currencySymbol = '₹' }) => {
  const thumb = space.images && space.images.length > 0 ? space.images[0].url : '';
  const typeLabel = SPACE_TYPE_LABELS[space.spaceType] || space.spaceType;

  return (
    <article className="space-card">
      <div className="space-card-media">
        {thumb ? (
          <img src={thumb} alt={space.title} loading="lazy" />
        ) : (
          <div className="space-card-placeholder">
            <Warehouse size={32} />
            <span>{typeLabel}</span>
          </div>
        )}
        <span className="space-card-type-pill">{typeLabel}</span>
      </div>

      <div className="space-card-body">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
          <h3 className="space-card-title">{space.title}</h3>
          {space.hostVerified && (
            <span className="badge badge-success" title="Verified Owner KYC">
              <ShieldCheck size={12} /> Verified
            </span>
          )}
        </div>

        <div className="text-muted text-small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <MapPin size={14} />
          <span>
            {space.area}, {space.city}
          </span>
        </div>

        <div className="chip-list">
          <span className="chip">
            <Maximize2 size={12} style={{ marginRight: 4 }} />
            {space.areaSqFt.toLocaleString()} sq ft
          </span>
          {space.reviewCount > 0 && (
            <span className="chip">
              <Star size={12} style={{ marginRight: 4, color: '#d97706' }} />
              {space.ratingAvg} ({space.reviewCount})
            </span>
          )}
          {space.amenities.slice(0, 2).map((am) => (
            <span key={am} className="chip">
              {am}
            </span>
          ))}
        </div>

        <div className="space-card-footer">
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem' }} className="tabular">
              {formatCurrency(space.pricePerMonth, currencySymbol)}
              <span className="text-muted text-small" style={{ fontWeight: 400 }}>
                {' '}
                / month
              </span>
            </div>
            {space.pricePerDay > 0 && (
              <div className="text-muted text-small tabular">
                From {formatCurrency(space.pricePerDay, currencySymbol)} / day
              </div>
            )}
          </div>
          <Link to={`/spaces/${space.spaceId}`} className="btn btn-primary btn-sm">
            View Space
          </Link>
        </div>
      </div>
    </article>
  );
};

export const PriceCalculatorWidget: React.FC<{
  space: SpaceListing;
  startDate: string;
  durationUnit: DurationUnit;
  durationCount: number;
  renterFeePct: number;
  hostCommissionPct: number;
  currencySymbol: string;
  showHostBreakdown?: boolean;
}> = ({
  space,
  startDate,
  durationUnit,
  durationCount,
  renterFeePct,
  hostCommissionPct,
  currencySymbol,
  showHostBreakdown = false
}) => {
  const windowObj = computeBookingWindow(startDate, durationUnit, durationCount);
  const pricing = calculateBookingPricing(
    space,
    durationUnit,
    durationCount,
    renterFeePct,
    hostCommissionPct
  );

  if (!pricing) {
    return (
      <div className="alert alert-warning">
        <AlertCircle size={18} />
        <span>
          This duration unit ({durationUnit.toLowerCase()}) is not enabled for this listing. Select
          another duration option.
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        background: 'var(--surface-muted)',
        borderRadius: 'var(--radius-md)',
        padding: 14,
        border: '1px solid var(--border)'
      }}
    >
      {windowObj && (
        <div className="text-small text-muted" style={{ marginBottom: 8 }}>
          Storage period: <strong>{windowObj.startDate}</strong> to{' '}
          <strong>{windowObj.endDate}</strong> ({windowObj.totalDays} days)
        </div>
      )}

      <div className="calc-row tabular">
        <span>
          Base Rent ({formatCurrency(pricing.unitRate, currencySymbol)} &times;{' '}
          {pricing.durationCount} {pricing.durationUnit.toLowerCase()}(s))
        </span>
        <span>{formatCurrency(pricing.baseSubtotal, currencySymbol)}</span>
      </div>

      <div className="calc-row tabular">
        <span>Platform Service Fee ({pricing.renterFeePct}%)</span>
        <span>{formatCurrency(pricing.renterFeeAmount, currencySymbol)}</span>
      </div>

      {pricing.securityDeposit > 0 && (
        <div className="calc-row tabular">
          <span>Refundable Security Deposit</span>
          <span>{formatCurrency(pricing.securityDeposit, currencySymbol)}</span>
        </div>
      )}

      <div className="calc-row total tabular">
        <span>Total Payable</span>
        <span>{formatCurrency(pricing.totalRenterPayable, currencySymbol)}</span>
      </div>

      {showHostBreakdown && (
        <div
          style={{
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--border)',
            fontSize: '0.84rem',
            color: 'var(--text-secondary)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }} className="tabular">
            <span>Host Commission ({pricing.hostCommissionPct}%)</span>
            <span>-{formatCurrency(pricing.hostCommissionAmount, currencySymbol)}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontWeight: 600,
              color: 'var(--brand-accent)',
              marginTop: 4
            }}
            className="tabular"
          >
            <span>Estimated Host Net Payout</span>
            <span>{formatCurrency(pricing.hostNetPayout, currencySymbol)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const FileUploader: React.FC<{
  category: 'SPACE_PHOTO' | 'KYC_DOC' | 'OWNERSHIP_DOC' | 'PAYMENT_PROOF';
  label: string;
  accept?: string;
  onUploaded: (res: { driveFileId: string; thumbnailUrl: string; fileName: string }) => void;
}> = ({ category, label, accept = 'image/*,application/pdf', onUploaded }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [doneName, setDoneName] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const payload = await prepareUploadFile(file, category);
      const res = await api.files.upload(payload);
      setDoneName(file.name);
      onUploaded({
        driveFileId: res.driveFileId,
        thumbnailUrl: res.thumbnailUrl,
        fileName: res.fileName
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <label
        className="btn btn-outline btn-sm"
        style={{ width: 'fit-content', cursor: uploading ? 'wait' : 'pointer' }}
      >
        <Upload size={15} />
        {uploading ? 'Uploading to Drive...' : 'Choose File (Max 2.5 MB)'}
        <input
          type="file"
          accept={accept}
          onChange={handleFileChange}
          disabled={uploading}
          style={{ display: 'none' }}
        />
      </label>
      {doneName && (
        <span className="text-small" style={{ color: 'var(--success)' }}>
          Uploaded: {doneName}
        </span>
      )}
      {error && (
        <span className="text-small" style={{ color: 'var(--danger)' }}>
          {error}
        </span>
      )}
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  onConfirm,
  onCancel
}) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal-card">
        <h3 id="confirm-title" style={{ marginTop: 0 }}>
          {title}
        </h3>
        <p className="text-muted">{message}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ShareButtons: React.FC<{
  title: string;
  shareUrl?: string;
}> = ({ title, shareUrl }) => {
  const [copied, setCopied] = useState(false);
  const url = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <span className="text-small text-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <Share2 size={14} /> Share:
      </span>
      <a
        href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-outline btn-sm"
      >
        WhatsApp
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-outline btn-sm"
      >
        LinkedIn
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-outline btn-sm"
      >
        X
      </a>
      <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? 'Copied' : 'Copy Link'}
      </button>
    </div>
  );
};
