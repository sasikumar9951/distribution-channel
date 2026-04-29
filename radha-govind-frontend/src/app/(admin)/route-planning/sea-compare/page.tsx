"use client";
import React, { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { GoogleMap, useJsApiLoader, Autocomplete, Marker } from "@react-google-maps/api";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import {
  FiAnchor, FiMapPin, FiPackage, FiDollarSign, FiTruck,
  FiArrowRight, FiCheckCircle, FiAlertCircle, FiBarChart2
} from "react-icons/fi";

const API = process.env.NEXT_PUBLIC_API_BASE;
const libraries: ("places")[] = ["places"];
const inputStyle = "w-full rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 py-3 px-5 pl-11 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all";

interface PortResult {
  port: string;
  portName: string;
  city: string;
  state: string;
  description: string;
  distanceKm: number;
  recommended: boolean;
  totalPMT: number;
  breakdown: {
    inlandFreightPMT: number;
    portChargesPMT: number;
    chaChargesPMT: number;
    oceanFreightUSD: number;
    oceanFreightINR: number;
    totalPMT: number;
    totalTripCost: number;
    tons: number;
    exchangeRate: number;
    dataSource: string;
  };
}

interface CompareResult {
  origin: string;
  destination: string;
  product: string;
  exchange_rate: number;
  ports: PortResult[];
}

const PORT_COLORS: Record<string, string> = {
  JNPT: "blue",
  Mundra: "purple",
  Chennai: "orange",
  "Kolkata/Haldia": "teal",
};

const PORT_BADGE: Record<string, string> = {
  JNPT: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  Mundra: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  Chennai: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
  "Kolkata/Haldia": "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300",
};

export default function SeaRouteComparePage() {
  const router = useRouter();
  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "",
    libraries,
  });

  const [origin, setOrigin] = useState("");
  const [originLat, setOriginLat] = useState<number | null>(null);
  const [originLng, setOriginLng] = useState<number | null>(null);
  const [destination, setDestination] = useState("");
  const [product, setProduct] = useState("");
  const [products, setProducts] = useState<{ id: number; name: string; grade?: string }[]>([]);
  const [exchangeRate, setExchangeRate] = useState(84);
  const [loadMT, setLoadMT] = useState(25);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [error, setError] = useState("");
  const [expandedPort, setExpandedPort] = useState<string | null>(null);

  // Fetch products for dropdown
  useEffect(() => {
    fetch(`${API}/api/products?limit=200`)
      .then(r => r.json())
      .then(d => setProducts(d.data || []))
      .catch(() => {});
  }, []);

  const originAutocompleteRef = React.useRef<google.maps.places.Autocomplete | null>(null);
  const destAutocompleteRef = React.useRef<google.maps.places.Autocomplete | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Central India fallback coords (used when no origin selected)
  const DEFAULT_LAT = 22.9734;
  const DEFAULT_LNG = 78.6569;

  // Auto-fetch whenever destination or product changes (debounced 600ms)
  useEffect(() => {
    if (!destination || !product) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runCompare();
    }, 600);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination, product, originLat, originLng, exchangeRate, loadMT]);

  const runCompare = async () => {
    setError("");
    setIsLoading(true);
    const lat = originLat ?? DEFAULT_LAT;
    const lng = originLng ?? DEFAULT_LNG;
    try {
      const params = new URLSearchParams({
        origin_lat: String(lat),
        origin_lng: String(lng),
        origin_name: origin || "Central India",
        destination,
        product,
        exchange_rate: String(exchangeRate),
        mt: String(loadMT),
      });
      const res = await fetch(`${API}/api/sea-compare?${params}`);
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      setResult(data);
      const rec = data.ports.find((p: PortResult) => p.recommended);
      if (rec) setExpandedPort(rec.port);
    } catch (e: any) {
      setError(e.message || "Comparison failed");
    }
    setIsLoading(false);
  };

  const onOriginPlaceChanged = useCallback(() => {
    const place = originAutocompleteRef.current?.getPlace();
    if (place?.geometry?.location) {
      setOrigin(place.formatted_address || "");
      setOriginLat(place.geometry.location.lat());
      setOriginLng(place.geometry.location.lng());
    }
  }, []);

  const onDestPlaceChanged = useCallback(() => {
    const place = destAutocompleteRef.current?.getPlace();
    if (place?.name || place?.formatted_address) {
      setDestination(place.formatted_address || place.name || "");
    }
  }, []);

  const createQuote = (port: PortResult) => {
    const params = new URLSearchParams({
      origin,
      destination,
      cost: String(port.totalPMT),
      distance: `${port.distanceKm} km (inland to ${port.port})`,
      is_sea: "true",
    });
    router.push(`/quotation?${params}`);
  };

  if (!isLoaded) return <div className="p-10 text-center animate-pulse">Loading Map...</div>;

  const sortedPorts = result ? [...result.ports].sort((a, b) => a.totalPMT - b.totalPMT) : [];

  return (
    <div className="pb-12">
      <PageBreadcrumb pageTitle="Sea Route Port Comparison" />

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
          <FiAnchor size={22} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Sea Route Port Comparison</h1>
          <p className="text-sm text-gray-500">Compare JNPT · Mundra · Chennai · Kolkata — find the cheapest export route</p>
        </div>
      </div>

      {/* Input Panel */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-6 mb-8">
        <h2 className="text-base font-semibold text-gray-800 dark:text-white mb-5 flex items-center gap-2">
          <FiMapPin size={16} className="text-blue-500" /> Route Details
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {/* Origin */}
          <div>
            <Label>Manufacturer / Origin Location</Label>
            <div className="relative mt-1">
              <FiMapPin className="absolute left-4 top-3.5 text-gray-400 z-10" size={14} />
              <Autocomplete
                onLoad={(a) => { originAutocompleteRef.current = a; }}
                onPlaceChanged={onOriginPlaceChanged}
              >
                <input
                  className={inputStyle}
                  placeholder="e.g. Rajkot, Gujarat"
                  value={origin}
                  onChange={(e) => { setOrigin(e.target.value); setOriginLat(null); setOriginLng(null); }}
                />
              </Autocomplete>
            </div>
            {originLat && (
              <p className="text-[10px] text-green-600 dark:text-green-400 mt-1 ml-1">
                ✓ Coordinates captured ({originLat.toFixed(3)}, {originLng?.toFixed(3)})
              </p>
            )}
          </div>

          {/* Destination */}
          <div>
            <Label>Destination Port / City (Foreign)</Label>
            <div className="relative mt-1">
              <FiAnchor className="absolute left-4 top-3.5 text-gray-400 z-10" size={14} />
              <Autocomplete
                onLoad={(a) => { destAutocompleteRef.current = a; }}
                onPlaceChanged={onDestPlaceChanged}
              >
                <input
                  className={inputStyle}
                  placeholder="e.g. HCMC, Ho Chi Minh City"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </Autocomplete>
            </div>
          </div>

          {/* Product */}
          <div>
            <Label>Product</Label>
            <div className="relative mt-1">
              <FiPackage className="absolute left-4 top-3.5 text-gray-400 z-10" size={14} />
              <select
                className={inputStyle}
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              >
                <option value="">Select product...</option>
                {products.map(p => (
                  <option key={p.id} value={p.name}>
                    {p.name}{p.grade ? ` [${p.grade}]` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Exchange Rate */}
          <div>
            <Label>USD/INR Exchange Rate</Label>
            <div className="relative mt-1">
              <FiDollarSign className="absolute left-4 top-3.5 text-gray-400 z-10" size={14} />
              <input
                type="number"
                className={inputStyle}
                value={exchangeRate}
                onChange={(e) => setExchangeRate(Number(e.target.value))}
                min={70}
                max={100}
              />
            </div>
          </div>

          {/* Load Size */}
          <div>
            <Label>Load Size (MT per truck)</Label>
            <div className="relative mt-1">
              <FiTruck className="absolute left-4 top-3.5 text-gray-400 z-10" size={14} />
              <input
                type="number"
                className={inputStyle}
                value={loadMT}
                onChange={(e) => setLoadMT(Number(e.target.value))}
                min={1}
                max={40}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-end gap-3">
            <button
              onClick={() => runCompare()}
              disabled={isLoading || !destination || !product}
              className="flex-1 h-[46px] bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-colors text-sm"
            >
              {isLoading ? "Comparing..." : "Refresh Comparison"}
            </button>
            <Button
              onClick={() => router.back()}
              className="h-[46px] px-5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-white rounded-xl border border-gray-200 dark:border-gray-600"
            >
              ← Back
            </Button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3">
            <FiAlertCircle size={16} /> {error}
          </div>
        )}
      </div>

      {/* Loading skeleton */}
      {isLoading && !result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">
          {[1,2,3,4].map(i => (
            <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 animate-pulse">
              <div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-1/3 mb-3" />
              <div className="h-6 bg-gray-100 dark:bg-gray-700 rounded w-1/2 mb-2" />
              <div className="h-3 bg-gray-50 dark:bg-gray-800 rounded w-3/4 mb-5" />
              <div className="space-y-2">
                {[1,2,3,4].map(j => <div key={j} className="h-3 bg-gray-100 dark:bg-gray-700 rounded" />)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prompt when no selection yet */}
      {!isLoading && !result && (
        <div className="text-center py-20 text-gray-400">
          <FiAnchor size={40} className="mx-auto mb-4 opacity-30" />
          <p className="text-sm">Select a <strong>destination</strong> and <strong>product</strong> above<br/>to instantly compare all 4 export ports</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <>
          {/* Summary bar */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-2xl p-5 mb-6 shadow-lg shadow-blue-500/20">
            <div className="flex flex-wrap gap-6 items-center justify-between">
              <div>
                <p className="text-xs text-blue-200 uppercase font-bold tracking-wider mb-1">Route Analysis</p>
                <p className="text-lg font-bold">
                  {result.origin.split(",")[0]} → {result.destination || "Foreign Port"}
                </p>
                {result.product && <p className="text-sm text-blue-200 mt-0.5">Product: {result.product}</p>}
              </div>
              <div className="flex gap-6">
                <div className="text-center">
                  <p className="text-2xl font-black">₹{Math.min(...result.ports.map(p => p.totalPMT)).toLocaleString()}</p>
                  <p className="text-xs text-blue-200">Cheapest (₹/MT)</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black">₹{Math.max(...result.ports.map(p => p.totalPMT)).toLocaleString()}</p>
                  <p className="text-xs text-blue-200">Most Expensive</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black">{sortedPorts[0]?.port}</p>
                  <p className="text-xs text-blue-200">Best Port</p>
                </div>
              </div>
            </div>
          </div>

          {/* Visual bar chart comparison */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-6 mb-6">
            <h2 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-5 flex items-center gap-2">
              <FiBarChart2 size={16} /> Cost Comparison (₹/MT)
            </h2>
            <div className="space-y-4">
              {sortedPorts.map((port) => {
                const maxPMT = Math.max(...result.ports.map(p => p.totalPMT));
                const pct = Math.round((port.totalPMT / maxPMT) * 100);
                const colorClass = PORT_BADGE[port.port] || "bg-gray-100 text-gray-700";
                return (
                  <div key={port.port}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${colorClass}`}>{port.port}</span>
                        {port.recommended && (
                          <span className="text-[9px] bg-green-500 text-white px-2 py-0.5 rounded-full font-black uppercase">Best</span>
                        )}
                        <span className="text-xs text-gray-500">{port.distanceKm} km inland</span>
                      </div>
                      <span className="text-sm font-black text-gray-900 dark:text-white">₹{port.totalPMT.toLocaleString()}/MT</span>
                    </div>
                    <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          port.recommended
                            ? "bg-gradient-to-r from-green-400 to-emerald-500"
                            : "bg-gradient-to-r from-blue-400 to-indigo-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sortedPorts.map((port, idx) => (
              <div
                key={port.port}
                className={`bg-white dark:bg-gray-800 rounded-2xl border shadow-sm transition-all duration-200 ${
                  port.recommended
                    ? "border-green-300 dark:border-green-700 shadow-green-100 dark:shadow-green-900/20"
                    : "border-gray-100 dark:border-gray-700"
                }`}
              >
                {/* Card header */}
                <div className={`p-5 rounded-t-2xl flex items-start justify-between ${
                  port.recommended
                    ? "bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20"
                    : "bg-gray-50/50 dark:bg-gray-900/20"
                }`}>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${PORT_BADGE[port.port] || "bg-gray-100 text-gray-700"}`}>
                        {port.port}
                      </span>
                      {port.recommended && (
                        <span className="flex items-center gap-1 text-[10px] bg-green-500 text-white px-2 py-0.5 rounded-full font-black uppercase">
                          <FiCheckCircle size={9} /> Recommended
                        </span>
                      )}
                      {idx === 0 && !port.recommended && (
                        <span className="text-[10px] bg-yellow-400 text-yellow-900 px-2 py-0.5 rounded-full font-black">#1 Cheapest</span>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-900 dark:text-white">{port.portName}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">{port.city}, {port.state}</p>
                    <p className="text-[10px] text-gray-400 mt-1 italic">{port.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-gray-900 dark:text-white">₹{port.totalPMT.toLocaleString()}</p>
                    <p className="text-[10px] text-gray-400">per MT</p>
                  </div>
                </div>

                {/* Breakdown */}
                <div className="p-5 space-y-2.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500 flex items-center gap-1.5">
                      <FiTruck size={12} /> Inland Freight ({port.distanceKm} km)
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">₹{port.breakdown.inlandFreightPMT.toLocaleString()}/MT</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Port Charges (THC + Doc)</span>
                    <span className="font-semibold text-gray-900 dark:text-white">₹{port.breakdown.portChargesPMT.toLocaleString()}/MT</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">CHA Charges</span>
                    <span className="font-semibold text-gray-900 dark:text-white">₹{port.breakdown.chaChargesPMT.toLocaleString()}/MT</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">
                      Ocean Freight (${port.breakdown.oceanFreightUSD}/MT × ₹{port.breakdown.exchangeRate})
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">₹{port.breakdown.oceanFreightINR.toLocaleString()}/MT</span>
                  </div>
                  <div className="border-t border-gray-100 dark:border-gray-700 pt-2.5 mt-2.5 flex justify-between">
                    <span className="font-bold text-gray-800 dark:text-white text-sm">Total Landed Cost</span>
                    <span className="font-black text-green-600 dark:text-green-400 text-base">₹{port.totalPMT.toLocaleString()}/MT</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-400">
                    <span>Est. trip total ({port.breakdown.tons} MT)</span>
                    <span className="font-semibold">₹{port.breakdown.totalTripCost.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                      port.breakdown.dataSource === "historical_db"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                    }`}>
                      {port.breakdown.dataSource === "historical_db" ? "✓ DB record used" : "~ Estimated"}
                    </span>
                    <button
                      onClick={() => createQuote(port)}
                      className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm"
                    >
                      Create Quote <FiArrowRight size={11} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Tip */}
          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-xs text-blue-700 dark:text-blue-300">
            <strong>ℹ️ Note:</strong> Inland freight is estimated based on straight-line distance (×1.3 road factor). Ocean freight uses standard benchmarks. For exact quotes, add CHA & ocean freight entries via <strong>Overseas Module → CHA Entry</strong>.
          </div>
        </>
      )}
    </div>
  );
}
