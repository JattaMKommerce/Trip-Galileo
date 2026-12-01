import React from 'react';
import { HolidayPackage, TenantConfig } from '../../types/travel';
import { TripCard } from '../voyage/TripCard';

interface PackageCardProps {
  pkg: HolidayPackage;
  tenant: TenantConfig;
  onViewDetails: (pkg: HolidayPackage) => void;
  onQuickEnquire: (pkg: HolidayPackage) => void;
}

/** Journey card used on listing and "similar trips" grids — open photo-and-text card. */
export const PackageCard: React.FC<PackageCardProps> = ({ pkg, onViewDetails, onQuickEnquire }) => (
  <TripCard pkg={pkg} onOpen={onViewDetails} onEnquire={onQuickEnquire} />
);
