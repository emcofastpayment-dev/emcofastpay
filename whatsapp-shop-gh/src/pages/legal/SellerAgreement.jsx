// src/pages/legal/SellerAgreement.jsx
import { Link } from "react-router-dom";
import { ArrowLeft, Store } from "lucide-react";
import { BRAND } from "../../lib/brand";

export default function SellerAgreement() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900 mb-8"
      >
        <ArrowLeft className="w-4 h-4" /> Back to home
      </Link>

      <div className="flex items-center gap-3 mb-2">
        <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 grid place-items-center">
          <Store className="w-4 h-4" />
        </div>
        <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600">
          Legal
        </p>
      </div>

      <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink-900 tracking-tight">
        Seller Agreement
      </h1>
      <p className="text-sm text-ink-500 mt-2">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-8 text-[13.5px] text-ink-700 leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            1. Your relationship with {BRAND.name}
          </h2>
          <p>
            You sell as an independent business. You decide what to list,
            what to charge, and how to deliver. {BRAND.name} provides the
            platform — the storefront, the checkout, the payment flow. We are
            not your employer, agent, or partner. We do not own your
            inventory. We are not a party to the sale contract between you
            and your buyer.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            2. Your account
          </h2>
          <p>
            You must give accurate information when you register, including
            your real name, a working phone number, and a MoMo account you
            are authorised to use. You are responsible for everything that
            happens under your account. Keep your password safe.
          </p>
          <p className="mt-2">
            You must not create an account using someone else's identity, or
            use a MoMo account that does not belong to you. We may suspend
            your account if we reasonably believe the information you gave us
            is false.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            3. Your listings
          </h2>
          <p>Every listing must be accurate. That means:</p>
          <ul className="mt-2 space-y-1.5 list-disc list-inside">
            <li>
              The photographs show the item the buyer will receive, or fairly
              represent it
            </li>
            <li>The price shown is the price you are willing to sell at</li>
            <li>
              The condition is disclosed — used, refurbished, damaged, near
              expiry, or sold as seen
            </li>
            <li>
              Anything a buyer needs to know before buying is disclosed:
              size, weight, quantity, ingredients, materials, compatibility,
              warranty, age restrictions
            </li>
          </ul>
          <p className="mt-2">
            You must not misrepresent what you are selling. You must not
            list counterfeit goods, items that infringe someone else's
            trademark or copyright, or goods you know to be stolen.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            4. What you may sell
          </h2>
          <p>
            You are responsible for making sure you are legally entitled to
            sell every item you list. Some goods require a licence or permit
            in Ghana — pharmaceuticals, food, cosmetics, and certain
            electronics are examples. If you list a restricted item without
            the required authorisation, we may remove it and suspend your
            store.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            5. Orders and fulfilment
          </h2>
          <p>
            When a buyer pays, you must fulfil the order within the timeframe
            you promised on your store page. If you cannot fulfil an order —
            the item is out of stock, or you cannot deliver to the buyer's
            location — contact the buyer and {BRAND.name} support immediately.
            Do not silently cancel orders.
          </p>
          <p className="mt-2">
            You are responsible for packaging the item securely. If an item
            arrives damaged because of poor packaging, you bear the cost.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            6. Fees and payouts
          </h2>
          <p>
            {BRAND.name} charges a commission on each sale. The rate depends
            on your plan and is shown on your dashboard. The commission is
            calculated when the buyer checks out and is deducted from the
            payment before your share is calculated. You never pay it
            separately — it never reaches you.
          </p>
          <p className="mt-2">
            Paystack charges a transaction fee (currently 1.95% for Ghanaian
            local transactions). This is deducted before the commission is
            calculated. Paystack settles to {BRAND.name} on a T+1 basis — the
            next working day. Your payout is released within 24 hours of that
            settlement, excluding weekends and public holidays.
          </p>
          <p className="mt-2">
            If a sale is refunded, the commission on that sale is reversed.
            If the refund is partial, the commission stands on the full sale
            amount unless otherwise agreed.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            7. Refunds and disputes
          </h2>
          <p>
            You set your own return and refund policy, which must be shown on
            your store page. If a buyer has a problem with an order, they
            will contact you first. If you cannot resolve it between you,{" "}
            {BRAND.name} may step in and make a decision based on the
            evidence from both sides.
          </p>
          <p className="mt-2">
            Under Ghana's Electronic Transactions Act, 2008 (Act 772), buyers
            have a right to cancel a transaction within 14 days of receiving
            goods (7 days for services) without giving a reason. You must
            honour that right. The only charge you may levy is the direct
            cost of returning the goods.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            8. Taxes
          </h2>
          <p>
            You are responsible for filing and paying all taxes on your
            sales, including VAT where your turnover meets the registration
            threshold. {BRAND.name} does not calculate or withhold tax on
            your behalf.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            9. Suspension and termination
          </h2>
          <p>
            We may suspend or close your store if you break this agreement,
            list prohibited items, receive repeated buyer complaints, or
            engage in fraudulent activity. Where we can, we will tell you why
            and give you a chance to respond. If we close your store, any
            unpaid balance owed to you will be paid out after a 30-day hold
            period to cover potential refunds.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            10. Liability
          </h2>
          <p>
            You are responsible for the products you sell and for any harm
            they cause. You agree to indemnify {BRAND.name} against claims
            arising from your listings, your products, or your failure to
            deliver. {BRAND.name} is not liable for any indirect loss or
            loss of profit arising from your use of the platform.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            11. Changes to this agreement
          </h2>
          <p>
            We may update this agreement from time to time. If we make a
            significant change, we will notify you by email. Continuing to
            sell on {BRAND.name} after a change means you accept the updated
            agreement.
          </p>
        </section>
      </div>
    </div>
  );
}