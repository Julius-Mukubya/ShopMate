import CatalogView from '@/components/marketplace/catalog-view';
import type { CatalogProps } from '@/components/marketplace/catalog-view';

export default function CategoryPage(props: CatalogProps) {
    // Remounts per category so the filter form starts fresh.
    return <CatalogView key={props.categoryId} {...props} />;
}
