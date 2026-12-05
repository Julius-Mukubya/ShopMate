import type { ActivityEntry, People } from '@/components/admin/people';
import type {
    LiveOrder,
    LiveSettings,
    LiveSubmission,
} from '@/components/admin/live';
import type {
    SupplierApplicationRow,
    VerificationDocumentRow,
} from '@/components/admin/supplier-applications';

/** What the server sends to every admin workspace: real records only. */
export type AdminProps = {
    workspace: 'Superadmin' | 'Operations' | 'Support' | 'Finance';
    actorName: string;
    initialSection: string;
    /** The Admin Centre pages this person may open. */
    centrePages: string[];
    moderationProducts: LiveSubmission[];
    liveStats: {
        totalUsers: number;
        totalSellers: number;
        totalBrokers: number;
        totalOrders: number;
        paidOrderVolume: number;
        pendingModerationCount: number;
    };
    recentOrders: LiveOrder[];
    registeredUsers: {
        id: string;
        name: string;
        email: string | null;
        role: string;
        roleKey: string;
        joinedAt: string | null;
    }[];
    dbPayouts: {
        id: string;
        business: string;
        method: string;
        amount: number;
        status: string;
    }[];
    dbSupportCases: {
        id: string;
        subject: string;
        customer: string;
        customerEmail?: string;
        message?: string;
        userId?: number;
        userCanSell?: boolean;
        requestedShop?: string | null;
        requestedLocation?: string | null;
        orderId: string | null;
        priority: string;
        age: string;
        status: string;
    }[];
    supplierApplications: SupplierApplicationRow[];
    verificationDocuments: VerificationDocumentRow[];
    dbPlatformSettings: LiveSettings;
    salesTrend: { date: string; amount: number }[];
    orderStatusCounts: Record<string, number>;
    /** Searchable, paged list for Superadmin and Operations. */
    people: People | null;
    /** Access changes, for the superadmin only. */
    activity: ActivityEntry[];
};
