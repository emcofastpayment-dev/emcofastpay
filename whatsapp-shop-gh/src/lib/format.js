export const ghs = (n) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(Number(n) || 0);

export const shortDate = (ts) =>
  new Date(ts).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const relativeTime = (ts) => {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return shortDate(ts);
};

export const slugify = (s) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);

export const normalizeGhPhone = (raw) => {
  let p = String(raw || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "233" + p.slice(1);
  if (!/^233\d{9}$/.test(p)) return null;
  return p;
};

export const hash = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++)
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return String(h);
};

export const uid = () =>
  "id_" +
  Math.random().toString(36).slice(2, 10) +
  Date.now().toString(36).slice(-4);

// ---------- IMAGE HELPERS ----------
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateImageFile(file) {
  if (!file) return "No file selected.";
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "Please upload a JPG, PNG, or WEBP image.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Image must be smaller than 2MB.";
  }
  return null;
}

export function fileToDataUrl(file, maxDim = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- SOCIAL LINKS ----------
export function buildSocialUrl(network, handle) {
  const clean = String(handle || "").trim().replace(/^@/, "");
  if (!clean) return null;
  const encoded = encodeURIComponent(clean);
  switch (network) {
    case "whatsapp":
      return `https://wa.me/${clean.replace(/\D/g, "")}`;
    case "instagram":
      return `https://instagram.com/${encoded}`;
    case "tiktok":
      return `https://tiktok.com/@${encoded}`;
    case "facebook":
      return `https://facebook.com/${encoded}`;
    case "twitter":
      return `https://x.com/${encoded}`;
    default:
      return null;
  }
}