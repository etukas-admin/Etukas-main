import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function BricksPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="bricks-blocks"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
