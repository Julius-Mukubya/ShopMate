# Homepage hero banners

The six hero banners keep their built-in design, colours and layout. Staff with the
operations or superadmin role can replace the picture, and optionally the heading,
description and link, of each one in **Admin Centre → Homepage**.

## How it is stored

No new table. Each change is one row in `banners` with `placement = 'hero:<slot>'`:

| Slot                      | Place on the home page |
| ------------------------- | ---------------------- |
| `everything-within-reach` | Large banner, slide 1  |
| `big-choices`             | Large banner, slide 2  |
| `favourite-shop`          | Large banner, slide 3  |
| `request-a-product`       | Large banner, slide 4  |
| `fashion`                 | Small banner, top      |
| `electronics`             | Small banner, bottom   |

`title`, `subtitle` and `link_url` hold the heading, description and link; `image_path`
holds the picture on the `catalog.images.disk` disk. Anything left empty, and any slot
without a row, keeps the built-in text and artwork. "Restore built-in banner" deletes
the row and its file.

## Rules

- Routes: `admin/operations/hero` (list), `POST hero/{slot}`, `DELETE hero/{slot}`,
  limited to `superadmin` and `operations`. Every change is written to the admin
  activity log as `banner_changed`.
- Pictures are JPG, PNG or WebP, re-encoded by `ProductImageService::storeBanner`
  (longest side 1600 px, transparency kept). Transparent PNG/WebP of about 1200 × 600
  with the subject on the right fits the design best.
- Links must be pages on this site (a single leading `/`).
- The home page receives only active rows (`heroSlides` prop).
