# WAQAS PANSAR STORE — Application Architecture

## Step 02 scope

This document defines the scalable application foundation for the storefront, customer account, authentication, administration, and API areas. Route and component folders are prepared without implementing product or dashboard functionality.

## Route groups

- `src/app/(store)`: public storefront experience.
- `src/app/(auth)`: login, registration, and password recovery.
- `src/app/(account)`: authenticated customer account routes.
- `src/app/admin`: protected administrative routes.
- `src/app/api`: server route handlers and future secure integrations.

## Storefront routes

- `/`
- `/shop`
- `/categories`
- `/categories/[slug]`
- `/product/[slug]`
- `/search`
- `/cart`
- `/checkout`
- `/about`
- `/contact`
- `/privacy-policy`
- `/terms-and-conditions`
- `/shipping-policy`
- `/return-policy`

## Customer account routes

- `/login`
- `/register`
- `/forgot-password`
- `/account`
- `/account/profile`
- `/account/orders`
- `/account/orders/[id]`
- `/account/addresses`
- `/account/wishlist`

## Admin routes

- `/admin`
- `/admin/products`
- `/admin/products/create`
- `/admin/products/[id]`
- `/admin/categories`
- `/admin/orders`
- `/admin/orders/[id]`
- `/admin/customers`
- `/admin/inventory`
- `/admin/coupons`
- `/admin/reviews`
- `/admin/settings`

## Component responsibilities

- `layout`: header, navigation, footer, and announcement bar.
- `products`: product cards and grids, category cards, search, and filters.
- `cart`: cart item, summary, drawer, and related UI.
- `checkout`: address, delivery, payment, and order summary UI.
- `forms`: reusable form controls and future feature forms.
- `auth` structures will contain authentication form components.
- `admin`: sidebar, header, widgets, tables, and administrative UI.
- `common/loading`: loading placeholders and progress components.
- `common/error`: reusable error and empty-state components.

Components should remain presentation-oriented. Data access belongs in services and server components or secure route handlers.

## Component domains

- `components/layout`: site header, navigation, footer, and announcement bar.
- `components/common`: loading, error, empty, and reusable interface primitives.
- `components/home`: homepage-specific sections and presentation components.
- `components/products`: product cards, grids, search controls, and filters.
- `components/categories`: category cards and category navigation presentations.
- `components/cart`: cart items, summaries, and cart interactions.
- `components/checkout`: checkout forms and order summary presentations.
- `components/account`: customer profile, address, order, and wishlist presentations.
- `components/admin`: dashboard navigation, headers, widgets, and table presentations.
- `components/forms`: reusable accessible form controls.
- `components/auth`: authentication form presentations.

## Domain service directories

Domain-specific service modules are organized under `src/services`:

- `firebase`: Firebase setup boundaries and secure integrations.
- `cloudinary`: Cloudinary configuration and media operations.
- `authentication`: customer and administrative identity operations.
- `products`: catalog reads and future product mutations.
- `categories`: category reads and hierarchy operations.
- `orders`: order creation and lifecycle operations.
- `customers`: customer profile and account operations.
- `cart`: cart state coordination.
- `inventory`: stock reads and mutations.

The existing root-level service files are compatibility service boundaries and must not be used for privileged operations on the client.

## Core directories

- `lib/firebase`: public and server Firebase initialization boundaries.
- `lib/cloudinary`: Cloudinary server configuration and future media operations.
- `services`: authentication, products, categories, cart, orders, customers, and administration.
- `hooks`: reusable client-side behavior.
- `context`: future application providers.
- `types`: shared strict TypeScript interfaces.
- `schemas`: Zod or other validation schemas added per feature.
- `config`: application metadata and infrastructure configuration.
- `constants`: route, business, and application constants.
- `utils`: deterministic formatting and helper functions.

## Firebase boundaries

Firebase browser configuration may use `NEXT_PUBLIC_*` variables. Private credentials must never appear in client modules or public environment variables. Firestore access, privileged authentication operations, and administrative actions require server-side authorization.

Suggested data locations:

- `customers`: customer profiles and account data.
- `products`: catalog, price, stock, and media metadata.
- `categories`: category hierarchy and navigation.
- `orders`: checkout and order lifecycle records.
- `inventory`: stock movements and availability.
- `coupons`: discount rules.
- `reviews`: submitted product reviews.

Security rules and indexes are intentionally deferred to later approved steps.

## Cloudinary boundaries

Public Cloudinary values may be used for unsigned uploads where explicitly required. API secrets must remain server-only. Signed upload operations and media transformations belong behind server route handlers or Server Actions.

## Coding guidelines

- Use strict TypeScript and explicit data contracts.
- Prefer Server Components for data reads and static layouts.
- Use Client Components only for browser interaction.
- Keep route files small and delegate behavior to components or services.
- Add loading and error states next to the relevant route segment.
- Use path aliases for imports.
- Keep private integrations in server-only modules.
- Do not implement placeholder business logic as if it were functional.

## Future development sequence

Each approved step should add one domain at a time: homepage, catalog, cart, checkout, authentication, account, administration, and integrations. Existing route structure and service boundaries should be reused rather than recreated.
