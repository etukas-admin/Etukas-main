import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function PaintsPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="paints"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
