import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function PartnerDashboardPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="partner-dashboard"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
