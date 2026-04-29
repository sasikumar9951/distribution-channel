"use client";
import React, { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  GoogleMap,
  useJsApiLoader,
  Autocomplete,
  DirectionsRenderer,
  Marker,
} from "@react-google-maps/api";
import {
  FiMapPin, FiTruck, FiDollarSign, FiClock, FiPackage,
  FiX, FiCheck, FiAlertCircle, FiChevronRight, FiNavigation, FiMap, FiSearch, FiInfo, FiAnchor
} from "react-icons/fi";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Label from "@/components/form/Label";
import Button from "../../../components/ui/button/Button";

// --- Styles & Config ---
const defaultCenter = { lat: 21.1458, lng: 79.0882 };

const inputStyle =
  "w-full rounded-xl border border-gray-200 bg-white dark:bg-gray-700 py-3 px-5 pl-12 text-gray-900 dark:text-white outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 active:border-blue-500 disabled:cursor-default disabled:bg-gray-100 dark:border-gray-600 dark:focus:border-blue-400 dark:focus:ring-blue-400/20";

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
  pmt?: string;
  source: "DB" | "Google" | "History" | "intelligent-sourcing" | "google";
  category?: "matched" | "similar" | "others";
  origin?: string;
  item?: string;
  destination?: string;
  freight?: number;
  exPrice?: number;
  deliveredPrice?: number;
  info?: string;
  phone?: string;
  website?: string;
  city?: string;
  state?: string;
  freightAgeDays?: number;
  priceAgeDays?: number;
  priceAgeLabel?: string;
  freightRecordId?: number;
  unitId?: number;
  matchMethod?: string;
  fDate?: string;
  distance?: number;
  breakdown?: {
    pmt_cost: number;
    basic_freight: number;
    variable_freight: number;
    adjustment: number;
    items_qty: number;
    payload_tons: number;
    distance_km?: number;
    total_trip_cost: number;
    match_method?: string;
    freight_record_id?: number;
    unit_id?: number;
  };
}

// Define Type for Product
interface Product {
  id: number;
  name: string;
  famous_name?: string;
  grade?: string;
  status: "Active" | "Inactive";
  price_given_by?: string;
}

// Toast notification type
interface ToastType {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
  duration?: number;
}

// --- Helper Components ---

function SectionHeader({ emoji, title, sub, count, color }: { emoji: string; title: string; sub: string; count: number; color: string }) {
  return (
    <div className="flex items-center gap-3 mb-5 pb-4 border-b border-gray-100 dark:border-gray-700">
      <span className="text-2xl">{emoji}</span>
      <div>
        <h3 className="text-base font-bold text-gray-900 dark:text-white">{title}</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">{sub}</p>
      </div>
      <span className={`ml-auto text-xs font-bold px-3 py-1 rounded-full ${color}`}>{count} found</span>
    </div>
  );
}

