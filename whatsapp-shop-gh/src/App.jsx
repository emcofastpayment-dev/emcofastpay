// src/App.jsx
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { useEffect, useState } from "react";

import MarketingLayout from "./components/layout/MarketingLayout";
import SellerLayout from "./components/layout/SellerLayout";
import AdminLayout from "./components/layout/AdminLayout";
import AmbassadorLayout from "./components/layout/AmbassadorLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import ChatLauncher from "./components/chat/ChatLauncher";

import Home from "./pages/marketing/Home";
import Pricing from "./pages/marketing/Pricing";
import About from "./pages/marketing/About";
import Contact from "./pages/marketing/Contact";
import BecomeAmbassador from "./pages/marketing/BecomeAmbassador";
import Blog from "./pages/marketing/Blog";
import BlogPost from "./pages/marketing/BlogPost";
import BlogCategory from "./pages/marketing/BlogCategory";
import BlogTag from "./pages/marketing/BlogTag";
import BlogAuthor from "./pages/marketing/BlogAuthor";
import Careers from "./pages/marketing/Careers";
import Brand from "./pages/marketing/Brand";

import Terms from "./pages/legal/Terms";
import Privacy from "./pages/legal/Privacy";
import SellerAgreement from "./pages/legal/SellerAgreement";

import Login from "./pages/auth/Login";
import RegisterSeller from "./pages/auth/RegisterSeller";
import RegisterAmbassador from "./pages/auth/RegisterAmbassador";
import ForgotPassword from "./pages/auth/ForgotPassword";

import Onboarding from "./pages/seller/Onboarding";
import SellerDashboard from "./pages/seller/Dashboard";
import Stores from "./pages/seller/Stores";
import StoreEditor from "./pages/seller/StoreEditor";
import StoreQRSheets from "./pages/seller/StoreQRSheets";
import SellerOrders from "./pages/seller/Orders";
import SellerPlan from "./pages/seller/Plan";
import Payouts from "./pages/seller/Payouts";
import PaymentHistory from "./pages/seller/PaymentHistory";
import AccountSettings from "./pages/seller/AccountSettings";
import SellerReferrals from "./pages/seller/Referrals";
import SellerTestimonials from "./pages/seller/Testimonials";

import AmbassadorDashboard from "./pages/ambassador/AmbassadorDashboard";
import AmbassadorReferees from "./pages/ambassador/AmbassadorReferees";
import AmbassadorEarnings from "./pages/ambassador/AmbassadorEarnings";
import AmbassadorWithdrawals from "./pages/ambassador/AmbassadorWithdrawals";
import AmbassadorPayoutSettings from "./pages/ambassador/AmbassadorPayoutSettings";
import AmbassadorTestimonials from "./pages/ambassador/AmbassadorTestimonials";

import AdminDashboard from "./pages/admin/Dashboard";
import AdminSellers from "./pages/admin/Sellers";
import AdminOrders from "./pages/admin/Orders";
import AdminCommissions from "./pages/admin/Commissions";
import AdminSettings from "./pages/admin/Settings";
import AdminStoreApprovals from "./pages/admin/StoreApprovals";
import AdminStorePreview from "./pages/admin/StorePreview";
import AdminPayouts from "./pages/admin/AdminPayouts";
import AdminReferrals from "./pages/admin/AdminReferrals";
import AdminAmbassadors from "./pages/admin/AdminAmbassadors";
import AdminTestimonials from "./pages/admin/AdminTestimonials";

import BuyerStorePage from "./pages/buyer/StorePage";
import Checkout from "./pages/buyer/Checkout";
import PaymentSuccess from "./pages/buyer/PaymentSuccess";
import AllStores from "./pages/buyer/AllStores";
import MyOrders from "./pages/buyer/MyOrders";
import Marketplace from "./pages/buyer/Marketplace";
import MarketplaceProduct from "./pages/buyer/MarketplaceProduct";

import { ensureAdmin } from "./lib/store";
import { connectSocket, disconnectSocket } from "./lib/socket";
import ResetPassword from "./pages/auth/ResetPassword";
import AdminChat from "./pages/admin/AdminChat";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}

