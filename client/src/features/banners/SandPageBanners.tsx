import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function SandPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="sand-aggregates"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
