import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function MachineryPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="machinery"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
