import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function CementArticlesPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="cement-poles"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
