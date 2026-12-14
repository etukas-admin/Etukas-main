import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function ElectricalsPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="electrical-materials"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
