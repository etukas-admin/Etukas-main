import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function CementPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="cement"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
