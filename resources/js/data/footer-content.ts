/**
 * Everything the footer says, in one place. The contact details below are shown
 * in the footer and on the help pages.
 */
export const contact = {
    /** Calls (shown in the footer; tapping it dials). */
    phone: '+256 787 320 647',
    /** WhatsApp chat (tapping it opens a chat). */
    whatsapp: '+256 702 132 952',
    email: 'support@ugaire.com',
    address: 'Kampala, Uganda',
    hours: 'Mon–Sat, 8am–8pm',
};

/** While false, the social icons show but do not link: the pages are not set up yet. */
export const socialsLive = false;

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
    `/support?subject=${encodeURIComponent(subject)}`;
