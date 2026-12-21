import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Layout } from "./components/layout/Layout";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { CustomerAccountPage } from "./features/customer/CustomerAccountPage";
import {
  MyAccountPage,
  MyCouponsPage,
  MyOrdersPage,
  MyReviewsPage,
  MyWishlistPage,
  OrderDetailsPage,
  SendFeedbackPage
} from "./features/account";
import { AdminDashboard } from "./features/admin/AdminDashboard";
import { AboutUsPage } from "./features/about/AboutUsPage";
import { PoliciesCenterPage } from "./features/policies";
import { CartPage } from "./features/cart/CartPage";
import { CheckoutPage } from "./features/checkout/CheckoutPage";
import { OrderConfirmedPage } from "./features/checkout/OrderConfirmedPage";
import { CategoriesPage } from "./features/categories/CategoriesPage";
import { PlannedModulePage } from "./features/common/PlannedModulePage";
import { HomePage } from "./features/home/HomePage";
import { LocationPage } from "./features/location/LocationPage";
import { ProductsPage } from "./features/products/ProductsPage";
import { ProductDetailsPage } from "./features/products/ProductDetailsPage";
import { TmtBrandSelectionPage } from "./features/tmt/pages/TmtBrandSelectionPage";
import { TmtOrderMatrixPage } from "./features/tmt/pages/TmtOrderMatrixPage";
import { TmtBuyerGuidePage } from "./features/tmt/pages/TmtBuyerGuidePage";
import { BricksHubPage } from "./features/bricks/pages/BricksHubPage";
import { BricksOrderMatrixPage } from "./features/bricks/pages/BricksOrderMatrixPage";
import { CementHubPage } from "./features/cement/pages/CementHubPage";
import { CementOrderMatrixPage } from "./features/cement/pages/CementOrderMatrixPage";
import { SandHubPage } from "./features/sand/pages/SandHubPage";
import { CrushedStoneHubPage } from "./features/aggregates/pages/CrushedStoneHubPage";
import { TilesMarblesHubPage } from "./features/tiles/pages/TilesMarblesHubPage";
import { PlumbingHubPage } from "./features/plumbing/pages/PlumbingHubPage";
import { PlumbingFamilyMatrixPage } from "./features/plumbing/pages/PlumbingFamilyMatrixPage";
import { ElectricalsHubPage } from "./features/electricals/pages/ElectricalsHubPage";
import { ElectricalFamilyMatrixPage } from "./features/electricals/pages/ElectricalFamilyMatrixPage";
import { PaintsHubPage } from "./features/paints/pages/PaintsHubPage";
import { PaintFamilyMatrixPage } from "./features/paints/pages/PaintFamilyMatrixPage";
import { SellerDashboard } from "./features/seller/SellerDashboard";
import { SellerEnquiryPage } from "./features/seller/SellerEnquiryPage";
import { SellerHubPage } from "./features/seller/SellerHubPage";
import { PartnerHubPage } from "./features/seller/PartnerHubPage";
import { StoresPage } from "./features/stores/StoresPage";
import { TechniciansPage } from "./features/technicians/TechniciansPage";
import { initMobileApp } from "./lib/mobile";
import { isPartnerStandalonePwa } from "./lib/partnerPwa";
import { useSiteAnalyticsTracker } from "./hooks/useSiteAnalyticsTracker";
import { NetworkStatusPopup } from "./components/common/NetworkStatusPopup";

function SiteAnalyticsTracker() {
  useSiteAnalyticsTracker();
  return null;
}

