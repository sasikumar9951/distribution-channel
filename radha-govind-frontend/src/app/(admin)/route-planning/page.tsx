"use client";
import React, { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  GoogleMap,
  useJsApiLoader,
  Autocomplete,
  DirectionsRenderer,
  Marker,
  InfoWindow,
} from "@react-google-maps/api";
import { FiMapPin, FiTruck, FiDollarSign, FiClock, FiPackage, FiX, FiCheck, FiAlertCircle, FiChevronRight } from "react-icons/fi";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Label from "@/components/form/Label";
import Button from "../../../components/ui/button/Button";

// --- Styles & Config ---
const containerStyle = {
  width: "100%",
  height: "100%",
  borderRadius: "1rem",
};

const defaultCenter = {
  lat: 21.1458,
  lng: 79.0882,
};

const inputStyle =
  "w-full rounded-xl border border-gray-200 bg-white py-3 px-5 pl-12 text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 active:border-blue-500 disabled:cursor-default disabled:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:focus:border-blue-400 dark:focus:ring-blue-400/20";

const libraries: ("places")[] = ["places"];

// Define Type for DB Plant Data
interface Plant {
  name: string;
  party: string;
  location: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: string;
  source: "DB" | "Google" | "History";
}

// Define Type for Product
interface Product {
  id: number;
  name: string;
  famous_name?: string;
  grade?: string;
  status: "Active" | "Inactive";
}

// Toast notification type
interface Toast {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
  duration?: number;
}

// Premium Card Component
const PremiumCard = ({ title, icon: Icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 hover:shadow-md transition-shadow">
    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-700">
      <div className="text-blue-600 dark:text-blue-400">{Icon}</div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
    </div>
    {children}
  </div>
);

// Toast Component
const Toast = ({ toast, onClose }: { toast: Toast; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, toast.duration || 4000);
    return () => clearTimeout(timer);
  }, [onClose, toast.duration]);

  const bgColors = {
    success: "bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-800",
    error: "bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800",
    warning: "bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800",
    info: "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800",
  };

  const textColors = {
    success: "text-green-800 dark:text-green-300",
    error: "text-red-800 dark:text-red-300",
    warning: "text-yellow-800 dark:text-yellow-300",
    info: "text-blue-800 dark:text-blue-300",
  };

  const icons = {
    success: <FiCheck className="text-green-600 dark:text-green-400" />,
    error: <FiAlertCircle className="text-red-600 dark:text-red-400" />,
    warning: <FiAlertCircle className="text-yellow-600 dark:text-yellow-400" />,
    info: <FiAlertCircle className="text-blue-600 dark:text-blue-400" />,
  };

  return (
    <div className={`${bgColors[toast.type]} border rounded-lg p-4 flex items-start gap-3 animate-in fade-in slide-in-from-top-2`}>
      <div className="mt-0.5">{icons[toast.type]}</div>
      <div className="flex-1">
        <p className={`${textColors[toast.type]} text-sm font-medium`}>{toast.message}</p>
      </div>
      <button
        onClick={onClose}
        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
      >
        <FiX size={18} />
      </button>
    </div>
  );
};
// --- Helper Functions (Add these above your main component) ---
const geocodeAddress = async (geocoder: google.maps.Geocoder, address: string) => {
  return new Promise<{ result: { lat: number; lng: number } | null; status: string }>((resolve) => {
    geocoder.geocode({ address, componentRestrictions: { country: "IN" } }, (results, status) => {
      const loc = results?.[0]?.geometry?.location;
      if (status === 'OK' && loc) {
        resolve({ result: { lat: loc.lat(), lng: loc.lng() }, status });
      } else {
        resolve({ result: null, status: String(status) });
      }
    });
  });
};

