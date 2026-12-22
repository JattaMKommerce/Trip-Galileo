import { createContext, useContext } from 'react';
import { TenantConfig, HolidayPackage, GITSlot } from '../types/travel';
import type { Client } from '../services/clientAuth';

export interface LeadModalOptions {
  pkg?: HolidayPackage | null;
  slotInfo?: { slot: GITSlot; totalAmount: number; summaryText: string } | null;
  destination?: string;
  travelDate?: string;
  adults?: number;
  children?: number;
  notes?: string;
}

export interface SiteContextValue {
  tenant: TenantConfig;
  openLead: (opts?: LeadModalOptions) => void;
  /** the partner portal; 'signup' opens it on the create-account form */
  openAgencyPortal: (mode?: 'login' | 'signup') => void;
  /** 'local' = built-in data, 'loading' = fetching from CRM, 'crm' = live CRM data, 'error' = CRM failed (built-in data shown) */
  catalogStatus: 'local' | 'loading' | 'crm' | 'error';
  /** Signed-in customer (client portal), or null. */
  client: Client | null;
  /** true once the initial "already signed in?" check has finished */
  clientReady: boolean;
  setClient: (c: Client | null) => void;
  /** start: open on mobile code (default), email sign-in or email sign-up */
  openSignIn: (onDone?: (c: Client) => void, start?: 'otp' | 'email' | 'signup') => void;
  signOut: () => Promise<void>;
}

export const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside <SiteContext.Provider>');
  return ctx;
}
