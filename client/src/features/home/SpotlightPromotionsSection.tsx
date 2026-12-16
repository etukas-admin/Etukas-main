import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "../../components/ui/Skeleton";
import { SpotlightPromotionCard } from "../../components/promotions/SpotlightPromotionCard";
import { useSpotlightPromotions } from "../../hooks/useMarketplace";

interface SpotlightPromotionsSectionProps {
  city?: string;
  latitude?: number;
  longitude?: number;
}

export function SpotlightPromotionsSection({
  city,
  latitude,
  longitude
}: SpotlightPromotionsSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const promotionsQuery = useSpotlightPromotions({
    city,
    latitude,
    longitude,
    limit: 12
  });

  const promotions = promotionsQuery.data ?? [];

  useEffect(() => {
    setActiveSlide(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: 0 });
    }
  }, [city, latitude, longitude, promotions.length]);

  const handleScroll = useCallback(() => {
    const container = scrollRef.current;
    if (!container || promotions.length <= 1) return;
    const firstCard = container.firstElementChild as HTMLElement | null;
    if (!firstCard) return;
    const cardStep = firstCard.offsetWidth + 14; // card width + gap
    if (cardStep <= 0) return;
    const nextIdx = Math.min(
      promotions.length - 1,
      Math.max(0, Math.round(container.scrollLeft / cardStep))
    );
    setActiveSlide(nextIdx);
  }, [promotions.length]);

  const scrollToCard = (index: number) => {
    const container = scrollRef.current;
    if (!container) return;
    const targetCard = container.children[index] as HTMLElement | undefined;
    if (!targetCard) return;
    container.scrollTo({
      left: targetCard.offsetLeft - container.offsetLeft,
      behavior: "smooth"
    });
    setActiveSlide(index);
  };

  if (promotionsQuery.isLoading) {
    return (
      <section
        className="mx-auto max-w-7xl px-3 py-3 sm:px-4 lg:px-6"
        aria-label="In the spotlight loading"
      >
        <div className="mb-3 text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#686b78]">
          IN THE SPOTLIGHT
        </div>
        <div className="flex gap-3.5 overflow-hidden">
          <Skeleton className="h-[158px] w-[88%] sm:w-[420px] shrink-0 rounded-[22px]" />
          <Skeleton className="h-[158px] w-[88%] sm:w-[420px] shrink-0 rounded-[22px]" />
        </div>
      </section>
    );
  }

  if (promotions.length === 0) {
    return null;
  }

  return (
    <section
      className="mx-auto max-w-7xl px-3 py-3 sm:px-4 lg:px-6"
      aria-labelledby="in-the-spotlight-heading"
    >
      <h2
        id="in-the-spotlight-heading"
        className="mb-3 text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-[#686b78]"
      >
        IN THE SPOTLIGHT
      </h2>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 scroll-smooth"
      >
        {promotions.map((promo) => (
          <div
            key={promo.id}
            className="w-[88%] max-w-[440px] sm:w-[420px] lg:w-[440px] shrink-0 snap-start"
          >
            <SpotlightPromotionCard promotion={promo} />
          </div>
        ))}
      </div>

      {promotions.length > 1 && (
        <div
          className="mt-3 flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Spotlight offer slides"
        >
          {promotions.map((promo, index) => {
            const isActive = index === activeSlide;
            return (
              <button
                key={promo.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show spotlight offer ${index + 1}: ${promo.title}`}
                onClick={() => scrollToCard(index)}
                className={`h-2 w-2 rounded-full transition-colors ${
                  isActive ? "bg-[#e23744]" : "bg-[#8a909e]/70 hover:bg-[#686b78]"
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