const PremiumCard = ({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
    <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-700">
      <div className="text-blue-600 dark:text-blue-400">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
    </div>
    {children}
  </div>
);

const Toast = ({ toast, onClose }: { toast: ToastType; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div className={`border rounded-lg p-4 flex items-start gap-3 shadow-lg animate-in slide-in-from-right duration-300 ${toast.type === "success" ? "bg-green-50 border-green-200" : "bg-blue-50 border-blue-200"}`}>
      <div className="flex-1 text-sm font-medium">{toast.message}</div>
      <button onClick={onClose}><FiX size={18} /></button>
    </div>
  );
};

interface SupplyTableProps {
  plants: any[];
  emptyMsg: string;
  originRef: React.RefObject<HTMLInputElement | null>;
  setCost: React.Dispatch<React.SetStateAction<number | null>>;
  setDistance: React.Dispatch<React.SetStateAction<string>>;
  setCostSource: React.Dispatch<React.SetStateAction<string>>;
  showToast: (m: string, type?: any) => void;
  isFetchingManufacturers: boolean;
  calculateRoute: () => Promise<void>;
  setCostBreakdown: (b: any) => void;
  setShowBreakdownModal: (s: boolean) => void;
  onCreateQuote: (p: any) => void;
  isSeaRoute: boolean;
  setIsSeaRoute: (s: boolean) => void;
  isGoogle?: boolean;
}

const SupplyTable = ({
  plants,
  emptyMsg,
  originRef,
  setCost,
  setDistance,
  setCostSource,
  showToast,
  isFetchingManufacturers,
  calculateRoute,
  setCostBreakdown,
  setShowBreakdownModal,
  onCreateQuote,
  isSeaRoute,
  setIsSeaRoute,
  isGoogle = false
}: SupplyTableProps) => {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  useEffect(() => {
    setCurrentPage(1);
  }, [plants]);

  const totalPages = Math.ceil(plants.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const slicedPlants = plants.slice(startIndex, startIndex + itemsPerPage);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto overflow-y-auto rounded-2xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 dark:scrollbar-thumb-gray-600 dark:scrollbar-track-gray-800 max-h-[600px]">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead className="bg-gray-50/50 dark:bg-gray-900/30 border-b border-gray-100 dark:border-gray-700">
            <tr>
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider w-16 text-center">Rank</th>
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Manufacturer / Origin</th>
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">City</th>
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">State</th>
              {!isGoogle && (
                <>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Item</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Destination</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Freight (₹/MT)</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Ex-Price (₹/MT)</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right text-green-600 dark:text-green-400">Delivered (₹/MT)</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">Freight Date</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">Price Age</th>
                </>
              )}
              {isGoogle && (
                <>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mobile Number</th>
                  <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Website Link</th>
                </>
              )}
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Historical Info</th>
              <th className="p-4 text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Action</th>
            </tr>
          </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-700/50">
            {isFetchingManufacturers ? (
              [1, 2, 3].map(i => (
                <tr key={i} className="animate-pulse">
                  <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-8 mx-auto"></div></td>
                  <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-3/4 mb-2"></div><div className="h-3 bg-gray-50 dark:bg-gray-800 rounded w-1/2"></div></td>
                  <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-16"></div></td>
                  <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-16"></div></td>
                  {!isGoogle ? (
                    <>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-full"></div></td>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-full"></div></td>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded ml-auto w-16"></div></td>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded ml-auto w-16"></div></td>
                      <td className="p-4"><div className="h-5 bg-green-50 dark:bg-green-900/20 rounded ml-auto w-20"></div></td>
                    </>
                  ) : (
                    <>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-24"></div></td>
                      <td className="p-4"><div className="h-4 bg-gray-100 dark:bg-gray-700 rounded w-24"></div></td>
                    </>
                  )}
                  <td className="p-4"><div className="h-3 bg-gray-100 dark:bg-gray-700 rounded w-full"></div></td>
                  <td className="p-4"></td>
                </tr>
              ))
            ) : slicedPlants.length > 0 ? (
              slicedPlants.map((p, i) => {
                const rank = startIndex + i + 1;
                return (
                  <tr
                    key={i}
                    onClick={async () => {
                      if (originRef.current) {
                        originRef.current.value = p.origin;
                        // Trigger synthetic change event for Autocomplete if needed
                        const event = new Event('input', { bubbles: true });
                        originRef.current.dispatchEvent(event);
                      }
                      setCost(p.freight);
                      setDistance(`${p.distance || 0} km`);
                      setCostSource(p.source === 'google' ? "Google Prediction" : "Historical Record");
                      showToast(`Selected ${p.name}. Updating route...`, "success");
                      
                      const isSea = p.info?.toLowerCase().includes("sea") || isSeaRoute;
                      setIsSeaRoute(isSea);

                      setTimeout(() => calculateRoute(), 100);
                    }}
                    className="group hover:bg-blue-50/30 dark:hover:bg-blue-900/10 cursor-pointer transition-colors"
                  >
                    <td className="p-4 text-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${rank === 1 ? 'bg-yellow-100 text-yellow-700 border-2 border-yellow-400' : 'bg-gray-100 text-gray-500'}`}>
                        #{rank}
                      </div>
                    </td>
                    <td className="p-4 text-sm font-medium">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                           <span className="font-bold text-gray-900 dark:text-white group-hover:text-blue-600 transition-colors">{p.name}</span>
                           {rank === 1 && <span className="text-[9px] bg-green-500 text-white px-2 py-0.5 rounded-full font-black uppercase tracking-tighter">Best Feasible Origin</span>}
                        </div>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5"><FiMapPin size={10} /> {p.origin}</span>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-700 dark:text-gray-300">
                      {p.city && p.city.toLowerCase() !== 'na' ? p.city : <span className="text-gray-300">N/A</span>}
                    </td>
                    <td className="p-4 text-sm text-gray-700 dark:text-gray-300">
                      {p.state && p.state.toLowerCase() !== 'na' ? p.state : <span className="text-gray-300">N/A</span>}
                    </td>
                    {!isGoogle ? (
                      <>
                        <td className="p-4 text-sm text-gray-700 dark:text-gray-300">
                          {p.item || <span className="text-gray-400 italic">N/A</span>}
                        </td>
                        <td className="p-4 text-sm text-gray-700 dark:text-gray-300">
                          <div className="max-w-[150px] truncate" title={p.destination}>
                            {p.destination || <span className="text-gray-400 italic">N/A</span>}
                          </div>
                        </td>
                        <td className="p-4 text-right text-sm font-semibold text-gray-900 dark:text-white">
                          {p.source === 'google' ? <span className="text-gray-300">N/A</span> : `₹${p.freight?.toLocaleString() || 0}`}
                        </td>
                        <td className="p-4 text-right text-sm font-semibold text-gray-900 dark:text-white">
                          {p.source === 'google' ? <span className="text-gray-300">N/A</span> : `₹${p.exPrice?.toLocaleString() || 0}`}
                        </td>
                        <td className="p-4 text-right">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              if (p.breakdown) {
                                setCostBreakdown(p.breakdown);
                                setShowBreakdownModal(true);
                              }
                            }}
                            className="text-lg font-black text-green-600 dark:text-green-400 hover:underline hover:scale-105 transition-transform"
                          >
                            {p.source === 'google' ? <span className="text-gray-400 text-sm font-normal">Pricing N/A</span> : `₹${p.deliveredPrice?.toLocaleString() || 0}`}
                          </button>
                        </td>
                        <td className="p-4 text-center text-[11px]">
                          {p.fDate ? (
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="text-gray-700 dark:text-gray-300">{new Date(p.fDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })}</span>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${(p.freightAgeDays || 0) > 30 ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : (p.freightAgeDays || 0) > 7 ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'}`}>
                                {p.freightAgeDays !== undefined ? `${p.freightAgeDays}d ago` : '—'}
                              </span>
                            </div>
                          ) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="p-4 text-center text-[11px]">
                          <span className={`px-2 py-1 rounded-full font-bold ${(p.priceAgeDays || 999) > 30 ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : (p.priceAgeDays || 999) > 7 ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400' : 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'}`}>
                            {p.priceAgeLabel || 'No price'}
                          </span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-4 text-sm">
                           {p.phone && p.phone !== "N/A" ? (
                             <a href={`tel:${p.phone}`} onClick={e => e.stopPropagation()} className="px-3 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg font-bold border border-blue-100 dark:border-blue-800 flex items-center gap-2 w-fit">
                               <FiTruck size={12} className="rotate-0" /> {p.phone}
                             </a>
                           ) : <span className="text-gray-400 italic">N/A</span>}
                        </td>
                        <td className="p-4 text-sm">
                           {p.website ? (
                             <a href={p.website} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-lg font-bold border border-indigo-100 dark:border-indigo-800 flex items-center gap-2 w-fit">
                               <FiSearch size={12} /> Visit Site
                             </a>
                           ) : <span className="text-gray-400 italic">N/A</span>}
                        </td>
                      </>
                    )}
                    <td className="p-4 text-[10px] text-gray-500 dark:text-gray-400">
                      <div className="flex flex-col gap-1">
                        <span className="italic flex items-center gap-1"><FiInfo size={12} />{p.info}</span>
                        {!isGoogle && p.phone && p.phone !== "N/A" && (
                          <span className="font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                            <FiClock size={10} className="rotate-0" /> Call: {p.phone}
                          </span>
                        )}
                        {!isGoogle && p.website && (
                          <a href={p.website} target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                            <FiSearch size={10} /> Visit Website
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onCreateQuote(p);
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold rounded-lg transition-colors shadow-sm"
                      >
                        Quote
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr><td colSpan={isGoogle ? 8 : 13} className="p-12 text-center text-gray-500 text-sm">{(emptyMsg || "No records found.")}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {!isFetchingManufacturers && totalPages > 1 && (
        <div className="flex justify-between items-center text-xs text-gray-500">
          <span>{plants.length} records found</span>
          <div className="flex gap-2">
            <button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1} className="px-3 py-1 bg-gray-100 dark:bg-gray-700 rounded-lg disabled:opacity-30">Prev</button>
            <button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className="px-3 py-1 bg-gray-100 dark:bg-gray-700 rounded-lg disabled:opacity-30">Next</button>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Main Page Component ---

export default function RoutePlanningPage() {
  const router = useRouter();
  const { isLoaded } = useJsApiLoader({ id: "google-map-script", googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "", libraries });

  // State
  const [activeTab, setActiveTab] = useState<"plan" | "history">("plan");
  const [waypoints, setWaypoints] = useState<{ id: string; value: string }[]>([]);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [cost, setCost] = useState<number | null>(null);
  const [costSource, setCostSource] = useState<string>("");
  const [costBreakdown, setCostBreakdown] = useState<any>(null);
  const [showBreakdownModal, setShowBreakdownModal] = useState(false);
  const [vehicleType, setVehicleType] = useState<string>("Standard Truck");
  const [isSeaRoute, setIsSeaRoute] = useState(false);
  const [manufacturers, setManufacturers] = useState<Plant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [toasts, setToasts] = useState<ToastType[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isFetchingManufacturers, setIsFetchingManufacturers] = useState(false);
  const [mapPickerTarget, setMapPickerTarget] = useState<"origin" | "destination" | null>(null);
  const [mapPickerCoords, setMapPickerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [mapPickerAddress, setMapPickerAddress] = useState("");
  const [isPickerGeocoding, setIsPickerGeocoding] = useState(false);

  // Refs
  const originRef = useRef<HTMLInputElement>(null);
  const destRef = useRef<HTMLInputElement>(null);
  const pickerAutocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const pickerMapRef = useRef<google.maps.Map | null>(null);

  // Geocoding helper with fallback
  const tryGeocode = async (address: string): Promise<string | null> => {
    return new Promise((resolve) => {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address }, (results, status) => {
        if (status === google.maps.GeocoderStatus.OK && results?.[0]) {
          resolve(results[0].formatted_address);
        } else {
          // Fallback retry with context
          const cleanAddr = address.trim();
          if (cleanAddr && !cleanAddr.toLowerCase().includes("india") && cleanAddr.length < 100) {
            geocoder.geocode({ address: `${cleanAddr}, India` }, (res2, stat2) => {
              if (stat2 === google.maps.GeocoderStatus.OK && res2?.[0]) {
                resolve(res2[0].formatted_address);
              } else {
                resolve(null);
              }
            });
          } else {
            resolve(null);
          }
        }
      });
    });
  };

  // Toast helper
  const showToast = (message: string, type: "success" | "error" | "warning" | "info" = "info") => {
    setToasts((prev) => [...prev, { id: Date.now().toString(), message, type }]);
  };

  // Fetch Products on Mount
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products?limit=100`)
      .then(r => r.json())
      .then(d => setProducts(d.data || []))
      .catch(err => console.error("Error fetching products:", err));
  }, []);

  const fetchCostPrediction = async (kmValue: number, vehicle: string) => {
    try {
      const costRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ distance_km: kmValue, vehicle_type: vehicle }),
      });
      const costData = await costRes.json();
      return { cost: costData.estimatedCost, source: costData.source, breakdown: costData.breakdown };
    } catch { return { cost: null, source: "", breakdown: null }; }
  };

  async function calculateRoute() {
    setIsCalculating(true);
    const destVal = destRef.current?.value || "";
    const originVal = originRef.current?.value || "";

    if (!destVal) { showToast("Enter destination", "warning"); setIsCalculating(false); return; }
    if (!selectedProduct) { showToast("Select product", "warning"); setIsCalculating(false); return; }

    if (!originVal) {
      setDirectionsResponse(null); setDistance(""); setCost(null);
      await fetchSuggestions(destVal);
      setIsCalculating(false); return;
    }

    try {
      const ds = new google.maps.DirectionsService();
      
      // Step 1: Pre-validate and enrich addresses
      const validatedOrigin = await tryGeocode(originVal);
      if (!validatedOrigin) {
        showToast(`Could not find origin: "${originVal.substring(0, 30)}..."`, "error");
        setIsCalculating(false); return;
      }

      const validatedDest = await tryGeocode(destVal);
      if (!validatedDest) {
        showToast(`Could not find destination: "${destVal.substring(0, 30)}..."`, "error");
        setIsCalculating(false); return;
      }

      if (isSeaRoute) {
        setDirectionsResponse(null);
        setDistance("Calculated via Sea Port");
        setDuration("Variable");
        const km = 0; // Sea distance logic can be complex, skipping for now
        const cData = await fetchCostPrediction(km, vehicleType);
        setCost(cData.cost); setCostSource(cData.source); setCostBreakdown(cData.breakdown);
        await fetchSuggestions(destVal);
        showToast("Sea route selected. Road mapping unavailable.", "info");
      } else {
        const res = await ds.route({
          origin: validatedOrigin,
          destination: validatedDest,
          travelMode: google.maps.TravelMode.DRIVING,
          waypoints: waypoints.filter(w => w.value.trim()).map(w => ({ location: w.value, stopover: true })),
          optimizeWaypoints: true,
        });

        setDirectionsResponse(res);
        const leg = res.routes[0].legs[0];
        setDistance(leg.distance?.text || "");
        setDuration(leg.duration?.text || "");
        const km = (leg.distance?.value || 0) / 1000;
        const cData = await fetchCostPrediction(km, vehicleType);
        setCost(cData.cost); setCostSource(cData.source); setCostBreakdown(cData.breakdown);
        await fetchSuggestions(destVal);
      }
    } catch (err: any) {
      console.error("Route calculation error:", err);
      if (err.code === "ZERO_RESULTS" || (err.message && err.message.includes("NOT_FOUND"))) {
        showToast("No road route found. Switching to point-to-point estimation.", "warning");
        setDistance("N/A (No road)");
        // Continue with suggestions even if road map fails
        await fetchSuggestions(destVal);
      } else {
        showToast("Route calculation failed - check address details", "error");
      }
    }
    setIsCalculating(false);
  }

  async function fetchSuggestions(dest: string) {
    setIsFetchingManufacturers(true);
    const prod = products.find(p => p.id.toString() === selectedProduct);
    const url = `${process.env.NEXT_PUBLIC_API_BASE}/api/freight/suggestions?product=${encodeURIComponent(prod?.name || "")}&grade=${encodeURIComponent(prod?.grade || "")}&destination=${encodeURIComponent(dest)}&is_sea=${isSeaRoute}`;
    try {
      const r = await fetch(url);
      const d = await r.json();
      setManufacturers([
        ...(d.matched || []).map((p: any) => ({ ...p, category: 'matched' })),
        ...(d.similar || []).map((p: any) => ({ ...p, category: 'similar' })),
        ...(d.others || []).map((p: any) => ({ ...p, category: 'others' }))
      ]);
    } catch { showToast("Suggestions failed", "warning"); }
    setIsFetchingManufacturers(false);
  }

  // Apply state filter client-side to the suggestions list
  const filteredManufacturers = React.useMemo(() => {
    if (!stateFilter) return manufacturers;
    return manufacturers.filter(m =>
      m.state?.toLowerCase().includes(stateFilter.toLowerCase()) ||
      m.city?.toLowerCase().includes(stateFilter.toLowerCase())
    );
  }, [manufacturers, stateFilter]);

  const createQuote = (overrideData?: { origin?: string; cost?: number; distance?: string }) => {
    const params = new URLSearchParams({
      origin: overrideData?.origin ?? originRef.current?.value ?? "",
      destination: destRef.current?.value || "",
      cost: Math.round(overrideData?.cost ?? cost ?? 0).toString(),
      distance: overrideData?.distance ?? distance,
      vehicle: vehicleType,
      product: selectedProduct,
      is_sea: isSeaRoute.toString()
    });
    router.push(`/quotation?${params.toString()}`);
  };

  const clearRoute = () => {
    setDirectionsResponse(null); setDistance(""); setCost(null); setManufacturers([]);
    setCostSource(""); setCostBreakdown(null);
    if (originRef.current) originRef.current.value = "";
    if (destRef.current) destRef.current.value = "";
    setWaypoints([]);
  };

  const handleMapPickerClick = (e: google.maps.MapMouseEvent) => {
    const lat = e.latLng?.lat() || 0; const lng = e.latLng?.lng() || 0;
    setMapPickerCoords({ lat, lng }); setIsPickerGeocoding(true);
    new google.maps.Geocoder().geocode({ location: { lat, lng } }, (res, stat) => {
      setMapPickerAddress(stat === "OK" ? res?.[0].formatted_address || "" : `${lat.toFixed(5)},${lng.toFixed(5)}`);
      setIsPickerGeocoding(false);
    });
  };

  const confirmMapPicker = () => {
    const ref = mapPickerTarget === "origin" ? originRef : destRef;
    if (ref.current) ref.current.value = mapPickerAddress;
    setMapPickerTarget(null);
  };

  if (!isLoaded) return <div className="p-10 text-center animate-pulse">Loading Map Infrastructure...</div>;

  return (
    <div className="pb-10 min-w-full overflow-x-scroll scrollbar scrollbar-thumb-gray-500 scrollbar-track-gray-200 dark:scrollbar-thumb-gray-400 dark:scrollbar-track-gray-700">
      <PageBreadcrumb pageTitle="Route Planning" />

      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-[100] space-y-2 max-w-sm">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onClose={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} />
        ))}
      </div>

      <div className="space-y-6 min-w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div><h1 className="text-2xl font-bold text-gray-900 dark:text-white">Route & Freight Planning</h1><p className="text-sm text-gray-500">Calculate costs and find suppliers based on history</p></div>
          <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
            <button onClick={() => setActiveTab("plan")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === "plan" ? "bg-white dark:bg-gray-700 shadow-sm text-blue-600 dark:text-blue-400" : "text-gray-500"}`}>Plan Route</button>
            <button onClick={() => setActiveTab("history")} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === "history" ? "bg-white dark:bg-gray-700 shadow-sm text-blue-600 dark:text-blue-400" : "text-gray-500"}`}>Freight Tab</button>
          </div>
        </div>

        {activeTab === "plan" ? (
          <>
            <PremiumCard title="Route Input" icon={<FiMapPin size={22} />}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <Label>Origin / Unit</Label>
                    <div className="relative">
                      <FiMapPin className="absolute left-4 top-3.5 text-gray-400 z-10" />
                      <Autocomplete><input ref={originRef} className={inputStyle} placeholder="Search origin location" /></Autocomplete>
                    </div>
                    <button onClick={() => setMapPickerTarget("origin")} className="text-[10px] text-blue-600 dark:text-blue-400 font-bold mt-1 px-1 hover:underline">Locate on Map</button>
                  </div>
                  <div>
                    <Label>Vehicle & Mode</Label>
                    <div className="flex gap-2">
                      <select className={`${inputStyle} pl-5`} value={vehicleType} onChange={e => setVehicleType(e.target.value)}>
                        <option value="Standard Truck">Standard Truck (25 MT)</option>
                        <option value="Trailer">Trailer (30 MT)</option>
                        <option value="Mini Truck">Mini Truck (1.5 MT)</option>
                        <option value="Container">Container (25 MT)</option>
                      </select>
                      <button
                        onClick={() => router.push("/route-planning/sea-compare")}
                        className="px-4 rounded-xl border flex items-center gap-2 transition-all bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-700 hover:bg-blue-600 hover:text-white hover:border-blue-600"
                      >
                        <FiAnchor /> <span className="text-[10px] font-bold uppercase italic">Sea Route</span>
                      </button>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <Label>Destination (Customer)</Label>
                    <div className="relative">
                      <FiMapPin className="absolute left-4 top-3.5 text-gray-400 z-10" />
                      <Autocomplete><input ref={destRef} className={inputStyle} placeholder="Enter customer location" /></Autocomplete>
                    </div>
                    <button onClick={() => setMapPickerTarget("destination")} className="text-[10px] text-blue-600 dark:text-blue-400 font-bold mt-1 px-1 hover:underline">Locate on Map</button>
                  </div>
                  <div>
                    <Label>Product to Transport</Label>
                    <div className="relative">
                      <FiPackage className="absolute left-4 top-3.5 text-gray-400" />
                      <select className={inputStyle} value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)}>
                        <option value="">Select product...</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name} {p.grade ? `[${p.grade}]` : ""}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <div className="md:col-span-2 flex flex-wrap gap-3">
                  <Button onClick={() => calculateRoute()} disabled={isCalculating} className="flex-1 bg-blue-600 text-white h-14 rounded-xl font-bold shadow-lg shadow-blue-500/20 active:scale-95 transition-transform">{isCalculating ? "Calculating Optimal Route..." : "Calculate Route"}</Button>
                  <select
                    value={stateFilter}
                    onChange={e => setStateFilter(e.target.value)}
                    className="h-14 px-4 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-700 dark:text-white"
                    title="Filter suggestions by state"
                  >
                    <option value="">All States</option>
                    {[...new Set(manufacturers.map(m => m.state).filter(Boolean))].sort().map(s => (
                      <option key={s} value={s!}>{s}</option>
                    ))}
                  </select>
                  <Button onClick={clearRoute} className="px-8 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-white rounded-xl font-bold border border-gray-200 dark:border-gray-700">Clear</Button>
                  <Button onClick={() => createQuote()} disabled={!cost} className="px-8 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/20 disabled:opacity-50">Create Quote</Button>
                </div>
              </div>
            </PremiumCard>

            {cost && (
              <PremiumCard title="Freight Summary" icon={<FiDollarSign />}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div><Label>Estimated Distance</Label><div className="relative"><FiMap className="absolute left-4 top-3.5 text-gray-400" /><input readOnly value={distance} className={inputStyle} /></div></div>
                  <div>
                    <Label>Price (PMT)</Label>
                    <div className="relative">
                      <FiDollarSign className="absolute left-4 top-3.5 text-gray-400" />
                      <input type="number" value={cost} onChange={e => setCost(Number(e.target.value))} className={inputStyle} />
                      <span className="absolute right-4 top-3.5 text-[10px] font-bold text-gray-400 border-l pl-3 dark:border-gray-600">₹/MT</span>
                    </div>
                  </div>
                  <div className="flex items-end pb-1 gap-4">
                    {costBreakdown && <button onClick={() => setShowBreakdownModal(true)} className="text-xs text-blue-600 dark:text-blue-400 font-bold underline underline-offset-4 flex items-center gap-1"><FiInfo /> View Breakdown</button>}
                    <div className="text-[10px] text-gray-400 italic">Source: {costSource}</div>
                  </div>
                </div>
              </PremiumCard>
            )}

            <div className="space-y-10 mt-10">
              {stateFilter && (
                <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-4 py-2 rounded-xl">
                  🔍 Filtering by: <strong>{stateFilter}</strong>
                  <button onClick={() => setStateFilter("")} className="ml-auto text-blue-600 hover:underline font-bold">Clear filter</button>
                </div>
              )}
              <SectionHeader emoji="🎯" title="Exact Matched Terminals" sub="Historical routes matching product & destination" count={filteredManufacturers.filter(p => p.category === 'matched').length} color="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300" />
              <SupplyTable plants={filteredManufacturers.filter(p => p.category === 'matched')} emptyMsg="No exact historical matching found for this specific destination." originRef={originRef} setCost={setCost} setDistance={setDistance} setCostSource={setCostSource} showToast={showToast} isFetchingManufacturers={isFetchingManufacturers} calculateRoute={calculateRoute} setCostBreakdown={setCostBreakdown} setShowBreakdownModal={setShowBreakdownModal} isSeaRoute={isSeaRoute} setIsSeaRoute={setIsSeaRoute} onCreateQuote={(p) => {
                createQuote({ origin: p.origin, cost: p.freight, distance: `${p.distance || 0} km` });
              }} />

              <SectionHeader emoji="🏢" title="Regional Supply Suggestions" sub="Same state/region historical pricing" count={filteredManufacturers.filter(p => p.category === 'similar').length} color="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300" />
              <SupplyTable plants={filteredManufacturers.filter(p => p.category === 'similar')} emptyMsg="No regional supply suggestions available." originRef={originRef} setCost={setCost} setDistance={setDistance} setCostSource={setCostSource} showToast={showToast} isFetchingManufacturers={isFetchingManufacturers} calculateRoute={calculateRoute} setCostBreakdown={setCostBreakdown} setShowBreakdownModal={setShowBreakdownModal} isSeaRoute={isSeaRoute} setIsSeaRoute={setIsSeaRoute} onCreateQuote={(p) => {
                createQuote({ origin: p.origin, cost: p.freight, distance: `${p.distance || 0} km` });
              }} />

              <SectionHeader emoji="🔍" title="Other Potential Manufacturers" sub="Nearby plants, suppliers and Google predictions" count={filteredManufacturers.filter(p => p.category === 'others').length} color="bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300" />
              <SupplyTable isGoogle={true} plants={filteredManufacturers.filter(p => p.category === 'others')} emptyMsg="No other manufacturers found nearby." originRef={originRef} setCost={setCost} setDistance={setDistance} setCostSource={setCostSource} showToast={showToast} isFetchingManufacturers={isFetchingManufacturers} calculateRoute={calculateRoute} setCostBreakdown={setCostBreakdown} setShowBreakdownModal={setShowBreakdownModal} isSeaRoute={isSeaRoute} setIsSeaRoute={setIsSeaRoute} onCreateQuote={(p) => {
                createQuote({ origin: p.origin, cost: p.freight, distance: `${p.distance || 0} km` });
              }} />
            </div>
          </>
        ) : (
          <PremiumCard title="Freight Tab (Quick Lookup)" icon={<FiSearch />}>
            <div className="max-w-md mx-auto py-10 space-y-4">
              <div className="text-center mb-6"><div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600"><FiSearch size={30} /></div><h4 className="font-bold">Freight History Lookup</h4><p className="text-xs text-gray-500">Check all past rates for the selected product & destination</p></div>
              <Label>Search Destination</Label>
              <Autocomplete><input ref={destRef} className={inputStyle} placeholder="Search destination address..." /></Autocomplete>
              <Button onClick={() => destRef.current?.value && fetchSuggestions(destRef.current.value)} className="w-full h-14 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 active:scale-95 transition-all">Lookup Records</Button>
            </div>
            {manufacturers.length > 0 && (
              <div className="mt-10 pt-10 border-t border-gray-100 dark:border-gray-700">
                <h4 className="text-sm font-bold mb-6 text-gray-900 dark:text-white uppercase tracking-wider">Search Results</h4>
                <SupplyTable plants={manufacturers} emptyMsg="No records found for this location." originRef={originRef} setCost={setCost} setDistance={setDistance} setCostSource={setCostSource} showToast={showToast} isFetchingManufacturers={isFetchingManufacturers} calculateRoute={calculateRoute} setCostBreakdown={setCostBreakdown} setShowBreakdownModal={setShowBreakdownModal} isSeaRoute={isSeaRoute} setIsSeaRoute={setIsSeaRoute} onCreateQuote={(p) => {
                  createQuote({ origin: p.origin, cost: p.freight, distance: `${p.distance || 0} km` });
                }} />
              </div>
            )}
          </PremiumCard>
        )}
      </div>

      {/* Modals */}
      {showBreakdownModal && costBreakdown && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm overflow-hidden p-6 space-y-4 shadow-2xl border border-gray-100 dark:border-gray-700 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center"><h3 className="font-bold text-lg text-gray-900 dark:text-white">Cost Breakdown</h3><button onClick={() => setShowBreakdownModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><FiX /></button></div>
            <div className="space-y-3 py-2">
              <div className="flex justify-between text-sm text-gray-500"><span>Vehicle Capacity</span><span className="font-semibold text-gray-900 dark:text-white">{costBreakdown.payload_tons || costBreakdown.items_qty} MT</span></div>
              <div className="flex justify-between text-sm text-gray-500"><span>Distance</span><span className="font-semibold text-gray-900 dark:text-white">{costBreakdown.distance_km ? `${costBreakdown.distance_km} km` : (distance || "N/A")}</span></div>
              {costBreakdown.basic_freight !== undefined && (
                <div className="space-y-1.5 pt-2 border-t border-gray-50 dark:border-gray-700/50">
                  <div className="flex justify-between text-[11px] text-gray-400"><span>Basic Freight</span><span>₹{Number(costBreakdown.basic_freight || 0).toLocaleString()}</span></div>
                  <div className="flex justify-between text-[11px] text-gray-400"><span>Variable Freight</span><span>₹{Number(costBreakdown.variable_freight || 0).toLocaleString()}</span></div>
                  <div className="flex justify-between text-[11px] text-gray-400"><span>Adjustment</span><span>₹{Number(costBreakdown.adjustment || 0).toLocaleString()}</span></div>
                </div>
              )}
              <div className="flex justify-between text-sm text-gray-900 dark:text-white pt-2 border-t border-gray-50 dark:border-gray-700 font-medium"><span>Est. Total Trip Cost</span><span>₹{costBreakdown.total_trip_cost?.toLocaleString()}</span></div>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 p-5 rounded-2xl flex justify-between items-center border border-green-100 dark:border-green-900/50">
              <div>
                <p className="text-[10px] font-bold text-green-700 dark:text-green-300 uppercase">Rate (₹/MT)</p>
                <p className="text-[9px] text-green-600/70 mb-1">(Total Freight ÷ Weight)</p>
                <p className="text-2xl font-black text-green-600 dark:text-green-400">₹{costBreakdown.pmt_cost?.toLocaleString()}</p>
              </div>
              <FiCheck className="text-green-600" size={30} />
            </div>
            {(costBreakdown.freight_record_id || costBreakdown.match_method) && (
              <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-100 dark:border-blue-800 space-y-2">
                <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase flex items-center gap-1"><FiInfo size={12} /> Calculation Source</p>
                <div className="grid grid-cols-2 gap-2 text-[10px]">
                  {costBreakdown.freight_record_id && <div className="text-gray-500">Freight Record: <span className="font-bold text-gray-800 dark:text-gray-200">#{costBreakdown.freight_record_id}</span></div>}
                  {costBreakdown.unit_id && <div className="text-gray-500">Unit ID: <span className="font-bold text-gray-800 dark:text-gray-200">#{costBreakdown.unit_id}</span></div>}
                  {costBreakdown.match_method && <div className="text-gray-500">Match: <span className={`font-bold px-1.5 py-0.5 rounded ${costBreakdown.match_method === 'unit_fk' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>{costBreakdown.match_method === 'unit_fk' ? '✓ Unit FK' : '~ Fuzzy'}</span></div>}
                </div>
              </div>
            )}
            <Button onClick={() => setShowBreakdownModal(false)} className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-xl py-3 font-bold">Close Details</Button>
          </div>
        </div>
      )}

      {mapPickerTarget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl border border-gray-100 dark:border-gray-700">
            <div className="p-4 border-b dark:border-gray-700 flex justify-between items-center"><h2 className="font-bold text-gray-900 dark:text-white">Pin {mapPickerTarget} on Map</h2><button onClick={() => setMapPickerTarget(null)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><FiX size={20} /></button></div>
            <div className="h-[400px] w-full relative">
              <GoogleMap mapContainerStyle={{ width: '100%', height: '100%' }} center={defaultCenter} zoom={5} onClick={handleMapPickerClick} options={{ streetViewControl: false, mapTypeControl: false }}>
                {mapPickerCoords && <Marker position={mapPickerCoords} />}
                <div className="absolute top-4 left-4 z-10 w-72"><Autocomplete onLoad={a => pickerAutocompleteRef.current = a} onPlaceChanged={() => { const p = pickerAutocompleteRef.current?.getPlace(); if (p?.geometry?.location) { const lat = p.geometry.location.lat(); const lng = p.geometry.location.lng(); setMapPickerCoords({ lat, lng }); setMapPickerAddress(p.formatted_address || ""); } }}><input className={`${inputStyle} shadow-xl`} placeholder="Search city or location..." /></Autocomplete></div>
              </GoogleMap>
            </div>
            <div className="p-5 space-y-4 bg-gray-50 dark:bg-gray-900/50 border-t dark:border-gray-700">
              {isPickerGeocoding ? <div className="text-xs text-gray-500 animate-pulse">📍 Geocoding selected location...</div> : mapPickerAddress ? <div className="p-4 bg-white dark:bg-gray-800 rounded-xl text-sm font-medium border border-gray-100 dark:border-gray-700 flex gap-3 items-start"><FiMapPin className="text-blue-600 mt-1 shrink-0" /> {mapPickerAddress}</div> : <div className="text-xs text-center text-gray-400">Click on the map or search above to select a location</div>}
              <div className="flex gap-3">
                <Button onClick={() => setMapPickerTarget(null)} className="flex-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-white rounded-xl border dark:border-gray-700">Cancel</Button>
                <Button onClick={confirmMapPicker} disabled={!mapPickerAddress || isPickerGeocoding} className="flex-1 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20">Confirm {mapPickerTarget === "origin" ? "Origin" : "Destination"}</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
