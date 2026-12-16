import { CategoryPageBanners } from "./CategoryPageBanners";

type PageBannerProps = {
  className?: string;
};

export function TechniciansPageBanners({ className }: PageBannerProps) {
  return (
    <CategoryPageBanners
      pageKey="technicians"
      section={1}
      className={className}
      carouselClassName="max-w-5xl"
    />
  );
}
