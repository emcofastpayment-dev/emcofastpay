// src/pages/legal/Terms.jsx
import { Link } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import { BRAND } from "../../lib/brand";

export default function Terms() {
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
          <FileText className="w-4 h-4" />
        </div>
        <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600">
          Legal
        </p>
      </div>

      <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink-900 tracking-tight">
        Terms of Service
      </h1>
      <p className="text-sm text-ink-500 mt-2">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-8 text-[13.5px] text-ink-700 leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            1. Who we are
          </h2>
          <p>
            {BRAND.name} is a marketplace platform that lets sellers in Ghana
            open a storefront, list products, and accept payments from buyers.
            We provide the technology — the storefront, the checkout, the
            payment flow — but we are not the seller of the goods you buy.
            The contract of sale is between the buyer and the seller.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            2. Using {BRAND.name}
          </h2>
          <p>
            You may use {BRAND.name} only if you can form a binding contract
            under Ghanaian law. You agree to give accurate information when
            you create an account, and to keep your login details secure.
            You are responsible for everything that happens under your
            account.
          </p>
          <p className="mt-2">
            You must not use the platform to sell illegal goods, counterfeit
            products, stolen items, or anything that breaks Ghanaian law. We
            may remove a listing or suspend a store if we reasonably believe
            it breaks these rules.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            3. Buying on {BRAND.name}
          </h2>
          <p>
            When you buy from a seller's store, you are buying directly from
            that seller. The seller is responsible for the product, its
            quality, and delivering it to you. {BRAND.name} processes your
            payment and passes the seller's share to them.
          </p>
          <p className="mt-2">
            Prices are shown in Ghanaian Cedis (GHS). The full price —
            including any delivery fee the seller charges — is shown before
            you pay. Paystack processes card and Mobile Money payments. By
            paying, you authorise the charge.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            4. Returns and refunds
          </h2>
          <p>
            Each seller sets their own return and refund policy. That policy
            is shown on the seller's store page and applies to your purchase.
            If a seller does not publish one, the default position is that
            goods may be returned within 7 days of delivery if they are
            unused and in their original condition.
          </p>
          <p className="mt-2">
            If you have a problem with an order — the item never arrived,
            arrived damaged, or is not what was described — contact the
            seller first. If you and the seller cannot agree, contact us and
            we will look at the evidence from both sides and make a decision.
          </p>
          <p className="mt-2">
            Under Ghana's Electronic Transactions Act, 2008 (Act 772), you
            have a right to cancel a transaction within 14 days of receiving
            goods, or 7 days for services, without giving a reason. The only
            charge a seller may levy is the direct cost of returning the
            goods. This right does not apply to certain items — perishable
            goods, custom-made items, unsealed software, or items that cannot
            be returned for hygiene reasons.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            5. Seller obligations
          </h2>
          <p>
            Sellers are independent businesses. They decide what to list,
            what to charge, and how to deliver. They must describe products
            honestly, show real photographs, disclose condition, and deliver
            within the timeframe they promise.
          </p>
          <p className="mt-2">
            Sellers must not list counterfeit goods, items they do not have
            the right to sell, or anything prohibited by Ghanaian law. They
            must comply with all applicable taxes, including VAT where their
            turnover meets the registration threshold.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            6. Payments and payouts
          </h2>
          <p>
            Buyer payments are processed by Paystack. Paystack charges a
            transaction fee, which is deducted before the seller's share is
            calculated. {BRAND.name} also takes a commission on each sale,
            at the rate shown on the seller's plan.
          </p>
          <p className="mt-2">
            Paystack settles to {BRAND.name} on a T+1 basis — the next
            working day. Seller payouts and referral earnings are released
            within 24 hours of the settlement, excluding weekends and public
            holidays. Money is never paid out on the same day a sale is made.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            7. Limitation of liability
          </h2>
          <p>
            {BRAND.name} provides the platform "as is". We do not guarantee
            that the service will be uninterrupted or error-free. We are not
            liable for the quality, safety, or legality of goods sold by
            sellers, or for any loss arising from a seller's failure to
            deliver.
          </p>
          <p className="mt-2">
            Where we are liable to you, our liability is limited to the
            amount you paid for the order in question.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            8. Changes to these terms
          </h2>
          <p>
            We may update these terms from time to time. If we make a
            significant change, we will notify you by email or by posting a
            notice on the site. Continuing to use {BRAND.name} after a change
            means you accept the updated terms.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            9. Contact
          </h2>
          <p>
            Questions about these terms? Email{" "}
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="text-brand-600 hover:underline"
            >
              {BRAND.supportEmail}
            </a>{" "}
            or message us on WhatsApp.
          </p>
        </section>
      </div>
    </div>
  );
}