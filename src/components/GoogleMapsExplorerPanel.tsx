import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
  type MapCameraChangedEvent,
  type MapCameraProps,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface RegionPreset {
  id: string;
  label: string;
  nepaliLabel: string;
  center: { lat: number; lng: number };
  zoom: number;
}

const NEPAL_REGIONS: RegionPreset[] = [
  {
    id: 'kathmandu',
    label: 'Kathmandu',
    nepaliLabel: 'काठमाडौँ',
    center: { lat: 27.7049, lng: 85.3075 },
    zoom: 14,
  },
  {
    id: 'pokhara',
    label: 'Pokhara · Phewa Tal',
    nepaliLabel: 'पोखरा फेवाताल',
    center: { lat: 28.2096, lng: 83.9596 },
    zoom: 14,
  },
  {
    id: 'bhaktapur',
    label: 'Bhaktapur',
    nepaliLabel: 'भक्तपुर',
    center: { lat: 27.672, lng: 85.428 },
    zoom: 15,
  },
  {
    id: 'chitwan',
    label: 'Chitwan',
    nepaliLabel: 'चितवन',
    center: { lat: 27.579, lng: 84.4945 },
    zoom: 13,
  },
  {
    id: 'nagarkot',
    label: 'Nagarkot',
    nepaliLabel: 'नगरकोट',
    center: { lat: 27.7174, lng: 85.5208 },
    zoom: 14,
  },
];

interface SearchedPlaceItem {
  id: string;
  name: string;
  address: string;
  position: { lat: number; lng: number };
  rating?: number | null;
  ratingCount?: number | null;
  mapsUri?: string | null;
}

interface GroundedPlace {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets: { text?: string; uri?: string }[];
}

function isQuotaErrorText(raw: string): boolean {
  const upper = raw.toUpperCase();
  return (
    upper.includes('429') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('QUOTAEXCEEDEDERROR')
  );
}

