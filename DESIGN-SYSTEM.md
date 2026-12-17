# WAQAS PANSAR STORE Design System

## Brand direction

A premium botanical herbal and natural wellness identity with deep forest green, natural cream, elegant gold, soft sage, white, and charcoal.

## Color tokens

- Forest primary: `#173F35`
- Forest dark: `#102F27`
- Cream background: `#F7F3E8`
- Gold accent: `#C39A43`
- Gold light: `#E2C98A`
- Sage: `#A8BAA2`
- Sage light: `#DDE6D8`
- White: `#FFFFFF`
- Charcoal: `#252824`
- Muted: `#686C65`
- Danger: `#A84032`
- Success: `#34745C`

Tailwind theme names include `forest`, `forest-dark`, `cream`, `gold`, `gold-light`, `sage`, `sage-light`, `charcoal`, and `muted`.

## Typography

- English: Geist Next.js optimized font.
- Urdu: Noto Naskh Arabic Next.js optimized font.
- Root direction remains left-to-right in English layouts.
- Urdu content uses `dir="rtl"`, `lang="ur"`, and the `.font-urdu` utility.
- Typography roles should use clear heading, body, product name, price, and button scales in future feature steps.

## Spacing

A CSS variable scale is available from `--space-1` through `--space-20`, including 0.25rem, 0.5rem, 0.75rem, 1rem, 1.25rem, 1.5rem, 2rem, 2.5rem, 3rem, 4rem, and 5rem.

## Radii

- Small: 0.375rem
- Medium: 0.625rem
- Large: 0.875rem
- Extra large: 1.25rem
- Full: 9999px

## Shadows

CSS variables provide small, medium, and large botanical-surface shadows.

## Container and grid

- Maximum content width: 1280px
- Mobile: 4-column/stack-first behavior
- Tablet: responsive 8-column principles
- Desktop: 12-column principles
- Large desktop: maximum 1280px container

## Components

Reusable foundations are located in `src/components/common`:

- Button
- Container
- Section Heading
- Card
- Badge
- Input
- Select
- Textarea
- Loading Spinner
- Skeleton
- Breadcrumb

## Accessibility

- All interactive elements receive a visible gold keyboard focus ring.
- Form controls use labels and `aria-invalid` when errors exist.
- Loading indicators include screen-reader labels.
- Semantic heading, navigation, and button structures are used.
- Botanical colors must retain readable contrast in future UI combinations.

## Brand assets

Original brand assets should be placed under `public/images/brand`. No replacement logo was invented in this step.

## Responsive behavior

- Mobile: compact spacing and stacked layouts.
- Tablet: two-column or adaptive grids.
- Desktop: full navigation and 12-column layout systems.
- Large desktop: capped 1280px content width.

## Transitions

- Fast: 150ms ease
- Standard: 240ms ease
