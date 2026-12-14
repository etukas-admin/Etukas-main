import { usePublicAdBanners } from "../../../hooks/useMarketplace";
import { AdBannerDisplay } from "../../home/AdBannerDisplay";

export function SponsoredSection() {
  const adBannersQuery = usePublicAdBanners("home");
  const liveAdBanners = adBannersQuery.data ?? [];

  if (liveAdBanners.length === 0) {
    return null;
  }

  return (
    <AdBannerDisplay
      images={liveAdBanners}
      section={0}
      ariaLabel="Sponsored banners"
      className="w-full"
      wrapperClassName="space-y-3"
      wrapperAriaLabelledBy="sponsored-heading"
      wrapperHeader={
        <div className="flex items-center justify-between">
          <h2
            id="sponsored-heading"
            className="text-[17px] font-extrabold tracking-tight text-etukas-black"
          >
            Sponsored
          </h2>
        </div>
      }
    />
  );
}
