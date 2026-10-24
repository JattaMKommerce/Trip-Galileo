import React, { useState, useMemo } from 'react';
import { Topbar } from './components/layout/Topbar';
import { Navbar } from './components/layout/Navbar';
import { HeroBanner } from './components/home/HeroBanner';
import { SearchWidget } from './components/home/SearchWidget';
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

import { DEFAULT_TENANT } from './data/defaultTenant';
import { DESTINATIONS } from './data/destinations';
import { HOLIDAY_PACKAGES } from './data/packages';
import { HolidayPackage, VisaCountryGuide, GITSlot } from './types/travel';
import { Sparkles } from 'lucide-react';

export const App: React.FC = () => {
  const [tenant] = useState(DEFAULT_TENANT);
  
  // Search & Filters State
  const [activeFilter, setActiveFilter] = useState<'all' | 'domestic' | 'international'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBudget, setSelectedBudget] = useState(100000);
  const [selectedDuration, setSelectedDuration] = useState('all');

  // Modals State
  const [detailModalPackage, setDetailModalPackage] = useState<HolidayPackage | null>(null);
  const [isVisaModalOpen, setIsVisaModalOpen] = useState(false);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [leadModalPackage, setLeadModalPackage] = useState<HolidayPackage | null>(null);
  const [leadModalSlotInfo, setLeadModalSlotInfo] = useState<{ slot: GITSlot; totalAmount: number; summaryText: string } | null>(null);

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

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 1. Top Contact Bar */}
      <Topbar
        tenant={tenant}
        onOpenVisaModal={() => setIsVisaModalOpen(true)}
        onOpenLeadModal={() => {
          setLeadModalPackage(null);
          setLeadModalSlotInfo(null);
          setIsLeadModalOpen(true);
        }}
      />

      {/* 2. Sticky Glass Navbar */}
      <Navbar
        tenant={tenant}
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

      {/* 3. Hero Section */}
      <HeroBanner
        tenant={tenant}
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
                  tenant={tenant}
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

      {/* 7. Value Pillars */}
      <WhyChooseUs tenant={tenant} />

      {/* 8. Verified Testimonials */}
      <Testimonials />

      {/* 9. FAQ Accordion */}
      <FaqAccordion />

      {/* 10. Multi-column Footer */}
      <Footer
        tenant={tenant}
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
      <FloatingWhatsApp tenant={tenant} />

      {/* MODAL 1: Package Detail Modal */}
      {detailModalPackage && (
        <PackageDetailModal
          pkg={detailModalPackage}
          tenant={tenant}
          onClose={() => setDetailModalPackage(null)}
          onOpenEnquiry={(pkg, slotInfo) => handleOpenLeadModalForPackage(pkg, slotInfo)}
        />
      )}

      {/* MODAL 2: Visa Assistance Modal (Fixes production 404) */}
      {isVisaModalOpen && (
        <VisaAssistanceModal
          tenant={tenant}
          onClose={() => setIsVisaModalOpen(false)}
          onEnquireVisa={handleOpenVisaModalEnquiry}
        />
      )}

      {/* MODAL 3: Lead & Inquiry Form Modal */}
      {isLeadModalOpen && (
        <LeadEnquiryModal
          tenant={tenant}
          initialPackage={leadModalPackage}
          initialSlotInfo={leadModalSlotInfo}
          onClose={() => {
            setIsLeadModalOpen(false);
            setLeadModalPackage(null);
            setLeadModalSlotInfo(null);
          }}
        />
      )}
    </div>
  );
};
