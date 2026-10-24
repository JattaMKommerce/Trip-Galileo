import React, { useState, useMemo, useEffect } from 'react';
import { TenantSwitcherBar } from './components/saas/TenantSwitcherBar';
import { AgencyPortalModal } from './components/saas/AgencyPortalModal';
import { Topbar } from './components/layout/Topbar';
import { Navbar } from './components/layout/Navbar';
import { HeroBanner } from './components/home/HeroBanner';
import { SearchWidget } from './components/home/SearchWidget';
import { InstantTripEstimator } from './components/home/InstantTripEstimator';
import { PackageCard } from './components/packages/PackageCard';
import { PackageDetailModal } from './components/packages/PackageDetailModal';
import { VisaAssistanceModal } from './components/visa/VisaAssistanceModal';
import { LeadEnquiryModal } from './components/forms/LeadEnquiryModal';
import { DestinationShowcase } from './components/home/DestinationShowcase';
import { WhyChooseUs } from './components/home/WhyChooseUs';
import { Testimonials } from './components/home/Testimonials';
import { FaqAccordion } from './components/home/FaqAccordion';
import { Footer } from './components/layout/Footer';
import { FloatingWhatsApp } from './components/common/FloatingWhatsApp';
import { SocialProofToast } from './components/common/SocialProofToast';

