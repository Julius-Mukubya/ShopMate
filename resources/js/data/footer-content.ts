/**
 * Everything the footer says, in one place. Replace the placeholder contact
 * details and social pages with the real ones, then set `placeholder` to
 * false so they become clickable links.
 */
export const contact = {
    /** While true, phone, WhatsApp and social links show but do not link. */
    placeholder: true,
    phone: '+256 700 000 000',
    whatsapp: '+256 700 000 000',
    email: 'support@shopmate.ug',
    address: 'Kampala, Uganda',
    hours: 'Mon–Sat, 8am–8pm',
};

export const socials = [
    { name: 'Facebook', url: 'https://facebook.com/' },
    { name: 'Instagram', url: 'https://instagram.com/' },
    { name: 'X', url: 'https://x.com/' },
    { name: 'YouTube', url: 'https://youtube.com/' },
] as const;

/** Methods Flutterwave offers at checkout today. */
export const paymentMethods = [
    {
        name: 'MTN MoMo',
        className: 'bg-[#ffcc00] text-[#1a1a1a]',
    },
    {
        name: 'Airtel Money',
        className: 'bg-[#e40000] text-white',
    },
    {
        name: 'VISA',
        className: 'bg-white font-black tracking-wide text-[#1a1f71] italic',
    },
    {
        name: 'Mastercard',
        className: 'bg-white text-[#1a1a1a]',
    },
] as const;

export const support = (subject: string) =>
    `mailto:${contact.email}?subject=${encodeURIComponent(subject)}`;
