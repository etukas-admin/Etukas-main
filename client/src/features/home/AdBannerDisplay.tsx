import { PageBannerCarousel, type PageBannerCarouselProps } from "../banners/PageBannerCarousel";

type AdBannerDisplayProps = Omit<PageBannerCarouselProps, "pageLabel" | "defaultLink">;

export function AdBannerDisplay({
  images,
  section,
  className,
  wrapperClassName,
  wrapperAriaLabel,
  wrapperAriaLabelledBy,
  wrapperHeader,
  autoSlide = true,
  ariaLabel
}: AdBannerDisplayProps) {
  return (
    <PageBannerCarousel
      images={images}
      section={section}
      className={className}
      wrapperClassName={wrapperClassName}
      wrapperAriaLabel={wrapperAriaLabel}
      wrapperAriaLabelledBy={wrapperAriaLabelledBy}
      wrapperHeader={wrapperHeader}
      autoSlide={autoSlide}
      ariaLabel={ariaLabel}
    />
  );
}