// Extract route calculation results from directions response
const extractRouteData = (result: google.maps.DirectionsResult) => {
  const legs = result.routes[0]?.legs;
  if (!legs || legs.length === 0) return null;

  const totalMeters = legs.reduce((sum, l) => sum + (l.distance?.value || 0), 0);
  const totalDurationSec = legs.reduce((sum, l) => sum + (l.duration?.value || 0), 0);

  const kmValue = totalMeters / 1000;
  const distanceStr = kmValue > 0 ? `${kmValue.toFixed(2)} km` : "";
  const hours = Math.floor(totalDurationSec / 3600);
  const minutes = Math.floor((totalDurationSec % 3600) / 60);
  const durationStr = hours > 0 ? `${hours}h ${minutes}m` : `${minutes} mins`;

  return {
    distance: distanceStr,
    duration: durationStr,
    distanceKm: kmValue,
    lastLeg: legs[legs.length - 1],
  };
};

// Fetch cost prediction from backend
const fetchCostPrediction = async (kmValue: number, vehicleType: string) => {
  try {
    const costRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        distance_km: kmValue,
        vehicle_type: vehicleType,
        fuel_price: 90,
      }),
    });

    const costData = await costRes.json().catch(() => ({}));

    if (costRes.ok || typeof costData.estimatedCost === "number") {
      return {
        cost: costData.estimatedCost,
        source: costData.source || "rule-based",
        success: costRes.ok,
      };
    }

    return { cost: null, source: "", success: false };
  } catch (err) {
    console.error("Cost prediction error:", err);
    return { cost: null, source: "", success: false };
  }
};

