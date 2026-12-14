import { type ReactNode, useMemo } from "react";
import { getAdBannerPageConfig, type AdBannerSectionId } from "@etukas/shared";
import { usePublicAdBanners } from "../../hooks/useMarketplace";
import { PageBannerCarousel } from "./PageBannerCarousel";

export function useHomePageBanners() {
  const query = usePublicAdBanners("home");
  const allHomeBanners = query.data ?? [];

  return useMemo(() => {
    const sectionOne = allHomeBanners.filter((banner) => banner.section === 1);
    const sectionTwo = allHomeBanners.filter((banner) => banner.section === 2);
    const sectionThree = allHomeBanners.filter((banner) => banner.section === 3);
    return {
      isLoading: query.isLoading,
      sectionOne,
      sectionTwo,
      sectionThree
    };
  }, [allHomeBanners, query.isLoading]);
}

type HomePageBannersProps = {
  section: AdBannerSectionId;
  className?: string;
  wrapperClassName?: string;
  wrapperAriaLabel?: string;
  wrapperAriaLabelledBy?: string;
  wrapperHeader?: ReactNode;
  autoSlide?: boolean;
};

export function HomePageBanners({
  section,
  className,
  wrapperClassName,
  wrapperAriaLabel,
  wrapperAriaLabelledBy,
  wrapperHeader,
  autoSlide = true
}: HomePageBannersProps) {
  const bannersQuery = usePublicAdBanners("home");
  const pageConfig = getAdBannerPageConfig("home");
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
      className={className}
      wrapperClassName={wrapperClassName}
      wrapperAriaLabel={wrapperAriaLabel}
      wrapperAriaLabelledBy={wrapperAriaLabelledBy}
      wrapperHeader={wrapperHeader}
    />
  );
}
