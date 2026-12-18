import { useCartQuery } from "../features/cart/useCart";
import { useTmtCart } from "../features/tmt/tmtCartStore";
import { useBricksCart } from "../features/bricks/bricksCartStore";
import { useCementCart } from "../features/cement/cementCartStore";
import { usePlumbingCart } from "../features/plumbing/plumbingCartStore";

/** Aggregates item counts across the standard cart and specialized material batch carts. */
export function useTotalCartCount(): number {
  const cartQuery = useCartQuery();
  const tmtCart = useTmtCart();
  const bricksCart = useBricksCart();
  const cementCart = useCementCart();
  const plumbingCart = usePlumbingCart();

  return (
    (cartQuery.data?.items.reduce((acc, item) => acc + item.quantity, 0) ?? 0) +
    tmtCart.summary.totalBundles +
    bricksCart.summary.totalLines +
    cementCart.summary.totalLines +
    plumbingCart.summary.totalLines
  );
}