// Handle geocoding retry logic
const retryRouteWithGeocoding = async (
  directionsService: google.maps.DirectionsService,
  originVal: string,
  destVal: string,
  wp: Array<{ location: string; stopover: boolean }>
) => {
  const geocoder = new google.maps.Geocoder();
  
  const [originGeo, destGeo] = await Promise.all([
    geocodeAddress(geocoder, originVal),
    geocodeAddress(geocoder, destVal),
  ]);

  if (originGeo.status !== "OK" || originGeo.result === null || 
      destGeo.status !== "OK" || destGeo.result === null) {
    return null;
  }

  // Geocode waypoints if present
  let retryWaypoints: Array<{ location: { lat: number; lng: number }; stopover: boolean }> | undefined;
  if (wp.length > 0) {
    const wpPromises = wp.map((w) => geocodeAddress(geocoder, w.location));
    const wpResults = await Promise.all(wpPromises);
    retryWaypoints = wpResults
      .filter((r) => r.result)
      .map((r) => ({ 
        location: { lat: r.result!.lat, lng: r.result!.lng }, 
        stopover: true 
      }));
  }

  const retryReq: google.maps.DirectionsRequest = {
    origin: { lat: originGeo.result.lat, lng: originGeo.result.lng },
    destination: { lat: destGeo.result.lat, lng: destGeo.result.lng },
    travelMode: google.maps.TravelMode.DRIVING,
    waypoints: retryWaypoints?.length ? retryWaypoints : undefined,
    optimizeWaypoints: !!(retryWaypoints?.length),
  };

  try {
    return await directionsService.route(retryReq);
  } catch (error) {
    console.warn("Retry route failed:", error);
    return null;
  }
};
export default function RoutePlanningPage() {
  const router = useRouter();
  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "",
    libraries,
  });

  // State
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [waypoints, setWaypoints] = useState<string[]>([]);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [distanceKm, setDistanceKm] = useState(0);
  const [cost, setCost] = useState<number | null>(null);
  const [costSource, setCostSource] = useState<string>("");
  const [vehicleType, setVehicleType] = useState<string>("Standard Truck");
  const [manufacturers, setManufacturers] = useState<Plant[]>([]);
  const [isLoadingPlants, setIsLoadingPlants] = useState(false);
  const [fetchSource, setFetchSource] = useState<string | null>(null);
  const [selectedManufacturer, setSelectedManufacturer] = useState<Plant | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveRouteName, setSaveRouteName] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);

  // Refs for Inputs
  const originRef = useRef<HTMLInputElement>(null);
  const destRef = useRef<HTMLInputElement>(null);

  // waypoint refs handled by state

  // Toast Helper
  const showToast = (message: string, type: "success" | "error" | "warning" | "info" = "info") => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Load Map
  const onLoad = useCallback((map: google.maps.Map) => {
    map.setZoom(11);
    map.setCenter(defaultCenter);
    setMap(map);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
  }, []);

  // Fetch Products on Component Mount
  useEffect(() => {
    async function fetchProducts() {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products?limit=100`);
        if (res.ok) {
          const data = await res.json();
          setProducts(data.data || []);
        } else {
          console.error("Failed to fetch products");
        }
      } catch (err) {
        console.error("Error fetching products:", err);
      }
    }
    fetchProducts();
  }, []);

  // --- Process successful route calculation
  const handleRouteSuccess = async (result: google.maps.DirectionsResult, destVal: string) => {
    const routeData = extractRouteData(result);
    if (!routeData) return false;

    setDirectionsResponse(result);
    setDistance(routeData.distance);
    setDuration(routeData.duration);
    setDistanceKm(routeData.distanceKm);
    showToast("Route calculated successfully!", "success");

    // Fetch cost prediction
    const costResult = await fetchCostPrediction(routeData.distanceKm, vehicleType);
    setCost(costResult.cost);
    setCostSource(costResult.source);
    
    if (!costResult.success) {
      showToast("Cost prediction failed. Using local estimates.", "warning");
    }

    // Trigger Smart Manufacturer Search
    const endLat = routeData.lastLeg.end_location.lat();
    const endLng = routeData.lastLeg.end_location.lng();
    fetchNearbyManufacturers(endLat, endLng, destVal);

    return true;
  };

  // --- Handle ZERO_RESULTS error with geocoding retry
  const handleZeroResultsError = async (
    directionsService: google.maps.DirectionsService,
    originVal: string,
    destVal: string,
    wp: Array<{ location: string; stopover: boolean }>
  ) => {
    const geocoder = new google.maps.Geocoder();
    const [originGeo, destGeo] = await Promise.all([
      geocodeAddress(geocoder, originVal),
      geocodeAddress(geocoder, destVal),
    ]);

    if (originGeo.status !== "OK" || !originGeo.result || destGeo.status !== "OK" || !destGeo.result) {
      showToast(
        "No route found: one or both locations couldn't be resolved. Check spelling or include city/state.",
        "error"
      );
      return;
    }

    const retryResult = await retryRouteWithGeocoding(directionsService, originVal, destVal, wp);
    
    if (retryResult?.routes?.[0]?.legs) {
      await handleRouteSuccess(retryResult, destVal);
    } else {
      showToast(
        "No drivable route exists between the two locations. Try adding waypoints or a different transport mode.",
        "error"
      );
    }
  };

  // --- Handle different route calculation errors
  const handleRouteError = async (
    error: any,
    directionsService: google.maps.DirectionsService,
    originVal: string,
    destVal: string,
    wp: Array<{ location: string; stopover: boolean }>
  ) => {
    console.error("❌ Map Error:", error);

    if (error.code === 'ZERO_RESULTS') {
      await handleZeroResultsError(directionsService, originVal, destVal, wp);
    } else if (error.code === 'NOT_FOUND') {
      showToast("Location not found. Try adding city/state name.", "error");
    } else if (error.code === 'INVALID_REQUEST') {
      showToast("Invalid Request. Are inputs correct?", "error");
    } else {
      showToast(`Error: ${error.message || "Unknown error"}`, "error");
    }
  };

  // --- Main Calculate Route Function
  async function calculateRoute() {
    setIsCalculating(true);
    console.log("🚀 Button Clicked!");

    const originVal = originRef.current?.value;
    const destVal = destRef.current?.value;

    if (!originVal || !destVal) {
      showToast("Please enter both Origin and Destination", "warning");
      setIsCalculating(false);
      return;
    }

    try {
      const directionsService = new google.maps.DirectionsService();

      const wp = waypoints
        .map((w) => w.trim())
        .filter((w) => w.length > 0)
        .map((w) => ({ location: w, stopover: true }));

      const result = await directionsService.route({
        origin: originVal,
        destination: destVal,
        travelMode: google.maps.TravelMode.DRIVING,
        waypoints: wp.length ? wp : undefined,
        optimizeWaypoints: wp.length > 0,
      });

      console.log("✅ Map Result:", result);
      await handleRouteSuccess(result, destVal);
    } catch (error: any) {
      const directionsService = new google.maps.DirectionsService();
      const wp = waypoints
        .map((w) => w.trim())
        .filter((w) => w.length > 0)
        .map((w) => ({ location: w, stopover: true }));

      await handleRouteError(error, directionsService, originVal, destVal, wp);
    } finally {
      setIsCalculating(false);
    }
  }

  function addWaypoint() {
    setWaypoints((s) => [...s, ""]);
  }

  function updateWaypoint(idx: number, val: string) {
    setWaypoints((s) => s.map((w, i) => (i === idx ? val : w)));
  }

  function removeWaypoint(idx: number) {
    setWaypoints((s) => s.filter((_, i) => i !== idx));
  }

  // --- 2. Smart Manufacturer Search (History -> DB -> Google) ---
  async function fetchNearbyManufacturers(lat: number, lng: number, destinationName: string) {
    setIsLoadingPlants(true);
    setManufacturers([]); 
    setFetchSource(null);

    try {
      // 🟢 LEVEL 1: Check Past History (Primary Suggestion)
      console.log(`Checking history for destination: ${destinationName}`);
      const historyRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight/history?destination=${encodeURIComponent(destinationName)}`);
      
      if (historyRes.ok) {
        const historyData = await historyRes.json();
        
        if (historyData.found) {
          console.log("Found in History:", historyData.data);
          
          const geocoder = new google.maps.Geocoder();
          const geocodeRes = await geocoder.geocode({ address: historyData.data.name, componentRestrictions: { country: "IN" } });
          
          let historyLat = lat; 
          let historyLng = lng;
          
          const firstResult = geocodeRes.results?.[0];
          if (firstResult) {
             historyLat = firstResult.geometry.location.lat();
             historyLng = firstResult.geometry.location.lng();
          }

          const historyPlant: Plant = {
            ...historyData.data,
            lat: historyLat,
            lng: historyLng,
            source: "History"
          };

          setManufacturers([historyPlant]); 
          setFetchSource("History");
          setIsLoadingPlants(false);
          return; 
        }
      }

      // 🟡 LEVEL 2: Search Internal Database (Secondary Suggestion)
      console.log("History not found. Checking DB...");
      const radius = 50; 
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/nearby?lat=${lat}&lng=${lng}&destination=${encodeURIComponent(destinationName)}&radius=${radius}`);
      
      if (response.ok) {
        const result = await response.json();
        
        const suggestions = result.suggestions ?? [];
        if (suggestions.length > 0) {
          // Backend returns { suggestions: [...] } structure based on plant.js logic
          // So we need to map correctly if structure differs, checking "suggestions" instead of "data"
          const dbSuggestions = suggestions.find((s: any) => s.source === "INTERNAL_DB");

          if (dbSuggestions?.data?.length) {
              const dbData = dbSuggestions.data.map((item: any) => ({
                  name: item.name,
                  party: item.handler || "Internal",
                  location: item.location,
                  address: item.location,
                  lat: lat, // We might need geocoding here if lat/lng missing in DB response
                  lng: lng,
                  distanceKm: item.distance,
                  source: "DB" 
              }));
              setManufacturers(dbData);
              setFetchSource("DB");
              setIsLoadingPlants(false);
              return;
          }
        }
      }

      // 🔴 LEVEL 3: Fallback to Google Places API
      console.log("No history or DB record, searching Google Maps...");
      fetchGooglePlacesFallback(lat, lng);

    } catch (error) {
      console.error("Error fetching plants:", error);
      fetchGooglePlacesFallback(lat, lng);
    } 
  }  // --- 3. Google Places Fallback Logic ---
  function fetchGooglePlacesFallback(lat: number, lng: number) {
    if (!map) return;

    const service = new google.maps.places.PlacesService(map);
    const request = {
      location: new google.maps.LatLng(lat, lng),
      radius: 50000, // 50km
      type: "establishment",
      keyword: "manufacturing plant factory industry", 
    };

    service.nearbySearch(request, (results, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && results) {
        const googleData: Plant[] = results.map((place) => ({
          name: place.name || "Unknown Factory",
          party: "External (Google)",
          location: place.vicinity || "Unknown Location",
          address: place.vicinity || "",
          lat: place.geometry?.location?.lat() || 0,
          lng: place.geometry?.location?.lng() || 0,
          distanceKm: "Near Destination",
          source: "Google" as const,
        })).slice(0, 5); // Limit to top 5

        setManufacturers(googleData);
        setFetchSource("Google");
      } else {
        setManufacturers([]);
        setFetchSource("None");
      }
      setIsLoadingPlants(false);
    });
  }

  function clearRoute() {
    setDirectionsResponse(null);
    setDistance("");
    setDuration("");
    setDistanceKm(0);
    setCost(null);
    setCostSource("");
    if (originRef.current) originRef.current.value = "";
    if (destRef.current) destRef.current.value = "";
    setManufacturers([]);
    setFetchSource(null);
  }

  async function handleSaveRoute() {
      if (!originRef.current?.value || !destRef.current?.value || cost === null) {
        showToast("Please calculate route first", "warning");
        return;
      }

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: originRef.current.value,
          destination: destRef.current.value,
          waypoints: waypoints.filter((w) => w.trim()).join("|") || null,
          distance: distance,
          duration: duration,
          cost: Math.round(cost),
          is_public: false,
          owner_id: null,
        }),
      });

      if (res.ok) {
        showToast("Route saved successfully!", "success");
        setShowSaveModal(false);
        setSaveRouteName("");
      } else {
        showToast("Failed to save route", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Error saving route", "error");
    }
  }

  // --- 4. Create Quotation from Calculated Route ---
  function createQuote() {
    if (!originRef.current?.value || !destRef.current?.value || cost === null) {
      showToast("Please calculate route first", "warning");
      return;
    }

    const params = new URLSearchParams();
    params.set("origin", originRef.current.value);
    params.set("destination", destRef.current.value);
    params.set("cost", Math.round(cost).toString());
    if (distance) params.set("distance", distance);
    if (vehicleType) params.set("vehicle", vehicleType);
    if (selectedProduct) params.set("product", selectedProduct);

    // Navigate to admin quotation page with pre-filled values via query string
    router.push(`/quotation?${params.toString()}`);
  }

  if (!isLoaded) {
    return <div className="p-6">Loading Maps...</div>;
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="Route Planning & Cost" />

      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            toast={toast}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>

      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Route Planning</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Calculate optimal routes and predict costs</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* LEFT COLUMN: Controls */}
          <div className="space-y-6">
            {/* Plan Your Route Card */}
            <PremiumCard title="Plan Your Route" icon={<FiMapPin size={24} />}>
              <div className="space-y-5">
                {/* Origin Input */}
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Origin (Your Warehouse)</Label>
                  <div className="relative">
                    <FiMapPin className="absolute left-4 top-3.5 text-gray-400" size={18} />
                    <Autocomplete>
                      <input
                        type="text"
                        placeholder="Enter starting location"
                        ref={originRef}
                        className={inputStyle}
                      />
                    </Autocomplete>
                  </div>
                </div>

                {/* Destination Input */}
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Destination (Customer)</Label>
                  <div className="relative">
                    <FiMapPin className="absolute left-4 top-3.5 text-gray-400" size={18} />
                    <Autocomplete>
                      <input
                        type="text"
                        placeholder="Enter destination location"
                        ref={destRef}
                        className={inputStyle}
                      />
                    </Autocomplete>
                  </div>
                </div>

                {/* Vehicle Type Selection */}
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Vehicle Type</Label>
                  <div className="relative">
                    <FiTruck className="absolute left-4 top-3.5 text-gray-400" size={18} />
                    <select
                      className={inputStyle}
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                    >
                      <option value="Standard Truck">Standard Truck</option>
                      <option value="Container">Container</option>
                      <option value="Trailer">Trailer</option>
                      <option value="Mini Truck">Mini Truck</option>
                    </select>
                  </div>
                </div>

                {/* Product Selection */}
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Product to Transport</Label>
                  <div className="relative">
                    <FiPackage className="absolute left-4 top-3.5 text-gray-400" size={18} />
                    <select
                      className={inputStyle}
                      value={selectedProduct}
                      onChange={(e) => setSelectedProduct(e.target.value)}
                    >
                      <option value="">-- Select a Product --</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id.toString()}>
                          {product.name} {product.famous_name ? `(${product.famous_name})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Waypoints Section */}
                <div>
                  <Label className="text-sm font-semibold mb-2 block">Waypoints (Optional)</Label>
                  <div className="space-y-2">
                    {waypoints.map((wp, idx) => (
                      <div key={idx} className="flex gap-2">
                        <div className="relative flex-1">
                          <FiMapPin className="absolute left-4 top-3 text-gray-400" size={16} />
                          <Autocomplete>
                            <input
                              type="text"
                              placeholder={`Waypoint ${idx + 1}`}
                              value={wp}
                              onChange={(e) => updateWaypoint(idx, e.target.value)}
                              className={inputStyle}
                            />
                          </Autocomplete>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeWaypoint(idx)}
                          className="px-3 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                        >
                          <FiX size={18} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addWaypoint}
                      className="w-full px-4 py-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors font-medium text-sm"
                    >
                      + Add Waypoint
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-2">
                  <Button
                    onClick={calculateRoute}
                    disabled={isCalculating}
                    className="flex-1 bg-blue-600 text-white hover:bg-blue-700 rounded-xl py-3 font-semibold transition-all"
                  >
                    {isCalculating ? "Calculating..." : "Calculate Route"}
                  </Button>
                  <Button
                    onClick={clearRoute}
                    className="flex-1 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600 rounded-xl py-3 font-semibold transition-all"
                  >
                    Clear
                  </Button>
                </div>

                {/* Results Stats */}
                {distance && (
                  <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 space-y-4">
                    <h4 className="font-semibold text-gray-900 dark:text-white">Route Summary</h4>
                    <div className="grid grid-cols-2 gap-3">
                      {/* Distance Card */}
                      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
                        <div className="flex items-center gap-2 mb-2">
                          <FiMapPin className="text-blue-600 dark:text-blue-400" size={18} />
                          <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">DISTANCE</span>
                        </div>
                        <p className="text-2xl font-bold text-blue-600 dark:text-blue-300">{distance}</p>
                      </div>

                      {/* Duration Card */}
                      <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-800">
                        <div className="flex items-center gap-2 mb-2">
                          <FiClock className="text-amber-600 dark:text-amber-400" size={18} />
                          <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">DURATION</span>
                        </div>
                        <p className="text-2xl font-bold text-amber-600 dark:text-amber-300">{duration}</p>
                      </div>

                      {/* Cost Card */}
                      {cost !== null && (
                        <div className="col-span-2 bg-green-50 dark:bg-green-900/20 rounded-xl p-4 border border-green-200 dark:border-green-800">
                          <div className="flex items-center gap-2 mb-2">
                            <FiDollarSign className="text-green-600 dark:text-green-400" size={18} />
                            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">ESTIMATED COST</span>
                          </div>
                          <div className="flex items-baseline gap-2">
                            <p className="text-3xl font-bold text-green-600 dark:text-green-300">₹{cost.toLocaleString()}</p>
                            <span className="text-xs text-gray-500 dark:text-gray-400">({costSource})</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => setShowSaveModal(true)}
                        disabled={cost === null}
                        className="w-full bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl py-3 font-semibold transition-all"
                      >
                        💾 Save Route
                      </Button>
                      <Button
                        onClick={createQuote}
                        disabled={cost === null}
                        className="w-full bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl py-3 font-semibold transition-all flex items-center justify-center gap-2"
                      >
                        Create Quote <FiChevronRight size={18} />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </PremiumCard>

            {/* Suggested Supply Points Card */}
            {manufacturers.length > 0 && (
              <PremiumCard title={`Supply Points (${fetchSource})`} icon={<FiTruck size={24} />}>
                <div className="max-h-80 overflow-y-auto space-y-2">
                  {manufacturers.map((plant, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedManufacturer(plant);
                        map?.panTo({ lat: plant.lat, lng: plant.lng });
                        map?.setZoom(12);
                      }}
                      className={`w-full text-left rounded-xl p-4 border-2 transition-all ${
                        plant.source === "History"
                          ? "border-green-300 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30"
                          : plant.source === "DB"
                          ? "border-blue-300 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30"
                          : "border-orange-300 bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/30"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <h4 className="font-semibold text-gray-900 dark:text-white text-sm">{plant.name}</h4>
                        <span
                          className={`text-xs px-2 py-1 rounded-full text-white font-semibold ${
                            plant.source === "History"
                              ? "bg-green-500"
                              : plant.source === "DB"
                              ? "bg-blue-500"
                              : "bg-orange-500"
                          }`}
                        >
                          {plant.source}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{plant.address}</p>
                    </button>
                  ))}
                </div>
              </PremiumCard>
            )}

            {/* Waypoints Section - moved down */}
          </div>

          {/* RIGHT COLUMN: Map */}
          <div className="lg:col-span-2">
            <PremiumCard title="Map View" icon={<FiMapPin size={24} />}>
              <div className="h-[600px] w-full rounded-2xl overflow-hidden shadow-lg">
                <GoogleMap
                  center={defaultCenter}
                  zoom={11}
                  mapContainerStyle={containerStyle}
                  options={{
                    zoomControl: true,
                    streetViewControl: false,
                    mapTypeControl: false,
                    fullscreenControl: true,
                  }}
                  onLoad={onLoad}
                  onUnmount={onUnmount}
                >
                  {directionsResponse && <DirectionsRenderer directions={directionsResponse} />}

                  {/* Render Manufacturer Markers */}
                  {manufacturers.map((plant, idx) => (
                    <Marker
                      key={idx}
                      position={{ lat: plant.lat, lng: plant.lng }}
                      onClick={() => setSelectedManufacturer(plant)}
                      icon={
                        plant.source === "History"
                          ? "http://maps.google.com/mapfiles/ms/icons/green-dot.png"
                          : plant.source === "DB"
                          ? "http://maps.google.com/mapfiles/ms/icons/blue-dot.png"
                          : "http://maps.google.com/mapfiles/ms/icons/red-dot.png"
                      }
                    />
                  ))}

                  {selectedManufacturer && (
                    <InfoWindow
                      position={{ lat: selectedManufacturer.lat, lng: selectedManufacturer.lng }}
                      onCloseClick={() => setSelectedManufacturer(null)}
                    >
                      <div className="text-gray-900 p-3 max-w-xs">
                        <h3 className="font-bold text-sm">{selectedManufacturer.name}</h3>
                        <p className="text-xs mt-1 text-gray-600">{selectedManufacturer.address}</p>
                        <p className="text-xs font-semibold mt-2">
                          Source: <span className="text-blue-600">{selectedManufacturer.source}</span>
                        </p>
                        <button
                          onClick={() => {
                            const val =
                              selectedManufacturer.address ||
                              selectedManufacturer.location ||
                              selectedManufacturer.name;
                            if (originRef.current) originRef.current.value = val;
                            setSelectedManufacturer(null);
                            if (map) {
                              map.panTo({
                                lat: selectedManufacturer.lat,
                                lng: selectedManufacturer.lng,
                              });
                            }
                          }}
                          className="mt-3 px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-all"
                        >
                          Use as Origin
                        </button>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </div>
            </PremiumCard>
          </div>
        </div>
      </div>

      {/* Save Route Modal - Premium Styled */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md border border-gray-200 dark:border-gray-700">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Save Route</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Save this route for future reference</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-semibold">From:</span> {originRef.current?.value}
                </p>
                <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">
                  <span className="font-semibold">To:</span> {destRef.current?.value}
                </p>
                <div className="flex gap-4 mt-3 text-xs">
                  <span className="flex items-center gap-1">
                    <FiMapPin size={14} className="text-blue-600" />
                    <span className="text-gray-600 dark:text-gray-400">{distance}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <FiDollarSign size={14} className="text-green-600" />
                    <span className="text-gray-600 dark:text-gray-400">₹{cost?.toLocaleString()}</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-semibold transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRoute}
                className="flex-1 px-4 py-3 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold transition-all"
              >
                Save Route
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}