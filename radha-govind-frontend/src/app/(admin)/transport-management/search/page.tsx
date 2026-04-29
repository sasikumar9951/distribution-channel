"use client";
import React, { useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

const API = process.env.NEXT_PUBLIC_API_BASE;
const selectClass = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all";

type Transporter = {
  id: number; tname: string; city?: string; address?: string; state?: string;
  loadings?: string; destinations?: string; operating_regions?: string;
  carrier_type_category?: string; lorrytype?: string;
  mobile?: string; mobile2?: string; contactno?: string;
  hname?: string; handler_name?: string;
};
type HistoricalTransporter = { transportName: string; trip_count: number };

export default function TransportSearchPage() {
  const [region, setRegion] = useState("");
  const [route, setRoute] = useState("");
  const [carrierType, setCarrierType] = useState("");
  const [results, setResults] = useState<Transporter[]>([]);
  const [historical, setHistorical] = useState<HistoricalTransporter[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    if (!region && !route && !carrierType) return alert("Enter at least one search parameter");
    setIsLoading(true); setHasSearched(true);
    try {
      const params = new URLSearchParams();
      if (region) params.append("region", region);
      if (route) params.append("route", route);
      if (carrierType) params.append("carrier_type", carrierType);
      const res = await fetch(`${API}/api/transport/search?${params}`);
      const data = await res.json();
      setResults(data.data || []);
      setHistorical(data.historicalTransporters || []);
    } catch { alert("Search failed"); }
    finally { setIsLoading(false); }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Search Transporters" />
      <div className="space-y-6">
        {/* Search Panel */}
        <ComponentCard title="🔍 Search by Region, Route, or Carrier Type">
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <Label>Region / City</Label>
                <Input type="text" value={region} onChange={e => setRegion(e.target.value)} placeholder="e.g. Rajasthan, Indore, Gujarat" />
              </div>
              <div>
                <Label>Loading / Destination Route</Label>
                <Input type="text" value={route} onChange={e => setRoute(e.target.value)} placeholder="e.g. Mumbai, Mundra" />
              </div>
              <div>
                <Label>Carrier Type</Label>
                <select value={carrierType} onChange={e => setCarrierType(e.target.value)} className={selectClass}>
                  <option value="">All Types</option>
                  <option value="Truck">Truck</option>
                  <option value="Tanker">Tanker</option>
                  <option value="Container">Container</option>
                  <option value="Trailer">Trailer</option>
                </select>
              </div>
              <Button size="md" onClick={handleSearch} disabled={isLoading}>
                {isLoading ? "Searching..." : "Search"}
              </Button>
            </div>
          </div>
        </ComponentCard>

        {/* Historical Transporters */}
        {historical.length > 0 && (
          <ComponentCard title="📜 Historically Active Transporters (from Freight Records)">
            <div className="p-4 flex flex-wrap gap-3">
              {historical.map((h, i) => (
                <div key={i} className="flex items-center gap-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg px-4 py-2.5">
                  <span className="font-semibold text-sm text-gray-900 dark:text-white">{h.transportName || "Unknown"}</span>
                  <span className="text-[10px] bg-yellow-200 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-200 px-2 py-0.5 rounded-full font-bold">
                    {h.trip_count} trips
                  </span>
                </div>
              ))}
            </div>
          </ComponentCard>
        )}

        {/* Results Table */}
        {hasSearched && (
          <ComponentCard title={`Transport Results (${results.length} found)`}>
            {results.length === 0 ? (
              <div className="p-12 text-center text-gray-400">No transporters found for this search.</div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                    <tr className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      <th className="p-3 text-center w-12">#</th>
                      <th className="p-3">Transporter Name</th>
                      <th className="p-3">City</th>
                      <th className="p-3">Contact</th>
                      <th className="p-3">Carrier Type</th>
                      <th className="p-3">Loading Areas</th>
                      <th className="p-3">Destinations</th>
                      <th className="p-3">Operating Regions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {results.map((t, i) => (
                      <tr key={t.id} className="hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-colors">
                        <td className="p-3 text-center text-gray-400 font-mono text-xs">{i + 1}</td>
                        <td className="p-3">
                          <div className="font-semibold text-gray-900 dark:text-white">{t.tname}</div>
                          {t.address && <div className="text-[10px] text-gray-500 line-clamp-1">{t.address}</div>}
                        </td>
                        <td className="p-3 text-gray-700 dark:text-gray-300">{t.city || "—"}</td>
                        <td className="p-3">
                          {(t.mobile || t.mobile2 || t.contactno) ? (
                            <a href={`tel:${t.mobile || t.mobile2 || t.contactno}`} className="text-blue-600 hover:underline font-medium">
                              {t.mobile || t.mobile2 || t.contactno}
                            </a>
                          ) : "—"}
                        </td>
                        <td className="p-3">
                          {(t.carrier_type_category || t.lorrytype) ? (
                            <span className="text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">
                              {t.carrier_type_category || t.lorrytype}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="p-3 text-[11px] text-gray-600 dark:text-gray-400 max-w-48">
                          <div className="line-clamp-2">{t.loadings || "—"}</div>
                        </td>
                        <td className="p-3 text-[11px] text-gray-600 dark:text-gray-400 max-w-48">
                          <div className="line-clamp-2">{t.destinations || "—"}</div>
                        </td>
                        <td className="p-3 text-[11px] text-gray-600 dark:text-gray-400 max-w-48">
                          <div className="line-clamp-2">{t.operating_regions || t.state || "—"}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </ComponentCard>
        )}
      </div>
    </div>
  );
}
