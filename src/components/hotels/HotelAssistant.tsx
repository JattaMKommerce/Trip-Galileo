import React, { useMemo, useRef } from 'react';
import type { PriceOffer, PriceStay } from '../../services/hotelPrices';
import { hotelPage, type HotelPart } from '../../services/hotelTalk';
import { PageAssistant } from '../common/PageAssistant';

/** "Ask about this hotel" on the hotel's page: live prices from the page, the rest from the hotel's own information */
export const HotelAssistant: React.FC<{ hotelId: string; hotel: string; offers: PriceOffer[]; stay: PriceStay; canBook: boolean; busy: boolean; onBook: (offerId: string) => void; onTeam: () => void; onGo: (p: HotelPart) => boolean }> = (p) => {
  const now = useRef(p); now.current = p;
  const { hotelId, hotel, offers, stay } = p;
  const page = useMemo(() => hotelPage({ id: hotelId, name: hotel, offers, stay, canBook: () => now.current.canBook, alive: (id) => now.current.offers.some((o) => o.offerId === id), book: (id) => now.current.onBook(id), go: (x) => now.current.onGo(x), team: () => now.current.onTeam() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotelId, hotel, offers, stay.checkIn, stay.checkOut, stay.nights, stay.rooms, stay.adults, stay.children]);
  return <PageAssistant page={page} onTeam={p.onTeam} busy={p.busy} />;
};
