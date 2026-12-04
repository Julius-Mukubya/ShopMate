export type CampaignData = {
    id: number;
    title: string;
    occasion: string;
    occasionLabel: string;
    description: string | null;
    startsOn: string;
    endsOn: string;
    shopId: number;
    shopName: string;
    shopVerified: boolean;
};

export type CampaignCardData = CampaignData & {
    productCount: number;
    bestDiscount: number | null;
    previews: string[];
};

// Dates arrive as "2026-12-26"; read them as local days, not UTC midnight.
const day = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString('en-UG', {
        day: 'numeric',
        month: 'short',
    });

/** "1 Dec – 26 Dec". */
export const campaignDates = (start: string, end: string) =>
    `${day(start)} – ${day(end)}`;

/** A real end date, never a countdown: "Ends today" or "Until 26 Dec". */
export const campaignEnds = (end: string) => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    return end === iso ? 'Ends today' : `Until ${day(end)}`;
};

/** A colour per occasion, so a Christmas card does not look like a clearance one. */
export const occasionTone: Record<string, string> = {
    christmas: 'bg-red-50 text-red-700 border-red-100',
    'black-friday': 'bg-gray-900 text-white border-gray-900',
    'new-year': 'bg-amber-50 text-amber-800 border-amber-100',
    valentines: 'bg-pink-50 text-pink-700 border-pink-100',
    easter: 'bg-violet-50 text-violet-700 border-violet-100',
    eid: 'bg-emerald-50 text-emerald-800 border-emerald-100',
    'mothers-day': 'bg-rose-50 text-rose-700 border-rose-100',
    'back-to-school': 'bg-sky-50 text-sky-800 border-sky-100',
    independence: 'bg-yellow-50 text-yellow-900 border-yellow-100',
    clearance: 'bg-orange-50 text-orange-800 border-orange-100',
};

export const defaultTone = 'bg-brand-light text-brand border-brand-soft';
