/** "Email us with your details": the support address, and an email that asks for what the team needs */
export const SUPPORT_EMAIL = 'support.tripgalileo@gmail.com';
export function supportMail(problem = ''): string {
  const body = `Hello TripGalileo support,\n\nName: \nMobile number: \nBooking reference (if any): \nWhat I need help with: ${problem.replace(/\s+/g, ' ').trim().slice(0, 400)}\n\nThank you`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Help with my TripGalileo booking')}&body=${encodeURIComponent(body)}`;
}