import { DEMO_TENANTS } from './data/tenants';
import { DESTINATIONS } from './data/destinations';
import { HOLIDAY_PACKAGES } from './data/packages';
import { HolidayPackage, VisaCountryGuide, GITSlot, TenantConfig } from './types/travel';
import { Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const [currentTenant, setCurrentTenant] = useState<TenantConfig>(DEMO_TENANTS[0]);
  
  // Search & Filters State
  const [activeFilter, setActiveFilter] = useState<'all' | 'domestic' | 'international'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBudget, setSelectedBudget] = useState(100000);
  const [selectedDuration, setSelectedDuration] = useState('all');

  // Modals State
  const [detailModalPackage, setDetailModalPackage] = useState<HolidayPackage | null>(null);
  const [isVisaModalOpen, setIsVisaModalOpen] = useState(false);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [isAgencyPortalOpen, setIsAgencyPortalOpen] = useState(false);
  const [leadModalPackage, setLeadModalPackage] = useState<HolidayPackage | null>(null);
  const [leadModalSlotInfo, setLeadModalSlotInfo] = useState<{ slot: GITSlot; totalAmount: number; summaryText: string } | null>(null);

  // Dynamic Theme Token Injection based on selected Tenant!
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', currentTenant.brandColors.accent);
    root.style.setProperty('--accent-hover', currentTenant.brandColors.accentHover);
    root.style.setProperty('--primary', currentTenant.brandColors.primary);
    root.style.setProperty('--primary-light', currentTenant.brandColors.primaryLight);
  }, [currentTenant]);

  // Filtered Packages Computation
  const filteredPackages = useMemo(() => {
    return HOLIDAY_PACKAGES.filter((pkg) => {
      // Region filter
      if (activeFilter !== 'all' && pkg.region !== activeFilter) {
        return false;
      }

      // Budget filter
      if (pkg.startingPrice > selectedBudget) {
        return false;
      }

      // Duration filter
      if (selectedDuration === 'short' && (pkg.durationDays < 3 || pkg.durationDays > 5)) {
        return false;
      }
      if (selectedDuration === 'medium' && (pkg.durationDays < 6 || pkg.durationDays > 7)) {
        return false;
      }
      if (selectedDuration === 'long' && pkg.durationDays < 8) {
        return false;
      }

      // Search query (checks title, destination, badges, overview)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = pkg.title.toLowerCase().includes(q);
        const matchesDest = pkg.destinationName.toLowerCase().includes(q);
        const matchesOverview = pkg.overview.toLowerCase().includes(q);
        const matchesBadges = pkg.badges?.some((b) => b.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDest && !matchesOverview && !matchesBadges) {
          return false;
        }
      }

      return true;
    });
  }, [activeFilter, selectedBudget, selectedDuration, searchQuery]);

  const handleResetFilters = () => {
    setActiveFilter('all');
    setSearchQuery('');
    setSelectedBudget(100000);
    setSelectedDuration('all');
  };

  const handleSelectDestination = (slug: string) => {
    const matchedDest = DESTINATIONS.find((d) => d.slug === slug);
    if (matchedDest) {
      setSearchQuery(matchedDest.name.split(' ')[0]);
      if (matchedDest.region) {
        setActiveFilter(matchedDest.region);
      }
      const el = document.getElementById('packages-section');
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectMood = (moodQuery: string) => {
    setSearchQuery(moodQuery);
    const el = document.getElementById('packages-section');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenLeadModalForPackage = (
    pkg: HolidayPackage,
    slotInfo?: { slot: GITSlot; totalAmount: number; summaryText: string }
  ) => {
    setDetailModalPackage(null);
    setLeadModalPackage(pkg);
    setLeadModalSlotInfo(slotInfo || null);
    setIsLeadModalOpen(true);
  };

  const handleOpenVisaModalEnquiry = (guide: VisaCountryGuide) => {
    setIsVisaModalOpen(false);
    setLeadModalPackage(null);
    setLeadModalSlotInfo(null);
    setSearchQuery(`${guide.country} Visa`);
    setIsLeadModalOpen(true);
  };

  const handleRequestEstimateQuote = (details: {
    destination: string;
    style: string;
    hotelTier: string;
    travellers: number;
    estimatedTotal: number;
  }) => {
    setLeadModalPackage(null);
    setLeadModalSlotInfo(null);
    setSearchQuery(details.destination.split(' ')[0]);
    setIsLeadModalOpen(true);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 0. SaaS Multi-Tenant Live Switcher Bar */}
      <TenantSwitcherBar
        currentTenant={currentTenant}
        onSelectTenant={(t) => setCurrentTenant(t)}
        onOpenAgencyPortal={() => setIsAgencyPortalOpen(true)}
      />

      {/* 1. Top Contact Bar */}
      <Topbar
        tenant={currentTenant}
        onOpenVisaModal={() => setIsVisaModalOpen(true)}
        onOpenLeadModal={() => {
          setLeadModalPackage(null);
          setLeadModalSlotInfo(null);
          setIsLeadModalOpen(true);
        }}
      />

      {/* 2. Sticky Glass Navbar */}
      <Navbar
        tenant={currentTenant}
        destinations={DESTINATIONS}
        onSelectDestination={handleSelectDestination}
        onOpenVisaModal={() => setIsVisaModalOpen(true)}
        onOpenLeadModal={() => {
          setLeadModalPackage(null);
          setLeadModalSlotInfo(null);
          setIsLeadModalOpen(true);
        }}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
      />

      {/* 3. Hero Section with Split-Screen & Instant Trip Estimator */}
      <HeroBanner
        tenant={currentTenant}
        onExplorePackages={() => {
          const el = document.getElementById('packages-section');
          el?.scrollIntoView({ behavior: 'smooth' });
        }}
        onOpenVisaModal={() => setIsVisaModalOpen(true)}
        onOpenLeadModal={() => {
          setLeadModalPackage(null);
          setLeadModalSlotInfo(null);
          setIsLeadModalOpen(true);
        }}
        onSelectMood={handleSelectMood}
        onRequestEstimateQuote={handleRequestEstimateQuote}
      />

      {/* 4. Interactive Search Filter Widget */}
      <SearchWidget
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        selectedBudget={selectedBudget}
        setSelectedBudget={setSelectedBudget}
        selectedDuration={selectedDuration}
        setSelectedDuration={setSelectedDuration}
        totalResultsCount={filteredPackages.length}
        onResetFilters={handleResetFilters}
      />

      {/* 5. Featured Holiday Packages Grid */}
      <main id="packages-section" className="section-wrapper" style={{ paddingTop: '60px' }}>
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">
              <Sparkles size={14} />
              <span>Handcrafted Itineraries</span>
            </div>
            <h2 className="section-title">
              {activeFilter === 'domestic'
                ? 'Explore Incredible India'
                : activeFilter === 'international'
                ? 'Worldwide Holiday Collections'
                : 'Featured Holiday Experiences'}
            </h2>
            <p className="section-subtitle">
              Detailed day-by-day itineraries, vetted 4-star and 5-star hotels, verified inclusions, and flexible departure slots.
            </p>
          </div>

          {filteredPackages.length > 0 ? (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: '28px'
            }}>
              {filteredPackages.map((pkg) => (
                <PackageCard
                  key={pkg.id}
                  pkg={pkg}
                  tenant={currentTenant}
                  onViewDetails={(selected) => setDetailModalPackage(selected)}
                  onQuickEnquire={(selected) => handleOpenLeadModalForPackage(selected)}
                />
              ))}
            </div>
          ) : (
            /* Empty State */
            <div style={{
              textAlign: 'center',
              padding: '60px 20px',
              background: 'rgba(255, 255, 255, 0.03)',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--border-glass)',
              maxWidth: '600px',
              margin: '0 auto'
            }}>
              <h3 style={{ fontSize: '1.4rem', color: '#FFFFFF', marginBottom: '8px' }}>
                No Matching Packages Found
              </h3>
              <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginBottom: '24px' }}>
                We couldn't find packages matching your exact filters. Try broadening your budget or clearing keywords.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn btn-primary"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </main>

      {/* 6. Destination Showcase Grid */}
      <DestinationShowcase
        destinations={DESTINATIONS}
        onSelectDestination={handleSelectDestination}
      />

      {/* 6.5 Interactive Trip Cost Estimator */}
      <section className="section-wrapper" style={{ background: 'rgba(7, 15, 27, 0.7)' }}>
        <div className="container" style={{ maxWidth: '820px' }}>
          <div className="section-header" style={{ marginBottom: '32px' }}>
            <div className="section-eyebrow">
              <Sparkles size={14} />
              <span>Instant Cost Calibration</span>
            </div>
            <h2 className="section-title">
              Plan Your Journey with Live Rates
            </h2>
            <p className="section-subtitle">
              Calculate an estimated price for your party and get an itemized proposal delivered to WhatsApp in seconds.
            </p>
          </div>
          <InstantTripEstimator
            tenant={currentTenant}
            onRequestQuote={handleRequestEstimateQuote}
          />
        </div>
      </section>

      {/* 7. Value Pillars */}
      <WhyChooseUs tenant={currentTenant} />

      {/* 8. Verified Testimonials */}
      <Testimonials />

      {/* 9. FAQ Accordion */}
      <FaqAccordion />

      {/* 10. Multi-column Footer */}
      <Footer
        tenant={currentTenant}
        destinations={DESTINATIONS}
        onSelectDestination={handleSelectDestination}
        onOpenVisaModal={() => setIsVisaModalOpen(true)}
        onOpenLeadModal={() => {
          setLeadModalPackage(null);
          setLeadModalSlotInfo(null);
          setIsLeadModalOpen(true);
        }}
      />

      {/* 11. Floating WhatsApp Button */}
      <FloatingWhatsApp tenant={currentTenant} />

      {/* 12. Floating Social Proof Toast */}
      <SocialProofToast />

      {/* MODAL 1: Package Detail Modal */}
      {detailModalPackage && (
        <PackageDetailModal
          pkg={detailModalPackage}
          tenant={currentTenant}
          onClose={() => setDetailModalPackage(null)}
          onOpenEnquiry={(pkg, slotInfo) => handleOpenLeadModalForPackage(pkg, slotInfo)}
        />
      )}

      {/* MODAL 2: Visa Assistance Modal (Fixes production 404) */}
      {isVisaModalOpen && (
        <VisaAssistanceModal
          tenant={currentTenant}
          onClose={() => setIsVisaModalOpen(false)}
          onEnquireVisa={handleOpenVisaModalEnquiry}
        />
      )}

      {/* MODAL 3: Lead & Inquiry Form Modal */}
      {isLeadModalOpen && (
        <LeadEnquiryModal
          tenant={currentTenant}
          initialPackage={leadModalPackage}
          initialSlotInfo={leadModalSlotInfo}
          onClose={() => {
            setIsLeadModalOpen(false);
            setLeadModalPackage(null);
            setLeadModalSlotInfo(null);
          }}
        />
      )}

      {/* MODAL 4: Agency B2B CRM Portal Preview */}
      {isAgencyPortalOpen && (
        <AgencyPortalModal
          tenant={currentTenant}
          onClose={() => setIsAgencyPortalOpen(false)}
        />
      )}
    </div>
  );
};
