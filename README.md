# WAQAS PANSAR STORE

Production-oriented Next.js App Router foundation for an ecommerce store serving herbal, natural, and pansar products.

## Requirements

- Node.js 20.9 or newer
- npm

## Installation

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Environment variables

Copy `.env.example` to `.env.local`, then configure the values supplied for the project.

### Public variables

- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

### Server-only variables

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Never prefix private credentials with `NEXT_PUBLIC_`. Optional integrations remain optional in this foundation and must not expose real credentials.

## Commands

- `npm run dev` — start development mode
- `npm run build` — create a production build
- `npm run start` — start the production build
- `npm run lint` — run ESLint
- `npm run typecheck` — run strict TypeScript checks
- `npm run format` — format files with Prettier
- `npm run format:check` — verify formatting

## Configuration

- `next.config.ts` contains Cache Components, Turbopack, and restricted Cloudinary image optimization settings.
- Tailwind CSS 4.3.3 and `@tailwindcss/postcss` 4.3.3 provide the CSS pipeline.
- `postcss.config.mjs` uses `@tailwindcss/postcss`; do not add Tailwind v3 configuration.
- `src/config/env.ts` centralizes public and private environment handling.
- `src/config/business.ts` contains business, currency, locale, country, and timezone settings.
- `src/config/navigation.ts` contains foundational navigation groups.
- `src/lib/utils/errors.ts` contains application, API, validation, and not-found error types.
- `src/app/layout.tsx` configures English and Urdu-optimized Next.js fonts.

## Architecture

See `ARCHITECTURE.md` for route groups, folder responsibilities, service boundaries, Firebase integration locations, Cloudinary boundaries, and future development guidelines.

## Business information

- Address: Shop #128, Babar Market, Landhi Karachi, Pakistan
- Email: waqaspansarstore.ecommerce@gmail.com
- Website: https://waqaspansar.store

## Cloudinary media integration

The server-side Cloudinary SDK is configured in `src/lib/cloudinary/cloudinary.ts`.

Set these variables in `.env.local` before testing uploads:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Media utilities are in:

- `src/lib/cloudinary/server.ts`: credential checks, signed authorizations, validation, upload, and deletion
- `src/lib/cloudinary/transform.ts`: automatic format, quality, DPR, and responsive transformations
- `src/services/cloudinary/media.service.ts`: reusable server media service
- `src/types/media.ts`: media categories and upload types

Supported categories are products, product galleries, categories, product videos, brand banners, and promotions.

Uploads support JPEG, PNG, WebP, AVIF, MP4, WebM, and QuickTime. Image uploads are limited to 10 MB and videos to 100 MB. These limits and signatures are enforced only by server-side code. No upload API or admin interface has been created in Step 04.

Never expose `CLOUDINARY_API_KEY` or `CLOUDINARY_API_SECRET` through `NEXT_PUBLIC_*` variables. Cloudinary credentials have not been supplied, so live uploads have not been tested.
