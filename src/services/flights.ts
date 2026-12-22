import { stayApi } from './cabApi';

/** Whether this visitor can book flights online (Nuitee, /stay-api/flights): testers while the key is a sandbox key. */
export interface FlightOptions { on: boolean; sandbox: boolean; /** every visitor, sandbox prices: our team confirms the price */ indicative?: boolean; currency: string; /** false: no payment gateway yet, the booking is submitted with payment pending */ payNow?: boolean }

let once: Promise<FlightOptions> | null = null;
export const flightOptions = (): Promise<FlightOptions> => {
  once ??= stayApi<FlightOptions>('/flights/options').catch(() => ({ on: false, sandbox: false, currency: 'INR' }));
  return once;
};
