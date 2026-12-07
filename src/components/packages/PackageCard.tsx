import React from 'react';
import { HolidayPackage, TenantConfig } from '../../types/travel';
import { TripCard } from '../voyage/TripCard';
import { IS_APP } from '../../services/apiBase';
import { AppPackageCard } from '../../app/AppCards';

interface PackageCardProps {
  pkg: HolidayPackage;
  tenant: TenantConfig;
  onViewDetails: (pkg: HolidayPackage) => void;
  onQuickEnquire: (pkg: HolidayPackage) => void;
}

/** Journey card used on listing and "similar trips" grids — open photo-and-text card. */
export const PackageCard: React.FC<PackageCardProps> = ({ pkg, onViewDetails, onQuickEnquire }) =>
  IS_APP ? <AppPackageCard pkg={pkg} wide /> : <TripCard pkg={pkg} onOpen={onViewDetails} onEnquire={onQuickEnquire} />;
