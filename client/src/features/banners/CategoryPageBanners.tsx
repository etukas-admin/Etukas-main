import { getAdBannerPageConfig, type AdBannerPageKey } from "@etukas/shared";
import { usePublicAdBanners } from "../../hooks/useMarketplace";
import { cn } from "../../lib/utils";
import { PageBannerCarousel } from "./PageBannerCarousel";

export type CategoryPageBannersProps = {
  pageKey: AdBannerPageKey;
  section?: number;
  className?: string;
  carouselClassName?: string;
  autoSlide?: boolean;
};

/**
 * Renders live admin-uploaded banners scoped strictly to `pageKey` and `section`.
 * Returns `null` when no banners exist (or when all fail to load) so zero blank space is reserved.
 */
export function CategoryPageBanners({
  pageKey,
  section = 1,
  className,
  carouselClassName,
  autoSlide = true
}: CategoryPageBannersProps) {
  const bannersQuery = usePublicAdBanners(pageKey);
  const pageConfig = getAdBannerPageConfig(pageKey);
  const sectionBanners = (bannersQuery.data ?? []).filter(
    (banner) => banner.section === section
  );

  if (sectionBanners.length === 0) {
    return null;
  }

  return (
    <PageBannerCarousel
      images={sectionBanners}
      section={section}
      pageLabel={pageConfig.shortLabel}
      defaultLink={pageConfig.defaultLink}
      autoSlide={autoSlide}
      wrapperClassName={cn("w-full", className)}
      wrapperAriaLabel={`${pageConfig.label} showcase`}
      className={carouselClassName}
    />
  );
}
