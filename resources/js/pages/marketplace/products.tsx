import CatalogView from '@/components/marketplace/catalog-view';
import type { CatalogProps } from '@/components/marketplace/catalog-view';

export default function ProductsPage(props: CatalogProps) {
    return <CatalogView {...props} />;
}
