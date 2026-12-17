import { useState, useEffect, useRef } from "react";
import { MapPin, Crosshair, CheckCircle2, AlertCircle, Loader2, Search } from "lucide-react";
import { GHANA_REGIONS } from "../../lib/brand";

/**
 * Real interactive Ghana map using Google Maps JS API (loaded lazily).
 * Falls back to a Leaflet/OpenStreetMap iframe if no API key is set,
 * but the Google path is preferred and gives reverse-geocoding.
 *
 * To enable Google Maps, set in .env:
 *   VITE_GOOGLE_MAPS_KEY=your_key_here
 * Otherwise we use the free OpenStreetMap + Nominatim reverse geocoder
 * (works out of the box, no key needed).
 */
const GMAPS_KEY = import.meta.env?.VITE_GOOGLE_MAPS_KEY || "";

// Ghana bounding box
const GHANA_CENTER = { lat: 7.9465, lng: -1.0232 };
const GHANA_BOUNDS = {
  north: 11.2, south: 4.7, west: -3.3, east: 1.2,
};

export default function GhanaMapPicker({ value, onChange }) {
  const [mode, setMode] = useState(GMAPS_KEY ? "google" : "osm");
  const [locating, setLocating] = useState(false);
  const [reverse, setReverse] = useState(false);
  const [err, setErr] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const mapRef = useRef(null);
  const googleMap = useRef(null);
  const marker = useRef(null);

  /* ---------- Load Google Maps if key is available ---------- */
  useEffect(() => {
    if (mode !== "google" || !GMAPS_KEY) return;
    if (window.google?.maps) {
      initGoogleMap();
      return;
    }
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GMAPS_KEY}&libraries=places`;
    script.async = true;
    script.onload = () => initGoogleMap();
    script.onerror = () => {
      setErr("Couldn't load Google Maps. Switching to OpenStreetMap.");
      setMode("osm");
    };
    document.head.appendChild(script);
    // eslint-disable-next-line
  }, [mode]);

  function initGoogleMap() {
    if (!mapRef.current || !window.google?.maps) return;
    const center = value?.lat && value?.lng
      ? { lat: value.lat, lng: value.lng }
      : GHANA_CENTER;

    googleMap.current = new window.google.maps.Map(mapRef.current, {
      center,
      zoom: 7,
      restriction: {
        latLngBounds: GHANA_BOUNDS,
        strictBounds: false,
      },
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      styles: [
        { featureType: "poi", stylers: [{ visibility: "off" }] },
        { featureType: "transit", stylers: [{ visibility: "off" }] },
      ],
    });

    marker.current = new window.google.maps.Marker({
      position: center,
      map: googleMap.current,
      draggable: true,
      title: "Your location",
    });

    googleMap.current.addListener("click", (e) => {
      setPoint(e.latLng.lat(), e.latLng.lng());
    });
    marker.current.addListener("dragend", (e) => {
      setPoint(e.latLng.lat(), e.latLng.lng());
    });
  }

  async function setPoint(lat, lng) {
    if (marker.current) marker.current.setPosition({ lat, lng });
    if (googleMap.current) googleMap.current.panTo({ lat, lng });
    await reverseGeocode(lat, lng);
  }

  async function reverseGeocode(lat, lng) {
    setReverse(true);
    setErr("");
    try {
      // If Google available, use its geocoder (more accurate for Ghana)
      if (window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          setReverse(false);
          if (status === "OK" && results[0]) {
            const region = pickGhanaRegion(results[0].address_components);
            const city = pickCity(results[0].address_components);
            onChange({
              region, city, lat, lng,
              source: "gps",
              formattedAddress: results[0].formatted_address,
            });
          } else {
            onChange({ region: value?.region || "", city: value?.city || "", lat, lng, source: "gps" });
          }
        });
        return;
      }

      // Fallback: OpenStreetMap Nominatim
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      const addr = data.address || {};
      const state = addr.state || addr.region || "";
      const city = addr.city || addr.town || addr.village || addr.suburb || "";
      const matchedRegion = matchRegion(state);
      onChange({
        region: matchedRegion || value?.region || "",
        city,
        lat, lng,
        source: "gps",
        formattedAddress: data.display_name,
      });
    } catch {
      setErr("Couldn't read the address. Pick a region manually.");
      onChange({ region: value?.region || "", city: value?.city || "", lat, lng, source: "gps" });
    } finally {
      setReverse(false);
    }
  }

  function pickGhanaRegion(components = []) {
    for (const c of components) {
      if (c.types?.includes("administrative_area_level_1")) {
        const match = matchRegion(c.long_name);
        if (match) return match;
      }
    }
    return "";
  }
  function pickCity(components = []) {
    for (const c of components) {
      if (c.types?.some((t) => ["locality", "administrative_area_level_2"].includes(t))) {
        return c.long_name;
      }
    }
    return "";
  }
  function matchRegion(raw) {
    if (!raw) return "";
    const clean = raw.toLowerCase().replace(/\s+region$/i, "").trim();
    return GHANA_REGIONS.find((r) => r.toLowerCase() === clean) || "";
  }

  /* ---------- GPS ---------- */
  function useGps() {
    setErr("");
    if (!navigator.geolocation) {
      setErr("Geolocation is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude, longitude } = pos.coords;
        if (mode === "google" && googleMap.current) {
          googleMap.current.setCenter({ lat: latitude, lng: longitude });
          googleMap.current.setZoom(11);
        }
        setPoint(latitude, longitude);
      },
      (e) => {
        setLocating(false);
        setErr(e.code === 1
          ? "Location permission denied. Allow it in your browser settings or search below."
          : "Couldn't get your GPS location. Try searching your town instead.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  /* ---------- Search by place name ---------- */
  async function searchPlace(e) {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setErr("");
    setResults([]);
    try {
      if (mode === "google" && window.google?.maps?.Geocoder) {
        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode(
          { address: query, componentRestrictions: { country: "GH" } },
          (res, status) => {
            setSearching(false);
            if (status === "OK" && res?.length) {
              setResults(res.slice(0, 5).map((r) => ({
                label: r.formatted_address,
                lat: r.geometry.location.lat(),
                lng: r.geometry.location.lng(),
              })));
            } else {
              setErr("No match found. Try a different town name.");
            }
          }
        );
        return;
      }
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=gh&q=${encodeURIComponent(query)}&limit=5`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      setSearching(false);
      if (!data.length) {
        setErr("No match found. Try a different town name.");
        return;
      }
      setResults(data.map((r) => ({
        label: r.display_name,
        lat: parseFloat(r.lat),
        lng: parseFloat(r.lon),
      })));
    } catch {
      setSearching(false);
      setErr("Search failed. Check your connection and try again.");
    }
  }

  function chooseResult(r) {
    setResults([]);
    setQuery(r.label);
    if (mode === "google" && googleMap.current) {
      googleMap.current.setCenter({ lat: r.lat, lng: r.lng });
      googleMap.current.setZoom(12);
    }
    setPoint(r.lat, r.lng);
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <p className="text-sm font-medium text-gray-900 truncate">Where are you selling from?</p>
        </div>
        <button
          type="button"
          onClick={useGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-60 flex-shrink-0"
        >
          {locating
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Crosshair className="w-3.5 h-3.5" />}
          {locating ? "Locating…" : "Use my location"}
        </button>
      </div>

      {/* Search */}
      <form onSubmit={searchPlace} className="px-4 py-3 border-b border-gray-200 bg-white relative">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a town, city, or landmark in Ghana"
            className="w-full h-10 rounded-xl border border-gray-300 bg-white pl-9 pr-24 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
          />
          <button
            type="submit"
            disabled={searching}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-1"
          >
            {searching ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
            Search
          </button>
        </div>
        {results.length > 0 && (
          <ul className="absolute left-4 right-4 top-full -mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden">
            {results.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => chooseResult(r)}
                  className="w-full text-left px-3 py-2 text-xs text-gray-800 hover:bg-emerald-50 flex items-start gap-2"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <span>{r.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {/* Map */}
      <div className="relative">
        {mode === "google" ? (
          <div ref={mapRef} className="w-full h-72 sm:h-80 bg-gray-100" />
        ) : (
          <iframe
            title="Ghana map"
            className="w-full h-72 sm:h-80 border-0"
            src={buildOsmEmbed(value?.lat, value?.lng)}
            loading="lazy"
          />
        )}

        {reverse && (
          <div className="absolute top-3 right-3 bg-white/95 rounded-full px-3 py-1 text-[11px] font-medium text-gray-700 shadow flex items-center gap-1.5">
            <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
            Reading address…
          </div>
        )}

        {value?.region && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-emerald-200 px-3 py-1 text-[11px] font-medium text-emerald-700 shadow-sm max-w-[80%] truncate">
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">
              {value.city ? `${value.city}, ` : ""}{value.region}
            </span>
          </div>
        )}
      </div>

      {/* Manual fallback + city */}
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-gray-200 bg-gray-50/40">
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1.5">Region</label>
          <select
            value={value?.region || ""}
            onChange={(e) => {
              const region = e.target.value;
              onChange({ ...value, region, source: value?.source || "manual" });
            }}
            className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
          >
            <option value="">Select a region</option>
            {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-gray-700 mb-1.5">City / town</label>
          <input
            value={value?.city || ""}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            placeholder="e.g. Kumasi"
            className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
          />
        </div>
      </div>

      {value?.formattedAddress && (
        <div className="px-4 py-2 text-[11px] text-gray-500 border-t border-gray-200 truncate">
          📍 {value.formattedAddress}
        </div>
      )}

      {err && (
        <div className="flex items-start gap-2 px-4 py-2 text-xs text-amber-800 bg-amber-50 border-t border-amber-200">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <span>{err}</span>
        </div>
      )}
    </div>
  );
}

function buildOsmEmbed(lat, lng) {
  // Show Ghana-wide view by default; zoom in if a point is set
  if (lat && lng) {
    const d = 0.08;
    const bbox = `${lng - d},${lat - d},${lng + d},${lat + d}`;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  }
  // Ghana bbox
  return `https://www.openstreetmap.org/export/embed.html?bbox=-3.3,4.7,1.2,11.2&layer=mapnik`;
}