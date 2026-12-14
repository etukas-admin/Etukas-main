import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function PlumbingPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="plumbing"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
