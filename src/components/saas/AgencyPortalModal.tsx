import React, { useState } from 'react';
import { 
  X, Layers, TrendingUp, Users, DollarSign, 
  FileText, MessageSquare, CheckCircle, Clock 
} from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { formatPrice } from '../../utils/currency';

interface AgencyPortalModalProps {
  tenant: TenantConfig;
  onClose: () => void;
}

export const AgencyPortalModal: React.FC<AgencyPortalModalProps> = ({
  tenant,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'pipeline' | 'analytics' | 'settings'>('pipeline');

  const demoLeads = [
    {
      id: 'LD-1092',
      customer: 'Dr. Sameer Kapoor',
      destination: 'Thailand (Bangkok & Phuket)',
      dates: '15 Nov - 21 Nov 2026',
      pax: '2 Adults, 1 Child',
      budget: 84999,
      stage: 'new',
      agent: 'Aishwarya S.',
      source: 'Website Widget'
    },
    {
      id: 'LD-1088',
      customer: 'Pooja Hegde',
      destination: 'Kashmir Luxury Houseboat & Gulmarg',
      dates: '20 Nov - 25 Nov 2026',
      pax: '4 Adults',
      budget: 110000,
      stage: 'contacted',
      agent: 'Aishwarya S.',
      source: 'WhatsApp Inbound'
    },
    {
      id: 'LD-1076',
      customer: 'Vikramaditya Rao',
      destination: 'Vietnam & Halong Cruise',
      dates: '05 Dec - 13 Dec 2026',
      pax: '2 Adults',
      budget: 115000,
      stage: 'quoted',
      agent: 'Aishwarya S.',
      source: 'Trip Estimator'
    },
    {
      id: 'LD-1054',
      customer: 'Meenakshi Sundaram',
      destination: 'Dubai Burj & Desert Safari',
      dates: '10 Dec - 15 Dec 2026',
      pax: '3 Adults',
      budget: 142000,
      stage: 'won',
      agent: 'Aishwarya S.',
      source: 'Referral'
    }
  ];

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-dialog" style={{ maxWidth: '1080px' }}>
        <button
          type="button"
          onClick={onClose}
          className="modal-close-btn"
          aria-label="Close Agency Portal"
        >
          <X size={20} />
        </button>

        {/* Modal Header */}
        <div style={{
          padding: '24px 28px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(7, 15, 27, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <span className="badge badge-accent">
                <Layers size={11} style={{ marginRight: '4px' }} />
                Agency Workspace
              </span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Tenant Domain: <strong>{tenant.subdomain}.tripgalileo.com</strong>
              </span>
            </div>
            <h2 style={{ fontSize: '1.6rem', color: '#FFFFFF' }}>
              {tenant.agencyName} CRM & Operations Portal
            </h2>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('pipeline')}
              style={{
                padding: '8px 16px',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 600,
                fontSize: '0.85rem',
                background: activeTab === 'pipeline' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                color: activeTab === 'pipeline' ? '#070F1B' : '#FFFFFF',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Lead Pipeline
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              style={{
                padding: '8px 16px',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 600,
                fontSize: '0.85rem',
                background: activeTab === 'analytics' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                color: activeTab === 'analytics' ? '#070F1B' : '#FFFFFF',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Revenue Analytics
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              style={{
                padding: '8px 16px',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 600,
                fontSize: '0.85rem',
                background: activeTab === 'settings' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                color: activeTab === 'settings' ? '#070F1B' : '#FFFFFF',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Branding & White-Label
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '28px', maxHeight: '65vh', overflowY: 'auto' }}>
          
          {/* Quick Stats Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '28px'
          }}>
            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '6px' }}>
                <span>Active Pipeline Value</span>
                <DollarSign size={16} style={{ color: 'var(--accent)' }} />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--accent)' }}>
                {formatPrice(1420000, 'INR')}
              </div>
              <span style={{ fontSize: '0.72rem', color: '#34D399' }}>+18.4% from last month</span>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '6px' }}>
                <span>Inquiries This Month</span>
                <Users size={16} style={{ color: '#38BDF8' }} />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#FFFFFF' }}>
                84 Leads
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>28% from WhatsApp CTA</span>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '6px' }}>
                <span>Confirmed Bookings</span>
                <CheckCircle size={16} style={{ color: '#34D399' }} />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#34D399' }}>
                23 Trips
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Avg. Margin: ₹12,400 / trip</span>
            </div>

            <div style={{
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-glass)',
              borderRadius: 'var(--radius-md)',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '6px' }}>
                <span>Lead Conversion Rate</span>
                <TrendingUp size={16} style={{ color: '#F472B6' }} />
              </div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#FFFFFF' }}>
                27.3%
              </div>
              <span style={{ fontSize: '0.72rem', color: '#34D399' }}>Industry Benchmark: 18%</span>
            </div>
          </div>

          {/* TAB 1: Kanban Pipeline */}
          {activeTab === 'pipeline' && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h4 style={{ fontSize: '1.1rem', color: '#FFFFFF' }}>
                  Live Inquiry & Quotation Kanban Board
                </h4>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Drag-and-drop workflow with automated WhatsApp follow-ups
                </span>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '14px'
              }}>
                {['new', 'contacted', 'quoted', 'won'].map((stageKey) => {
                  const stageLabels: Record<string, { label: string; color: string }> = {
                    new: { label: '🔥 New Inquiries', color: 'var(--accent)' },
                    contacted: { label: '📞 In Discussion', color: '#38BDF8' },
                    quoted: { label: '📄 Quotation Sent', color: '#F59E0B' },
                    won: { label: '🎉 Booking Won', color: '#34D399' }
                  };
                  const stageInfo = stageLabels[stageKey];
                  const stageLeads = demoLeads.filter((l) => l.stage === stageKey);

                  return (
                    <div
                      key={stageKey}
                      style={{
                        background: 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid var(--border-glass)',
                        borderRadius: 'var(--radius-md)',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        minHeight: '260px'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingBottom: '8px',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.06)'
                      }}>
                        <strong style={{ fontSize: '0.85rem', color: stageInfo.color }}>
                          {stageInfo.label}
                        </strong>
                        <span className="badge badge-accent" style={{ fontSize: '0.7rem' }}>
                          {stageLeads.length}
                        </span>
                      </div>

                      {stageLeads.map((lead) => (
                        <div
                          key={lead.id}
                          style={{
                            background: 'rgba(255, 255, 255, 0.05)',
                            border: '1px solid var(--border-glass)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                            <span style={{ color: 'var(--text-muted)' }}>{lead.id}</span>
                            <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                              {formatPrice(lead.budget, 'INR')}
                            </span>
                          </div>

                          <div style={{ fontWeight: 700, color: '#FFFFFF', fontSize: '0.9rem' }}>
                            {lead.customer}
                          </div>

                          <div style={{ fontSize: '0.78rem', color: 'var(--text-sub)' }}>
                            {lead.destination}
                          </div>

                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={11} />
                            <span>{lead.dates} • {lead.pax}</span>
                          </div>

                          <div style={{
                            display: 'flex',
                            gap: '6px',
                            marginTop: '8px',
                            paddingTop: '8px',
                            borderTop: '1px solid rgba(255, 255, 255, 0.06)'
                          }}>
                            <button
                              type="button"
                              style={{
                                flex: 1,
                                padding: '4px 8px',
                                background: 'rgba(37, 211, 102, 0.15)',
                                color: '#34D399',
                                border: '1px solid rgba(37, 211, 102, 0.3)',
                                borderRadius: '4px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                cursor: 'pointer'
                              }}
                            >
                              <MessageSquare size={11} /> WhatsApp
                            </button>
                            <button
                              type="button"
                              style={{
                                flex: 1,
                                padding: '4px 8px',
                                background: 'rgba(255, 255, 255, 0.08)',
                                color: '#FFFFFF',
                                border: '1px solid var(--border-glass)',
                                borderRadius: '4px',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                                cursor: 'pointer'
                              }}
                            >
                              <FileText size={11} /> PDF Quote
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Revenue Analytics */}
          {activeTab === 'analytics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '24px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <h4 style={{ fontSize: '1.05rem', color: '#FFFFFF', marginBottom: '14px' }}>
                  Top Performing Holiday Destinations
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {[
                    { dest: 'Thailand (Bangkok & Phuket)', share: '38%', bookings: 32, revenue: '₹14,50,000' },
                    { dest: 'Kashmir Valley & Gulmarg', share: '26%', bookings: 24, revenue: '₹9,80,000' },
                    { dest: 'Dubai & Desert Safari', share: '20%', bookings: 16, revenue: '₹8,20,000' },
                    { dest: 'Vietnam Discovery', share: '16%', bookings: 12, revenue: '₹7,10,000' }
                  ].map((row, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'rgba(255, 255, 255, 0.02)', borderRadius: 'var(--radius-sm)' }}>
                      <div>
                        <strong style={{ color: '#FFFFFF', fontSize: '0.9rem' }}>{row.dest}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{row.bookings} Confirmed Bookings</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: '0.95rem' }}>{row.revenue}</span>
                        <div style={{ fontSize: '0.72rem', color: '#34D399' }}>{row.share} Volume</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: White-Label Settings */}
          {activeTab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '24px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
                <h4 style={{ fontSize: '1.05rem', color: '#FFFFFF', marginBottom: '16px' }}>
                  Agency White-Label & Domain Configuration
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label className="form-label">Agency Brand Name</label>
                    <input type="text" readOnly value={tenant.agencyName} className="form-control" />
                  </div>
                  <div>
                    <label className="form-label">Subdomain Slug</label>
                    <input type="text" readOnly value={`${tenant.subdomain}.tripgalileo.com`} className="form-control" />
                  </div>
                  <div>
                    <label className="form-label">Official WhatsApp Helpline</label>
                    <input type="text" readOnly value={tenant.whatsappNumber} className="form-control" />
                  </div>
                  <div>
                    <label className="form-label">Primary Brand Color</label>
                    <input type="text" readOnly value={tenant.brandColors.accent} className="form-control" />
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(7, 15, 27, 0.95)',
          padding: '16px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            TripGalileo SaaS v2.0 • Agency Workspace Demo Mode
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary btn-sm"
          >
            <span>Return to Live Storefront</span>
          </button>
        </div>

      </div>
    </div>
  );
};
