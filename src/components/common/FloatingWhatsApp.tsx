import React from 'react';
import { MessageCircle } from 'lucide-react';
import { TenantConfig } from '../../types/travel';
import { generateWhatsAppLink } from '../../utils/whatsapp';

interface FloatingWhatsAppProps {
  tenant: TenantConfig;
}

export const FloatingWhatsApp: React.FC<FloatingWhatsAppProps> = ({ tenant }) => {
  const whatsappUrl = generateWhatsAppLink(
    tenant.whatsappNumber,
    `Hi ${tenant.agencyName}! 👋\n\nI am browsing your holiday packages on tripgalileo.com and would like to speak with a holiday expert.`
  );

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="floating-whatsapp"
      id="floating-whatsapp-btn"
      aria-label="Chat with TripGalileo travel expert on WhatsApp"
      title="Chat on WhatsApp"
    >
      <MessageCircle size={32} />
    </a>
  );
};
