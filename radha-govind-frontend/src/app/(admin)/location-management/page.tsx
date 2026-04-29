"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

type Unit = {
  id?: number;
  name: string;          // Main Party Name
  unit_name: string;     // Unit Nick Name
  address?: string;      // Unit Address
  city?: string;
  state?: string;
  party?: string;
  broker_name?: string;
  group_name?: string;
  handler_name?: string;
  handler_mobile?: string;
  designation?: string;
  items?: string;
  "Handler Name"?: string;
  "Handler Mobile"?: string;
  "Handler E-Mail"?: string;
};

export default function LocationManagementPage() {
  const router = useRouter();
  const [locations, setLocations] = useState<Unit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterState, setFilterState] = useState("");
  const [filterGroup, setFilterGroup] = useState("");
  const [parties, setParties] = useState<any[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState("");

  const initialForm = {
    name: "", party: "", location: "", address: "", handler_name: "",
    handler_mobile: "", handler_email: "", gst_no: "",
    broker_name: "", group_name: "", items: "", designation: ""
  };
  const [formData, setFormData] = useState(initialForm);

  const fetchLocations = () => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`)
      .then(res => res.json())
      .then(data => { setLocations(data.data || []); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchLocations();
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party`)
      .then(r => r.json())
      .then(d => setParties(d.data || []))
      .catch(() => {});
  }, []);

  // When a party is picked, auto-fill party-related fields
  const handlePartySelect = (partyId: string) => {
    setSelectedPartyId(partyId);
    const p = parties.find((x: any) => String(x.id) === partyId);
    if (p) {
      setFormData(prev => ({
        ...prev,
        name: p.pname || prev.name,
        party: p.pname || "",
        broker_name: p.broker_name || p.bname || "",
        group_name: p.group_name || "",
        items: p.items || "",
      }));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        setIsModalOpen(false);
        setFormData(initialForm);
        setSelectedPartyId("");
        fetchLocations();
      } else alert("Failed to add unit");
    } catch { alert("Error connecting to server"); }
    finally { setIsSubmitting(false); }
  };

  // Filter options
  const uniqueStates = useMemo(() => [...new Set(locations.map(l => l.state).filter(Boolean))] as string[], [locations]);
  const uniqueGroups = useMemo(() => [...new Set(locations.map(l => l.group_name).filter(Boolean))] as string[], [locations]);

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return locations.filter(l => {
      const matchSearch = !q ||
        (l.name || "").toLowerCase().includes(q) ||
        (l.unit_name || "").toLowerCase().includes(q) ||
        (l.city || "").toLowerCase().includes(q) ||
        (l.state || "").toLowerCase().includes(q) ||
        (l.items || "").toLowerCase().includes(q) ||
        (l.broker_name || "").toLowerCase().includes(q) ||
        (l["Handler Name"] || l.handler_name || "").toLowerCase().includes(q);
      const matchState = !filterState || l.state === filterState;
      const matchGroup = !filterGroup || l.group_name === filterGroup;
      return matchSearch && matchState && matchGroup;
    });
  }, [locations, searchTerm, filterState, filterGroup]);

  const selectClass = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm outline-none focus:border-blue-500 transition-all";

  return (
    <div>
      <PageBreadcrumb pageTitle="Unit / Location Management" />
      <div className="space-y-6">
        <div className="flex gap-3 flex-wrap">
          <Button size="sm" startIcon={<PlusIcon />} onClick={() => setIsModalOpen(true)}>Add Unit</Button>
          <Button size="sm" variant="outline" onClick={() => router.push('/location-management/view-location')}>
            View All Units
          </Button>
        </div>

        <ComponentCard title="Units / Locations (Combined View)">
          {/* Search + Filters */}
          <div className="mb-4 flex flex-wrap gap-3 items-center">
            <input
              type="text"
              placeholder="Search by party, unit, city, broker, item..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-4 text-sm w-80 outline-none focus:border-blue-500"
            />
            <select value={filterState} onChange={e => setFilterState(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm outline-none">
              <option value="">All States</option>
              {uniqueStates.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filterGroup} onChange={e => setFilterGroup(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm outline-none">
              <option value="">All Groups</option>
              {uniqueGroups.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            {(searchTerm || filterState || filterGroup) && (
              <button onClick={() => { setSearchTerm(""); setFilterState(""); setFilterGroup(""); }}
                className="text-xs text-red-500 hover:text-red-700 underline">Clear</button>
            )}
            <span className="ml-auto text-xs text-gray-400">{filtered.length} of {locations.length} units</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1400px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  <th className="px-4 py-3">Main Party</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3">Unit Nick Name</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Broker</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Handler Name</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={11} className="text-center py-12">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-8 h-8 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
                      <p className="text-sm text-gray-400">Loading units...</p>
                    </div>
                  </td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={11} className="text-center py-10 text-gray-400">No units found</td></tr>
                ) : filtered.map((loc, idx) => (
                    <tr key={loc.id || idx} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                      <td className="px-4 py-3 text-sm font-semibold text-gray-800 dark:text-white">{loc.name || loc.party || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc.state || "-"}</td>
                      <td className="px-4 py-3 text-sm font-medium text-blue-600 dark:text-blue-400">{loc.unit_name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc.city || (loc as any).location || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc.broker_name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc.group_name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{loc["Handler Name"] || loc.handler_name || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc.designation || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">{loc["Handler Mobile"] || loc.handler_mobile || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {loc.items ? (
                        <div className="flex flex-wrap gap-1">
                          {loc.items.split(",").map((item, i) => (
                            <span key={i} className="text-[10px] bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 px-1.5 py-0.5 rounded-full font-medium">
                              {item.trim()}
                            </span>
                          ))}
                        </div>
                      ) : "-"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {loc.id && (
                        <button
                          onClick={async () => {
                            if (!confirm('Delete this unit?')) return;
                            const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${loc.id}`, { method: 'DELETE' });
                            if (res.ok) fetchLocations();
                            else alert('Delete failed');
                          }}
                          className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50"
                        >
                          <TrashBinIcon className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>

      {/* ADD UNIT MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} className="max-w-2xl">
        <div className="p-6">
          <h3 className="text-xl font-semibold mb-1 text-gray-800 dark:text-white">Add Unit / Location</h3>
          <p className="text-xs text-gray-500 mb-5">Select a Main Party first to auto-fill related fields.</p>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Party picker */}
            <div className="col-span-2">
              <Label>Select Main Party</Label>
              <select value={selectedPartyId} onChange={e => handlePartySelect(e.target.value)} className={selectClass}>
                <option value="">— Select Main Party —</option>
                {parties.map(p => <option key={p.id} value={p.id}>{p.pname}{p.city ? ` (${p.city})` : ""}</option>)}
              </select>
            </div>

            <div><Label>Main Party Name*</Label><Input type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="Party Name" /></div>
            <div><Label>Unit Nick Name*</Label><Input type="text" name="unit_name" value={(formData as any).unit_name || ""} onChange={handleInputChange} placeholder="E.g., IGL KASHIPUR UK" /></div>
            <div><Label>City / Location</Label><Input type="text" name="location" value={(formData as any).location || ""} onChange={handleInputChange} placeholder="City" /></div>
            <div><Label>State</Label><Input type="text" name="state" value={(formData as any).state || ""} onChange={handleInputChange} placeholder="State" /></div>
            <div className="col-span-2"><Label>Unit Address</Label><Input type="text" name="address" value={formData.address} onChange={handleInputChange} placeholder="Full address" /></div>
            <div><Label>Broker Name</Label><Input type="text" name="broker_name" value={formData.broker_name} onChange={handleInputChange} /></div>
            <div><Label>Group</Label><Input type="text" name="group_name" value={formData.group_name} onChange={handleInputChange} /></div>
            <div><Label>Items</Label><Input type="text" name="items" value={formData.items} onChange={handleInputChange} placeholder="E.g., Rice DDGS, Corn DDGS" /></div>
            <div><Label>GST No</Label><Input type="text" name="gst_no" value={formData.gst_no} onChange={handleInputChange} /></div>

            <div className="col-span-2 border-t pt-4 mt-1"><p className="font-semibold text-sm text-gray-700 dark:text-gray-300">Handler Details</p></div>
            <div><Label>Handler Name</Label><Input type="text" name="handler_name" value={formData.handler_name} onChange={handleInputChange} /></div>
            <div><Label>Designation</Label><Input type="text" name="designation" value={formData.designation} onChange={handleInputChange} /></div>
            <div><Label>Handler Mobile</Label><Input type="text" name="handler_mobile" value={formData.handler_mobile} onChange={handleInputChange} /></div>
            <div><Label>Handler Email</Label><Input type="email" name="handler_email" value={formData.handler_email} onChange={handleInputChange} /></div>

            <div className="col-span-2 flex justify-end gap-3 mt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Unit"}</Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}