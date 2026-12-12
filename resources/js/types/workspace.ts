export type WorkspaceContext = {
    shop: { id: number; name: string; ownerId: number } | null;
    canSell: boolean;
    canBroker: boolean;
};
