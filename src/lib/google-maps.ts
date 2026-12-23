"use client";

/**
 * Shared Google Maps + Places API (New) helper.
 * Uses AutocompleteSuggestion.fetchAutocompleteSuggestions() & Place.fetchFields()
 * instead of the legacy google.maps.places.Autocomplete widget — fixing
 * LegacyApiNotActivatedMapError on modern Google Cloud projects!
 */

export const DARK_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#18181b" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#18181b" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#a1a1aa" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#27272a" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#09090b" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#202024" }] },
];

export interface ParsedPlace {
  latitude: number;
  longitude: number;
  displayName?: string;
  address?: string;
  locality?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

export interface PlaceSuggestionItem {
  id: string;
  primaryText: string;
  secondaryText: string;
  raw: any;
}

let scriptPromise: Promise<void> | null = null;

export function ensureGoogleMapsLoaded(apiKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const win = window as any;
  if (win.google?.maps?.importLibrary) return Promise.resolve();
  if (win.google?.maps?.Map) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById("rantelrooms-gmaps-script");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Could not load Google Maps.")));
      return;
    }

    const script = document.createElement("script");
    script.id = "rantelrooms-gmaps-script";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load Google Maps. Check your API key and network."));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function parseLegacyAddressComponents(
  components: Array<{ long_name?: string; longText?: string; types: string[] }> = [],
  formattedAddress?: string
): Omit<ParsedPlace, "latitude" | "longitude"> {
  const get = (...types: string[]) => {
    const match = components.find((c) => types.some((t) => c.types.includes(t)));
    return match?.longText || match?.long_name || "";
  };

  const locality =
    get("sublocality_level_1", "sublocality", "neighborhood") ||
    get("locality", "administrative_area_level_3");
  const city = get("locality", "administrative_area_level_2", "postal_town");
  const state = get("administrative_area_level_1");
  const country = get("country");
  const postalCode = get("postal_code");

  return {
    address: formattedAddress || "",
    locality,
    city,
    state,
    country,
    postalCode,
  };
}

/**
 * Fetches suggestions via Places API (New): AutocompleteSuggestion.
 */
export async function fetchNewPlaceSuggestions(input: string): Promise<PlaceSuggestionItem[]> {
  const query = input.trim();
  if (query.length < 2) return [];
  const win = window as any;

  let placesLib = win.google?.maps?.places;
  if (win.google?.maps?.importLibrary) {
    try {
      placesLib = await win.google.maps.importLibrary("places");
    } catch {
      // fall back to global places namespace
    }
  }

  const AutocompleteSuggestion = placesLib?.AutocompleteSuggestion;
  if (!AutocompleteSuggestion?.fetchAutocompleteSuggestions) {
    return [];
  }

  const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: query });
  const list = (res?.suggestions ?? []) as any[];

  return list
    .filter((s) => s?.placePrediction)
    .map((s, idx) => {
      const pred = s.placePrediction;
      const primaryText =
        pred.mainText?.text || pred.text?.text || "";
      const secondaryText =
        pred.secondaryText?.text || "";
      return {
        id: pred.placeId || String(idx),
        primaryText,
        secondaryText,
        raw: pred,
      };
    });
}

/**
 * Resolves coordinates & address fields via Places API (New): Place.fetchFields().
 */
export async function resolveNewPlaceSuggestion(
  item: PlaceSuggestionItem
): Promise<ParsedPlace | null> {
  const place = item.raw?.toPlace?.();
  if (!place?.fetchFields) return null;

  await place.fetchFields({
    fields: ["location", "displayName", "formattedAddress", "addressComponents"],
  });

  const loc = place.location;
  if (!loc) return null;

  const lat = typeof loc.lat === "function" ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === "function" ? loc.lng() : Number(loc.lng);
  const parsed = parseLegacyAddressComponents(
    place.addressComponents ?? [],
    place.formattedAddress
  );

  return {
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    displayName: place.displayName || item.primaryText,
    ...parsed,
  };
}
