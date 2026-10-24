import React from 'react';
import { MapPin, Calendar, SlidersHorizontal, X } from 'lucide-react';

interface SearchWidgetProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeFilter: 'all' | 'domestic' | 'international';
  setActiveFilter: (filter: 'all' | 'domestic' | 'international') => void;
  selectedBudget: number;
  setSelectedBudget: (budget: number) => void;
  selectedDuration: string;
  setSelectedDuration: (duration: string) => void;
  totalResultsCount: number;
  onResetFilters: () => void;
}

export const SearchWidget: React.FC<SearchWidgetProps> = ({
  searchQuery,
  setSearchQuery,
  activeFilter,
  setActiveFilter,
  selectedBudget,
  setSelectedBudget,
  selectedDuration,
  setSelectedDuration,
  totalResultsCount,
  onResetFilters
}) => {
  const isFiltered = searchQuery || activeFilter !== 'all' || selectedBudget < 100000 || selectedDuration !== 'all';

  return (
    <div id="search-widget" style={{
      marginTop: '-35px',
      position: 'relative',
      zIndex: 10
    }}>
      <div className="container">
        <div style={{
          background: 'rgba(15, 30, 54, 0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid var(--border-glass)',
          borderRadius: 'var(--radius-xl)',
          padding: '24px 28px',
          boxShadow: 'var(--shadow-lg)'
        }}>
          {/* Top Region Tabs */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '16px'
          }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                id="search-tab-all"
                onClick={() => setActiveFilter('all')}
                style={{
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  background: activeFilter === 'all' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                  color: activeFilter === 'all' ? '#070F1B' : 'var(--text-sub)',
                  transition: 'all 0.2s ease'
                }}
              >
                All Destinations
              </button>
              <button
                type="button"
                id="search-tab-domestic"
                onClick={() => setActiveFilter('domestic')}
                style={{
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  background: activeFilter === 'domestic' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                  color: activeFilter === 'domestic' ? '#070F1B' : 'var(--text-sub)',
                  transition: 'all 0.2s ease'
                }}
              >
                🇮🇳 Domestic Tours
              </button>
              <button
                type="button"
                id="search-tab-international"
                onClick={() => setActiveFilter('international')}
                style={{
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  background: activeFilter === 'international' ? 'var(--accent)' : 'rgba(255, 255, 255, 0.06)',
                  color: activeFilter === 'international' ? '#070F1B' : 'var(--text-sub)',
                  transition: 'all 0.2s ease'
                }}
              >
                ✈️ International Holidays
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Showing <strong style={{ color: '#FFFFFF' }}>{totalResultsCount}</strong> Curated Packages
              </span>
              {isFiltered && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.8rem',
                    color: 'var(--accent)',
                    fontWeight: 600
                  }}
                >
                  <X size={14} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Search Inputs Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
            alignItems: 'center'
          }}>
            {/* Search Input */}
            <div style={{ position: 'relative' }}>
              <MapPin size={18} style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--accent)',
                pointerEvents: 'none'
              }} />
              <input
                type="text"
                id="search-destination-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Destination or package name (e.g. Kashmir, Thailand)"
                style={{
                  width: '100%',
                  padding: '14px 16px 14px 44px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)',
                  color: '#FFFFFF',
                  fontSize: '0.92rem',
                  outline: 'none',
                  transition: 'border-color 0.2s'
                }}
              />
            </div>

            {/* Duration Filter */}
            <div style={{ position: 'relative' }}>
              <Calendar size={18} style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none'
              }} />
              <select
                id="search-duration-select"
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                style={{
                  width: '100%',
                  padding: '14px 16px 14px 44px',
                  background: '#0B192C',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)',
                  color: '#FFFFFF',
                  fontSize: '0.92rem',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="all">Any Duration</option>
                <option value="short">Short Break (3 - 5 Days)</option>
                <option value="medium">Standard Holiday (6 - 7 Days)</option>
                <option value="long">Extended Journey (8+ Days)</option>
              </select>
            </div>

            {/* Budget Filter */}
            <div style={{ position: 'relative' }}>
              <SlidersHorizontal size={18} style={{
                position: 'absolute',
                left: '16px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none'
              }} />
              <select
                id="search-budget-select"
                value={selectedBudget}
                onChange={(e) => setSelectedBudget(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '14px 16px 14px 44px',
                  background: '#0B192C',
                  border: '1px solid var(--border-glass)',
                  borderRadius: 'var(--radius-md)',
                  color: '#FFFFFF',
                  fontSize: '0.92rem',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value={100000}>All Price Ranges</option>
                <option value={30000}>Under ₹30,000 per person</option>
                <option value={50000}>Under ₹50,000 per person</option>
                <option value={70000}>Under ₹70,000 per person</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
