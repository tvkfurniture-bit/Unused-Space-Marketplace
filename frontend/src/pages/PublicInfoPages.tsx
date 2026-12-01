import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calculator,
  CheckCircle2,
  HelpCircle,
  LifeBuoy,
  ShieldCheck
} from 'lucide-react';
import { formatCurrency, roundMoney } from '../config/appConfig';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/apiClient';
import { TicketCategory } from '../types/marketplace';

export const HowItWorksPage: React.FC = () => {
  const { publicConfig } = useAuth();
  return (
    <div className="container page-section">
      <h1 className="section-title">How {publicConfig.appName} Works</h1>
      <p className="section-subtitle" style={{ marginBottom: 28 }}>
        A structured, automated process connecting idle space owners with businesses and individuals
        requiring flexible storage.
      </p>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--brand-primary)' }}>Renter Workflow</h2>
          <ol style={{ display: 'grid', gap: 12, paddingLeft: 18 }}>
            <li>
              <strong>Discover &amp; Filter:</strong> Search approved godowns, garages, shop
              storage areas, warehouses, and vacant commercial bays by city, sq ft, and amenities.
            </li>
            <li>
              <strong>Transparent Preview:</strong> Calculate subtotal,{' '}
              {publicConfig.renterServiceFeePct}% service fee, and refundable deposit before
              requesting.
            </li>
            <li>
              <strong>Optional Site Inspection:</strong> Request an inspection slot synced via
              Google Calendar before committing.
            </li>
            <li>
              <strong>Host Approval &amp; Settlement:</strong> Once the host approves (within 48
              hours), submit payment proof for admin verification.
            </li>
            <li>
              <strong>Active Move-In &amp; Renewals:</strong> Receive move-in confirmation,
              automated 7-day/2-day end reminders, and one-click extension requests.
            </li>
          </ol>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, color: 'var(--brand-accent)' }}>Space Host Workflow</h2>
          <ol style={{ display: 'grid', gap: 12, paddingLeft: 18 }}>
            <li>
              <strong>Zero Upfront Listing Cost:</strong> Register as a Host, complete KYC, and
              list idle storage space with photos and ownership documentation.
            </li>
            <li>
              <strong>Verification &amp; Visibility:</strong> Admin reviews space details so renters
              trust every published listing.
            </li>
            <li>
              <strong>Full Availability Control:</strong> Add maintenance blackout dates or toggle
              availability anytime without losing listing approval.
            </li>
            <li>
              <strong>Approve Requests:</strong> Review renter storage purpose and approve/decline
              in your dashboard.
            </li>
            <li>
              <strong>Commission-Only Fee:</strong> Pay {publicConfig.hostCommissionPct}% commission
              only on verified, completed rentals.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};

