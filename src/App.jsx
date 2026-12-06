import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Route,
  Routes,
} from "react-router-dom";
import "./styles/theme.css";
import { AuthProvider } from "./context/authContext.jsx";
import RequireShopAuth from "./context/RequireShopAuth.jsx";
import { ThemeProvider } from "./context/themeContext.js";

import LandingPage from "./aboutApp/LandingPage.jsx";
import NotFound from "./shop/NotFound.jsx";
import LoadingSkeleton from "./components/LoadingSkeleton.jsx";

const ShopDashboard = lazy(() => import("./shop/ShopDashboard.jsx"));
const ShopLoginPage = lazy(() => import("./shop/ShopLoginPage.jsx"));
const NearbyShopsPage = lazy(() => import("./aboutApp/NearbyShopsPage.jsx"));
const AccountDetail = lazy(() => import("./shop/AccountDetail.jsx"));
const ShopDescriptionPage = lazy(() => import("./shop/ShopDescriptionPage.jsx"));
const ShopDetailPage = lazy(() => import("./shop/ShopDetailPage.jsx"));
const UserPage = lazy(() => import("./user/UserPage.jsx"));
const ShopSubscriptionPage = lazy(() => import("./shop/ShopSubscriptionPage.jsx"));
const AdminPage = lazy(() => import("./shop/AdminPage.jsx"));
const Contact = lazy(() => import("./pages/Contact.jsx"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy.jsx"));
const Terms = lazy(() => import("./pages/Terms.jsx"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy.jsx"));

function PageLoader() {
  return <LoadingSkeleton variant="page" label="Loading page" />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/nearby-shops" element={<NearbyShopsPage />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/refund-policy" element={<RefundPolicy />} />

              <Route path="/shop/login" element={<ShopLoginPage />} />
              <Route path="/admin" element={<AdminPage />} />

              <Route
                path="/shop/onboarding/account"
                element={<RequireShopAuth><AccountDetail /></RequireShopAuth>}
              />
              <Route
                path="/shop/onboarding/details"
                element={<RequireShopAuth><ShopDetailPage /></RequireShopAuth>}
              />

              <Route
                path="/shop/onboarding/description"
                element={<RequireShopAuth><ShopDescriptionPage /></RequireShopAuth>}
              />

              <Route
                path="/shop/:shopSlug/dashboard"
                element={<RequireShopAuth><ShopDashboard /></RequireShopAuth>}
              />
              <Route
                path="/shop/:shopSlug/subscription"
                element={<RequireShopAuth><ShopSubscriptionPage /></RequireShopAuth>}
              />

              <Route path="/not-found" element={<NotFound message="This shop could not be found or is no longer available." />} />
              <Route path="/shop/:shopSlug" element={<UserPage />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