function PlaceMarkerWithInfo({
  place,
  selected,
  onSelect,
  onClose,
}: {
  place: SearchedPlaceItem;
  selected: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.position}
        title={place.name}
        onClick={onSelect}
      >
        <Pin
          background={selected ? '#f59e0b' : '#0ea5e9'}
          borderColor={selected ? '#fffbeb' : '#e0f2fe'}
          glyphColor={selected ? '#1c1008' : '#082f49'}
          scale={selected ? 1.25 : 1.05}
        />
      </AdvancedMarker>

      {selected && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onClose}>
          <div className="text-slate-900 p-0.5 space-y-1">
            <p className="font-bold text-sm leading-snug">{place.name}</p>
            {place.address && (
              <p className="text-xs text-slate-600 leading-snug">{place.address}</p>
            )}
            {typeof place.rating === 'number' && (
              <p className="text-xs font-semibold text-amber-700 flex items-center gap-1">
                <span>★ {place.rating.toFixed(1)}</span>
                {typeof place.ratingCount === 'number' && (
                  <span className="text-slate-500 font-normal">({place.ratingCount})</span>
                )}
              </p>
            )}
            {place.mapsUri && (
              <a
                href={place.mapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline pt-0.5"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function RegionMarkerPin({
  region,
  active,
  onSelect,
}: {
  region: RegionPreset;
  active: boolean;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={region.center}
        title={region.label}
        onClick={() => {
          onSelect();
          setOpen(true);
        }}
      >
        <Pin
          background={active ? '#10b981' : '#334155'}
          borderColor={active ? '#d1fae5' : '#94a3b8'}
          glyphColor="#ffffff"
          scale={active ? 1.15 : 0.9}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={220} onCloseClick={() => setOpen(false)}>
          <div className="text-slate-900 p-0.5">
            <p className="font-bold text-sm">{region.label}</p>
            <p className="text-xs text-slate-600">{region.nepaliLabel}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function InteractiveMapCanvas({
  camera,
  onCameraChanged,
  activeRegion,
  places,
  selectedPlaceId,
  onSelectRegion,
  onSelectPlace,
  searchQueryTrigger,
  onPlacesLoaded,
  onSearchStatusChange,
}: {
  camera: MapCameraProps;
  onCameraChanged: (ev: MapCameraChangedEvent) => void;
  activeRegion: RegionPreset;
  places: SearchedPlaceItem[];
  selectedPlaceId: string | null;
  onSelectRegion: (region: RegionPreset) => void;
  onSelectPlace: (id: string | null) => void;
  searchQueryTrigger: { query: string; center: { lat: number; lng: number }; seq: number } | null;
  onPlacesLoaded: (items: SearchedPlaceItem[]) => void;
  onSearchStatusChange: (loading: boolean, error: string | null) => void;
}) {
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const map = useMap();
  const lastLatchedFailureKeyRef = useRef<string | null>(null);
  const lastCompletedSeqRef = useRef<number>(0);

  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [loadingStatus]);

  useEffect(() => {
    if (!searchQueryTrigger || !placesLib) return;
    if (searchQueryTrigger.seq === lastCompletedSeqRef.current) return;

    const cleanQuery = searchQueryTrigger.query.trim();
    if (!cleanQuery) return;
    const key = `${cleanQuery}::${searchQueryTrigger.center.lat.toFixed(3)},${searchQueryTrigger.center.lng.toFixed(3)}::${searchQueryTrigger.seq}`;
    if (lastLatchedFailureKeyRef.current === key) return;

    lastCompletedSeqRef.current = searchQueryTrigger.seq;
    let cancelled = false;

    const run = async () => {
      onSearchStatusChange(true, null);
      try {
        const request = {
          textQuery: cleanQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          locationBias: {
            center: searchQueryTrigger.center,
            radius: 15000,
          },
          maxResultCount: 8,
        };

        interface PlaceResultLike {
          id?: string;
          displayName?: string | null;
          formattedAddress?: string | null;
          location?: { lat: () => number; lng: () => number } | null;
          rating?: number | null;
          userRatingCount?: number | null;
          googleMapsURI?: string | null;
        }

        const { places: found } = (await placesLib.Place.searchByText(request)) as {
          places?: PlaceResultLike[];
        };
        if (cancelled) return;

        const mapped: SearchedPlaceItem[] = (found ?? [])
          .map((p): SearchedPlaceItem | null => {
            const loc = p.location;
            if (!loc) return null;
            return {
              id: p.id || `${loc.lat()}-${loc.lng()}`,
              name: p.displayName || 'Unnamed Place',
              address: p.formattedAddress || '',
              position: { lat: loc.lat(), lng: loc.lng() },
              rating: typeof p.rating === 'number' ? p.rating : null,
              ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
              mapsUri: p.googleMapsURI ?? null,
            };
          })
          .filter((item): item is SearchedPlaceItem => item !== null);

        onPlacesLoaded(mapped);
        if (mapped.length > 0 && map) {
          map.panTo(mapped[0].position);
        }
        onSearchStatusChange(
          false,
          mapped.length === 0 ? 'No matching Google Places found near this area.' : null
        );
      } catch (err) {
        if (cancelled) return;
        lastLatchedFailureKeyRef.current = key;
        const raw = err instanceof Error ? err.message : String(err);
        if (isQuotaErrorText(raw)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSearchStatusChange(false, `Place search error: ${raw}`);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [searchQueryTrigger, placesLib, map, onPlacesLoaded, onSearchStatusChange]);

  if (loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-amber-200 p-4 text-center text-sm">
        Unable to load Google Maps tiles right now. Check API restrictions or quota status.
      </div>
    );
  }

  return (
    <GoogleMap
      {...camera}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      onCameraChanged={onCameraChanged}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
    >
      {NEPAL_REGIONS.map((region) => (
        <RegionMarkerPin
          key={region.id}
          region={region}
          active={activeRegion.id === region.id}
          onSelect={() => onSelectRegion(region)}
        />
      ))}

      {places.map((place) => (
        <PlaceMarkerWithInfo
          key={place.id}
          place={place}
          selected={selectedPlaceId === place.id}
          onSelect={() => onSelectPlace(place.id)}
          onClose={() => onSelectPlace(null)}
        />
      ))}
    </GoogleMap>
  );
}

export function GoogleMapsExplorerPanel() {
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

  const [activeRegion, setActiveRegion] = useState<RegionPreset>(NEPAL_REGIONS[0]);
  const [camera, setCamera] = useState<MapCameraProps>({
    center: NEPAL_REGIONS[0].center,
    zoom: NEPAL_REGIONS[0].zoom,
  });

  // Places Search state
  const [searchInput, setSearchInput] = useState('Newari restaurants in Kathmandu');
  const [searchTrigger, setSearchTrigger] = useState<{
    query: string;
    center: { lat: number; lng: number };
    seq: number;
  } | null>(null);
  const [places, setPlaces] = useState<SearchedPlaceItem[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Maps Grounding Q&A state (Gemini + Google Maps tool)
  const [groundingPrompt, setGroundingPrompt] = useState(
    'What are authentic Newari khaja spots and temples near Kathmandu Durbar Square?'
  );
  const [groundingLoading, setGroundingLoading] = useState(false);
  const [groundingError, setGroundingError] = useState<string | null>(null);
  const [groundingAnswer, setGroundingAnswer] = useState<string | null>(null);
  const [groundedPlaces, setGroundedPlaces] = useState<GroundedPlace[]>([]);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    setCamera(ev.detail);
  }, []);

  const handleSelectRegion = useCallback((region: RegionPreset) => {
    setActiveRegion(region);
    setCamera({ center: region.center, zoom: region.zoom });
    setSelectedPlaceId(null);
  }, []);

  const handleRunPlaceSearch = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const q = searchInput.trim();
      if (!q) return;
      setSearchTrigger((prev) => ({
        query: q,
        center: camera.center ?? activeRegion.center,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [searchInput, camera.center, activeRegion.center]
  );

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported in this browser.');
      return;
    }
    setGeoMessage('Detecting your coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setCamera({ center: coords, zoom: 14 });
        setGeoMessage(`Using your location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
      },
      (err) => {
        setGeoMessage(`Location permission declined or unavailable (${err.message}).`);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }, []);

  const handleRunGrounding = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const query = groundingPrompt.trim();
      if (!query || groundingLoading) return;

      const biasPoint = userCoords ?? camera.center ?? activeRegion.center;
      setGroundingLoading(true);
      setGroundingError(null);

      try {
        const res = await fetch('/api/maps-grounding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            latitude: biasPoint.lat,
            longitude: biasPoint.lng,
          }),
        });
        const data = await safeParseJsonResponse<{
          text?: string;
          places?: GroundedPlace[];
          error?: string;
        }>(res);

        if (!res.ok || !data) {
          if (res.status === 429 || (data?.error && isQuotaErrorText(data.error))) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setGroundingError(
            data?.error || 'AI Maps backend is unavailable on this host. Try the interactive map tab.'
          );
          return;
        }

        setGroundingAnswer(data.text || '');
        setGroundedPlaces(Array.isArray(data.places) ? data.places : []);
      } catch (err) {
        setGroundingError(err instanceof Error ? err.message : 'Network error calling Maps Grounding.');
      } finally {
        setGroundingLoading(false);
      }
    },
    [groundingPrompt, groundingLoading, userCoords, camera.center, activeRegion.center]
  );

  return (
    <div className="flex flex-col gap-3 select-text touch-auto">
      {/* Region Presets matching 3D Kathmandu City destinations */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {NEPAL_REGIONS.map((region) => {
            const active = activeRegion.id === region.id;
            return (
              <button
                key={region.id}
                type="button"
                onClick={() => handleSelectRegion(region)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                {region.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 text-xs font-semibold cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5" />
          <span>Use My GPS</span>
        </button>
      </div>

      {geoMessage && <p className="text-xs text-cyan-300">{geoMessage}</p>}

      {/* Two-Column Workspace: Interactive Map + Places / Maps Grounding */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Real Google Map & Places API (New) Search */}
        <div className="lg:col-span-7 flex flex-col gap-2.5">
          <form onSubmit={handleRunPlaceSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search restaurants, temples, lakes, hotels..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white select-text touch-auto"
              />
            </div>
            <button
              type="submit"
              disabled={searchLoading || !mapsApiKey}
              className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer shrink-0 inline-flex items-center gap-1.5"
            >
              {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
              <span>Search Map</span>
            </button>
          </form>

          {searchError && (
            <div className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 text-xs">
              {searchError}
            </div>
          )}

          {/* Explicit CSS height prevents CF2 map collapse */}
          <div className="w-full h-[300px] sm:h-[360px] rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
            {mapsApiKey ? (
              <APIProvider apiKey={mapsApiKey} libraries={['marker', 'places']} language="en" region="NP">
                <InteractiveMapCanvas
                  camera={camera}
                  onCameraChanged={handleCameraChanged}
                  activeRegion={activeRegion}
                  places={places}
                  selectedPlaceId={selectedPlaceId}
                  onSelectRegion={handleSelectRegion}
                  onSelectPlace={setSelectedPlaceId}
                  searchQueryTrigger={searchTrigger}
                  onPlacesLoaded={(items) => {
                    setPlaces(items);
                    setSelectedPlaceId(items[0]?.id ?? null);
                  }}
                  onSearchStatusChange={(loading, error) => {
                    setSearchLoading(loading);
                    setSearchError(error);
                  }}
                />
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 text-slate-300 text-sm">
                <MapPin className="w-7 h-7 text-amber-400 mb-2" />
                <p className="font-bold">Google Maps key not detected in runtime environment.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Restart or rebuild the app after provisioning VITE_GOOGLE_MAPS_API_KEY.
                </p>
              </div>
            )}
          </div>

          {places.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {places.map((p) => {
                const active = selectedPlaceId === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedPlaceId(p.id);
                      setCamera({ center: p.position, zoom: 16 });
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-amber-400'
                        : 'bg-slate-900 hover:bg-slate-800 border-slate-700'
                    }`}
                  >
                    <p className="font-bold text-xs text-white truncate">{p.name}</p>
                    {p.address && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{p.address}</p>
                    )}
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      {typeof p.rating === 'number' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                          <Star className="w-3 h-3 fill-amber-300" />
                          {p.rating.toFixed(1)}
                        </span>
                      ) : (
                        <span />
                      )}
                      {p.mapsUri && (
                        <a
                          href={p.mapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(ev) => ev.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Gemini + Google Maps Data Grounding */}
        <div className="lg:col-span-5 flex flex-col gap-2.5 bg-slate-900 border border-slate-700 rounded-xl p-3">
          <div>
            <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>Ask Google Maps Data (Grounding)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Backed by live Google Maps places & reviews around {activeRegion.label}.
            </p>
          </div>

          <form onSubmit={handleRunGrounding} className="flex flex-col gap-2">
            <textarea
              rows={3}
              value={groundingPrompt}
              onChange={(e) => setGroundingPrompt(e.target.value)}
              placeholder="Ask about nearby restaurants, monuments, boat rentals, or cafes..."
              className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-xs sm:text-sm text-white resize-none select-text touch-auto"
            />
            <div className="flex flex-wrap gap-1.5">
              {[
                `Best authentic Newari food near ${activeRegion.label}`,
                `Top heritage landmarks to visit in ${activeRegion.label}`,
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGroundingPrompt(preset)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-300 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={groundingLoading}
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {groundingLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Querying Google Maps Data...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Ask with Google Maps</span>
                </>
              )}
            </button>
          </form>

          {groundingError && (
            <div className="px-3 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-200 text-xs">
              {groundingError}
            </div>
          )}

          {groundingAnswer !== null && (
            <div className="flex-1 min-h-0 max-h-[300px] overflow-y-auto space-y-2.5 pr-1 border-t border-slate-800 pt-2.5">
              <div className="text-xs sm:text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                {groundingAnswer}
              </div>

              {groundedPlaces.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Google Maps Sources & Reviews
                  </p>
                  <div className="space-y-1.5">
                    {groundedPlaces.map((gp) => (
                      <div
                        key={gp.uri}
                        className="p-2 rounded-lg bg-slate-950 border border-slate-800 space-y-1"
                      >
                        <a
                          href={gp.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{gp.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>

                        {gp.reviewSnippets.map((rev, idx) => (
                          <div key={idx} className="pl-4 text-[11px] text-slate-300">
                            {rev.text && <p className="italic">"{rev.text}"</p>}
                            {rev.uri && (
                              <a
                                href={rev.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-amber-300 hover:underline"
                              >
                                <span>Read review on Google Maps</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
