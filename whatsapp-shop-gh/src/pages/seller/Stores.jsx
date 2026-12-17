// src/pages/seller/Stores.jsx
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  Store as StoreIcon,
  ExternalLink,
  Copy,
  Trash2,
  MapPin,
  Phone,
  Tag,
  Eye,
  EyeOff,
  MoreVertical,
  Pencil,
  Image as ImageIcon,
  X,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Package,
  Layers,
  Ruler,
  Palette,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  BookOpen,
  Utensils,
  Smartphone,
  Wifi,
  Wrench,
  Stethoscope,
  Baby,
  Dumbbell,
  Shirt,
  GraduationCap,
  Home as HomeIcon,
  Gem,
  ShoppingBag,
  QrCode,
  ScanLine,
  Save,
  Loader2,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Toast from "../../components/ui/Toast";
import ImageUpload from "../../components/ui/ImageUpload";
import Image from "../../components/ui/Image";
import SocialLinks from "../../components/ui/SocialLinks";
import {
  currentUser,
  listStoresBySeller,
  createStore,
  updateStore,
  deleteStore,
  resubmitStore,
  findStore,
} from "../../lib/store";
import {
  getPlan,
  effectivePlanId,
  STORE_CATEGORIES,
  SOCIAL_NETWORKS,
} from "../../lib/brand";
import { ghs, normalizeGhPhone } from "../../lib/format";

/* ================================================================
   CATEGORY PROFILES
   ================================================================ */
