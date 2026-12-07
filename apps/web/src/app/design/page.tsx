import { notFound } from 'next/navigation';

import { DesignSystemGallery } from '@/widgets/design-gallery';

export const metadata = { title: 'Design system' };

/**
 * Living reference for the primitive set. Tokens fail silently — a typo yields
 * no class and no error — so this page exists to make every utility render
 * somewhere it can be seen, and to keep the kit honest as it grows.
 */
export default function DesignSystemPage() {
  // A developer tool, not part of the product surface.
  if (process.env.NODE_ENV === 'production') notFound();
  return <DesignSystemGallery />;
}
