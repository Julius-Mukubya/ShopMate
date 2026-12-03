/**
 * A photo for each marketplace category, keyed by the category ids in
 * config/catalog.php. Files live in public/images/photos/categories/ and are
 * CC0 / public domain (see CREDITS.md there). A category added later without a
 * photo gets null, so callers can fall back to a plain card.
 */
const categoriesWithPhotos = new Set([
    'agri-farm',
    'automotive',
    'baby-kids',
    'books-stationery',
    'fashion',
    'gadget',
    'groceries',
    'health-wellness',
    'hobbies',
    'home-living',
    'jewelry-watches',
    'office-business',
    'pet-supplies',
    'skincare',
    'sports-fitness',
    'tools-hardware',
]);

/**
 * - square: 240×240, for small tiles and icons
 * - card: 640×480, for category cards
 * - wide: about 960×360, for page banners
 */
export type CategoryPhotoSize = 'square' | 'card' | 'wide';

export function categoryPhoto(
    id: string | null | undefined,
    size: CategoryPhotoSize = 'card',
): string | null {
    if (!id || !categoriesWithPhotos.has(id)) {
        return null;
    }

    const folder = size === 'card' ? '' : `${size}/`;

    return `/images/photos/categories/${folder}${id}.jpg`;
}
