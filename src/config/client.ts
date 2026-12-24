import initialText from './initial-text.json';

export const clientConfig = {
  businessName: initialText.business_name || 'Huzada Booking',
  tagline: initialText.tagline || 'Professional Appointments Tailored to You',
  whatsappNumber: '923001234567',
  currencySymbol: initialText.currency_symbol || '$',
};
