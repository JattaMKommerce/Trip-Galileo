import React, { useEffect, useState } from 'react';
import { X, Plus, Package, Briefcase, LogOut, Landmark, FileCheck2, Edit3, Eye, EyeOff } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { formatPrice } from '../../utils/currency';
import { partnerApi, PartnerAgency, PartnerPackage, PartnerBooking, PartnerStats } from '../../services/crm';

interface AgencyPortalModalProps {
  tenant: TenantConfig;
  onClose: () => void;
  /** open on the create-account form instead of sign-in */
  initialMode?: 'login' | 'signup';
}

const TOKEN_KEY = 'tg_partner_token';
const BOOKING_STAGES = ['open', 'contacted', 'quoted', 'confirmed', 'completed', 'cancelled'] as const;

export const AgencyPortalModal: React.FC<AgencyPortalModalProps> = ({ tenant, onClose, initialMode }) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(initialMode || 'login');
  const [token, setToken] = useState<string>(() => (typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) || '' : ''));
  const [agency, setAgency] = useState<PartnerAgency | null>(null);
  const [packages, setPackages] = useState<PartnerPackage[]>([]);
  const [bookings, setBookings] = useState<PartnerBooking[]>([]);
  const [stats, setStats] = useState<PartnerStats | null>(null);
  const [partnerTab, setPartnerTab] = useState<'overview' | 'packages' | 'bookings' | 'payouts' | 'profile'>('overview');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const [authForm, setAuthForm] = useState({
    agency_name: '',
    owner_name: '',
    email: '',
    mobile: '',
    city: '',
    gst_number: '',
    password: ''
  });

  const [pkgForm, setPkgForm] = useState({
    title: '',
    destination: '',
    nights: 4,
    price: 24999,
    region: 'domestic' as 'domestic' | 'international',
    banner_image: '',
    description: ''
  });

  const [editingPkg, setEditingPkg] = useState<PartnerPackage | null>(null);

  const [profileForm, setProfileForm] = useState({
    owner_name: '',
    city: '',
    support_phone: '',
    bio: '',
    gst_number: '',
    pan_number: '',
    bank_account_name: '',
    bank_account_number: '',
    bank_ifsc: '',
    upi_id: '',
    accept_terms: false
  });

  const syncProfileForm = (ag: PartnerAgency) => {
    setProfileForm({
      owner_name: ag.owner_name || '',
      city: ag.city || '',
      support_phone: ag.support_phone || '',
      bio: ag.bio || '',
      gst_number: ag.gst_number || '',
      pan_number: ag.pan_number || '',
      bank_account_name: ag.bank_account_name || '',
      bank_account_number: ag.bank_account_number || '',
      bank_ifsc: ag.bank_ifsc || '',
      upi_id: ag.upi_id || '',
      accept_terms: Boolean(ag.terms_accepted_at)
    });
  };

  const loadDashboard = async (tok: string) => {
    if (!tok) return;
    setBusy(true);
    try {
      const res = await partnerApi.dashboard(tok);
      setAgency(res.agency);
      syncProfileForm(res.agency);
      setPackages(res.packages || []);
      setBookings(res.bookings || []);
      setStats(res.stats || null);
    } catch (e) {
      setToken('');
      if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY);
      setMsg({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (token) loadDashboard(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res =
        authMode === 'signup'
          ? await partnerApi.signup(authForm)
          : await partnerApi.login(authForm.email, authForm.password);
      if (typeof window !== 'undefined') window.localStorage.setItem(TOKEN_KEY, res.token);
      setToken(res.token);
      setAgency(res.agency);
      syncProfileForm(res.agency);
      setMsg({ kind: 'success', text: res.message || 'Welcome to TripGalileo Partner Portal!' });
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handlePublishPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await partnerApi.createPackage(token, pkgForm);
      setMsg({ kind: 'success', text: res.message || 'Package published!' });
      setPkgForm({ title: '', destination: '', nights: 4, price: 24999, region: 'domestic', banner_image: '', description: '' });
      await loadDashboard(token);
      setPartnerTab('packages');
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !editingPkg) return;
    setBusy(true);
    setMsg(null);
    try {
      await partnerApi.updatePackage(token, {
        package_id: editingPkg.id,
        title: editingPkg.title,
        nights: Number(editingPkg.nights),
        price: Number(editingPkg.total_amount),
        description: editingPkg.description || '',
        banner_image: editingPkg.banner_image || ''
      });
      setEditingPkg(null);
      setMsg({ kind: 'success', text: 'Package updated.' });
      await loadDashboard(token);
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePackage = async (p: PartnerPackage) => {
    if (!token) return;
    setBusy(true);
    setMsg(null);
    try {
      const nextShow = !(Number(p.website_show ?? 1) === 1);
      const res = await partnerApi.togglePackage(token, p.id, nextShow);
      setMsg({ kind: 'success', text: res.message });
      await loadDashboard(token);
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleBookingStage = async (bookingId: number, status: string, amount?: number) => {
    if (!token) return;
    setBusy(true);
    setMsg(null);
    try {
      await partnerApi.updateBooking(token, { booking_id: bookingId, status, ...(amount !== undefined ? { amount } : {}) });
      await loadDashboard(token);
      setMsg({ kind: 'success', text: 'Booking updated.' });
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!profileForm.accept_terms) {
      setMsg({ kind: 'error', text: 'Please accept the Partner Seller Terms & Conditions to save KYC & Payout details.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await partnerApi.updateProfile(token, profileForm);
      setAgency(res.agency);
      syncProfileForm(res.agency);
      setMsg({ kind: 'success', text: res.message || 'Profile & KYC updated.' });
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const logoutPartner = () => {
    if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setAgency(null);
    setPackages([]);
    setBookings([]);
    setStats(null);
  };

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-dialog" style={{ maxWidth: '1080px', overflow: 'hidden' }}>
        <button type="button" onClick={onClose} className="modal-close-btn" aria-label="Close Partner Portal">
          <X size={20} />
        </button>

        {/* Header */}
        <div style={{ padding: '18px 24px', background: '#27243B', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#887ECA', marginBottom: 4 }}>
              {tenant.agencyName} Marketplace SaaS
            </div>
            <h2 style={{ margin: 0, fontSize: '1.3rem', color: '#FFFFFF' }}>
              Partner Agency Seller Central
            </h2>
          </div>

        </div>

        <div style={{ padding: '22px 24px', maxHeight: '78vh', overflowY: 'auto', background: '#FFFFFF' }}>
          {msg && (
            <div className={msg.kind === 'error' ? 'form-error' : 'form-success'} style={{ marginBottom: 14 }}>
              {msg.text}
            </div>
          )}

          {(
            !token || !agency ? (
              <div style={{ maxWidth: 540, margin: '0 auto' }}>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <button type="button" className={`btn btn-sm ${authMode === 'login' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAuthMode('login')}>
                    Partner Sign In
                  </button>
                  <button type="button" className={`btn btn-sm ${authMode === 'signup' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setAuthMode('signup')}>
                    Register Travel Agency
                  </button>
                </div>

                <form onSubmit={handleAuth}>
                  {authMode === 'signup' && (
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label">Agency / Company Name *</label>
                        <input className="form-control" required value={authForm.agency_name} onChange={(e) => setAuthForm({ ...authForm, agency_name: e.target.value })} placeholder="e.g. Himalayan Trails Pvt Ltd" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Owner / Contact Name *</label>
                        <input className="form-control" required value={authForm.owner_name} onChange={(e) => setAuthForm({ ...authForm, owner_name: e.target.value })} placeholder="Your full name" />
                      </div>
                    </div>
                  )}

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Business Email *</label>
                      <input type="email" className="form-control" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="agency@example.com" />
                    </div>
                    {authMode === 'signup' ? (
                      <div className="form-group">
                        <label className="form-label">Mobile / WhatsApp *</label>
                        <input type="tel" className="form-control" required value={authForm.mobile} onChange={(e) => setAuthForm({ ...authForm, mobile: e.target.value })} placeholder="9876543210" />
                      </div>
                    ) : (
                      <div className="form-group">
                        <label className="form-label">Password *</label>
                        <input type="password" className="form-control" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="••••••••" />
                      </div>
                    )}
                  </div>

                  {authMode === 'signup' && (
                    <>
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label">City</label>
                          <input className="form-control" value={authForm.city} onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })} placeholder="e.g. Bangalore" />
                        </div>
                        <div className="form-group">
                          <label className="form-label">GST Number (Optional)</label>
                          <input className="form-control" value={authForm.gst_number} onChange={(e) => setAuthForm({ ...authForm, gst_number: e.target.value })} placeholder="29ABCDE1234F1Z5" />
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Password (min 6 chars) *</label>
                        <input type="password" className="form-control" required minLength={6} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder="Create a password" />
                      </div>
                    </>
                  )}

                  <button type="submit" className="btn btn-primary" disabled={busy} style={{ width: '100%' }}>
                    {busy ? 'Please wait…' : authMode === 'signup' ? 'Create Partner Account' : 'Sign In to Seller Central'}
                  </button>
                </form>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #E4E2F0' }}>
                  <div>
                    <strong style={{ fontSize: '1.08rem', color: '#27243B' }}>{agency.agency_name}</strong>
                    <div style={{ fontSize: '0.8rem', color: '#6F6C83' }}>
                      Account: <b style={{ color: agency.status === 'approved' ? '#15803D' : '#504A84', textTransform: 'capitalize' }}>{agency.status}</b> · KYC: <b style={{ textTransform: 'capitalize' }}>{agency.kyc_status || 'unverified'}</b> · Platform Fee: <b>{agency.commission_percent}%</b>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button type="button" className={`btn btn-sm ${partnerTab === 'overview' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPartnerTab('overview')}>
                      <Plus size={14} /> Post Package
                    </button>
                    <button type="button" className={`btn btn-sm ${partnerTab === 'packages' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPartnerTab('packages')}>
                      <Package size={14} /> Packages ({packages.length})
                    </button>
                    <button type="button" className={`btn btn-sm ${partnerTab === 'bookings' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPartnerTab('bookings')}>
                      <Briefcase size={14} /> Bookings ({bookings.length})
                    </button>
                    <button type="button" className={`btn btn-sm ${partnerTab === 'payouts' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPartnerTab('payouts')}>
                      <Landmark size={14} /> Payouts &amp; Bank
                    </button>
                    <button type="button" className={`btn btn-sm ${partnerTab === 'profile' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPartnerTab('profile')}>
                      <FileCheck2 size={14} /> Profile &amp; KYC
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={logoutPartner}>
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </div>

                {stats && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 18 }}>
                    <div style={{ padding: 12, borderRadius: 10, background: '#F9F8FC', border: '1px solid #E4E2F0' }}>
                      <div style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 600 }}>Published Packages</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#27243B' }}>{stats.total_packages}</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#F9F8FC', border: '1px solid #E4E2F0' }}>
                      <div style={{ fontSize: '0.74rem', color: '#6F6C83', fontWeight: 600 }}>Total Bookings</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#27243B' }}>{stats.total_bookings}</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#F2F1F9', border: '1px solid #F0D384' }}>
                      <div style={{ fontSize: '0.74rem', color: '#3E3A66', fontWeight: 600 }}>Platform Fee ({agency.commission_percent}%)</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#494479' }}>{formatPrice(stats.platform_fee_total)}</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                      <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: 600 }}>Net Earnings</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#15803D' }}>{formatPrice(stats.net_earnings)}</div>
                    </div>
                    <div style={{ padding: 12, borderRadius: 10, background: '#F5F4FA', border: '1px solid #EBE8F7' }}>
                      <div style={{ fontSize: '0.74rem', color: '#504A83', fontWeight: 600 }}>Pending Payout</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#5D5699' }}>{formatPrice(stats.pending_payout ?? stats.net_earnings)}</div>
                    </div>
                  </div>
                )}

                {partnerTab === 'overview' && (
                  <form onSubmit={handlePublishPackage} style={{ background: '#F9F8FC', padding: 18, borderRadius: 12, border: '1px solid #E4E2F0' }}>
                    <h4 style={{ margin: '0 0 12px', color: '#27243B' }}>Publish a New Holiday Package</h4>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label">Package Title *</label>
                        <input className="form-control" required value={pkgForm.title} onChange={(e) => setPkgForm({ ...pkgForm, title: e.target.value })} placeholder="e.g. Magical Kashmir 5D/4N" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Destination(s) *</label>
                        <input className="form-control" required value={pkgForm.destination} onChange={(e) => setPkgForm({ ...pkgForm, destination: e.target.value })} placeholder="e.g. Srinagar, Gulmarg" />
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label">Nights *</label>
                        <input type="number" min={1} max={30} className="form-control" required value={pkgForm.nights} onChange={(e) => setPkgForm({ ...pkgForm, nights: Number(e.target.value) })} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Price per Person (INR) *</label>
                        <input type="number" min={500} className="form-control" required value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Region</label>
                        <select className="form-control" value={pkgForm.region} onChange={(e) => setPkgForm({ ...pkgForm, region: e.target.value as 'domestic' | 'international' })}>
                          <option value="domestic">Domestic (India)</option>
                          <option value="international">International</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Cover Image URL (Optional)</label>
                      <input className="form-control" value={pkgForm.banner_image} onChange={(e) => setPkgForm({ ...pkgForm, banner_image: e.target.value })} placeholder="https://..." />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Package Overview &amp; Inclusions</label>
                      <textarea className="form-control" rows={2} value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} placeholder="Highlights, hotels, transfers, sightseeing..." />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      {busy ? 'Publishing…' : 'Publish Package Live'}
                    </button>
                  </form>
                )}

                {partnerTab === 'packages' && (
                  <div>
                    {editingPkg && (
                      <form onSubmit={handleSaveEditPackage} style={{ background: '#F0FDF4', padding: 14, borderRadius: 10, border: '1px solid #BBF7D0', marginBottom: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <strong>Edit Package</strong>
                          <button type="button" className="link-btn" onClick={() => setEditingPkg(null)}>Cancel</button>
                        </div>
                        <div className="form-grid-2">
                          <div className="form-group">
                            <label className="form-label">Title</label>
                            <input className="form-control" required value={editingPkg.title} onChange={(e) => setEditingPkg({ ...editingPkg, title: e.target.value })} />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Price (INR)</label>
                            <input type="number" className="form-control" required value={editingPkg.total_amount} onChange={(e) => setEditingPkg({ ...editingPkg, total_amount: Number(e.target.value) })} />
                          </div>
                        </div>
                        <div className="form-grid-2">
                          <div className="form-group">
                            <label className="form-label">Nights</label>
                            <input type="number" min={1} className="form-control" required value={editingPkg.nights} onChange={(e) => setEditingPkg({ ...editingPkg, nights: Number(e.target.value) })} />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Cover Image URL</label>
                            <input className="form-control" value={editingPkg.banner_image || ''} onChange={(e) => setEditingPkg({ ...editingPkg, banner_image: e.target.value })} />
                          </div>
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Package</button>
                      </form>
                    )}
                    {packages.length === 0 ? (
                      <p style={{ color: '#6F6C83' }}>No packages published yet. Use "Post Package" to list your first trip.</p>
                    ) : (
                      <div style={{ display: 'grid', gap: 10 }}>
                        {packages.map((p) => {
                          const isLive = Number(p.website_show ?? 1) === 1;
                          const review = p.marketplace_status || 'approved';
                          return (
                            <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: 12, border: '1px solid #E4E2F0', borderRadius: 10 }}>
                              <div>
                                <strong>{p.title}</strong>{' '}
                                {review === 'pending' ? (
                                  <span className="status-badge is-pending">Waiting for TripGalileo approval</span>
                                ) : review === 'rejected' ? (
                                  <span className="status-badge is-cancelled">Not approved — edit and resubmit</span>
                                ) : (
                                  <span className={`status-badge ${isLive ? 'is-confirmed' : 'is-pending'}`}>{isLive ? 'Live' : 'Paused'}</span>
                                )}
                                <div style={{ fontSize: '0.82rem', color: '#6F6C83' }}>{p.nights}N / {p.days}D · {p.website_itinerary_type}</div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <strong>{formatPrice(Number(p.total_amount || 0))}</strong>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingPkg(p)}>
                                  <Edit3 size={13} /> Edit
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleTogglePackage(p)}>
                                  {isLive ? <><EyeOff size={13} /> Pause</> : <><Eye size={13} /> Publish</>}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {partnerTab === 'bookings' && (
                  bookings.length === 0 ? (
                    <p style={{ color: '#6F6C83' }}>No customer bookings yet for your packages.</p>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid #E4E2F0', textAlign: 'left', color: '#6F6C83' }}>
                            <th style={{ padding: '8px' }}>Booking / Customer</th>
                            <th style={{ padding: '8px' }}>Route</th>
                            <th style={{ padding: '8px' }}>Stage</th>
                            <th style={{ padding: '8px' }}>Gross</th>
                            <th style={{ padding: '8px' }}>Fee</th>
                            <th style={{ padding: '8px' }}>Net Payout</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bookings.map((b) => (
                            <tr key={b.id} style={{ borderBottom: '1px solid #F2F1F9' }}>
                              <td style={{ padding: '8px' }}>
                                <strong>{b.opportunity_name}</strong>
                                <div style={{ fontSize: '0.75rem', color: '#6F6C83' }}>
                                  {b.opportunity_code || `#${b.id}`} · {b.client_first_name || 'Guest'} {b.client_mobile ? `(${b.client_mobile})` : ''}
                                </div>
                              </td>
                              <td style={{ padding: '8px' }}>{[b.from_destination, b.to_destination || b.destination].filter(Boolean).join(' → ')}</td>
                              <td style={{ padding: '8px' }}>
                                <select className="form-control" style={{ padding: '4px 8px', fontSize: '0.8rem' }} value={b.status || 'open'} onChange={(e) => handleBookingStage(b.id, e.target.value)}>
                                  {BOOKING_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                                </select>
                              </td>
                              <td style={{ padding: '8px' }}>{formatPrice(Number(b.amount || 0))}</td>
                              <td style={{ padding: '8px', color: '#494479' }}>-{formatPrice(Number(b.platform_fee || 0))}</td>
                              <td style={{ padding: '8px', color: '#15803D', fontWeight: 700 }}>
                                {formatPrice(Number(b.agency_payout || 0))}
                                <div style={{ fontSize: '0.72rem', color: b.payout_status === 'settled' ? '#15803D' : '#6F6C83' }}>
                                  {b.payout_status === 'settled' ? `Settled (${b.payout_ref || 'Paid'})` : 'Pending payout'}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}

                {partnerTab === 'payouts' && (
                  <div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                      <div style={{ padding: 14, borderRadius: 10, background: '#F5F4FA', border: '1px solid #EBE8F7' }}>
                        <div style={{ fontSize: '0.8rem', color: '#504A83', fontWeight: 600 }}>Pending Settlement</div>
                        <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#5D5699' }}>{formatPrice(stats?.pending_payout ?? 0)}</div>
                      </div>
                      <div style={{ padding: 14, borderRadius: 10, background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                        <div style={{ fontSize: '0.8rem', color: '#166534', fontWeight: 600 }}>Settled Payouts</div>
                        <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#15803D' }}>{formatPrice(stats?.settled_payout ?? 0)}</div>
                      </div>
                    </div>
                    <form onSubmit={handleSaveProfile} style={{ background: '#F9F8FC', padding: 16, borderRadius: 12, border: '1px solid #E4E2F0' }}>
                      <h4 style={{ margin: '0 0 12px' }}>Payout Bank / UPI Details</h4>
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label">Account Holder Name</label>
                          <input className="form-control" value={profileForm.bank_account_name} onChange={(e) => setProfileForm({ ...profileForm, bank_account_name: e.target.value })} placeholder="Beneficiary name" />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Bank Account Number</label>
                          <input className="form-control" value={profileForm.bank_account_number} onChange={(e) => setProfileForm({ ...profileForm, bank_account_number: e.target.value })} placeholder="Account number" />
                        </div>
                      </div>
                      <div className="form-grid-2">
                        <div className="form-group">
                          <label className="form-label">IFSC Code</label>
                          <input className="form-control" value={profileForm.bank_ifsc} onChange={(e) => setProfileForm({ ...profileForm, bank_ifsc: e.target.value })} placeholder="HDFC0001234" />
                        </div>
                        <div className="form-group">
                          <label className="form-label">UPI ID</label>
                          <input className="form-control" value={profileForm.upi_id} onChange={(e) => setProfileForm({ ...profileForm, upi_id: e.target.value })} placeholder="agency@okhdfcbank" />
                        </div>
                      </div>
                      <label className="check-row" style={{ marginBottom: 12 }}>
                        <input type="checkbox" checked={profileForm.accept_terms} onChange={(e) => setProfileForm({ ...profileForm, accept_terms: e.target.checked })} />
                        <span>I agree to the TripGalileo Partner Seller Terms, Cancellation &amp; {agency.commission_percent}% Platform Fee policy.</span>
                      </label>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Bank &amp; Payout Details</button>
                    </form>
                  </div>
                )}

                {partnerTab === 'profile' && (
                  <form onSubmit={handleSaveProfile} style={{ background: '#F9F8FC', padding: 16, borderRadius: 12, border: '1px solid #E4E2F0' }}>
                    <h4 style={{ margin: '0 0 12px' }}>Agency Profile &amp; KYC Verification</h4>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label">Owner / Contact Name</label>
                        <input className="form-control" value={profileForm.owner_name} onChange={(e) => setProfileForm({ ...profileForm, owner_name: e.target.value })} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">City</label>
                        <input className="form-control" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} />
                      </div>
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label">Support Phone / WhatsApp</label>
                        <input className="form-control" value={profileForm.support_phone} onChange={(e) => setProfileForm({ ...profileForm, support_phone: e.target.value })} placeholder="+91 98765 43210" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">GST Number</label>
                        <input className="form-control" value={profileForm.gst_number} onChange={(e) => setProfileForm({ ...profileForm, gst_number: e.target.value })} placeholder="29ABCDE1234F1Z5" />
                      </div>
                    </div>
                    <div className="form-grid-2">
                      <div className="form-group">
                        <label className="form-label">PAN Number</label>
                        <input className="form-control" value={profileForm.pan_number} onChange={(e) => setProfileForm({ ...profileForm, pan_number: e.target.value })} placeholder="ABCDE1234F" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Agency Bio</label>
                        <input className="form-control" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} placeholder="Specializing in Kashmir & Ladakh tours" />
                      </div>
                    </div>
                    <label className="check-row" style={{ marginBottom: 12 }}>
                      <input type="checkbox" checked={profileForm.accept_terms} onChange={(e) => setProfileForm({ ...profileForm, accept_terms: e.target.checked })} />
                      <span>I accept the TripGalileo Partner Terms &amp; Conditions ({agency.terms_accepted_at ? `Accepted on ${agency.terms_accepted_at}` : 'Required'}).</span>
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Save Profile &amp; Submit KYC</button>
                  </form>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