const CATEGORY_PROFILES = {
  food: {
    icon: Utensils, noun: "dish", nounPlural: "dishes",
    helperTitle: "Food & Beverage",
    helperBody: "Customers want to know how long prep takes and what to expect. Fill these in and they order with confidence.",
    productFields: [
      { key: "prepTime", label: "Prep time", type: "select", options: ["15 min", "30 min", "45 min", "1 hour", "2+ hours"], placeholder: "How long to prepare?" },
      { key: "spiceLevel", label: "Spice level", type: "select", options: ["Mild", "Medium", "Hot", "Extra hot", "Not spicy"], placeholder: "Spice level" },
      { key: "portion", label: "Portion size", type: "select", options: ["Small", "Regular", "Large", "Family size"], placeholder: "Portion" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  fashion: {
    icon: Shirt, noun: "item", nounPlural: "items",
    helperTitle: "Fashion & Apparel",
    helperBody: "Buyers want to know sizes and colours before they order. Add them here and you'll get fewer 'do you have my size?' messages.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL", "Free size"] },
      { key: "colors", label: "Colours", type: "tags", placeholder: "e.g. Black, Beige, Red (comma separated)" },
      { key: "fabric", label: "Fabric / material", type: "text", placeholder: "e.g. Cotton, Kente, Linen" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  shoes: {
    icon: Layers, noun: "pair", nounPlural: "pairs",
    helperTitle: "Shoes & Bags",
    helperBody: "Shoe buyers need sizes and stock per size. Bags buyers just need colour. We handle both.",
    productFields: [
      { key: "sizes", label: "Available sizes", type: "multi", options: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"] },
      { key: "colors", label: "Colours", type: "tags", placeholder: "e.g. Black, Brown, White" },
      { key: "material", label: "Material", type: "text", placeholder: "e.g. Leather, Suede, Canvas" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  electronics: {
    icon: Smartphone, noun: "device", nounPlural: "devices",
    helperTitle: "Phones & Electronics",
    helperBody: "Buyers compare condition, model, and warranty. Show them and they trust you faster.",
    productFields: [
      { key: "brand", label: "Brand", type: "text", placeholder: "e.g. Samsung, iPhone, Tecno" },
      { key: "model", label: "Model", type: "text", placeholder: "e.g. A54, iPhone 13" },
      { key: "condition", label: "Condition", type: "select", options: ["Brand new", "Like new", "Used - excellent", "Used - good", "For parts"] },
      { key: "warranty", label: "Warranty", type: "select", options: ["No warranty", "1 month", "3 months", "6 months", "1 year"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  digital: {
    icon: Wifi, noun: "bundle", nounPlural: "bundles",
    helperTitle: "Data & Airtime",
    helperBody: "Sell MTN, Telecel, AirtelTigo bundles without a shipping address. Buyers just pick a bundle, pay, and you deliver by SMS.",
    productFields: [
      { key: "network", label: "Network", type: "select", options: ["MTN", "Telecel", "AirtelTigo", "All networks"] },
      { key: "bundleSize", label: "Bundle size", type: "text", placeholder: "e.g. 5GB, 10GB, GHS 20 airtime" },
      { key: "validity", label: "Validity", type: "select", options: ["Daily", "Weekly", "Monthly", "Non-expiry"] },
      { key: "deliveryMode", label: "Delivery method", type: "select", options: ["Instant (by SMS)", "Within 1 hour", "Manual (by request)"] },
    ],
    requiresStock: false, allowsVariants: false, digital: true,
  },
  beauty: {
    icon: Sparkles, noun: "product", nounPlural: "products",
    helperTitle: "Beauty & Skincare",
    helperBody: "Customers want to know skin type, ingredients, and shades. Add them and they buy with more confidence.",
    productFields: [
      { key: "shades", label: "Shades / tones", type: "tags", placeholder: "e.g. Warm beige, Deep, Natural" },
      { key: "skinType", label: "Best for", type: "select", options: ["All skin types", "Oily", "Dry", "Combination", "Sensitive"] },
      { key: "expiry", label: "Expiry date", type: "text", placeholder: "e.g. 12/2026" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  health: {
    icon: Stethoscope, noun: "product", nounPlural: "products",
    helperTitle: "Health & Wellness",
    helperBody: "Health buyers care about trust. Add clear dosages and expiry dates and you'll stand out.",
    productFields: [
      { key: "dosage", label: "Dosage / usage", type: "text", placeholder: "e.g. 2 tablets daily" },
      { key: "expiry", label: "Expiry date", type: "text", placeholder: "e.g. 06/2027" },
      { key: "certification", label: "Certification", type: "text", placeholder: "e.g. FDA approved, GSA certified" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  home: {
    icon: HomeIcon, noun: "item", nounPlural: "items",
    helperTitle: "Home & Kitchen",
    helperBody: "Buyers want dimensions and whether an item is fragile. Add these and delivery becomes smoother.",
    productFields: [
      { key: "dimensions", label: "Dimensions", type: "text", placeholder: "e.g. 40 x 30 x 20 cm" },
      { key: "material", label: "Material", type: "text", placeholder: "e.g. Wood, Ceramic, Metal" },
      { key: "fragile", label: "Delivery care", type: "select", options: ["Standard", "Fragile - handle with care"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  baby: {
    icon: Baby, noun: "item", nounPlural: "items",
    helperTitle: "Baby & Kids",
    helperBody: "Parents filter fast by age range. Show age suitability and safety notes and you'll convert more.",
    productFields: [
      { key: "ageRange", label: "Suitable age", type: "select", options: ["0-3 months", "3-6 months", "6-12 months", "1-2 years", "2-4 years", "5+ years"] },
      { key: "safety", label: "Safety note", type: "text", placeholder: "e.g. BPA free, non-toxic" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  jewelry: {
    icon: Gem, noun: "piece", nounPlural: "pieces",
    helperTitle: "Jewelry & Accessories",
    helperBody: "Jewellery buyers want to know material and finish. Add it and they trust you faster.",
    productFields: [
      { key: "material", label: "Material", type: "select", options: ["Gold plated", "925 silver", "Stainless steel", "Brass", "Beads", "Other"] },
      { key: "finish", label: "Finish", type: "select", options: ["Matte", "Glossy", "Antique", "Handmade"] },
      { key: "length", label: "Length / size", type: "text", placeholder: "e.g. 45 cm" },
    ],
    requiresStock: true, allowsVariants: false,
  },
  sports: {
    icon: Dumbbell, noun: "item", nounPlural: "items",
    helperTitle: "Sports & Fitness",
    helperBody: "Show sizes, weight, and ideal use. Buyers compare fast.",
    productFields: [
      { key: "sizes", label: "Sizes", type: "multi", options: ["XS", "S", "M", "L", "XL", "XXL"] },
      { key: "weight", label: "Weight", type: "text", placeholder: "e.g. 5 kg" },
      { key: "useCase", label: "Best for", type: "text", placeholder: "e.g. Home workouts, Gym" },
    ],
    requiresStock: true, allowsVariants: true,
  },
  books: {
    icon: BookOpen, noun: "book", nounPlural: "books",
    helperTitle: "Books & Stationery",
    helperBody: "Readers filter by author, edition, and language. Give them those and they'll find you.",
    productFields: [
      { key: "author", label: "Author", type: "text", placeholder: "e.g. Ama Ata Aidoo" },
      { key: "language", label: "Language", type: "select", options: ["English", "Twi", "Ga", "Ewe", "Hausa", "French", "Other"] },
      { key: "format", label: "Format", type: "select", options: ["Paperback", "Hardcover", "E-book"] },
    ],
    requiresStock: true, allowsVariants: false,
  },
  services: {
    icon: Wrench, noun: "service", nounPlural: "services",
    helperTitle: "Services",
    helperBody: "Describe what you do, how long it takes, and how it's delivered. Buyers will book with confidence.",
    productFields: [
      { key: "duration", label: "Duration", type: "text", placeholder: "e.g. 2 hours, 1 day" },
      { key: "mode", label: "Mode", type: "select", options: ["In-person", "Online", "Mobile (I come to you)"] },
      { key: "whatYouGet", label: "What the buyer gets", type: "text", placeholder: "e.g. Full haircut + styling" },
    ],
    requiresStock: false, allowsVariants: false,
  },
  medical: {
    icon: Stethoscope, noun: "session", nounPlural: "sessions",
    helperTitle: "Doctors & Consultation",
    helperBody: "Patients need clear consultation details. Add specialty, duration, and mode so they book without hesitating.",
    productFields: [
      { key: "specialty", label: "Specialty", type: "text", placeholder: "e.g. General practice, Pediatrics" },
      { key: "duration", label: "Session duration", type: "select", options: ["15 min", "30 min", "45 min", "1 hour"] },
      { key: "mode", label: "Consultation mode", type: "select", options: ["In-person", "Virtual (video)", "Phone call"] },
    ],
    requiresStock: false, allowsVariants: false,
  },
  education: {
    icon: GraduationCap, noun: "course", nounPlural: "courses",
    helperTitle: "Education & Training",
    helperBody: "Students want to know level, duration, and delivery. Show it clearly and enrolments go up.",
    productFields: [
      { key: "level", label: "Level", type: "select", options: ["Beginner", "Intermediate", "Advanced"] },
      { key: "duration", label: "Duration", type: "text", placeholder: "e.g. 4 weeks, 3 months" },
      { key: "delivery", label: "Delivery", type: "select", options: ["Online (live)", "Online (recorded)", "In-person"] },
    ],
    requiresStock: false, allowsVariants: false,
  },
  other: {
    icon: ShoppingBag, noun: "item", nounPlural: "items",
    helperTitle: "General",
    helperBody: "You can sell anything here. Add stock so we can alert you when it's running low.",
    productFields: [], requiresStock: true, allowsVariants: false,
  },
};

function profileFor(category) {
  return CATEGORY_PROFILES[category] || CATEGORY_PROFILES.other;
}
function categoryLabel(value) {
  return STORE_CATEGORIES.find((c) => c.value === value)?.label || "Other";
}

/* ================================================================
   APPROVAL HELPERS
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

/* ================================================================
   FORM SHAPE + helpers
   ================================================================ */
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
  return {
    id: null,
    name: "",
    price: "",
    oldPrice: "",
    description: "",
    image: null,
    gallery: [],
    stock: "",
    sizes: [],
    colors: [],
    variants: [],
    fields: {},
  };
}

function emptyForm() {
  return {
    shopName: "",
    whatsapp: "",
    phone: "",
    deliveryFeeGHS: "",
    bio: "",
    location: "",
    category: "fashion",
    avatar: null,
    cover: null,
    socials: { ...emptySocials },
    hours: { ...emptyHours },
    products: [emptyProduct()],
  };
}

function formFromStore(store) {
  if (!store) return emptyForm();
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
        stock:
          p.stock === null || p.stock === undefined ? "" : String(p.stock),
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
        ? ""
        : String(store.deliveryFeeGHS),
    bio: store.bio || "",
    location: store.location || "",
    category: store.category || "fashion",
    avatar: store.avatar || null,
    cover: store.cover || null,
    socials,
    hours,
    products,
  };
}

/* ================================================================
   MAIN
   ================================================================ */
export default function Stores() {
  const navigate = useNavigate();
  const { slug: routeSlug } = useParams();

  const [user, setUser] = useState(null);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm());
  const [busySlug, setBusySlug] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await currentUser();
        if (!alive) return;
        setUser(me);
        if (!me) {
          setLoading(false);
          return;
        }
        const rows = await listStoresBySeller();
        if (!alive) return;
        setStores(Array.isArray(rows) ? rows : []);
      } catch (err) {
        if (alive) setError(err.message || "Could not load stores.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const plan = getPlan(effectivePlanId(user));

  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current) return;
    if (!routeSlug) return;
    const existing = findStore(routeSlug);
    if (!existing) return;
    autoOpenedRef.current = true;
    setEditingStore(existing);
    setForm(formFromStore(existing));
    setOpen(true);
  }, [routeSlug]);

  const atLimit = stores.length >= plan.stores && !editingStore;
  const profile = profileFor(form.category);

  function setProductField(i, key, val) {
    setForm((f) => ({
      ...f,
      products: f.products.map((p, j) => (j === i ? { ...p, [key]: val } : p)),
    }));
  }
  function setProductDynamic(i, key, val) {
    setForm((f) => ({
      ...f,
      products: f.products.map((p, j) =>
        j === i ? { ...p, fields: { ...(p.fields || {}), [key]: val } } : p
      ),
    }));
  }
  function toggleProductArray(i, key, val) {
    setForm((f) => ({
      ...f,
      products: f.products.map((p, j) => {
        if (j !== i) return p;
        const list = Array.isArray(p[key]) ? p[key] : [];
        return {
          ...p,
          [key]: list.includes(val)
            ? list.filter((v) => v !== val)
            : [...list, val],
        };
      }),
    }));
  }
  function setSocial(net, val) {
    setForm((f) => ({ ...f, socials: { ...f.socials, [net]: val } }));
  }
  function setHours(day, field, val) {
    setForm((f) => ({
      ...f,
      hours: { ...f.hours, [day]: { ...f.hours[day], [field]: val } },
    }));
  }
  function toggleDay(day) {
    setForm((f) => ({
      ...f,
      hours: {
        ...f.hours,
        [day]: f.hours[day] ? null : { open: "08:00", close: "18:00" },
      },
    }));
  }
  function addProduct() {
    setForm((f) => ({ ...f, products: [...f.products, emptyProduct()] }));
  }
  function removeProduct(i) {
    setForm((f) => ({ ...f, products: f.products.filter((_, j) => j !== i) }));
  }
  function addGalleryImage(i, ref) {
    setForm((f) => ({
      ...f,
      products: f.products.map((p, j) =>
        j === i ? { ...p, gallery: [...(p.gallery || []), ref] } : p
      ),
    }));
  }
  function removeGalleryImage(i, gIdx) {
    setForm((f) => ({
      ...f,
      products: f.products.map((p, j) =>
        j === i
          ? { ...p, gallery: (p.gallery || []).filter((_, k) => k !== gIdx) }
          : p
      ),
    }));
  }

  function openCreate() {
    setEditingStore(null);
    setForm(emptyForm());
    setError("");
    setOpen(true);
  }
  function openEdit(store) {
    setEditingStore(store);
    setForm(formFromStore(store));
    setError("");
    setOpen(true);
  }
  function closeModal() {
    setOpen(false);
    setEditingStore(null);
    setForm(emptyForm());
    setError("");
    if (routeSlug) navigate("/seller/stores", { replace: true });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!form.shopName.trim())
      return setError("Give your store a name so buyers can find it.");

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
        oldPrice:
          Number(p.oldPrice) > Number(p.price) ? Number(p.oldPrice) : 0,
        description: (p.description || "").trim(),
        image: p.image || null,
        gallery: p.gallery || [],
        stock:
          p.stock === "" || p.stock === null || p.stock === undefined
            ? null
            : Number(p.stock),
        sizes: p.sizes || [],
        colors: p.colors || [],
        variants: p.variants || [],
        fields: p.fields || {},
      }));

    if (cleanProducts.length === 0)
      return setError(
        `Add at least one ${profile.noun} with a name and a price.`
      );

    const payload = {
      shopName: form.shopName,
      whatsapp: wa,
      phone,
      deliveryFeeGHS: Number(form.deliveryFeeGHS) || 0,
      bio: form.bio,
      location: form.location,
      category: form.category,
      avatar: form.avatar,
      cover: form.cover,
      socials: form.socials,
      hours: form.hours,
      products: cleanProducts,
    };

    try {
      if (editingStore) {
        const updated = await updateStore(editingStore.slug, payload);
        setStores((s) =>
          s.map((st) => (st.slug === editingStore.slug ? updated : st))
        );
        setToast({
          msg:
            updated.status === "rejected"
              ? `${updated.shopName} saved. Resubmit it for review when ready.`
              : updated.status === "pending"
              ? `${updated.shopName} saved. Still in review.`
              : `${updated.shopName} updated.`,
          type: "success",
        });
      } else {
        const store = await createStore(payload);
        setStores((s) => [...s, store]);
        setToast({
          msg: `${store.shopName} submitted for review. We'll publish it as soon as it's approved.`,
          type: "success",
        });
      }
      closeModal();
    } catch (err) {
      setError(err.message || "Failed to save store.");
    }
  }

  function copyLink(slug) {
    navigator.clipboard
      .writeText(`${window.location.origin}/s/${slug}`)
      .then(() =>
        setToast({ msg: "Store link copied. Paste it anywhere.", type: "success" })
      );
  }

  // Visibility toggle now requires approval — we surface backend errors.
  async function toggleVisibility(slug) {
    const store = stores.find((s) => s.slug === slug);
    if (!store) return;
    if (store.status !== "approved") {
      setToast({
        msg:
          store.status === "rejected"
            ? "Fix the issues and resubmit — you can make it public once approved."
            : "Your store is still in review. You can make it public once approved.",
        type: "error",
      });
      return;
    }
    setBusySlug(slug);
    try {
      const next = await updateStore(slug, { isPublic: !store.isPublic });
      setStores((s) =>
        s.map((st) =>
          st.slug === slug ? { ...st, isPublic: next.isPublic } : st
        )
      );
      setToast({
        msg: next.isPublic
          ? "Store is now visible to buyers."
          : "Store hidden. Buyers can't see it for now.",
        type: "success",
      });
    } catch (err) {
      setToast({
        msg: err.message || "Could not change visibility.",
        type: "error",
      });
    } finally {
      setBusySlug(null);
    }
  }

  async function handleResubmit(slug) {
    const store = stores.find((s) => s.slug === slug);
    if (!store) return;
    setBusySlug(slug);
    try {
      const next = await resubmitStore(slug);
      setStores((s) =>
        s.map((st) => (st.slug === slug ? { ...st, ...next } : st))
      );
      setToast({
        msg: "Submitted for review. We'll notify you when it's approved.",
        type: "success",
      });
    } catch (err) {
      setToast({
        msg: err.message || "Could not resubmit store.",
        type: "error",
      });
    } finally {
      setBusySlug(null);
    }
  }

  async function doDelete(slug) {
    try {
      await deleteStore(slug);
      setStores((s) => s.filter((st) => st.slug !== slug));
      setConfirmDelete(null);
      setToast({ msg: "Store deleted.", type: "success" });
    } catch (err) {
      setToast({ msg: err.message || "Could not delete store.", type: "error" });
    }
  }

  const editing = !!editingStore;

  if (loading) {
    return (
      <div className="grid place-items-center py-24 text-ink-500">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  const pendingCount = stores.filter((s) => s.status === "pending").length;
  const rejectedCount = stores.filter((s) => s.status === "rejected").length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <Toast
        message={toast.msg}
        type={toast.type}
        onClose={() => setToast({ msg: "" })}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-semibold text-ink-900">
            Your stores
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-0.5 leading-relaxed">
            {stores.length === 0
              ? "Create your first store to start selling."
              : `${stores.length} of ${plan.stores} store${
                  plan.stores > 1 ? "s" : ""
                } used on the ${plan.name} plan.`}
          </p>
        </div>
        <Button
          onClick={() => !atLimit && openCreate()}
          disabled={atLimit}
          className="w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" /> New store
        </Button>
      </div>

      {/* Approval summary banner */}
      {(pendingCount > 0 || rejectedCount > 0) && (
        <div className="rounded-xl border border-line-subtle bg-white p-3 sm:p-4 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 grid place-items-center flex-shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-xs sm:text-sm text-ink-700 leading-relaxed">
            {pendingCount > 0 && (
              <p>
                <strong>{pendingCount}</strong>{" "}
                {pendingCount === 1 ? "store is" : "stores are"} waiting for
                admin review. We'll publish it automatically once approved.
              </p>
            )}
            {rejectedCount > 0 && (
              <p className={pendingCount > 0 ? "mt-1" : ""}>
                <strong>{rejectedCount}</strong>{" "}
                {rejectedCount === 1 ? "store needs" : "stores need"} your
                attention — fix the noted issues and tap{" "}
                <em>Resubmit for review</em>.
              </p>
            )}
          </div>
        </div>
      )}

      {atLimit && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3 sm:p-4 text-xs sm:text-sm leading-relaxed">
          You've reached the {plan.name} plan limit.{" "}
          <Link to="/seller/plan" className="font-medium underline">
            Upgrade your plan
          </Link>{" "}
          to open more stores.
        </div>
      )}

      {stores.length === 0 ? (
        <Card>
          <EmptyState
            icon={StoreIcon}
            title="No stores yet"
            body="Your first store takes about 3 minutes. Add a name, a few products, and share your link — you'll be ready to sell."
            action={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> Create your first store
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stores.map((s) => (
            <StoreCard
              key={s.slug}
              store={s}
              busy={busySlug === s.slug}
              onCopy={() => copyLink(s.slug)}
              onToggleVisibility={() => toggleVisibility(s.slug)}
              onResubmit={() => handleResubmit(s.slug)}
              onEdit={() => openEdit(s)}
              onDelete={() => setConfirmDelete(s)}
            />
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={closeModal}
        title={editing ? `Edit ${editingStore?.shopName || "store"}` : "Create a new store"}
      >
        <div className="flex flex-col" style={{ maxHeight: "calc(100vh - 140px)" }}>
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-md text-xs sm:text-sm mb-3 shrink-0 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!editing && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-md p-3 text-xs mb-3 shrink-0 flex items-start gap-2">
              <Clock className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                New stores go through a quick admin review before they appear
                on public pages. You can keep editing while it's in review.
              </span>
            </div>
          )}

          {editing && editingStore?.status === "rejected" && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-md p-3 text-xs mb-3 shrink-0 flex items-start gap-2">
              <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                <strong>Rejected by admin.</strong>{" "}
                {editingStore.rejectionReason ||
                  "Fix the issues, save, then tap Resubmit for review."}
              </span>
            </div>
          )}

          <form onSubmit={submit} className="flex flex-col min-h-0 flex-1">
            <div
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 -mr-1 space-y-5 sm:space-y-6"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              <Section
                title="What do you sell?"
                subtitle="We'll tailor the rest of the form to your trade."
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STORE_CATEGORIES.map((c) => {
                    const Icon = profileFor(c.value).icon;
                    const active = form.category === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({ ...f, category: c.value }))
                        }
                        className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition ${
                          active
                            ? "border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-500/15"
                            : "border-line-subtle bg-white hover:border-brand-200 text-ink-700"
                        }`}
                      >
                        <Icon className="w-4 h-4 flex-shrink-0" />
                        <span className="text-xs font-medium leading-tight">
                          {c.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="rounded-lg bg-brand-50 border border-brand-200 p-3 flex items-start gap-2.5">
                  <profile.icon className="w-4 h-4 text-brand-700 mt-0.5 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-brand-900">
                      {profile.helperTitle}
                    </p>
                    <p className="text-[11px] text-brand-800/80 mt-0.5 leading-relaxed">
                      {profile.helperBody}
                    </p>
                  </div>
                </div>
              </Section>

              <Section
                title="Make it yours"
                subtitle="Add a cover and a logo so buyers remember you."
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <ImageUpload
                    value={form.cover}
                    onChange={(v) => setForm((f) => ({ ...f, cover: v }))}
                    label="Cover image"
                    aspect="banner"
                    kind="cover"
                    hint="Wide banner shown at the top of your store."
                  />
                  <ImageUpload
                    value={form.avatar}
                    onChange={(v) => setForm((f) => ({ ...f, avatar: v }))}
                    label="Store logo"
                    aspect="square"
                    kind="avatar"
                    hint="A square logo — shown on your storefront and listings."
                  />
                </div>
              </Section>

              <Section title="Store details" subtitle="The basics buyers will see.">
                <Input
                  label="Store name"
                  required
                  value={form.shopName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, shopName: e.target.value }))
                  }
                  placeholder={`e.g. ${
                    form.category === "food"
                      ? "Ama's Kitchen"
                      : form.category === "fashion"
                      ? "Ama's Closet"
                      : form.category === "digital"
                      ? "AmaData Hub"
                      : form.category === "medical"
                      ? "Ama Health Clinic"
                      : "Your store name"
                  }`}
                />

                <div>
                  <label className="block text-[13px] font-medium text-ink-700 mb-1.5">
                    A short intro
                  </label>
                  <textarea
                    rows={2}
                    maxLength={160}
                    value={form.bio}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, bio: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500 resize-none"
                    placeholder={
                      form.category === "food"
                        ? "We cook fresh Ghanaian meals daily. Delivery across Accra."
                        : form.category === "digital"
                        ? "Instant MTN, Telecel and AirtelTigo bundles. Delivered by SMS."
                        : form.category === "medical"
                        ? "General practice. Consultations in person or online."
                        : "Tell buyers what you sell and where you deliver."
                    }
                  />
                  <p className="text-xs text-ink-500 mt-1">
                    {form.bio.length}/160
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    label="WhatsApp number"
                    required
                    value={form.whatsapp}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, whatsapp: e.target.value }))
                    }
                    placeholder="0244123456"
                    hint="Buyers chat with you here."
                  />
                  <Input
                    label="Phone number (optional)"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    placeholder="0244123456"
                    hint="Adds a click-to-call button."
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    label="Location"
                    value={form.location}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, location: e.target.value }))
                    }
                    placeholder="Accra, Greater Accra"
                  />
                  <Input
                    label={
                      profile.digital
                        ? "Delivery / handling fee (GHS)"
                        : "Delivery fee (GHS)"
                    }
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.deliveryFeeGHS}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, deliveryFeeGHS: e.target.value }))
                    }
                    hint={
                      profile.digital
                        ? "Leave 0 if delivery is free or bundled into the price."
                        : "Charged only when a buyer selects delivery."
                    }
                  />
                </div>
              </Section>

              <Section
                title="Social media (optional)"
                subtitle="Buyers trust sellers they can find elsewhere."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SOCIAL_NETWORKS.map((n) => (
                    <input
                      key={n.key}
                      className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
                      placeholder={`${n.label} — ${n.placeholder}`}
                      value={form.socials[n.key]}
                      onChange={(e) => setSocial(n.key, e.target.value)}
                    />
                  ))}
                </div>
              </Section>

              <Section
                title="Business hours (optional)"
                subtitle="Buyers see these on your storefront."
              >
                <div className="space-y-1.5">
                  {["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => {
                    const h = form.hours[day];
                    return (
                      <div key={day} className="flex items-center gap-2 text-sm">
                        <button
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`w-9 h-6 rounded-full transition relative ${
                            h ? "bg-brand-500" : "bg-line-strong"
                          }`}
                          aria-label={h ? `Close ${day}` : `Open ${day}`}
                        >
                          <span
                            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition ${
                              h ? "left-3.5" : "left-0.5"
                            }`}
                          />
                        </button>
                        <span className="w-10 text-ink-700 capitalize">{day}</span>
                        {h ? (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <input
                              type="time"
                              value={h.open}
                              onChange={(e) => setHours(day, "open", e.target.value)}
                              className="h-8 px-2 rounded-md border border-line-strong text-xs bg-white"
                            />
                            <span className="text-ink-500 text-xs">to</span>
                            <input
                              type="time"
                              value={h.close}
                              onChange={(e) => setHours(day, "close", e.target.value)}
                              className="h-8 px-2 rounded-md border border-line-strong text-xs bg-white"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-ink-500 flex-1">Closed</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section
                title={`Your ${profile.nounPlural}`}
                subtitle={
                  profile.requiresStock
                    ? "Add stock so we can alert you when it's running low."
                    : `List your ${profile.nounPlural} with a clear name and price.`
                }
                action={
                  <button
                    type="button"
                    onClick={addProduct}
                    className="text-xs text-brand-600 font-semibold hover:underline"
                  >
                    + Add {profile.noun}
                  </button>
                }
              >
                <div className="space-y-3">
                  {form.products.map((p, i) => (
                    <ProductEditor
                      key={p.id || `new-${i}`}
                      index={i}
                      product={p}
                      profile={profile}
                      canRemove={form.products.length > 1}
                      onChangeField={(key, val) => setProductField(i, key, val)}
                      onChangeDynamic={(key, val) => setProductDynamic(i, key, val)}
                      onToggleArray={(key, val) => toggleProductArray(i, key, val)}
                      onRemove={() => removeProduct(i)}
                      onAddGallery={(ref) => addGalleryImage(i, ref)}
                      onRemoveGallery={(gIdx) => removeGalleryImage(i, gIdx)}
                    />
                  ))}
                </div>
              </Section>
            </div>

            <div className="flex gap-2 pt-3 mt-3 border-t border-line-subtle shrink-0">
              <Button
                type="button"
                variant="secondary"
                onClick={closeModal}
                className="flex-1 sm:flex-initial"
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1 sm:flex-initial">
                {editing ? (
                  <>
                    <Save className="w-4 h-4" /> Save changes
                  </>
                ) : (
                  "Submit for review"
                )}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      <Modal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete this store?"
        footer={
          <div className="flex flex-col-reverse sm:flex-row gap-2 w-full">
            <Button
              variant="secondary"
              onClick={() => setConfirmDelete(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <button
              onClick={() => confirmDelete && doDelete(confirmDelete.slug)}
              className="h-9 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium w-full sm:w-auto"
            >
              Delete permanently
            </button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-ink-700 leading-relaxed">
          <strong>{confirmDelete?.shopName}</strong> and its storefront link{" "}
          <code className="text-[11px] bg-surface-sunken px-1 rounded">
            /s/{confirmDelete?.slug}
          </code>{" "}
          will be removed. This cannot be undone.
        </p>
        <p className="text-[11px] text-ink-500 mt-2">
          Existing orders and payment history are kept.
        </p>
      </Modal>
    </div>
  );
}

/* ================================================================
   StoreCard
   ================================================================ */
function StoreCard({
  store,
  busy,
  onCopy,
  onToggleVisibility,
  onResubmit,
  onEdit,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const profile = profileFor(store.category);
  const isApproved = store.status === "approved";
  const isRejected = store.status === "rejected";

  return (
    <Card className="overflow-hidden relative">
      <div className="relative h-24 sm:h-28 bg-surface-sunken">
        {store.cover ? (
          <Image
            src={store.cover}
            alt={`${store.shopName} cover`}
            className="w-full h-full object-cover"
            fallback={
              <div className="w-full h-full bg-gradient-to-r from-brand-500 to-brand-700" />
            }
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-brand-500 to-brand-700" />
        )}

        <div className="absolute -bottom-6 left-4">
          {store.avatar ? (
            <Image
              src={store.avatar}
              alt={store.shopName}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover ring-4 ring-white border border-line-subtle"
              fallback={
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-brand-500 text-white grid place-items-center font-display font-semibold ring-4 ring-white border border-line-subtle">
                  {store.shopName.charAt(0).toUpperCase()}
                </div>
              }
            />
          ) : (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-brand-500 text-white grid place-items-center font-display font-semibold ring-4 ring-white border border-line-subtle">
              {store.shopName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="absolute top-2 right-2 flex items-center gap-1">
          {statusBadge(store.status)}
          {isApproved && (
            <Badge tone={store.isPublic ? "success" : "neutral"}>
              {store.isPublic ? "Public" : "Hidden"}
            </Badge>
          )}
          <div className="relative">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="w-7 h-7 rounded grid place-items-center bg-white/95 backdrop-blur hover:bg-white shadow-card"
              aria-label="Store actions"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-9 z-20 w-48 bg-white rounded-lg border border-line-subtle shadow-modal py-1">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onEdit();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-700 hover:bg-surface-sunken"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit store
                  </button>
                  <Link
                    to={`/seller/stores/${store.slug}/qr-sheets`}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-ink-700 hover:bg-surface-sunken"
                  >
                    <QrCode className="w-3.5 h-3.5" /> Print QR sheets
                  </Link>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleVisibility();
                    }}
                    disabled={!isApproved}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-700 hover:bg-surface-sunken disabled:opacity-50 disabled:cursor-not-allowed"
                    title={
                      !isApproved
                        ? "Available once your store is approved"
                        : undefined
                    }
                  >
                    {store.isPublic ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Hide from buyers
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Make public
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onCopy();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink-700 hover:bg-surface-sunken"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy link
                  </button>
                  <div className="my-1 border-t border-line-subtle" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete store
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="pt-8 px-4 pb-4">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-ink-900 truncate">
              {store.shopName}
            </h3>
            <p className="text-[11px] text-ink-500 truncate">/s/{store.slug}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500 mt-1.5">
          <span className="inline-flex items-center gap-1">
            <profile.icon className="w-3 h-3" />
            {categoryLabel(store.category)}
          </span>
          {store.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {store.location}
            </span>
          )}
          {store.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {store.phone.slice(-9)}
            </span>
          )}
        </div>

        {/* Rejected banner */}
        {isRejected && (
          <div className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 leading-relaxed">
            <p className="font-medium">
              Rejected — fix the issues and resubmit.
            </p>
            {store.rejectionReason && (
              <p className="mt-0.5 text-rose-700">{store.rejectionReason}</p>
            )}
          </div>
        )}

        {/* Pending banner */}
        {store.status === "pending" && (
          <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-800 leading-relaxed">
            In admin review. We'll publish it automatically once approved.
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-sm my-3">
          <div>
            <p className="text-[11px] text-ink-500">
              {profile.nounPlural.charAt(0).toUpperCase() +
                profile.nounPlural.slice(1)}
            </p>
            <p className="font-medium">{(store.products || []).length}</p>
          </div>
          <div>
            <p className="text-[11px] text-ink-500">Delivery</p>
            <p className="font-medium">
              {Number(store.deliveryFeeGHS) > 0
                ? ghs(store.deliveryFeeGHS)
                : "Free"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-500">WhatsApp</p>
            <p className="font-medium truncate">
              {String(store.whatsapp || "").slice(-9)}
            </p>
          </div>
        </div>

        {store.socials && <SocialLinks socials={store.socials} size="sm" />}

        {/* Primary actions */}
        <div className="flex gap-2 mt-3">
          {isRejected ? (
            <Button
              className="flex-1"
              onClick={onResubmit}
              disabled={busy}
            >
              {busy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending…
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" /> Resubmit for review
                </>
              )}
            </Button>
          ) : (
            <Button variant="secondary" className="flex-1" onClick={onEdit}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </Button>
          )}

          <Link to={`/s/${store.slug}`} target="_blank" className="flex-1">
            <Button variant="secondary" className="w-full">
              <ExternalLink className="w-3.5 h-3.5" /> Preview
            </Button>
          </Link>
          <Link to={`/seller/stores/${store.slug}/qr-sheets`} className="flex-1">
            <Button variant="secondary" className="w-full">
              <QrCode className="w-3.5 h-3.5" /> QR
            </Button>
          </Link>
          <Button variant="ghost" onClick={onCopy} aria-label="Copy link">
            <Copy className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

/* ================================================================
   ProductEditor
   ================================================================ */
function ProductEditor({
  index,
  product,
  profile,
  canRemove,
  onChangeField,
  onChangeDynamic,
  onToggleArray,
  onRemove,
  onAddGallery,
  onRemoveGallery,
}) {
  const [showMore, setShowMore] = useState(false);
  const hasDiscount =
    Number(product.oldPrice) > Number(product.price) &&
    Number(product.price) > 0;
  const discountPct = hasDiscount
    ? Math.round(
        ((Number(product.oldPrice) - Number(product.price)) /
          Number(product.oldPrice)) *
          100
      )
    : 0;
  const dynamicFields = profile.productFields || [];

  return (
    <div className="border border-line-subtle rounded-xl p-3 bg-surface-base">
      <div className="flex items-start justify-between mb-2">
        <p className="text-xs font-medium text-ink-700">
          {profile.noun.charAt(0).toUpperCase() + profile.noun.slice(1)}{" "}
          {index + 1}
        </p>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" /> Remove
          </button>
        )}
      </div>

      <div className="flex gap-3">
        <div className="flex-shrink-0">
          <ImageUpload
            value={product.image || null}
            onChange={(ref) => onChangeField("image", ref)}
            label=""
            kind="product"
          />
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          <input
            className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
            placeholder={`${
              profile.noun.charAt(0).toUpperCase() + profile.noun.slice(1)
            } name`}
            value={product.name}
            onChange={(e) => onChangeField("name", e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
              type="number"
              min="0"
              step="0.01"
              placeholder="Price (GHS)"
              value={product.price}
              onChange={(e) => onChangeField("price", e.target.value)}
            />
            <input
              className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
              type="number"
              min="0"
              step="0.01"
              placeholder="Old price (optional)"
              value={product.oldPrice}
              onChange={(e) => onChangeField("oldPrice", e.target.value)}
            />
          </div>

          {hasDiscount && (
            <p className="text-[11px] text-red-600 font-medium inline-flex items-center gap-1">
              <Tag className="w-3 h-3" /> −{discountPct}% off · shows as a
              strikethrough on your buyer page
            </p>
          )}

          {profile.requiresStock && (
            <div className="grid grid-cols-2 gap-2">
              <input
                className="h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
                type="number"
                min="0"
                placeholder="How many in stock?"
                value={product.stock}
                onChange={(e) => onChangeField("stock", e.target.value)}
              />
              {profile.allowsVariants && (
                <div className="text-[11px] text-ink-500 flex items-center gap-1 px-1">
                  <Package className="w-3 h-3" />
                  Add sizes & colours below
                </div>
              )}
            </div>
          )}

          <input
            className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
            placeholder="Short description (what makes it special?)"
            value={product.description}
            onChange={(e) => onChangeField("description", e.target.value)}
          />

          <div className="flex items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 px-2 h-6 text-[10px] font-semibold">
              <ScanLine className="w-3 h-3" /> Scan-to-pay ready
            </span>
            <span className="text-[10px] text-ink-500">
              Print a QR sheet with the product image, price, and a live
              checkout link.
            </span>
          </div>
        </div>
      </div>

      {profile.allowsVariants && (
        <div className="mt-3 space-y-2">
          <div>
            <p className="text-[11px] font-medium text-ink-700 mb-1.5 flex items-center gap-1">
              <Ruler className="w-3 h-3" /> Available sizes
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                dynamicFields.find((f) => f.key === "sizes")?.options || []
              ).map((size) => {
                const active = (product.sizes || []).includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onToggleArray("sizes", size)}
                    className={`h-7 min-w-9 px-2 rounded-md border text-[11px] font-medium transition ${
                      active
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-line-strong bg-white text-ink-700 hover:border-brand-300"
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-medium text-ink-700 mb-1.5 flex items-center gap-1">
              <Palette className="w-3 h-3" /> Colours
            </p>
            <input
              className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white"
              placeholder="e.g. Black, Beige, Red (comma separated)"
              value={(product.colors || []).join(", ")}
              onChange={(e) =>
                onChangeField(
                  "colors",
                  e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                )
              }
            />
          </div>
        </div>
      )}

      {dynamicFields.filter((f) => f.key !== "sizes" && f.key !== "colors")
        .length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-600 hover:underline"
          >
            {showMore ? (
              <>
                <ChevronUp className="w-3 h-3" /> Hide extra details
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" /> Add {profile.noun} details
              </>
            )}
          </button>
          {showMore && (
            <div className="mt-2 grid sm:grid-cols-2 gap-2">
              {dynamicFields
                .filter((f) => f.key !== "sizes" && f.key !== "colors")
                .map((f) => (
                  <DynamicField
                    key={f.key}
                    field={f}
                    value={product.fields?.[f.key] || ""}
                    onChange={(val) => onChangeDynamic(f.key, val)}
                  />
                ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        <p className="text-[11px] font-medium text-ink-700 mb-1.5">
          Extra photos (optional)
        </p>
        <div className="flex flex-wrap items-start gap-2">
          {(product.gallery || []).map((ref, gIdx) => (
            <div
              key={gIdx}
              className="relative w-14 h-14 rounded-md overflow-hidden border border-line-subtle"
            >
              <Image
                src={ref}
                alt={`gallery-${gIdx}`}
                className="w-full h-full object-cover"
                fallback={
                  <div className="w-full h-full bg-surface-sunken grid place-items-center text-ink-400">
                    <ImageIcon className="w-4 h-4" />
                  </div>
                }
              />
              <button
                type="button"
                onClick={() => onRemoveGallery(gIdx)}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white grid place-items-center shadow"
                aria-label="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <div className="w-14">
            <ImageUpload
              value={null}
              onChange={(ref) => ref && onAddGallery(ref)}
              label=""
              kind="product"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================================================================
   DynamicField
   ================================================================ */
function DynamicField({ field, value, onChange }) {
  if (field.type === "select") {
    return (
      <label className="block">
        <span className="block text-[11px] font-medium text-ink-700 mb-1">
          {field.label}
        </span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
        >
          <option value="">{field.placeholder || "Select"}</option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label className="block">
      <span className="block text-[11px] font-medium text-ink-700 mb-1">
        {field.label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className="w-full h-9 px-2 rounded-md border border-line-strong text-sm bg-white focus:outline-none focus:border-brand-500"
      />
    </label>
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
          {subtitle && (
            <p className="text-[11px] text-ink-500 mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}