function BuyerStoreRoute() {
  const { slug } = useParams();
  return <BuyerStorePage key={slug} />;
}

function StoreQRSheetsRoute() {
  const { slug } = useParams();
  return <StoreQRSheets key={slug} />;
}

function MarketplaceProductRoute() {
  const { slug, productId } = useParams();
  return <MarketplaceProduct key={`${slug}:${productId}`} />;
}

/*
  Routes where the floating chat bubble should NOT appear.

  Only the admin console is excluded — admin already has a
  dedicated /admin/chat page for answering visitor conversations,
  so the public launcher would be redundant there.

  Everywhere else (marketing pages, marketplace, buyer pages,
  checkout, auth pages, seller console, ambassador dashboard)
  the bubble shows.
*/
const HIDE_CHAT_PREFIXES = ["/admin"];

function shouldShowChat(pathname) {
  if (!pathname) return true;
  return !HIDE_CHAT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default function App() {
  const [blockedNotice, setBlockedNotice] = useState(null);
  const location = useLocation();

  useEffect(() => {
    ensureAdmin().catch(() => {});
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("sikashop_token");
    if (token) {
      connectSocket();
    } else {
      disconnectSocket();
    }

    function onUnauthorized() {
      disconnectSocket();
    }
    window.addEventListener("sikashop:unauthorized", onUnauthorized);

    return () => {
      window.removeEventListener("sikashop:unauthorized", onUnauthorized);
    };
  }, []);

  useEffect(() => {
    function onBlocked(e) {
      const { message, reason, permanent } = e.detail || {};
      setBlockedNotice({
        message: message || "Your account has been blocked.",
        reason: reason || "",
        permanent: !!permanent,
      });
      disconnectSocket();
    }

    window.addEventListener("sikashop:blocked", onBlocked);
    return () => window.removeEventListener("sikashop:blocked", onBlocked);
  }, []);

  const showChat = shouldShowChat(location.pathname);

  return (
    <>
      <ScrollToTop />

      {blockedNotice && (
        <div className="fixed inset-0 z-[999] bg-black/70 grid place-items-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 grid place-items-center mb-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900">
              {blockedNotice.permanent ? "Account deleted" : "Account blocked"}
            </h2>
            <p className="text-sm text-gray-600 mt-2">{blockedNotice.message}</p>
            {blockedNotice.reason &&
              blockedNotice.reason !== blockedNotice.message && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2 mt-3">
                  <strong>Reason:</strong> {blockedNotice.reason}
                </p>
              )}
            <a
              href="/login"
              onClick={(ev) => {
                ev.preventDefault();
                setBlockedNotice(null);
                disconnectSocket();
                window.location.assign("/login");
              }}
              className="mt-4 inline-flex items-center justify-center w-full h-10 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800"
            >
              Go to login
            </a>
          </div>
        </div>
      )}

      <Routes>
        <Route path="/marketplace" element={<MarketingLayout><Marketplace /></MarketingLayout>} />
        <Route
          path="/marketplace/:slug/:productId"
          element={<MarketingLayout><MarketplaceProductRoute /></MarketingLayout>}
        />

        <Route path="/s/:slug" element={<BuyerStoreRoute />} />
        <Route path="/buy/:slug/:productId" element={<Checkout />} />
        <Route path="/buy/:slug/success" element={<PaymentSuccess />} />
        <Route path="/stores" element={<AllStores />} />
        <Route path="/my-orders" element={<MyOrders />} />

        <Route path="/" element={<MarketingLayout><Home /></MarketingLayout>} />
        <Route path="/pricing" element={<MarketingLayout><Pricing /></MarketingLayout>} />
        <Route path="/about" element={<MarketingLayout><About /></MarketingLayout>} />
        <Route path="/contact" element={<MarketingLayout><Contact /></MarketingLayout>} />
        <Route path="/careers" element={<MarketingLayout><Careers /></MarketingLayout>} />
        <Route path="/brand" element={<MarketingLayout><Brand /></MarketingLayout>} />

        {/* Legal pages */}
        <Route path="/terms" element={<MarketingLayout><Terms /></MarketingLayout>} />
        <Route path="/privacy" element={<MarketingLayout><Privacy /></MarketingLayout>} />
        <Route path="/seller-agreement" element={<MarketingLayout><SellerAgreement /></MarketingLayout>} />

        {/* Blog — index + taxonomy pages first, then the post catch-all */}
        <Route path="/blog" element={<MarketingLayout><Blog /></MarketingLayout>} />
        <Route path="/blog/category/:slug" element={<MarketingLayout><BlogCategory /></MarketingLayout>} />
        <Route path="/blog/tag/:slug" element={<MarketingLayout><BlogTag /></MarketingLayout>} />
        <Route path="/blog/author/:slug" element={<MarketingLayout><BlogAuthor /></MarketingLayout>} />
        <Route path="/blog/:slug" element={<MarketingLayout><BlogPost /></MarketingLayout>} />

        {/* Ambassador public pages */}
        <Route
          path="/ambassador"
          element={<MarketingLayout><BecomeAmbassador /></MarketingLayout>}
        />
        <Route
          path="/ambassador/register"
          element={<RegisterAmbassador />}
        />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<RegisterSeller />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/seller/onboarding"
          element={<ProtectedRoute role="seller"><Onboarding /></ProtectedRoute>}
        />
        <Route
          path="/seller"
          element={<ProtectedRoute role="seller"><SellerLayout><SellerDashboard /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/stores"
          element={<ProtectedRoute role="seller"><SellerLayout><Stores /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/stores/:slug"
          element={<ProtectedRoute role="seller"><SellerLayout><StoreEditor /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/stores/:slug/qr-sheets"
          element={<ProtectedRoute role="seller"><SellerLayout><StoreQRSheetsRoute /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/orders"
          element={<ProtectedRoute role="seller"><SellerLayout><SellerOrders /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/plan"
          element={<ProtectedRoute role="seller"><SellerLayout><SellerPlan /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/payouts"
          element={<ProtectedRoute role="seller"><SellerLayout><Payouts /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/payments"
          element={<ProtectedRoute role="seller"><SellerLayout><PaymentHistory /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/referrals"
          element={<ProtectedRoute role="seller"><SellerLayout><SellerReferrals /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/testimonials"
          element={<ProtectedRoute role="seller"><SellerLayout><SellerTestimonials /></SellerLayout></ProtectedRoute>}
        />
        <Route
          path="/seller/settings"
          element={<ProtectedRoute role="seller"><SellerLayout><AccountSettings /></SellerLayout></ProtectedRoute>}
        />

        {/* Ambassador dashboard — Overview + sub-pages share one layout */}
        <Route
          path="/ambassador/dashboard"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorDashboard />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ambassador/dashboard/referees"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorReferees />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ambassador/dashboard/earnings"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorEarnings />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ambassador/dashboard/withdrawals"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorWithdrawals />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ambassador/dashboard/testimonials"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorTestimonials />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/ambassador/dashboard/settings"
          element={
            <ProtectedRoute role="ambassador">
              <AmbassadorLayout>
                <AmbassadorPayoutSettings />
              </AmbassadorLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminDashboard /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/stores"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminStoreApprovals /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/stores/:slug/preview"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminStorePreview /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/sellers"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminSellers /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/orders"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminOrders /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/chat"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminChat /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/payouts"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminPayouts /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/commissions"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminCommissions /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/referrals"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminReferrals /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/ambassadors"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminAmbassadors /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/testimonials"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminTestimonials /></AdminLayout></ProtectedRoute>}
        />
        <Route
          path="/admin/settings"
          element={<ProtectedRoute role="admin"><AdminLayout><AdminSettings /></AdminLayout></ProtectedRoute>}
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Floating chat — shown on every page except the admin console
          (admin uses /admin/chat for real visitor conversations). */}
      {showChat && <ChatLauncher />}
    </>
  );
}