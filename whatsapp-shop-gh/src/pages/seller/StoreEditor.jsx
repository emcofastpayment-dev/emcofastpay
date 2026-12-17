// src/pages/seller/StoreEditor.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Save, Trash2, ExternalLink, Plus, AlertCircle,
  ChevronDown, ChevronUp, Image as ImageIcon, Tag, Package,
  Ruler, Palette, ScanLine, X, Loader2,
  Clock, CheckCircle2, XCircle, Send,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Input from "../../components/ui/Input";
import Toast from "../../components/ui/Toast";
import ImageUpload from "../../components/ui/ImageUpload";
import Image from "../../components/ui/Image";
import { STORE_CATEGORIES, SOCIAL_NETWORKS } from "../../lib/brand";
import {
  currentUser, findStore, findStoreAsync, updateStore, deleteStore,
  resubmitStore,
} from "../../lib/store";
import { normalizeGhPhone } from "../../lib/format";
import {
  Utensils, Shirt, Layers, Smartphone, Wifi, Sparkles,
  Stethoscope, Home as HomeIcon, Baby, Gem, Dumbbell,
  BookOpen, Wrench, GraduationCap, ShoppingBag,
} from "lucide-react";

/* CATEGORY_PROFILES */
const CATEGORY_PROFILES = {
  food: { icon: Utensils, noun: "dish", nounPlural: "dishes", helperTitle: "Food & Beverage", helperBody: "Customers want to know how long prep takes and what to expect. Fill these in and they order with confidence.", productFields: [
    { key: "prepTime", label: "Prep time", type: "select", options: ["15 min", "30 min", "45 min", "1 hour", "2+ hours"], placeholder: "How long to prepare?" },
    { key: "spiceLevel", label: "Spice level", type: "select", options: ["Mild", "Medium", "Hot", "Extra hot", "Not spicy"], placeholder: "Spice level" },
    { key: "portion", label: "Portion size", type: "select", options: ["Small", "Regular", "Large", "Family size"], placeholder: "Portion" },
  ], requiresStock: false, allowsVariants: false },
  fashion: { icon: Shirt, noun: "item", nounPlural: "items", helperTitle: "Fashion & Apparel", helperBody: "Buyers want to know sizes and colours before they order. Add them here and you'll get fewer 'do you have my size?' messages.", productFields: [
    { key: "sizes", label: "Available sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL", "Free size"] },
    { key: "colors", label: "Colours", type: "tags", placeholder: "e.g. Black, Beige, Red (comma separated)" },
    { key: "fabric", label: "Fabric / material", type: "text", placeholder: "e.g. Cotton, Kente, Linen" },
  ], requiresStock: true, allowsVariants: true },
  shoes: { icon: Layers, noun: "pair", nounPlural: "pairs", helperTitle: "Shoes & Bags", helperBody: "Shoe buyers need sizes and stock per size. Bags buyers just need colour. We handle both.", productFields: [
    { key: "sizes", label: "Available sizes", type: "multi", options: ["36","37","38","39","40","41","42","43","44","45"] },
    { key: "colors", label: "Colours", type: "tags", placeholder: "e.g. Black, Brown, White" },
    { key: "material", label: "Material", type: "text", placeholder: "e.g. Leather, Suede, Canvas" },
  ], requiresStock: true, allowsVariants: true },
  electronics: { icon: Smartphone, noun: "device", nounPlural: "devices", helperTitle: "Phones & Electronics", helperBody: "Buyers compare condition, model, and warranty. Show them and they trust you faster.", productFields: [
    { key: "brand", label: "Brand", type: "text", placeholder: "e.g. Samsung, iPhone, Tecno" },
    { key: "model", label: "Model", type: "text", placeholder: "e.g. A54, iPhone 13" },
    { key: "condition", label: "Condition", type: "select", options: ["Brand new","Like new","Used - excellent","Used - good","For parts"] },
    { key: "warranty", label: "Warranty", type: "select", options: ["No warranty","1 month","3 months","6 months","1 year"] },
  ], requiresStock: true, allowsVariants: false },
  digital: { icon: Wifi, noun: "bundle", nounPlural: "bundles", helperTitle: "Data & Airtime", helperBody: "Sell MTN, Telecel, AirtelTigo bundles without a shipping address. Buyers just pick a bundle, pay, and you deliver by SMS.", productFields: [
    { key: "network", label: "Network", type: "select", options: ["MTN","Telecel","AirtelTigo","All networks"] },
    { key: "bundleSize", label: "Bundle size", type: "text", placeholder: "e.g. 5GB, 10GB, GHS 20 airtime" },
    { key: "validity", label: "Validity", type: "select", options: ["Daily","Weekly","Monthly","Non-expiry"] },
    { key: "deliveryMode", label: "Delivery method", type: "select", options: ["Instant (by SMS)","Within 1 hour","Manual (by request)"] },
  ], requiresStock: false, allowsVariants: false, digital: true },
  beauty: { icon: Sparkles, noun: "product", nounPlural: "products", helperTitle: "Beauty & Skincare", helperBody: "Customers want to know skin type, ingredients, and shades. Add them and they buy with more confidence.", productFields: [
    { key: "shades", label: "Shades / tones", type: "tags", placeholder: "e.g. Warm beige, Deep, Natural" },
    { key: "skinType", label: "Best for", type: "select", options: ["All skin types","Oily","Dry","Combination","Sensitive"] },
    { key: "expiry", label: "Expiry date", type: "text", placeholder: "e.g. 12/2026" },
  ], requiresStock: true, allowsVariants: true },
  health: { icon: Stethoscope, noun: "product", nounPlural: "products", helperTitle: "Health & Wellness", helperBody: "Health buyers care about trust. Add clear dosages and expiry dates and you'll stand out.", productFields: [
    { key: "dosage", label: "Dosage / usage", type: "text", placeholder: "e.g. 2 tablets daily" },
    { key: "expiry", label: "Expiry date", type: "text", placeholder: "e.g. 06/2027" },
    { key: "certification", label: "Certification", type: "text", placeholder: "e.g. FDA approved, GSA certified" },
  ], requiresStock: true, allowsVariants: false },
  home: { icon: HomeIcon, noun: "item", nounPlural: "items", helperTitle: "Home & Kitchen", helperBody: "Buyers want dimensions and whether an item is fragile. Add these and delivery becomes smoother.", productFields: [
    { key: "dimensions", label: "Dimensions", type: "text", placeholder: "e.g. 40 x 30 x 20 cm" },
    { key: "material", label: "Material", type: "text", placeholder: "e.g. Wood, Ceramic, Metal" },
    { key: "fragile", label: "Delivery care", type: "select", options: ["Standard","Fragile - handle with care"] },
  ], requiresStock: true, allowsVariants: false },
  baby: { icon: Baby, noun: "item", nounPlural: "items", helperTitle: "Baby & Kids", helperBody: "Parents filter fast by age range. Show age suitability and safety notes and you'll convert more.", productFields: [
    { key: "ageRange", label: "Suitable age", type: "select", options: ["0-3 months","3-6 months","6-12 months","1-2 years","2-4 years","5+ years"] },
    { key: "safety", label: "Safety note", type: "text", placeholder: "e.g. BPA free, non-toxic" },
  ], requiresStock: true, allowsVariants: true },
  jewelry: { icon: Gem, noun: "piece", nounPlural: "pieces", helperTitle: "Jewelry & Accessories", helperBody: "Jewellery buyers want to know material and finish. Add it and they trust you faster.", productFields: [
    { key: "material", label: "Material", type: "select", options: ["Gold plated","925 silver","Stainless steel","Brass","Beads","Other"] },
    { key: "finish", label: "Finish", type: "select", options: ["Matte","Glossy","Antique","Handmade"] },
    { key: "length", label: "Length / size", type: "text", placeholder: "e.g. 45 cm" },
  ], requiresStock: true, allowsVariants: false },
  sports: { icon: Dumbbell, noun: "item", nounPlural: "items", helperTitle: "Sports & Fitness", helperBody: "Show sizes, weight, and ideal use. Buyers compare fast.", productFields: [
    { key: "sizes", label: "Sizes", type: "multi", options: ["XS","S","M","L","XL","XXL"] },
    { key: "weight", label: "Weight", type: "text", placeholder: "e.g. 5 kg" },
    { key: "useCase", label: "Best for", type: "text", placeholder: "e.g. Home workouts, Gym" },
  ], requiresStock: true, allowsVariants: true },
  books: { icon: BookOpen, noun: "book", nounPlural: "books", helperTitle: "Books & Stationery", helperBody: "Readers filter by author, edition, and language. Give them those and they'll find you.", productFields: [
    { key: "author", label: "Author", type: "text", placeholder: "e.g. Ama Ata Aidoo" },
    { key: "language", label: "Language", type: "select", options: ["English","Twi","Ga","Ewe","Hausa","French","Other"] },
    { key: "format", label: "Format", type: "select", options: ["Paperback","Hardcover","E-book"] },
  ], requiresStock: true, allowsVariants: false },
  services: { icon: Wrench, noun: "service", nounPlural: "services", helperTitle: "Services", helperBody: "Describe what you do, how long it takes, and how it's delivered. Buyers will book with confidence.", productFields: [
    { key: "duration", label: "Duration", type: "text", placeholder: "e.g. 2 hours, 1 day" },
    { key: "mode", label: "Mode", type: "select", options: ["In-person","Online","Mobile (I come to you)"] },
    { key: "whatYouGet", label: "What the buyer gets", type: "text", placeholder: "e.g. Full haircut + styling" },
  ], requiresStock: false, allowsVariants: false },
  medical: { icon: Stethoscope, noun: "session", nounPlural: "sessions", helperTitle: "Doctors & Consultation", helperBody: "Patients need clear consultation details. Add specialty, duration, and mode so they book without hesitating.", productFields: [
    { key: "specialty", label: "Specialty", type: "text", placeholder: "e.g. General practice, Pediatrics" },
    { key: "duration", label: "Session duration", type: "select", options: ["15 min","30 min","45 min","1 hour"] },
    { key: "mode", label: "Consultation mode", type: "select", options: ["In-person","Virtual (video)","Phone call"] },
  ], requiresStock: false, allowsVariants: false },
  education: { icon: GraduationCap, noun: "course", nounPlural: "courses", helperTitle: "Education & Training", helperBody: "Students want to know level, duration, and delivery. Show it clearly and enrolments go up.", productFields: [
    { key: "level", label: "Level", type: "select", options: ["Beginner","Intermediate","Advanced"] },
    { key: "duration", label: "Duration", type: "text", placeholder: "e.g. 4 weeks, 3 months" },
    { key: "delivery", label: "Delivery", type: "select", options: ["Online (live)","Online (recorded)","In-person"] },
  ], requiresStock: false, allowsVariants: false },
  other: { icon: ShoppingBag, noun: "item", nounPlural: "items", helperTitle: "General", helperBody: "You can sell anything here. Add stock so we can alert you when it's running low.", productFields: [], requiresStock: true, allowsVariants: false },
};

