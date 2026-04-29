"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import { PlusIcon } from "@/icons";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { Modal } from "@/components/ui/modal";

const API = process.env.NEXT_PUBLIC_API_BASE;

type Party = { id: number; pname: string; city?: string; state?: string };
type Unit = { id: number; name: string; unit_name: string; address?: string; city?: string; state?: string };
type Product = { id: number; name: string; grade?: string };

type FreightRecord = {
  id?: number; fDate: string; fromParty: string; toParty: string;
  transportName: string; items: string; itemsQty: string; pmt: number;
  truck_number?: string; total_cost?: number; distance?: number;
  carrier_type?: string; basic_freight?: number; variable_freight?: number;
  adjustment?: number; packing?: string; freight_type?: string;
  from_unit_id?: number | null; to_unit_id?: number | null;
  from_party_id?: number | null; to_party_id?: number | null;
  from_unit_name?: string; to_unit_name?: string;
  from_city?: string; to_city?: string;
};

const selectClass = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm text-gray-900 dark:text-white outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all";

export default function FreightManagementPage() {
  const [freightData, setFreightData] = useState<FreightRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Lookup data
  const [parties, setParties] = useState<Party[]>([]);
  const [fromUnits, setFromUnits] = useState<Unit[]>([]);
  const [toUnits, setToUnits] = useState<Unit[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Form state
  const [fromPartyId, setFromPartyId] = useState<string>("");
  const [toPartyId, setToPartyId] = useState<string>("");
  const [fromUnitId, setFromUnitId] = useState<string>("");
  const [toUnitId, setToUnitId] = useState<string>("");
  const [formData, setFormData] = useState({
    fDate: "", transportName: "", items: "", itemsQty: "",
    pmt: 0, distance: 0, truck_number: "", carrier_type: "Truck",
    basic_freight: 0, variable_freight: 0, adjustment: 0,
    packing: "Bags", freight_type: "Delivery"
  });

  const formatDate = (d: string) => d ? new Date(d).toLocaleDateString("en-IN") : "-";

  const fetchFreight = useCallback(() => {
    setIsLoading(true);
    fetch(`${API}/api/freight`)
      .then(r => r.json())
      .then(d => { setFreightData(d.data || []); setIsLoading(false); setDataLoaded(true); })
      .catch(() => { setIsLoading(false); setDataLoaded(true); });
  }, []);

  useEffect(() => { fetchFreight(); }, [fetchFreight]);

  // Client-side instant search filtering (no loading spinner)
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return freightData;
    const q = searchTerm.toLowerCase();
    return freightData.filter(f =>
      (f.fromParty || "").toLowerCase().includes(q) ||
      (f.toParty || "").toLowerCase().includes(q) ||
      (f.transportName || "").toLowerCase().includes(q) ||
      (f.items || "").toLowerCase().includes(q) ||
      (f.truck_number || "").toLowerCase().includes(q) ||
      (f.from_unit_name || "").toLowerCase().includes(q) ||
      (f.to_unit_name || "").toLowerCase().includes(q)
    );
  }, [freightData, searchTerm]);

  // Load parties + products on mount
  useEffect(() => {
    fetch(`${API}/api/party`).then(r => r.json()).then(d => setParties(d.data || [])).catch(() => {});
    fetch(`${API}/api/products?limit=200`).then(r => r.json()).then(d => setProducts(d.data || [])).catch(() => {});
  }, []);

  // Load units when party changes
  useEffect(() => {
    if (fromPartyId) {
      fetch(`${API}/api/party/${fromPartyId}/units`).then(r => r.json())
        .then(d => setFromUnits(d.units || []))
        .catch(() => setFromUnits([]));
    } else { setFromUnits([]); setFromUnitId(""); }
  }, [fromPartyId]);

  useEffect(() => {
    if (toPartyId) {
      fetch(`${API}/api/party/${toPartyId}/units`).then(r => r.json())
        .then(d => setToUnits(d.units || []))
        .catch(() => setToUnits([]));
    } else { setToUnits([]); setToUnitId(""); }
  }, [toPartyId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setFormData({ fDate: "", transportName: "", items: "", itemsQty: "", pmt: 0, distance: 0, truck_number: "", carrier_type: "Truck", basic_freight: 0, variable_freight: 0, adjustment: 0, packing: "Bags", freight_type: "Delivery" });
    setFromPartyId(""); setToPartyId(""); setFromUnitId(""); setToUnitId("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromUnitId || !toUnitId) { alert("Please select both From Unit and To Unit"); return; }
    if (!formData.items) { alert("Please select a product"); return; }

    setIsSubmitting(true);
    const fromUnit = fromUnits.find(u => u.id === Number(fromUnitId));
    const toUnit = toUnits.find(u => u.id === Number(toUnitId));

    try {
      const res = await fetch(`${API}/api/freight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          fromParty: fromUnit ? `${fromUnit.name} - ${fromUnit.unit_name}` : "",
          toParty: toUnit ? `${toUnit.name} - ${toUnit.unit_name}` : "",
          from_unit_id: Number(fromUnitId),
          to_unit_id: Number(toUnitId),
          from_party_id: Number(fromPartyId),
          to_party_id: Number(toPartyId),
        }),
      });
      if (res.ok) {
        resetForm(); setIsModalOpen(false); fetchFreight();
      } else { alert("Failed to add freight record"); }
    } catch { alert("Error adding freight record"); }
    finally { setIsSubmitting(false); }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Freight Management" />
      <div className="space-y-6">
        <ComponentCard title="Freight Records">
          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap justify-between gap-3 items-center">
            <input
              type="text" placeholder="Search freight records..."
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-4 text-sm w-64 outline-none focus:border-blue-500"
            />
            <div className="flex gap-3">
              <input id="freight-excel-upload" type="file" accept=".xlsx,.xls,.csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0]; if (!file) return;
                  if (!confirm("Upload Freight file?")) return;
                  const fd = new FormData(); fd.append("file", file);
                  try {
                    const res = await fetch(`${API}/api/freight/upload-excel`, { method: "POST", body: fd });
                    const data = await res.json();
                    alert(res.ok ? `Inserted: ${data.inserted}, Failed: ${data.failed?.length || 0}` : `Error: ${data.error}`);
                    fetchFreight();
                  } catch { alert("Upload error"); }
                  finally { (document.getElementById("freight-excel-upload") as HTMLInputElement).value = ""; }
                }}
                className="hidden"
              />
              <label htmlFor="freight-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all">
                📤 Upload Excel
              </label>
              <Button size="sm" startIcon={<PlusIcon />} onClick={() => { resetForm(); setIsModalOpen(true); }}>
                Add Freight
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1100px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">From (Unit)</th>
                  <th className="px-4 py-3">To (Unit)</th>
                  <th className="px-4 py-3">Transport</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Rate ₹/MT</th>
                  <th className="px-4 py-3 text-right">Total ₹</th>
                  <th className="px-4 py-3 text-center">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {!dataLoaded && isLoading ? (
                  <tr><td colSpan={9} className="py-16">
                    <div className="flex flex-col items-center gap-3">
                      <Loader size="md" />
                      <p className="text-sm text-gray-400">Loading freight records...</p>
                    </div>
                  </td></tr>
                ) : filteredData.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-10 text-gray-400">No freight records found</td></tr>
                ) : filteredData.map((f, i) => (
                  <tr key={f.id || i} className="hover:bg-gray-50/50 dark:hover:bg-gray-900/50 transition-colors">
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{formatDate(f.fDate)}</td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">{f.fromParty}</div>
                      {f.from_unit_name && <div className="text-[10px] text-blue-600 dark:text-blue-400">{f.from_unit_name}{f.from_city ? `, ${f.from_city}` : ""}</div>}
                      {f.from_unit_id && <span className="text-[9px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-1.5 py-0.5 rounded-full font-bold">Unit #{f.from_unit_id}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">{f.toParty}</div>
                      {f.to_unit_name && <div className="text-[10px] text-blue-600 dark:text-blue-400">{f.to_unit_name}{f.to_city ? `, ${f.to_city}` : ""}</div>}
                      {f.to_unit_id && <span className="text-[9px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-1.5 py-0.5 rounded-full font-bold">Unit #{f.to_unit_id}</span>}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{f.transportName || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{f.items || "-"}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-700 dark:text-gray-300">{f.itemsQty || "-"}</td>
                    <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900 dark:text-white">₹{Number(f.pmt || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm text-right font-bold text-blue-600 dark:text-blue-400">₹{Number(f.total_cost || (parseFloat(f.itemsQty) * f.pmt) || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${f.from_unit_id ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"}`}>
                        {f.from_unit_id ? "✓ Unit" : "~ Text"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>

      {/* ADD FREIGHT MODAL — With Unit Dropdowns */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} className="max-w-2xl">
        <div className="p-6">
          <h3 className="text-lg font-bold mb-1 text-gray-900 dark:text-white">Add Freight Record</h3>
          <p className="text-xs text-gray-500 mb-5">Select Party → Unit for accurate mapping. No free text.</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Row 1: Date + Freight Type */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Date</Label>
                <Input type="date" name="fDate" value={formData.fDate} onChange={handleInputChange} />
              </div>
              <div>
                <Label>Freight Type</Label>
                <select name="freight_type" value={formData.freight_type} onChange={handleInputChange} className={selectClass}>
                  <option value="Delivery">Delivery</option>
                  <option value="Query">Query</option>
                </select>
              </div>
              <div>
                <Label>Carrier Type</Label>
                <select name="carrier_type" value={formData.carrier_type} onChange={handleInputChange} className={selectClass}>
                  <option value="Truck">Truck</option>
                  <option value="Tanker">Tanker</option>
                  <option value="Container">Container</option>
                  <option value="Trailer">Trailer</option>
                </select>
              </div>
            </div>

            {/* Row 2: FROM — Party → Unit (Cascading) */}
            <div className="bg-blue-50/50 dark:bg-blue-900/10 rounded-xl p-4 border border-blue-100 dark:border-blue-800 space-y-3">
              <p className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">📍 Origin (From)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Select Party</Label>
                  <select value={fromPartyId} onChange={e => { setFromPartyId(e.target.value); setFromUnitId(""); }} className={selectClass}>
                    <option value="">— Select Party —</option>
                    {parties.map(p => <option key={p.id} value={p.id}>{p.pname} {p.city ? `(${p.city})` : ""}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Select Unit / Location</Label>
                  <select value={fromUnitId} onChange={e => setFromUnitId(e.target.value)} className={selectClass} disabled={!fromPartyId}>
                    <option value="">{fromPartyId ? (fromUnits.length === 0 ? "No units found" : "— Select Unit —") : "Select party first"}</option>
                    {fromUnits.map(u => <option key={u.id} value={u.id}>{u.name} — {u.unit_name}{u.city ? `, ${u.city}` : ""}</option>)}
                  </select>
                  {fromUnitId && <span className="text-[9px] text-green-600 font-bold mt-1 block">✓ Unit #{fromUnitId} selected</span>}
                </div>
              </div>
            </div>

            {/* Row 3: TO — Party → Unit (Cascading) */}
            <div className="bg-orange-50/50 dark:bg-orange-900/10 rounded-xl p-4 border border-orange-100 dark:border-orange-800 space-y-3">
              <p className="text-[10px] font-bold text-orange-700 dark:text-orange-300 uppercase tracking-wider">📍 Destination (To)</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Select Party</Label>
                  <select value={toPartyId} onChange={e => { setToPartyId(e.target.value); setToUnitId(""); }} className={selectClass}>
                    <option value="">— Select Party —</option>
                    {parties.map(p => <option key={p.id} value={p.id}>{p.pname} {p.city ? `(${p.city})` : ""}</option>)}
                  </select>
                </div>
                <div>
                  <Label>Select Unit / Location</Label>
                  <select value={toUnitId} onChange={e => setToUnitId(e.target.value)} className={selectClass} disabled={!toPartyId}>
                    <option value="">{toPartyId ? (toUnits.length === 0 ? "No units found" : "— Select Unit —") : "Select party first"}</option>
                    {toUnits.map(u => <option key={u.id} value={u.id}>{u.name} — {u.unit_name}{u.city ? `, ${u.city}` : ""}</option>)}
                  </select>
                  {toUnitId && <span className="text-[9px] text-green-600 font-bold mt-1 block">✓ Unit #{toUnitId} selected</span>}
                </div>
              </div>
            </div>

            {/* Row 4: Product + Transport */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Product</Label>
                <select name="items" value={formData.items} onChange={handleInputChange} className={selectClass}>
                  <option value="">— Select Product —</option>
                  {products.map(p => <option key={p.id} value={p.name}>{p.name} {p.grade ? `[${p.grade}]` : ""}</option>)}
                </select>
              </div>
              <div>
                <Label>Transport Name</Label>
                <Input type="text" name="transportName" value={formData.transportName} onChange={handleInputChange} placeholder="Enter transporter" />
              </div>
            </div>

            {/* Row 5: Qty, Rate, Distance, Truck */}
            <div className="grid grid-cols-4 gap-4">
              <div>
                <Label>Quantity (MT)</Label>
                <Input type="number" name="itemsQty" value={formData.itemsQty} onChange={handleInputChange} placeholder="25" />
              </div>
              <div>
                <Label>Rate ₹/MT</Label>
                <Input type="number" name="pmt" value={formData.pmt} onChange={handleInputChange} placeholder="690" />
              </div>
              <div>
                <Label>Distance (km)</Label>
                <Input type="number" name="distance" value={formData.distance} onChange={handleInputChange} placeholder="450" />
              </div>
              <div>
                <Label>Truck Number</Label>
                <Input type="text" name="truck_number" value={formData.truck_number} onChange={handleInputChange} placeholder="MH-12-AB-1234" />
              </div>
            </div>

            {/* Row 6: Freight Breakdown */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Variable Freight ₹</Label>
                <Input type="number" name="variable_freight" value={formData.variable_freight} onChange={handleInputChange} placeholder="0" />
              </div>
              <div>
                <Label>Adjustment ₹</Label>
                <Input type="number" name="adjustment" value={formData.adjustment} onChange={handleInputChange} placeholder="0" />
              </div>
              <div>
                <Label>Packing</Label>
                <select name="packing" value={formData.packing} onChange={handleInputChange} className={selectClass}>
                  <option value="Bags">Bags</option>
                  <option value="Loose">Loose</option>
                  <option value="Jumbo Bags">Jumbo Bags</option>
                </select>
              </div>
            </div>

            {/* Calculated Total */}
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 border border-green-100 dark:border-green-800 flex justify-between items-center">
              <div>
                <p className="text-[10px] font-bold text-green-700 dark:text-green-300 uppercase">Estimated Total Cost</p>
                <p className="text-xl font-black text-green-600 dark:text-green-400">
                  ₹{((parseFloat(formData.itemsQty || "0") * formData.pmt) + Number(formData.variable_freight || 0) + Number(formData.adjustment || 0)).toLocaleString()}
                </p>
              </div>
              <div className="text-right text-[10px] text-gray-500">
                <div>Qty × Rate = ₹{(parseFloat(formData.itemsQty || "0") * formData.pmt).toLocaleString()}</div>
                <div>+ Variable: ₹{Number(formData.variable_freight || 0).toLocaleString()}</div>
                <div>+ Adjustment: ₹{Number(formData.adjustment || 0).toLocaleString()}</div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting || !fromUnitId || !toUnitId}>
                {isSubmitting ? "Saving..." : "Save Freight Record"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}