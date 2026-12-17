// backend/models/PaystackEvent.js
import mongoose from "mongoose";

const paystackEventSchema = new mongoose.Schema(
  {
    /*
      Unique idempotency key for THIS event delivery.

      Webhooks:   String(event.data.id)  ← Paystack's numeric event id
      Verify:     `verify_${reference}_${status}`

      Paystack retries the same event on 5xx, and the id is preserved
      across retries — so a unique index on eventKey lets us ack
      duplicates without double-processing.

      NOTE: reference alone is NOT unique. A single charge produces
      multiple events (charge.success, then later transfer.success /
      transfer.failed / refund.processed), all sharing one reference.
    */
    eventKey: { type: String, required: true },

    /*
      Paystack reference. Indexed but not unique — many events can
      share a reference. Use eventKey for idempotency.
    */
    reference: { type: String, default: "", index: true },

    /*
      What kind of charge this event belongs to.
      "unknown" covers verify rows written before metadata resolves,
      or test charges with no metadata.
    */
    kind: {
      type: String,
      enum: ["plan", "order", "unknown"],
      default: "unknown",
      index: true,
    },

    /*
      Raw Paystack event name, e.g. "charge.success",
      "transfer.success", "refund.processed". Empty for verify rows.
    */
    event: { type: String, default: "", index: true },

    /*
      Optional audit fields. Not required because non-charge events
      (transfer.*, refund.*) may not carry a top-level amount, and
      their status vocabulary differs from charge events.
    */
    amountPesewas: { type: Number, default: 0 },
    currency: { type: String, default: "GHS" },
    status: { type: String, default: "", index: true },
    channel: { type: String, default: "" },
    email: { type: String, default: "", index: true },

    /*
      Metadata from Paystack (kind, orderId, planId, userId, etc.).
      Kept as Mixed because the shape varies per event.
    */
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },

    /*
      The local document this event was applied to. Uses refPath so
      `.populate("creditedTo")` resolves to the right model.
    */
    creditedKind: {
      type: String,
      enum: ["Payment", "Order", null],
      default: null,
    },
    creditedTo: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "creditedKind",
      default: null,
    },

    /*
      Set when the handler finishes mutating the Payment/Order.
      Null means "stored but not yet processed" — useful for
      spotting wedged events without re-reading server logs.
    */
    processedAt: { type: Date, default: null },
    processError: { type: String, default: "" },

    verifiedAt: { type: Date, default: Date.now },

    /*
      Optional raw payload for debugging. The webhook handler decides
      whether to populate this (typically only in non-production).
      Guarded at write time so it can't blow up the collection size.
    */
    raw: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

/*
  Idempotency: one row per event delivery. Replays of the same
  webhook from Paystack hit this and are ack'd without re-processing.
*/
paystackEventSchema.index({ eventKey: 1 }, { unique: true });

/*
  Audit / lookup indexes.
*/
paystackEventSchema.index({ reference: 1, verifiedAt: -1 });
paystackEventSchema.index({ kind: 1, status: 1, verifiedAt: -1 });
paystackEventSchema.index({ email: 1, verifiedAt: -1 });
paystackEventSchema.index({ processedAt: 1 }); // find unprocessed events

/*
  Retention — drop events after 180 days. Comment this out if you
  need indefinite retention (e.g. for a legally required audit trail).
*/
paystackEventSchema.index(
  { verifiedAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 180 }
);

export default mongoose.model("PaystackEvent", paystackEventSchema);