function profileFor(category) {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}

const emptySocials = { whatsapp: "", instagram: "", tiktok: "", facebook: "", twitter: "" };
const emptyHours = {
  mon: { open: "08:00", close: "18:00" },
  tue: { open: "08:00", close: "18:00" },
  wed: { open: "08:00", close: "18:00" },
  thu: { open: "08:00", close: "18:00" },
  fri: { open: "08:00", close: "18:00" },
  sat: { open: "09:00", close: "14:00" },
  sun: null,
};

function emptyProduct() {
  return { id: null, name: "", price: "", oldPrice: "", description: "",
    image: null, gallery: [], stock: "", sizes: [], colors: [], variants: [], fields: {} };
}

function formFromStore(store) {
  if (!store) return null;
  const socials = { ...emptySocials };
  Object.keys(socials).forEach((k) => {
    if (store.socials && store.socials[k] != null) socials[k] = store.socials[k];
  });
  const hours = {};
  Object.keys(emptyHours).forEach((day) => {
    const h = store.hours?.[day];
    hours[day] = h ? { open: h.open, close: h.close } : null;
  });
  const products = (store.products || []).length
    ? store.products.map((p) => ({
        id: p.id || null,
        name: p.name || "",
        price: p.price ?? "",
        oldPrice: p.oldPrice ?? "",
        description: p.description || "",
        image: p.image || null,
        gallery: Array.isArray(p.gallery) ? [...p.gallery] : [],
        stock: p.stock === null || p.stock === undefined ? "" : String(p.stock),
        sizes: Array.isArray(p.sizes) ? [...p.sizes] : [],
        colors: Array.isArray(p.colors) ? [...p.colors] : [],
        variants: Array.isArray(p.variants) ? [...p.variants] : [],
        fields: { ...(p.fields || {}) },
      }))
    : [emptyProduct()];

  return {
    shopName: store.shopName || "",
    whatsapp: store.whatsapp || "",
    phone: store.phone || "",
    deliveryFeeGHS:
      store.deliveryFeeGHS === null || store.deliveryFeeGHS === undefined
        ? "" : String(store.deliveryFeeGHS),
    bio: store.bio || "",
    location: store.location || "",
    category: store.category || "fashion",
    avatar: store.avatar || null,
    cover: store.cover || null,
    socials, hours, products,
  };
}

