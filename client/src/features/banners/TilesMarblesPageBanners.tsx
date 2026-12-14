import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function TilesMarblesPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="tiles-flooring"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
