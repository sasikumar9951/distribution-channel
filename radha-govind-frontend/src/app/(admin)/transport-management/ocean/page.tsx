"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";

const API = process.env.NEXT_PUBLIC_API_BASE;
const sel = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm outline-none focus:border-blue-500 transition-all";

type Party = { id: number; pname: string; city?: string };
type Unit = { id: number; name: string; unit_name: string; city?: string };

export default function OceanCHAPage() {
  const [entryType, setEntryType] = useState<"CHA" | "OceanFreight">("CHA");
  const [parties, setParties] = useState<Party[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [fromPartyId, setFromPartyId] = useState("");
  const [toPartyId, setToPartyId] = useState("");
  const [fromUnits, setFromUnits] = useState<Unit[]>([]);
  const [toUnits, setToUnits] = useState<Unit[]>([]);
  const [fromUnitId, setFromUnitId] = useState("");
  const [toUnitId, setToUnitId] = useState("");
  const [saving, setSaving] = useState(false);

  // Shared fields
  const [shared, setShared] = useState({
    entry_date: "", item: "", packing: "Bags", query_type: "Delivery",
    container_type: "20 FCL", cha_name: "", comments: ""
  });

  // CHA-specific fields
  const [cha, setCha] = useState({
    lot_qty: 0, weight_per_container: 0,
    total_charges_per_container: 0, total_charges_lot: 0,
    adjustment: 0,
  });

  // Ocean Freight-specific fields
  const [ocean, setOcean] = useState({
    ocean_freight: 0, currency: "USD", exchange_rate: 84.0, comments: ""
  });

  // Auto-calculations for CHA
  const numContainers = cha.weight_per_container > 0
    ? Math.ceil(cha.lot_qty / cha.weight_per_container) : 0;
  const chaChargesPmt = cha.weight_per_container > 0 && cha.lot_qty > 0
    ? (cha.total_charges_per_container / cha.weight_per_container) + (cha.total_charges_lot / cha.lot_qty)
    : 0;
  const finalCha = chaChargesPmt + cha.adjustment;
  const oceanFreightInr = ocean.ocean_freight * ocean.exchange_rate;

  useEffect(() => {
    fetch(`${API}/api/party`).then(r => r.json()).then(d => setParties(d.data || [])).catch(() => {});
    fetch(`${API}/api/products?limit=200`).then(r => r.json()).then(d => setProducts(d.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (fromPartyId) {
      fetch(`${API}/api/party/${fromPartyId}/units`).then(r => r.json()).then(d => setFromUnits(d.units || [])).catch(() => setFromUnits([]));
    } else { setFromUnits([]); setFromUnitId(""); }
  }, [fromPartyId]);

  useEffect(() => {
    if (toPartyId) {
      fetch(`${API}/api/party/${toPartyId}/units`).then(r => r.json()).then(d => setToUnits(d.units || [])).catch(() => setToUnits([]));
    } else { setToUnits([]); setToUnitId(""); }
  }, [toPartyId]);

  const handleSave = async () => {
    if (!fromUnitId || !toUnitId) return alert("Please select both Load Port (From) and Destination Port (To)");
    if (!shared.item) return alert("Please select a product");
    setSaving(true);
    try {
      const payload = {
        entry_type: entryType, ...shared,
        from_unit_id: Number(fromUnitId), to_unit_id: Number(toUnitId),
        from_party_id: Number(fromPartyId), to_party_id: Number(toPartyId),
        ...(entryType === "CHA"
          ? { ...cha, num_containers: numContainers, cha_charges_pmt: chaChargesPmt, final_cha: finalCha }
          : { ...ocean, ocean_freight_inr: oceanFreightInr }
        )
      };
      const res = await fetch(`${API}/api/ocean-cha`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      if (res.ok) {
        alert("Entry saved successfully!");
        // Reset
        setFromPartyId(""); setToPartyId(""); setFromUnitId(""); setToUnitId("");
        setShared({ entry_date: "", item: "", packing: "Bags", query_type: "Delivery", container_type: "20 FCL", cha_name: "", comments: "" });
        setCha({ lot_qty: 0, weight_per_container: 0, total_charges_per_container: 0, total_charges_lot: 0, adjustment: 0 });
        setOcean({ ocean_freight: 0, currency: "USD", exchange_rate: 84.0, comments: "" });
      } else {
        const err = await res.json();
        alert("Error: " + (err.error || "Save failed"));
      }
    } catch { alert("Connection error"); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Ocean Freight / CHA" />
      <div className="space-y-6">

        {/* Type Switch */}
        <div className="flex gap-3">
          {(["CHA", "OceanFreight"] as const).map(t => (
            <button
              key={t}
              onClick={() => setEntryType(t)}
              className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${entryType === t
                ? "bg-blue-600 text-white shadow-md"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
              }`}
            >
              {t === "CHA" ? "🚢 CHA (Custom House Agent)" : "🌊 Ocean Freight"}
            </button>
          ))}
        </div>

        <ComponentCard title={entryType === "CHA" ? "CHA Entry" : "Ocean Freight Entry"}>
          <div className="space-y-5">

            {/* Row 1: Date, Query Type, Container Type */}
            <div className="grid grid-cols-3 gap-4">
              <div><Label>Date</Label><Input type="date" value={shared.entry_date} onChange={e => setShared({ ...shared, entry_date: e.target.value })} /></div>
              <div>
                <Label>Query Type</Label>
                <select value={shared.query_type} onChange={e => setShared({ ...shared, query_type: e.target.value })} className={sel}>
                  <option value="Delivery">Delivery</option>
                  <option value="Query">Query</option>
                </select>
              </div>
              <div>
                <Label>Container Type</Label>
                <select value={shared.container_type} onChange={e => setShared({ ...shared, container_type: e.target.value })} className={sel}>
                  <option value="20 FCL">20 FCL</option>
                  <option value="40 FCL">40 FCL</option>
                </select>
              </div>
            </div>

            {/* FROM: Load Port */}
            <div className="bg-blue-50/60 dark:bg-blue-900/10 rounded-xl p-4 border border-blue-100 dark:border-blue-800 space-y-3">
              <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">📍 Load Port (From)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Select Party</Label>
                  <select value={fromPartyId} onChange={e => { setFromPartyId(e.target.value); setFromUnitId(""); }} className={sel}>
                    <option value="">— Select Party —</option>
                    {parties.map(p => <option key={p.id} value={p.id}>{p.pname}{p.city ? ` (${p.city})` : ""}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Select Load Port / Unit</Label>
                  <select value={fromUnitId} onChange={e => setFromUnitId(e.target.value)} className={sel} disabled={!fromPartyId}>
                    <option value="">{fromPartyId ? (fromUnits.length ? "— Select Unit —" : "No units") : "Select party first"}</option>
                    {fromUnits.map(u => <option key={u.id} value={u.id}>{u.name} — {u.unit_name}{u.city ? `, ${u.city}` : ""}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* TO: Destination Port */}
            <div className="bg-orange-50/60 dark:bg-orange-900/10 rounded-xl p-4 border border-orange-100 dark:border-orange-800 space-y-3">
              <p className="text-[10px] font-bold text-orange-700 dark:text-orange-300 uppercase tracking-wider">📍 Destination Port (To)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Select Party</Label>
                  <select value={toPartyId} onChange={e => { setToPartyId(e.target.value); setToUnitId(""); }} className={sel}>
                    <option value="">— Select Party —</option>
                    {parties.map(p => <option key={p.id} value={p.id}>{p.pname}{p.city ? ` (${p.city})` : ""}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Select Destination Port / Unit</Label>
                  <select value={toUnitId} onChange={e => setToUnitId(e.target.value)} className={sel} disabled={!toPartyId}>
                    <option value="">{toPartyId ? (toUnits.length ? "— Select Unit —" : "No units") : "Select party first"}</option>
                    {toUnits.map(u => <option key={u.id} value={u.id}>{u.name} — {u.unit_name}{u.city ? `, ${u.city}` : ""}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Product + CHA Name + Packing */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Product / Item</Label>
                <select value={shared.item} onChange={e => setShared({ ...shared, item: e.target.value })} className={sel}>
                  <option value="">— Select Product —</option>
                  {products.map(p => <option key={p.id} value={p.name}>{p.name}{p.grade ? ` [${p.grade}]` : ""}</option>)}
                </select>
              </div>
              <div>
                <Label>CHA Name</Label>
                <Input type="text" value={shared.cha_name} onChange={e => setShared({ ...shared, cha_name: e.target.value })} placeholder="CHA company name" />
              </div>
              <div>
                <Label>Packing</Label>
                <select value={shared.packing} onChange={e => setShared({ ...shared, packing: e.target.value })} className={sel}>
                  <option value="Bags">Bags</option>
                  <option value="Loose">Loose</option>
                  <option value="Jumbo Bags">Jumbo Bags</option>
                </select>
              </div>
            </div>

            {/* CHA-specific fields */}
            {entryType === "CHA" && (
              <div className="bg-purple-50/50 dark:bg-purple-900/10 rounded-xl p-5 border border-purple-100 dark:border-purple-800 space-y-4">
                <p className="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">CHA Details</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <Label>Lot / Batch Qty (MT)</Label>
                    <Input type="number" value={cha.lot_qty} onChange={e => setCha({ ...cha, lot_qty: Number(e.target.value) })} placeholder="e.g. 500" />
                  </div>
                  <div>
                    <Label>Weight per Container (MT)</Label>
                    <Input type="number" value={cha.weight_per_container} onChange={e => setCha({ ...cha, weight_per_container: Number(e.target.value) })} placeholder="e.g. 25" />
                  </div>
                  <div>
                    <Label>No. of Containers</Label>
                    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 py-2.5 px-4 text-sm font-bold text-blue-600">
                      {numContainers || "—"}
                      <span className="text-xs font-normal text-gray-400 ml-1">(auto)</span>
                    </div>
                  </div>
                  <div>
                    <Label>Total Charges / Container (₹)</Label>
                    <Input type="number" value={cha.total_charges_per_container} onChange={e => setCha({ ...cha, total_charges_per_container: Number(e.target.value) })} placeholder="CFS, THC, locals" />
                  </div>
                  <div>
                    <Label>Total Charges for Lot (₹)</Label>
                    <Input type="number" value={cha.total_charges_lot} onChange={e => setCha({ ...cha, total_charges_lot: Number(e.target.value) })} />
                  </div>
                  <div>
                    <Label>Adjustment (₹)</Label>
                    <Input type="number" value={cha.adjustment} onChange={e => setCha({ ...cha, adjustment: Number(e.target.value) })} />
                  </div>
                  <div>
                    <Label>CHA Charges PMT (₹) — Auto</Label>
                    <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 py-2.5 px-4 text-sm font-bold text-green-600">
                      ₹{chaChargesPmt.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <Label>Final CHA PMT (₹) — Auto</Label>
                    <div className="rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 py-2.5 px-4 text-sm font-black text-blue-700 dark:text-blue-300">
                      ₹{finalCha.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Ocean Freight-specific fields */}
            {entryType === "OceanFreight" && (
              <div className="bg-cyan-50/50 dark:bg-cyan-900/10 rounded-xl p-5 border border-cyan-100 dark:border-cyan-800 space-y-4">
                <p className="text-xs font-bold text-cyan-700 dark:text-cyan-300 uppercase tracking-wider">Ocean Freight Details</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <Label>Ocean Freight</Label>
                    <Input type="number" value={ocean.ocean_freight} onChange={e => setOcean({ ...ocean, ocean_freight: Number(e.target.value) })} placeholder="e.g. 1200" />
                  </div>
                  <div>
                    <Label>Currency</Label>
                    <select value={ocean.currency} onChange={e => setOcean({ ...ocean, currency: e.target.value })} className={sel}>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="INR">INR (₹)</option>
                      <option value="AED">AED (د.إ)</option>
                    </select>
                  </div>
                  <div>
                    <Label>Exchange Rate (1 {ocean.currency} = ₹)</Label>
                    <Input type="number" value={ocean.exchange_rate} onChange={e => setOcean({ ...ocean, exchange_rate: Number(e.target.value) })} placeholder="e.g. 84.5" />
                  </div>
                  <div>
                    <Label>Ocean Freight (INR) — Auto</Label>
                    <div className="rounded-lg border border-blue-200 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 py-2.5 px-4 text-sm font-black text-blue-700 dark:text-blue-300">
                      ₹{oceanFreightInr.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div>
                  <Label>Comments (free days at destination, conditions, etc.)</Label>
                  <textarea
                    value={ocean.comments}
                    onChange={e => setOcean({ ...ocean, comments: e.target.value })}
                    rows={3}
                    placeholder="E.g., 14 free days at HCMC, no demurrage clause..."
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Comments (shared) */}
            <div>
              <Label>General Comments</Label>
              <textarea
                value={shared.comments}
                onChange={e => setShared({ ...shared, comments: e.target.value })}
                rows={2}
                placeholder="Additional notes..."
                className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm outline-none focus:border-blue-500 transition-all"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => globalThis.history.back()}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : `Save ${entryType === "CHA" ? "CHA" : "Ocean Freight"} Entry`}
              </Button>
            </div>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}
