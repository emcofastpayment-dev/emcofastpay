import { useCallback, useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";

const ORDERS_STORAGE_KEY = "sika_orders_frontend_v1";

function readBuyerOrderCount() {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(ORDERS_STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(stored)) return 0;

    const references = new Set(
      stored
        .map((order) =>
          String(order?.reference || order?.referenceCode || "").trim()
        )
        .filter(Boolean)
    );

    // Keep a useful count even for older records without a reference field.
    return references.size || stored.length;
  } catch (error) {
    console.error("Unable to read buyer order count:", error);
    return 0;
  }
}

/**
 * Buyer Orders shortcut.
 *
 * A native anchor is intentional here: it performs a complete navigation to
 * /my-orders. This ensures the MyOrders page mounts and reads localStorage
 * immediately, instead of relying on a client-side route transition that may
 * not be updating correctly in the current app setup.
 */
export default function BuyerOrdersLink({
  className = "",
  iconClassName = "w-4 h-4",
  label = "My Orders",
  compact = false,
  showCount = true,
}) {
  const [count, setCount] = useState(readBuyerOrderCount);

  const refreshCount = useCallback(() => {
    setCount(readBuyerOrderCount());
  }, []);

  useEffect(() => {
    refreshCount();

    const handleStorage = (event) => {
      if (!event.key || event.key === ORDERS_STORAGE_KEY) {
        refreshCount();
      }
    };

    const handleFocus = () => refreshCount();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshCount();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pageshow", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pageshow", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshCount]);

  return (
    <a
      href="/my-orders"
      onClick={refreshCount}
      className={`relative inline-flex items-center justify-center gap-2 transition ${className}`}
      aria-label={
        count > 0
          ? `My Orders, ${count} saved orders`
          : "My Orders"
      }
      title="View your orders"
    >
      <span className="relative inline-flex items-center justify-center">
        <ClipboardList className={iconClassName} strokeWidth={2} />

        {showCount && count > 0 && (
          <span className="absolute -right-2 -top-2 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[9px] leading-[17px] text-center font-bold ring-2 ring-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>

      {!compact && <span>{label}</span>}
    </a>
  );
}
