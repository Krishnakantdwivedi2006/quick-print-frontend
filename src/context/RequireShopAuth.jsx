import { Navigate, useLocation, useParams } from "react-router-dom";
import { useShopAuth } from "./authContext";

export default function RequireShopAuth({ children, allowSetup = false }) {
  const { isAuthenticated, isSetupVerified, user } = useShopAuth();
  const location = useLocation();
  const { shopSlug } = useParams();

  if (!isAuthenticated && !(allowSetup && isSetupVerified)) {
    return <Navigate to="/shop/login" replace state={{ from: location }} />;
  }

  if (user?.shopSlug && shopSlug && user.shopSlug !== shopSlug) {
    return <Navigate to={`/shop/${user.shopSlug}/dashboard`} replace />;
  }

  return children;
}
