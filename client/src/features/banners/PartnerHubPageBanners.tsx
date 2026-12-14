import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function PartnerHubPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="partner-hub"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
