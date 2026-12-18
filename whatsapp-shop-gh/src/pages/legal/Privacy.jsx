// src/pages/legal/Privacy.jsx
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BRAND } from "../../lib/brand";

export default function Privacy() {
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
          <ShieldCheck className="w-4 h-4" />
        </div>
        <p className="text-[10.5px] font-medium uppercase tracking-wider text-brand-600">
          Legal
        </p>
      </div>

      <h1 className="text-2xl sm:text-3xl font-display font-semibold text-ink-900 tracking-tight">
        Privacy Policy
      </h1>
      <p className="text-sm text-ink-500 mt-2">
        Last updated: December 2026
      </p>

      <div className="mt-8 space-y-8 text-[13.5px] text-ink-700 leading-relaxed">
        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            1. Who is responsible for your data
          </h2>
          <p>
            {BRAND.name} is the data controller for the personal information
            described in this policy. We are based in Accra, Ghana. You can
            reach us at{" "}
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="text-brand-600 hover:underline"
            >
              {BRAND.supportEmail}
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            2. What we collect
          </h2>
          <p>We collect information you give us directly:</p>
          <ul className="mt-2 space-y-1.5 list-disc list-inside">
            <li>
              <strong>Account details</strong> — your name, email address,
              phone number, and password when you register as a seller or
              ambassador.
            </li>
            <li>
              <strong>Store details</strong> — your shop name, description,
              location, MoMo payout details, and product listings.
            </li>
            <li>
              <strong>Order details</strong> — what you buy, who you buy
              from, and the delivery information you provide at checkout.
            </li>
            <li>
              <strong>Payment references</strong> — the transaction reference
              Paystack returns. We do not store your full card number or
              MoMo PIN.
            </li>
          </ul>
          <p className="mt-2">
            We also collect some information automatically: your IP address,
            browser type, and pages you visit on {BRAND.name}. This helps us
            keep the platform secure and understand how it is used.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            3. Why we use it
          </h2>
          <p>We use your personal data to:</p>
          <ul className="mt-2 space-y-1.5 list-disc list-inside">
            <li>Create and manage your account</li>
            <li>Process orders and payments</li>
            <li>Send you order updates and receipts</li>
            <li>Calculate and pay referral earnings</li>
            <li>Prevent fraud and keep the platform secure</li>
            <li>Comply with our legal obligations under Ghanaian law</li>
          </ul>
          <p className="mt-2">
            If you opted in to marketing emails, we use your email address to
            send you seller tips and {BRAND.name} news. You can unsubscribe at
            any time using the link in the email.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            4. Who we share it with
          </h2>
          <p>
            We share data with the service providers that make {BRAND.name}
            work:
          </p>
          <ul className="mt-2 space-y-1.5 list-disc list-inside">
            <li>
              <strong>Paystack</strong> — to process payments and send
              payouts to sellers, referrers, and ambassadors.
            </li>
            <li>
              <strong>MongoDB Atlas</strong> — our database host.
            </li>
            <li>
              <strong>Render</strong> — our backend hosting provider.
            </li>
            <li>
              <strong>Cloudflare</strong> — our frontend host and CDN.
            </li>
          </ul>
          <p className="mt-2">
            When you buy from a seller, we share your name, delivery
            information, and order details with that seller so they can fulfil
            the order. We do not sell your personal data to anyone.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            5. How long we keep it
          </h2>
          <p>
            We keep account data for as long as your account is active. Order
            and payment records are kept for 6 years, which is the period we
            need to comply with Ghanaian tax and accounting rules. Marketing
            data is kept until you unsubscribe.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            6. Your rights
          </h2>
          <p>
            Under the Data Protection Act, 2012 (Act 843), you have the right
            to:
          </p>
          <ul className="mt-2 space-y-1.5 list-disc list-inside">
            <li>Ask what personal data we hold about you</li>
            <li>Ask us to correct data that is wrong</li>
            <li>Ask us to delete data we no longer need</li>
            <li>Object to processing for direct marketing</li>
            <li>Ask us to transfer your data to another service</li>
          </ul>
          <p className="mt-2">
            To exercise any of these rights, email{" "}
            <a
              href={`mailto:${BRAND.supportEmail}`}
              className="text-brand-600 hover:underline"
            >
              {BRAND.supportEmail}
            </a>
            . We will respond within 30 days. If you are not satisfied with our
            response, you can complain to the Data Protection Commission.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            7. Security
          </h2>
          <p>
            We use industry-standard measures to protect your data, including
            encrypted connections (HTTPS), hashed passwords, and access
            controls on our database. No system is perfectly secure, but we
            take this seriously and review our safeguards regularly.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ink-900 mb-2">
            8. Changes to this policy
          </h2>
          <p>
            If we change this policy, we will update the date at the top and,
            where the change is significant, notify you by email. Continuing
            to use {BRAND.name} after a change means you accept the updated
            policy.
          </p>
        </section>
      </div>
    </div>
  );
}