export const PricingPage: React.FC = () => {
  const { publicConfig } = useAuth();
  const [monthlyRent, setMonthlyRent] = useState(15000);
  const [months, setMonths] = useState(3);

  const subtotal = roundMoney(monthlyRent * months);
  const renterFee = roundMoney(subtotal * (publicConfig.renterServiceFeePct / 100));
  const hostComm = roundMoney(subtotal * (publicConfig.hostCommissionPct / 100));
  const renterTotal = roundMoney(subtotal + renterFee);
  const hostNet = roundMoney(subtotal - hostComm);

  return (
    <div className="container page-section">
      <h1 className="section-title">Transparent Commission Pricing</h1>
      <p className="section-subtitle" style={{ marginBottom: 28 }}>
        No listing fees. No subscriptions. Commission applies strictly on confirmed rentals.
      </p>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Fee Structure</h2>
          <div className="calc-row">
            <span>Host Listing Fee</span>
            <strong>Free</strong>
          </div>
          <div className="calc-row">
            <span>Host Marketplace Commission</span>
            <strong>{publicConfig.hostCommissionPct}% of base rent</strong>
          </div>
          <div className="calc-row">
            <span>Renter Service Fee</span>
            <strong>{publicConfig.renterServiceFeePct}% of base rent</strong>
          </div>
          <div className="calc-row" style={{ borderBottom: 'none' }}>
            <span>Cancelled / Declined Requests</span>
            <strong>0% (No fee)</strong>
          </div>
          <p className="text-small text-muted" style={{ marginTop: 14 }}>
            {publicConfig.taxNote}
          </p>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calculator size={20} color="var(--brand-primary)" />
            Interactive Commission &amp; Payout Estimator
          </h2>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="est-rent">
                Monthly Rent ({publicConfig.currencySymbol})
              </label>
              <input
                id="est-rent"
                type="number"
                min={500}
                step={500}
                className="input"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Math.max(0, Number(e.target.value)))}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="est-months">
                Duration (Months)
              </label>
              <input
                id="est-months"
                type="number"
                min={1}
                max={36}
                className="input"
                value={months}
                onChange={(e) => setMonths(Math.max(1, parseInt(e.target.value || '1', 10)))}
              />
            </div>
          </div>

          <div
            style={{
              background: 'var(--surface-muted)',
              padding: 14,
              borderRadius: 8,
              border: '1px solid var(--border)'
            }}
          >
            <div className="calc-row tabular">
              <span>Base Rental Subtotal</span>
              <span>{formatCurrency(subtotal, publicConfig.currencySymbol)}</span>
            </div>
            <div className="calc-row tabular">
              <span>Renter Service Fee ({publicConfig.renterServiceFeePct}%)</span>
              <span>+{formatCurrency(renterFee, publicConfig.currencySymbol)}</span>
            </div>
            <div className="calc-row tabular">
              <strong>Total Renter Payable (excl. deposit)</strong>
              <strong>{formatCurrency(renterTotal, publicConfig.currencySymbol)}</strong>
            </div>
            <div className="calc-row tabular" style={{ marginTop: 8 }}>
              <span>Host Commission ({publicConfig.hostCommissionPct}%)</span>
              <span>-{formatCurrency(hostComm, publicConfig.currencySymbol)}</span>
            </div>
            <div className="calc-row total tabular" style={{ color: 'var(--brand-accent)' }}>
              <span>Host Net Payout</span>
              <span>{formatCurrency(hostNet, publicConfig.currencySymbol)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ListSpacePage: React.FC = () => {
  const { user, isHost, publicConfig } = useAuth();

  return (
    <div className="container page-section">
      <div className="card" style={{ padding: 32, background: 'var(--brand-primary-soft)', borderColor: '#bfdbfe' }}>
        <span className="badge badge-info" style={{ marginBottom: 12 }}>
          <Building2 size={14} /> For Property Owners &amp; Commercial Landlords
        </span>
        <h1 style={{ margin: '0 0 12px', fontSize: '2rem' }}>
          Monetise Your Unused Godown, Garage, Shop Storage, or Warehouse
        </h1>
        <p className="text-muted" style={{ maxWidth: 680 }}>
          Stop leaving commercial bays, back-rooms, and lockable garages idle. List on{' '}
          {publicConfig.appName} at zero upfront cost and earn predictable temporary or recurring
          rental income with only {publicConfig.hostCommissionPct}% platform commission on confirmed
          bookings.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 20 }}>
          {user && isHost ? (
            <Link to="/dashboard?tab=spaces" className="btn btn-primary btn-lg">
              Go to My Spaces &amp; Create Listing
            </Link>
          ) : (
            <Link to="/register?role=HOST" className="btn btn-primary btn-lg">
              Register as Space Host
            </Link>
          )}
          <Link to="/pricing" className="btn btn-outline btn-lg">
            Estimate Net Earnings
          </Link>
        </div>
      </div>

      <div className="grid-3" style={{ marginTop: 28 }}>
        <div className="card">
          <CheckCircle2 size={22} color="var(--brand-primary)" />
          <h3 style={{ margin: '10px 0 6px' }}>You Control Access &amp; Rules</h3>
          <p className="text-muted text-small" style={{ margin: 0 }}>
            Set minimum stay duration, access hours, security deposit, and maintenance blackout
            windows.
          </p>
        </div>
        <div className="card">
          <ShieldCheck size={22} color="var(--brand-accent)" />
          <h3 style={{ margin: '10px 0 6px' }}>Address Privacy Until Approval</h3>
          <p className="text-muted text-small" style={{ margin: 0 }}>
            Public visitors only see your locality and city. Full street address is shared only
            after you approve a booking.
          </p>
        </div>
        <div className="card">
          <Building2 size={22} color="var(--brand-primary)" />
          <h3 style={{ margin: '10px 0 6px' }}>AI-Assisted Listing Copy</h3>
          <p className="text-muted text-small" style={{ margin: 0 }}>
            Use our built-in listing enhancer in the host portal to turn brief notes into clear
            property descriptions.
          </p>
        </div>
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  const { publicConfig } = useAuth();
  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 820, margin: '0 auto' }}>
        <h1 style={{ marginTop: 0 }}>About {publicConfig.appName}</h1>
        <p className="text-muted">
          {publicConfig.appName} is a commission-based storage and commercial space marketplace
          built to unlock underutilised urban and industrial capacity.
        </p>
        <p className="text-muted">
          Across cities and industrial corridors, thousands of godowns, shop upper floors, lockable
          garages, and vacant commercial units sit empty while small businesses, e-commerce sellers,
          and households struggle with rigid long-term warehouse leases.
        </p>
        <p className="text-muted" style={{ marginBottom: 0 }}>
          Our platform automates discovery, deterministic fee calculations, Google Calendar
          inspections, payment verification trails, and recurring renewal reminders—keeping
          operating overheads low and transparency high for both renters and property owners.
        </p>
      </div>
    </div>
  );
};

