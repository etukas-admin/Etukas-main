import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function TmtPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="steel-iron-bars"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