/* ================================================================
   StatusBadge
   ================================================================ */
function statusBadge(status) {
  if (status === "approved") {
    return (
      <Badge tone="success">
        <CheckCircle2 className="w-3 h-3 mr-0.5" /> Approved
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge tone="danger">
        <XCircle className="w-3 h-3 mr-0.5" /> Rejected
      </Badge>
    );
  }
  return (
    <Badge tone="warning">
      <Clock className="w-3 h-3 mr-0.5" /> In review
    </Badge>
  );
}

export default function StoreEditor() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [existing, setExisting] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);

  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busyResubmit, setBusyResubmit] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const me = await currentUser();
        if (!alive) return;
        setUser(me);

        let store = findStore(slug);
        if (!store) store = await findStoreAsync(slug);
        if (!alive) return;

        setExisting(store);
        setForm(formFromStore(store));
      } catch (err) {
        if (alive) setError(err.message || "Failed to load store.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  const profile = form ? profileFor(form.category) : profileFor("other");

  if (loading) {
    return (
      <div className="grid place-items-center py-24 text-ink-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!existing || !form || !user || existing.sellerId !== user.id) {
    return (
      <div className="text-center py-16">
        <p className="text-ink-500">Store not found.</p>
        <Link to="/seller/stores" className="text-brand-600 underline text-sm mt-2 inline-block">
          Back to stores
        </Link>
      </div>
    );
  }

  function setProductField(i, key, val) {
    setForm((f) => ({ ...f, products: f.products.map((p, j) => (j === i ? { ...p, [key]: val } : p)) }));
  }
  function setProductDynamic(i, key, val) {
    setForm((f) => ({ ...f, products: f.products.map((p, j) => j === i ? { ...p, fields: { ...(p.fields || {}), [key]: val } } : p) }));
  }
  function toggleProductArray(i, key, val) {
    setForm((f) => ({ ...f, products: f.products.map((p, j) => {
      if (j !== i) return p;
      const list = Array.isArray(p[key]) ? p[key] : [];
      return { ...p, [key]: list.includes(val) ? list.filter((v) => v !== val) : [...list, val] };
    }) }));
  }
  function setSocial(net, val) { setForm((f) => ({ ...f, socials: { ...f.socials, [net]: val } })); }
  function setHours(day, field, val) { setForm((f) => ({ ...f, hours: { ...f.hours, [day]: { ...f.hours[day], [field]: val } } })); }
  function toggleDay(day) { setForm((f) => ({ ...f, hours: { ...f.hours, [day]: f.hours[day] ? null : { open: "08:00", close: "18:00" } } })); }
  function addProduct() { setForm((f) => ({ ...f, products: [...f.products, emptyProduct()] })); }
  function removeProduct(i) { setForm((f) => ({ ...f, products: f.products.filter((_, j) => j !== i) })); }
  function addGalleryImage(i, ref) {
    setForm((f) => ({ ...f, products: f.products.map((p, j) => j === i ? { ...p, gallery: [...(p.gallery || []), ref] } : p) }));
  }
  function removeGalleryImage(i, gIdx) {
    setForm((f) => ({ ...f, products: f.products.map((p, j) => j === i ? { ...p, gallery: (p.gallery || []).filter((_, k) => k !== gIdx) } : p) }));
  }

  async function save(e) {
    e.preventDefault();
    setError("");

    if (!form.shopName.trim()) return setError("Give your store a name so buyers can find it.");
    const wa = normalizeGhPhone(form.whatsapp);
    if (!wa) return setError("Enter a valid Ghana WhatsApp number.");

    const phone = form.phone ? normalizeGhPhone(form.phone) : "";
    if (form.phone && !phone)
      return setError("That phone number doesn't look right. Leave empty or fix it.");

    const cleanProducts = form.products
      .filter((p) => p.name.trim() && Number(p.price) > 0)
      .map((p) => ({
        id: p.id || crypto.randomUUID(),
        name: p.name.trim(),
        price: Number(p.price),
        oldPrice: Number(p.oldPrice) > Number(p.price) ? Number(p.oldPrice) : 0,
        description: (p.description || "").trim(),
        image: p.image || null,
        gallery: p.gallery || [],
        stock: p.stock === "" || p.stock === null || p.stock === undefined ? null : Number(p.stock),
        sizes: p.sizes || [],
        colors: p.colors || [],
        variants: p.variants || [],
        fields: p.fields || {},
      }));

    if (cleanProducts.length === 0)
      return setError(`Add at least one ${profile.noun} with a name and a price.`);

    try {
      const updated = await updateStore(slug, {
        shopName: form.shopName, whatsapp: wa, phone,
        deliveryFeeGHS: Number(form.deliveryFeeGHS) || 0,
        bio: form.bio, location: form.location, category: form.category,
        avatar: form.avatar, cover: form.cover,
        socials: form.socials, hours: form.hours, products: cleanProducts,
      });
      setExisting(updated);
      setForm(formFromStore(updated));
      setToast({
        msg:
          updated.status === "rejected"
            ? `${updated.shopName} saved. Resubmit for review when ready.`
            : updated.status === "pending"
            ? `${updated.shopName} saved. Still in review.`
            : `${updated.shopName} updated.`,
        type: "success",
      });
    } catch (err) {
      setError(err.message || "Failed to save store.");
    }
  }

  async function handleResubmit() {
    setBusyResubmit(true);
    setError("");
    try {
      const next = await resubmitStore(slug);
      setExisting((prev) => ({ ...prev, ...next }));
      setToast({
        msg: "Submitted for review. We'll notify you when it's approved.",
        type: "success",
      });
    } catch (err) {
      setError(err.message || "Could not resubmit store.");
    } finally {
      setBusyResubmit(false);
    }
  }

  async function remove() {
    try {
      await deleteStore(slug);
      navigate("/seller/stores");
    } catch (err) {
      setError(err.message || "Failed to delete store.");
      setConfirming(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <Toast message={toast.msg} type={toast.type} onClose={() => setToast({ msg: "" })} />

      <Link to="/seller/stores" className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-brand-600">
        <ArrowLeft className="w-4 h-4" /> Back to stores
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-2xl font-display font-semibold">Edit {existing.shopName}</h1>
          {statusBadge(existing.status)}
        </div>
        <Link to={`/s/${slug}`} target="_blank" className="text-sm text-brand-600 hover:underline inline-flex items-center gap-1">
          <ExternalLink className="w-3.5 h-3.5" /> View public page
        </Link>
      </div>

      {/* Status banners */}
      {existing.status === "pending" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800 flex items-start gap-2">
          <Clock className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            <strong>In review.</strong> An admin is checking this store. You can keep
            editing — it won't be visible to buyers until approved.
          </span>
        </div>
      )}

      {existing.status === "rejected" && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800 flex items-start gap-2">
          <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Rejected by admin.</p>
            {existing.rejectionReason ? (
              <p className="text-rose-700 mt-0.5">{existing.rejectionReason}</p>
            ) : (
              <p className="text-rose-700 mt-0.5">
                Fix the issues below, save, then tap Resubmit for review.
              </p>
            )}
            <button
              type="button"
              onClick={handleResubmit}
              disabled={busyResubmit}
              className="mt-2 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium disabled:opacity-50"
            >
              {busyResubmit ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending…</>
              ) : (
                <><Send className="w-3.5 h-3.5" /> Resubmit for review</>
              )}
            </button>
          </div>
        </div>
      )}

      {existing.status === "approved" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            <strong>Approved.</strong> Your store is live
            {existing.isPublic ? "" : " (currently hidden — toggle from the Stores list)"}.
          </span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-md text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={save} className="space-y-4">
        <Card className="p-5">
          <Section title="What do you sell?" subtitle="We'll tailor the rest of the form to your trade.">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STORE_CATEGORIES.map((c) => {
                const Icon = profileFor(c.value).icon;
                const active = form.category === c.value;
                return (
                  <button key={c.value} type="button" onClick={() => setForm((f) => ({ ...f, category: c.value }))}
                    className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition ${active ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/15" : "border-line-subtle bg-white hover:border-brand-200 text-ink-700"}`}>
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="text-xs font-medium leading-tight">{c.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="rounded-lg bg-brand-50 border border-brand-200 p-3 flex items-start gap-2.5">
              <profile.icon className="w-4 h-4 text-brand-700 mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brand-900">{profile.helperTitle}</p>
                <p className="text-[11px] text-brand-800/80 mt-0.5 leading-relaxed">{profile.helperBody}</p>
              </div>
            </div>
          </Section>
        </Card>

        <Card className="p-5">
          <Section title="Make it yours" subtitle="Add a cover and a logo so buyers remember you.">
            <div className="grid sm:grid-cols-2 gap-3">
              <ImageUpload value={form.cover} onChange={(v) => setForm((f) => ({ ...f, cover: v }))} label="Cover image" aspect="banner" kind="cover" hint="Wide banner shown at the top of your store." />
              <ImageUpload value={form.avatar} onChange={(v) => setForm((f) => ({ ...f, avatar: v }))} label="Store logo" aspect="square" kind="avatar" hint="A square logo — shown on your storefront and listings." />
            </div>
          </Section>
        </Card>

        <Card className="p-5">
          <Section title="Store details" subtitle="The basics buyers will see.">
            <Input label="Store name" required value={form.shopName} onChange={(e) => setForm((f) => ({ ...f, shopName: e.target.value }))} placeholder="Your store name" />

            <div>
              <label className="block text-[13px] font-medium text-ink-700 mb-1.5">A short intro</label>
              <textarea rows={2} maxLength={160} value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                className="w-full px-3 py-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500 resize-none"
                placeholder="Tell buyers what you sell and where you deliver." />
              <p className="text-xs text-ink-500 mt-1">{form.bio.length}/160</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="WhatsApp number" required value={form.whatsapp} onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))} placeholder="0244123456" hint="Buyers chat with you here." />
              <Input label="Phone number (optional)" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="0244123456" hint="Adds a click-to-call button." />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Accra, Greater Accra" />
              <Input label={profile.digital ? "Delivery / handling fee (GHS)" : "Delivery fee (GHS)"} type="number" min="0" step="0.01"
                value={form.deliveryFeeGHS} onChange={(e) => setForm((f) => ({ ...f, deliveryFeeGHS: e.target.value }))}
                hint={profile.digital ? "Leave 0 if delivery is free or bundled into the price." : "Charged only when a buyer selects delivery."} />
            </div>
          </Section>
        </Card>

        <Card className="p-5">
          <Section title="Social media (optional)" subtitle="Buyers trust sellers they can find elsewhere.">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SOCIAL_NETWORKS.map((n) => (
                <input key={n.key} className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
                  placeholder={`${n.label} — ${n.placeholder}`} value={form.socials[n.key]}
                  onChange={(e) => setSocial(n.key, e.target.value)} />
              ))}
            </div>
          </Section>
        </Card>

        <Card className="p-5">
          <Section title="Business hours (optional)" subtitle="Buyers see these on your storefront.">
            <div className="space-y-1.5">
              {["mon","tue","wed","thu","fri","sat","sun"].map((day) => {
                const h = form.hours[day];
                return (
                  <div key={day} className="flex items-center gap-2 text-sm">
                    <button type="button" onClick={() => toggleDay(day)}
                      className={`w-9 h-6 rounded-full transition relative ${h ? "bg-brand-500" : "bg-line-strong"}`}
                      aria-label={h ? `Close ${day}` : `Open ${day}`}>
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition ${h ? "left-3.5" : "left-0.5"}`} />
                    </button>
                    <span className="w-10 text-ink-700 capitalize">{day}</span>
                    {h ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0">
                        <input type="time" value={h.open} onChange={(e) => setHours(day, "open", e.target.value)} className="h-8 px-2 rounded-md border border-line-strong text-xs bg-white" />
                        <span className="text-ink-500 text-xs">to</span>
                        <input type="time" value={h.close} onChange={(e) => setHours(day, "close", e.target.value)} className="h-8 px-2 rounded-md border border-line-strong text-xs bg-white" />
                      </div>
                    ) : (<span className="text-xs text-ink-500 flex-1">Closed</span>)}
                  </div>
                );
              })}
            </div>
          </Section>
        </Card>

        <Card className="p-5">
          <Section title={`Your ${profile.nounPlural}`}
            subtitle={profile.requiresStock ? "Add stock so we can alert you when it's running low." : `List your ${profile.nounPlural} with a clear name and price.`}
            action={<button type="button" onClick={addProduct} className="text-xs text-brand-600 font-semibold hover:underline inline-flex items-center gap-1"><Plus className="w-3 h-3" /> Add {profile.noun}</button>}>
            <div className="space-y-3">
              {form.products.map((p, i) => (
                <ProductEditor key={p.id || `new-${i}`} index={i} product={p} profile={profile}
                  canRemove={form.products.length > 1}
                  onChangeField={(key, val) => setProductField(i, key, val)}
                  onChangeDynamic={(key, val) => setProductDynamic(i, key, val)}
                  onToggleArray={(key, val) => toggleProductArray(i, key, val)}
                  onRemove={() => removeProduct(i)}
                  onAddGallery={(ref) => addGalleryImage(i, ref)}
                  onRemoveGallery={(gIdx) => removeGalleryImage(i, gIdx)} />
              ))}
            </div>
          </Section>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="submit"><Save className="w-4 h-4" /> Save changes</Button>
        </div>
      </form>

      <Card className="p-5 border-red-200 bg-red-50/40">
        <h2 className="font-medium text-red-800 mb-1">Danger zone</h2>
        <p className="text-sm text-red-700 mb-3">Deleting this store removes all products and public links permanently.</p>
        {confirming ? (
          <div className="flex gap-2">
            <Button variant="danger" onClick={remove}>Yes, delete permanently</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)} className="text-red-700 border-red-200">
            <Trash2 className="w-4 h-4" /> Delete this store
          </Button>
        )}
      </Card>
    </div>
  );
}

/* ================================================================
   Section
   ================================================================ */
function Section({ title, subtitle, action, children }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-ink-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

/* ================================================================
   ProductEditor (unchanged)
   ================================================================ */
function ProductEditor({ index, product, profile, canRemove, onChangeField, onChangeDynamic, onToggleArray, onRemove, onAddGallery, onRemoveGallery }) {
  const [showMore, setShowMore] = useState(false);
  const hasDiscount = Number(product.oldPrice) > Number(product.price) && Number(product.price) > 0;
  const discountPct = hasDiscount
    ? Math.round(((Number(product.oldPrice) - Number(product.price)) / Number(product.oldPrice)) * 100)
    : 0;
  const dynamicFields = profile.productFields || [];

  return (
    <div className="border border-line-subtle rounded-xl p-3 bg-surface-base">
      <div className="flex items-start justify-between mb-2">
        <p className="text-xs font-medium text-ink-700">{profile.noun.charAt(0).toUpperCase() + profile.noun.slice(1)} {index + 1}</p>
        {canRemove && (
          <button type="button" onClick={onRemove} className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-1">
            <Trash2 className="w-3 h-3" /> Remove
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <div className="flex-shrink-0">
          <ImageUpload value={product.image || null} onChange={(ref) => onChangeField("image", ref)} label="" kind="product" />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <input className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
            placeholder={`${profile.noun.charAt(0).toUpperCase() + profile.noun.slice(1)} name`}
            value={product.name} onChange={(e) => onChangeField("name", e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white" type="number" min="0" step="0.01"
              placeholder="Price (GHS)" value={product.price} onChange={(e) => onChangeField("price", e.target.value)} />
            <input className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white" type="number" min="0" step="0.01"
              placeholder="Old price (optional)" value={product.oldPrice} onChange={(e) => onChangeField("oldPrice", e.target.value)} />
          </div>

          {hasDiscount && (
            <p className="text-[11px] text-red-600 font-medium inline-flex items-center gap-1">
              <Tag className="w-3 h-3" /> −{discountPct}% off · shows as a strikethrough on your buyer page
            </p>
          )}

          {profile.requiresStock && (
            <div className="grid grid-cols-2 gap-2">
              <input className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white" type="number" min="0"
                placeholder="How many in stock?" value={product.stock} onChange={(e) => onChangeField("stock", e.target.value)} />
              {profile.allowsVariants && (
                <div className="text-[11px] text-ink-500 flex items-center gap-1 px-1">
                  <Package className="w-3 h-3" /> Add sizes & colours below
                </div>
              )}
            </div>
          )}

          <input className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
            placeholder="Short description (what makes it special?)"
            value={product.description} onChange={(e) => onChangeField("description", e.target.value)} />

          <div className="flex items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 px-2 h-6 text-[10px] font-semibold">
              <ScanLine className="w-3 h-3" /> Scan-to-pay ready
            </span>
            <span className="text-[10px] text-ink-500">Print a QR sheet with the product image, price, and a live checkout link.</span>
          </div>
        </div>
      </div>

      {profile.allowsVariants && (
        <div className="mt-3 space-y-2">
          <div>
            <p className="text-[11px] font-medium text-ink-700 mb-1.5 flex items-center gap-1"><Ruler className="w-3 h-3" /> Available sizes</p>
            <div className="flex flex-wrap gap-1.5">
              {(dynamicFields.find((f) => f.key === "sizes")?.options || []).map((size) => {
                const active = (product.sizes || []).includes(size);
                return (
                  <button key={size} type="button" onClick={() => onToggleArray("sizes", size)}
                    className={`h-7 min-w-9 px-2 rounded-md border text-[11px] font-medium transition ${active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line-strong bg-white text-ink-700 hover:border-brand-300"}`}>
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-700 mb-1.5 flex items-center gap-1"><Palette className="w-3 h-3" /> Colours</p>
            <input className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
              placeholder="e.g. Black, Beige, Red (comma separated)"
              value={(product.colors || []).join(", ")}
              onChange={(e) => onChangeField("colors", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
          </div>
        </div>
      )}

      {dynamicFields.filter((f) => f.key !== "sizes" && f.key !== "colors").length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowMore((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline">
            {showMore ? (<><ChevronUp className="w-3 h-3" /> Hide extra details</>) : (<><ChevronDown className="w-3 h-3" /> Add {profile.noun} details</>)}
          </button>
          {showMore && (
            <div className="mt-2 grid sm:grid-cols-2 gap-2">
              {dynamicFields.filter((f) => f.key !== "sizes" && f.key !== "colors").map((f) => (
                <DynamicField key={f.key} field={f} value={product.fields?.[f.key] || ""} onChange={(val) => onChangeDynamic(f.key, val)} />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        <p className="text-[11px] font-medium text-ink-700 mb-1.5">Extra photos (optional)</p>
        <div className="flex flex-wrap items-start gap-2">
          {(product.gallery || []).map((ref, gIdx) => (
            <div key={gIdx} className="relative w-14 h-14 rounded-md overflow-hidden border border-line-subtle">
              <Image src={ref} alt={`gallery-${gIdx}`} className="w-full h-full object-cover"
                fallback={<div className="w-full h-full bg-surface-sunken grid place-items-center text-ink-400"><ImageIcon className="w-4 h-4" /></div>} />
              <button type="button" onClick={() => onRemoveGallery(gIdx)}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white grid place-items-center shadow"
                aria-label="Remove image"><X className="w-3 h-3" /></button>
            </div>
          ))}
          <div className="w-14">
            <ImageUpload value={null} onChange={(ref) => ref && onAddGallery(ref)} label="" kind="product" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   DynamicField (unchanged)
   ================================================================ */
function DynamicField({ field, value, onChange }) {
  if (field.type === "select") {
    return (
      <label className="block">
        <span className="block text-[11px] font-medium text-ink-700 mb-1">{field.label}</span>
        <select value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500">
          <option value="">{field.placeholder || "Select"}</option>
          {field.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      </label>
    );
  }
  return (
    <label className="block">
      <span className="block text-[11px] font-medium text-ink-700 mb-1">{field.label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder}
        className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500" />
    </label>
  );
}