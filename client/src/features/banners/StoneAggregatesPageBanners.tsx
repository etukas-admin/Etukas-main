import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function StoneAggregatesPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="stones-aggregates"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
