export function generateWhatsAppLink(
  phoneNumber: string,
  message: string
): string {
  // Clean phone number (remove +, spaces, hyphens)
  const cleanPhone = phoneNumber.replace(/[^0-9]/g, '');
  const encodedMsg = encodeURIComponent(message);
  return `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
}

export function createPackageWhatsAppMessage(
  agencyName: string,
  packageTitle: string,
  duration: string,
  travelDate?: string,
  totalEstimate?: string
): string {
  let msg = `Hi ${agencyName}! 👋\n\nI am interested in your holiday package:\n*${packageTitle}* (${duration})`;
  if (travelDate) {
    msg += `\n📅 Tentative Travel Date: ${travelDate}`;
  }
  if (totalEstimate) {
    msg += `\n💰 Estimated Budget: ${totalEstimate}`;
  }
  msg += `\n\nPlease share the detailed itinerary, inclusions, and best available quotes. Thanks!`;
  return msg;
}

export function createVisaWhatsAppMessage(
  agencyName: string,
  country: string,
  entryType: string
): string {
  return `Hi ${agencyName}! 👋\n\nI need visa assistance for *${country}* (${entryType}).\nPlease guide me on the required documents, appointment slots, and processing fees.`;
}
