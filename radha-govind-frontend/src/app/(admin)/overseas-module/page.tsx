"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

const API = process.env.NEXT_PUBLIC_API_BASE;
const selectClass = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all";

type Unit = { id: number; name: string; unit_name: string; foreign_port?: string; ocean_freight?: number; cha_charges?: number; is_overseas?: boolean };
type Product = { id: number; name: string; grade?: string };
type SeaRoute = {
  port: { id: number; name: string; city: string; state: string };
  inlandDistanceKm: number; inlandFreightPMT: number;
  chaCharges: { fixed: number; variable: number; total: number };
  oceanFreight: { usd: number; inr: number };
  exPrice: number; totalCostPMT: number; exchangeRate: number;
};

export default function OverseasModulePage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [weight, setWeight] = useState(25);
  const [containerType, setContainerType] = useState("40_FCL");

  const [routes, setRoutes] = useState<SeaRoute[]>([]);
  const [bestRoute, setBestRoute] = useState<SeaRoute | null>(null);
  const [manufacturer, setManufacturer] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"compare" | "single">("compare");

  // Single calc result (legacy)
  const [singleResult, setSingleResult] = useState<any>(null);
  const [exPrice, setExPrice] = useState(0);

  useEffect(() => {
    fetch(`${API}/api/plant`).then(r => r.json()).then(d => setUnits(d.data || [])).catch(() => {});
    fetch(`${API}/api/products?limit=200`).then(r => r.json()).then(d => setProducts(d.data || [])).catch(() => {});
  }, []);

  const handleCompare = async () => {
    if (!selectedUnitId) return alert("Select a manufacturer unit");
    setIsLoading(true);
    try {
      const res = await fetch(`${API}/api/international-logistics/sea-routes`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId: Number(selectedUnitId), productId: selectedProductId ? Number(selectedProductId) : null, weight, containerType })
      });
      const data = await res.json();
      if (data.success) {
        setRoutes(data.routes || []);
        setBestRoute(data.bestRoute || null);
        setManufacturer(data.manufacturer || null);
      } else { alert(data.error || "Calculation failed"); }
    } catch { alert("Sea routes calculation failed"); }
    finally { setIsLoading(false); }
  };

  const handleSingleCalc = async () => {
    if (!selectedUnitId) return alert("Select a unit");
    setIsLoading(true);
    try {
      const res = await fetch(`${API}/api/international-logistics/calculate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId: Number(selectedUnitId), weight, containerType, exPrice })
      });
      const data = await res.json();
      setSingleResult(data.data);
    } catch { alert("Calculation failed"); }
    finally { setIsLoading(false); }
  };

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Overseas Logistics Module" />

      {/* Tab Selector */}
      <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700 w-fit">
        <button onClick={() => setActiveTab("compare")} className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === "compare" ? "bg-white dark:bg-gray-700 shadow-sm text-blue-600" : "text-gray-500"}`}>
          🚢 Multi-Port Comparison
        </button>
        <button onClick={() => setActiveTab("single")} className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === "single" ? "bg-white dark:bg-gray-700 shadow-sm text-blue-600" : "text-gray-500"}`}>
          📊 Single Unit Calculator
        </button>
      </div>

      {activeTab === "compare" ? (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Input Panel */}
          <ComponentCard title="Route Parameters">
            <div className="space-y-4 p-4">
              <div>
                <Label>Manufacturer Unit</Label>
                <select value={selectedUnitId} onChange={e => setSelectedUnitId(e.target.value)} className={selectClass}>
                  <option value="">— Select Unit —</option>
                  {units.map(u => <option key={u.id} value={u.id}>{u.name} — {u.unit_name}</option>)}
                </select>
              </div>
              <div>
                <Label>Product (for price lookup)</Label>
                <select value={selectedProductId} onChange={e => setSelectedProductId(e.target.value)} className={selectClass}>
                  <option value="">— Optional —</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} {p.grade ? `[${p.grade}]` : ""}</option>)}
                </select>
              </div>
              <div>
                <Label>Container Type</Label>
                <select value={containerType} onChange={e => setContainerType(e.target.value)} className={selectClass}>
                  <option value="20_FCL">20' FCL (25 MT)</option>
                  <option value="40_FCL">40' HC FCL (28 MT)</option>
                </select>
              </div>
              <div>
                <Label>Weight (MT)</Label>
                <Input type="number" value={String(weight)} onChange={e => setWeight(Number(e.target.value))} />
              </div>
              <Button size="md" className="w-full mt-2" onClick={handleCompare} disabled={isLoading}>
                {isLoading ? "Calculating..." : "Compare Sea Routes"}
              </Button>
            </div>
          </ComponentCard>

          {/* Results — Multi Port Comparison */}
          <div className="lg:col-span-3 space-y-6">
            {manufacturer && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-100 dark:border-blue-800 flex items-center gap-4">
                <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">🏭</div>
                <div>
                  <p className="font-bold text-gray-900 dark:text-white">{manufacturer.name}</p>
                  <p className="text-xs text-gray-500">{manufacturer.location}{manufacturer.city ? `, ${manufacturer.city}` : ""}</p>
                </div>
              </div>
            )}

            {routes.length === 0 && !isLoading ? (
              <div className="p-20 text-center text-gray-400 italic">Select parameters and click &quot;Compare Sea Routes&quot; to see port-wise cost comparison.</div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                    <tr className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                      <th className="p-3 text-center w-12">Rank</th>
                      <th className="p-3">Port</th>
                      <th className="p-3 text-right">Inland Distance</th>
                      <th className="p-3 text-right">Inland Freight ₹/MT</th>
                      <th className="p-3 text-right">CHA Fixed ₹</th>
                      <th className="p-3 text-right">CHA Variable ₹</th>
                      <th className="p-3 text-right">Ocean Freight (USD)</th>
                      <th className="p-3 text-right">Ocean Freight (₹)</th>
                      <th className="p-3 text-right">Ex-Price ₹</th>
                      <th className="p-3 text-right text-green-600 font-black">Total ₹/MT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {routes.map((r, i) => (
                      <tr key={r.port.id} className={`hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-colors ${i === 0 ? "bg-green-50/30 dark:bg-green-900/10" : ""}`}>
                        <td className="p-3 text-center">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs mx-auto ${i === 0 ? "bg-yellow-100 text-yellow-700 border-2 border-yellow-400" : "bg-gray-100 text-gray-500 dark:bg-gray-800"}`}>
                            {i + 1}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                            {r.port.name}
                            {i === 0 && <span className="text-[8px] bg-green-500 text-white px-2 py-0.5 rounded-full font-black uppercase">Best Route</span>}
                          </div>
                          <div className="text-[10px] text-gray-500">{r.port.city}, {r.port.state}</div>
                        </td>
                        <td className="p-3 text-right text-gray-700 dark:text-gray-300">{r.inlandDistanceKm.toLocaleString()} km</td>
                        <td className="p-3 text-right font-medium">₹{r.inlandFreightPMT.toLocaleString()}</td>
                        <td className="p-3 text-right text-gray-600 dark:text-gray-400">₹{r.chaCharges.fixed.toLocaleString()}</td>
                        <td className="p-3 text-right text-gray-600 dark:text-gray-400">₹{r.chaCharges.variable.toLocaleString()}</td>
                        <td className="p-3 text-right text-gray-600 dark:text-gray-400">${r.oceanFreight.usd.toLocaleString()}</td>
                        <td className="p-3 text-right font-medium">₹{r.oceanFreight.inr.toLocaleString()}</td>
                        <td className="p-3 text-right text-gray-600 dark:text-gray-400">₹{r.exPrice.toLocaleString()}</td>
                        <td className="p-3 text-right">
                          <span className={`text-lg font-black ${i === 0 ? "text-green-600 dark:text-green-400" : "text-gray-900 dark:text-white"}`}>
                            ₹{r.totalCostPMT.toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Best Route Summary */}
            {bestRoute && (
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-6 border border-green-200 dark:border-green-800">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-xs font-bold text-green-700 dark:text-green-300 uppercase mb-1">🏆 Recommended Route</p>
                    <p className="text-lg font-bold text-gray-900 dark:text-white">{manufacturer?.name} → {bestRoute.port.name}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Inland: {bestRoute.inlandDistanceKm} km (₹{bestRoute.inlandFreightPMT}/MT) + CHA: ₹{bestRoute.chaCharges.total} + Ocean: ${bestRoute.oceanFreight.usd} (₹{bestRoute.oceanFreight.inr})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-green-600 font-bold uppercase">Total Delivered Cost</p>
                    <p className="text-3xl font-black text-green-600">₹{bestRoute.totalCostPMT.toLocaleString()}<span className="text-sm font-normal">/MT</span></p>
                    <p className="text-[10px] text-gray-400">@ ₹{bestRoute.exchangeRate}/USD</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Single Calculator (Legacy) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ComponentCard title="Shipment Parameters">
            <div className="space-y-4 p-4">
              <div><Label>Origin Unit</Label><select value={selectedUnitId} onChange={e => setSelectedUnitId(e.target.value)} className={selectClass}><option value="">-- Select --</option>{units.map(u => <option key={u.id} value={u.id}>{u.name} ({u.foreign_port || u.unit_name})</option>)}</select></div>
              <div><Label>Container Type</Label><select value={containerType} onChange={e => setContainerType(e.target.value)} className={selectClass}><option value="20_FCL">20 FCL (25 MT)</option><option value="40_FCL">40 FCL (28 MT)</option></select></div>
              <div><Label>Weight (MT)</Label><Input type="number" value={String(weight)} onChange={e => setWeight(Number(e.target.value))} /></div>
              <div><Label>Ex-Price (USD)</Label><Input type="number" value={String(exPrice)} onChange={e => setExPrice(Number(e.target.value))} /></div>
              <Button size="md" className="w-full mt-4" onClick={handleSingleCalc} disabled={isLoading}>{isLoading ? "Calculating..." : "Calculate"}</Button>
            </div>
          </ComponentCard>
          <div className="lg:col-span-2">
            <ComponentCard title="Cost Breakdown">
              {!singleResult ? <div className="p-20 text-center text-gray-400 italic">Enter parameters to see breakdown.</div> : (
                <div className="p-6 space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100"><p className="text-xs font-semibold text-blue-600 uppercase mb-1">Exchange Rate</p><p className="text-xl font-bold">₹{singleResult.exchangeRate?.toFixed(2)}</p></div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-100"><p className="text-xs font-semibold text-green-600 uppercase mb-1">Delivered PMT</p><p className="text-xl font-bold">₹{singleResult.deliveredPricePMT?.toLocaleString()}</p></div>
                    <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-100"><p className="text-xs font-semibold text-purple-600 uppercase mb-1">Total CHA</p><p className="text-xl font-bold">₹{singleResult.totalCHACost?.toLocaleString()}</p></div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-xl border border-orange-100"><p className="text-xs font-semibold text-orange-600 uppercase mb-1">Weight</p><p className="text-xl font-bold">{singleResult.weight} MT</p></div>
                  </div>
                  <div className="space-y-3 border-t pt-4">
                    <div className="flex justify-between text-sm"><span className="text-gray-500">Ex-Price (INR):</span><span className="font-medium">₹{singleResult.exPriceINR?.toLocaleString()}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-gray-500">Ocean Freight (INR):</span><span className="font-medium">₹{singleResult.oceanFreightINR?.toLocaleString()}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-gray-500">CHA Fixed:</span><span className="font-medium">₹{singleResult.chaFixedINR?.toLocaleString()}</span></div>
                    <div className="flex justify-between text-sm"><span className="text-gray-500">CHA Variable:</span><span className="font-medium">₹{singleResult.chaVariableINR?.toLocaleString()}</span></div>
                    <div className="pt-3 border-t flex justify-between"><span className="text-lg font-bold">Total Delivered:</span><span className="text-2xl font-extrabold text-blue-600">₹{singleResult.totalCostINR?.toLocaleString()}</span></div>
                  </div>
                </div>
              )}
            </ComponentCard>
          </div>
        </div>
      )}
    </div>
  );
}