export const SupportPage: React.FC = () => {
  const { user } = useAuth();
  const [name, setName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState<TicketCategory>('GENERAL');
  const [bookingId, setBookingId] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ticketCreated, setTicketCreated] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.public.submitSupportTicket({
        name: user ? undefined : name,
        email: user ? undefined : email,
        category,
        bookingId: bookingId.trim() || undefined,
        subject,
        message
      });
      setTicketCreated(res.ticketId);
      setSubject('');
      setMessage('');
      setBookingId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support ticket.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div>
          <h1 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HelpCircle size={26} color="var(--brand-primary)" /> FAQs &amp; Support
          </h1>
          <p className="section-subtitle" style={{ marginBottom: 20 }}>
            Find answers quickly or log a support ticket directly with our operations team.
          </p>

          <div style={{ display: 'grid', gap: 12 }}>
            <div className="card">
              <strong>How long does host approval take?</strong>
              <p className="text-small text-muted" style={{ margin: '6px 0 0' }}>
                Hosts have 48 hours to approve or decline. Unanswered requests expire automatically
                so you are never left waiting indefinitely.
              </p>
            </div>
            <div className="card">
              <strong>How are payments verified?</strong>
              <p className="text-small text-muted" style={{ margin: '6px 0 0' }}>
                After host approval, upload your bank/UPI payment reference and proof. An Admin
                verifies the transaction before moving the booking to Confirmed Active.
              </p>
            </div>
            <div className="card">
              <strong>How do referrals work?</strong>
              <p className="text-small text-muted" style={{ margin: '6px 0 0' }}>
                Share your referral link from your dashboard. When a referred user completes their
                first rental, the referral automatically qualifies for admin reward approval.
              </p>
            </div>
          </div>
        </div>

        <form className="card" onSubmit={handleSubmit}>
          <h2 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <LifeBuoy size={20} color="var(--brand-accent)" /> Submit Support Ticket
          </h2>

          {ticketCreated && (
            <div className="alert alert-success">
              Ticket <strong>{ticketCreated}</strong> logged successfully. Track updates in your
              dashboard or via email.
            </div>
          )}
          {error && <div className="alert alert-error">{error}</div>}

          {!user && (
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-name">
                  Your Name
                </label>
                <input
                  id="sup-name"
                  className="input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-email">
                  Email Address
                </label>
                <input
                  id="sup-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="sup-cat">
                Category
              </label>
              <select
                id="sup-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
              >
                <option value="GENERAL">General Inquiry</option>
                <option value="BOOKING">Booking / Dates</option>
                <option value="PAYMENT">Payment / Payout</option>
                <option value="VERIFICATION">KYC / Listing Verification</option>
                <option value="DISPUTE">Dispute</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sup-bkg">
                Booking ID (Optional)
              </label>
              <input
                id="sup-bkg"
                className="input"
                placeholder="e.g. BKG_..."
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sup-sub">
              Subject
            </label>
            <input
              id="sup-sub"
              className="input"
              required
              minLength={4}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sup-msg">
              Details
            </label>
            <textarea
              id="sup-msg"
              className="textarea"
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Submitting Ticket...' : 'Submit Ticket'}
          </button>
        </form>
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => {
  const { publicConfig } = useAuth();
  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 840, margin: '0 auto' }}>
        <h1 style={{ marginTop: 0 }}>Terms &amp; Conditions</h1>
        <p className="text-muted text-small">
          Applies to all Renters, Space Hosts, and Visitors of {publicConfig.appName}.
        </p>
        <h3>1. Marketplace Role</h3>
        <p className="text-muted">
          {publicConfig.appName} operates as a technology marketplace coordinating space discovery,
          availability, deterministic fee calculation, and booking verification between independent
          property owners and renters.
        </p>
        <h3>2. Prohibited Storage Goods</h3>
        <p className="text-muted">
          Renters must not store illegal, hazardous, explosive, perishable, or stolen goods. Hosts
          must maintain lawful ownership or sub-leasing rights for listed premises.
        </p>
        <h3>3. Commission &amp; Cancellations</h3>
        <p className="text-muted">
          Platform commission ({publicConfig.hostCommissionPct}% host /{' '}
          {publicConfig.renterServiceFeePct}% renter service fee) is calculated transparently at
          booking creation and recognised on verified rental settlements.
        </p>
      </div>
    </div>
  );
};

export const PrivacyPage: React.FC = () => {
  const { publicConfig } = useAuth();
  return (
    <div className="container page-section">
      <div className="card" style={{ maxWidth: 840, margin: '0 auto' }}>
        <h1 style={{ marginTop: 0 }}>Privacy Policy</h1>
        <h3>1. Data Collected</h3>
        <p className="text-muted">
          We collect account details (name, email, phone), optional KYC and ownership documents,
          booking histories, and payment references strictly to operate {publicConfig.appName}.
        </p>
        <h3>2. Access Isolation &amp; Storage</h3>
        <p className="text-muted">
          Exact street addresses and contact phone numbers remain hidden from public visitors until
          a booking is approved. KYC, ownership proofs, and payment receipts are stored privately in
          restricted Google Drive storage accessible only to the uploader and authorised Admins.
        </p>
        <h3>3. Contact</h3>
        <p className="text-muted" style={{ marginBottom: 0 }}>
          For data inquiries or deletion requests, submit a Support Ticket or email{' '}
          {publicConfig.supportEmail || 'our support team'}.
        </p>
      </div>
    </div>
  );
};