const CustomerLiveTrackingPage = lazy(() =>
  import("./features/tracking/CustomerLiveTrackingPage").then((m) => ({
    default: m.CustomerLiveTrackingPage
  }))
);
const DriverLiveTrackingPage = lazy(() =>
  import("./features/tracking/DriverLiveTrackingPage").then((m) => ({
    default: m.DriverLiveTrackingPage
  }))
);

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const isPartnerPwa = isPartnerStandalonePwa();

  useEffect(() => {
    initMobileApp(() => navigate(-1));
  }, [navigate]);

  useEffect(() => {
    if (
      isPartnerPwa &&
      location.pathname !== "/partner-dashboard" &&
      !location.pathname.startsWith("/driver/live") &&
      !location.pathname.startsWith("/track/") &&
      location.pathname !== "/terms" &&
      location.pathname !== "/privacy" &&
      location.pathname !== "/policies" &&
      !location.pathname.startsWith("/policies/")
    ) {
      navigate("/partner-dashboard", { replace: true });
    }
  }, [isPartnerPwa, location.pathname, navigate]);

  return (
    <>
      <SiteAnalyticsTracker />
      <NetworkStatusPopup />
      <Routes>
      <Route path="/admin-dashboard/:section?" element={<AdminDashboard />} />
      {/* Driver lightweight mobile GPS page (no app required, token-authenticated) */}
      <Route
        path="/driver/live"
        element={
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-950 text-xs font-bold text-white">Loading driver GPS...</div>}>
            <DriverLiveTrackingPage />
          </Suspense>
        }
      />
      {/* Customer full-viewport live vehicle tracking map */}
      <Route
        path="/track/:orderId"
        element={
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-slate-950 text-xs font-bold text-white">Loading live tracking map...</div>}>
            <CustomerLiveTrackingPage />
          </Suspense>
        }
      />
      {/* Product Details page as dedicated full page */}
      <Route path="/product/:id" element={<ProductDetailsPage />} />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="location" element={<LocationPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/bricks-blocks" element={<BricksHubPage />} />
        <Route path="products/bricks-blocks/:categorySlug/:itemSlug" element={<BricksOrderMatrixPage />} />
        <Route path="categories/bricks-blocks" element={<Navigate to="/products/bricks-blocks" replace />} />
        <Route path="products/cement" element={<CementHubPage />} />
        <Route path="products/cement/:brandSlug" element={<CementOrderMatrixPage />} />
        <Route path="categories/cement" element={<Navigate to="/products/cement" replace />} />
        <Route path="products/sand-aggregates" element={<SandHubPage />} />
        <Route path="categories/sand-aggregates" element={<Navigate to="/products/sand-aggregates" replace />} />
        <Route path="products/stones-aggregates" element={<CrushedStoneHubPage />} />
        <Route path="categories/stones-aggregates" element={<Navigate to="/products/stones-aggregates" replace />} />
        <Route path="products/tiles-flooring" element={<TilesMarblesHubPage />} />
        <Route path="products/tiles-marbles" element={<Navigate to="/products/tiles-flooring" replace />} />
        <Route path="categories/tiles-flooring" element={<Navigate to="/products/tiles-flooring" replace />} />
        <Route path="categories/tiles-marbles" element={<Navigate to="/products/tiles-flooring" replace />} />
        <Route path="products/plumbing" element={<PlumbingHubPage />} />
        <Route path="products/plumbing/:familySlug" element={<PlumbingFamilyMatrixPage />} />
        <Route path="categories/plumbing" element={<Navigate to="/products/plumbing" replace />} />
        <Route path="products/electrical-materials" element={<ElectricalsHubPage />} />
        <Route path="products/electrical-materials/:familySlug" element={<ElectricalFamilyMatrixPage />} />
        <Route path="products/electricals" element={<Navigate to="/products/electrical-materials" replace />} />
        <Route path="categories/electrical-materials" element={<Navigate to="/products/electrical-materials" replace />} />
        <Route path="products/paints" element={<PaintsHubPage />} />
        <Route path="products/paints/:familySlug" element={<PaintFamilyMatrixPage />} />
        <Route path="categories/paints" element={<Navigate to="/products/paints" replace />} />
        <Route path="stores" element={<StoresPage />} />
        <Route path="about" element={<AboutUsPage />} />
        <Route path="about-us" element={<Navigate to="/about" replace />} />
        <Route path="policies" element={<PoliciesCenterPage defaultSlug="guidelines" />} />
        <Route path="policies/:slug" element={<PoliciesCenterPage />} />
        <Route path="terms" element={<PoliciesCenterPage defaultSlug="terms" />} />
        <Route path="privacy" element={<PoliciesCenterPage defaultSlug="privacy" />} />
        <Route path="technicians" element={<TechniciansPage />} />
        <Route path="technicians/:category" element={<TechniciansPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="categories/tmt-steel" element={<TmtBrandSelectionPage />} />
        <Route path="categories/tmt-steel/:brandSlug" element={<TmtOrderMatrixPage />} />
        <Route path="guides/tmt-bars" element={<TmtBuyerGuidePage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="order-confirmed/:orderId" element={<OrderConfirmedPage />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="orders/:orderId" element={<OrderDetailsPage />} />
        <Route path="customer" element={<CustomerAccountPage />} />
        <Route path="account" element={<MyAccountPage />} />
        <Route path="account/wishlist" element={<MyWishlistPage />} />
        <Route path="account/coupons" element={<MyCouponsPage />} />
        <Route path="account/reviews" element={<MyReviewsPage />} />
        <Route path="account/feedback" element={<SendFeedbackPage />} />
        <Route path="partner-hub" element={<PartnerHubPage />} />
        <Route path="seller-hub" element={<Navigate to="/partner-hub" replace />} />
        <Route path="seller-enquiry" element={<SellerHubPage />} />
        <Route path="seller" element={<Navigate to="/partner-dashboard" replace />} />
        <Route path="partner-dashboard" element={<SellerDashboard />} />
        <Route path="admin" element={<Navigate to="/admin-dashboard" replace />} />
        <Route path="rentals" element={<PlannedModulePage title="Rentals" />} />
        <Route path="real-estate" element={<PlannedModulePage title="Real Estate" />} />
        <Route path="designs" element={<PlannedModulePage title="Designs and Professionals" />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </>
  );
}
