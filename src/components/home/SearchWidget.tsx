import React from 'react';
import { Search, MapPin, Calendar, SlidersHorizontal, X } from 'lucide-react';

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
      marginTop: '-40px',
      position: 'relative',
      zIndex: 10
    }}>
      <div className="container">
        <div style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 'var(--radius-xl)',
          padding: '24px 28px',
          boxShadow: '0 12px 36px rgba(0, 0, 0, 0.06)'
        }}>
          {/* Top Region Tabs */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '20px',
            borderBottom: '1px solid #F1F5F9',
            paddingBottom: '16px'
          }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                id="search-tab-all"
                onClick={() => setActiveFilter('all')}
                style={{
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  background: activeFilter === 'all' ? '#0D2E37' : '#F8FAFC',
                  color: activeFilter === 'all' ? '#FFFFFF' : '#475569',
                  border: activeFilter === 'all' ? 'none' : '1px solid #E2E8F0',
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
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  background: activeFilter === 'domestic' ? '#0D2E37' : '#F8FAFC',
                  color: activeFilter === 'domestic' ? '#FFFFFF' : '#475569',
                  border: activeFilter === 'domestic' ? 'none' : '1px solid #E2E8F0',
                  transition: 'all 0.2s ease'
                }}
              >
                🇮🇳 Domestic Getaways
              </button>
              <button
                type="button"
                id="search-tab-international"
                onClick={() => setActiveFilter('international')}
                style={{
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-full)',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  background: activeFilter === 'international' ? '#0D2E37' : '#F8FAFC',
                  color: activeFilter === 'international' ? '#FFFFFF' : '#475569',
                  border: activeFilter === 'international' ? 'none' : '1px solid #E2E8F0',
                  transition: 'all 0.2s ease'
                }}
              >
                ✈️ International Journeys
              </button>
            </div>

            {/* Total Results Count & Reset */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 500 }}>
                Showing <strong style={{ color: '#0F172A', fontWeight: 700 }}>{totalResultsCount}</strong> curated itineraries
              </span>

              {isFiltered && (
                <button
                  type="button"
                  id="search-reset-filters-btn"
                  onClick={onResetFilters}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.82rem',
                    color: '#EF4444',
                    padding: '4px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: '#FEE2E2',
                    fontWeight: 600
                  }}
                >
                  <X size={14} />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Search Inputs Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '16px',
            alignItems: 'flex-end'
          }}>
            {/* 1. Destination / Keyword Search */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="search-keyword-input">
                <MapPin size={15} style={{ color: '#0D2E37' }} />
                <span>Destination or Theme</span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="search-keyword-input"
                  type="text"
                  placeholder="e.g. Bali, Kashmir, Honeymoon, Luxury..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="form-control"
                  style={{
                    paddingLeft: '38px',
                    background: '#F8FAFC',
                    borderColor: '#E2E8F0',
                    color: '#0F172A'
                  }}
                />
                <Search size={16} style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94A3B8'
                }} />
              </div>
            </div>

            {/* 2. Duration Filter */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="search-duration-select">
                <Calendar size={15} style={{ color: '#0D2E37' }} />
                <span>Trip Duration</span>
              </label>
              <select
                id="search-duration-select"
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                className="form-control"
                style={{
                  background: '#F8FAFC',
                  borderColor: '#E2E8F0',
                  color: '#0F172A'
                }}
              >
                <option value="all">Any Duration</option>
                <option value="short">Quick Getaway (3 - 5 Days)</option>
                <option value="medium">Standard Vacation (6 - 7 Days)</option>
                <option value="long">Extended Journey (8+ Days)</option>
              </select>
            </div>

            {/* 3. Budget Range Slider */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label" htmlFor="search-budget-slider" style={{ marginBottom: 0 }}>
                  <SlidersHorizontal size={15} style={{ color: '#0D2E37' }} />
                  <span>Max Budget / Person</span>
                </label>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0D2E37' }}>
                  ₹{selectedBudget.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                id="search-budget-slider"
                type="range"
                min="15000"
                max="100000"
                step="5000"
                value={selectedBudget}
                onChange={(e) => setSelectedBudget(Number(e.target.value))}
                style={{
                  width: '100%',
                  marginTop: '10px',
                  accentColor: '#0D2E37',
                  cursor: 'pointer'
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
