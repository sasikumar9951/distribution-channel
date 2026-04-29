"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation";

const API = process.env.NEXT_PUBLIC_API_BASE;
const selectClass = "w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 dark:border-gray-600";

export default function AddPartyPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    pname: "",
    bname: "",
    businesstype: "",
    partytype: "",
    address: "",
    address_type: "",
    local: "",
    city: "",
    state: "",
    pincode: "",
    contactno: "",
    hname: "",
    desig: "",
    hNo: "",
    email: "",
    msmestatus: "",
    items: "",
    group: "",
    group_name: "",
    party_type: "",
    broker_name: "",
    business_type: "",
    external_link: "",
    google_location_link: "",
    is_foreign_customer: false,
    foreign_port: "",
  });
  const [selectedItems, setSelectedItems] = useState<string[]>([]);

  const toggleItem = (itemName: string) => {
    setSelectedItems(prev =>
      prev.includes(itemName) ? prev.filter(i => i !== itemName) : [...prev, itemName]
    );
  };
  const [settings, setSettings] = useState<any>(null);
  const [ddOptions, setDdOptions] = useState<Record<string, any[]>>({});
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    // Fetch settings
    fetch(`${API}/api/master-data/settings/logistics`)
      .then(res => res.json())
      .then(data => { if (data?.value) setSettings(data.value); })
      .catch(() => {});
    // Fetch dropdown options
    fetch(`${API}/api/master-data/dropdown-options`)
      .then(res => res.json())
      .then(data => { if (data?.grouped) setDdOptions(data.grouped); })
      .catch(() => {});
    // Fetch products for items dropdown
    fetch(`${API}/api/products?limit=200`)
      .then(res => res.json())
      .then(data => setProducts(data.data || []))
      .catch(() => {});
  }, []);

  const checkDuplicate = async (name: string) => {
    if (!name || name.length < 3) { setDupWarning(null); return; }
    try {
      const res = await fetch(`${API}/api/party/check-duplicate?name=${encodeURIComponent(name)}`);
      const data = await res.json();
      if (data.hasDuplicates) {
        setDupWarning(`⚠️ ${data.message}: ${data.matches.map((m: any) => m.pname).join(", ")}`);
      } else {
        setDupWarning(null);
      }
    } catch { setDupWarning(null); }
  };

  const getOpts = (cat: string) => ddOptions[cat] || [];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSaveParty = async () => {
    if (!formData.pname.trim()) {
      alert("Main Party Name is required");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/party`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...formData, items: selectedItems.join(", ") }),
        }
      );

      const result = await res.json();
      if (res.ok) {
        alert("Party saved successfully!");
        router.back();
      } else {
        alert(result.error || "Failed to save party");
      }
    } catch (err) {
      console.error(err);
      alert("Error connecting to server");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Add Party" />
      <div className="space-y-6">
        <ComponentCard title="Add New Party">
          <form className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Party Information Section */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Main Party Information</h3>
            </div>

            <div>
              <Label>Main Party Name*</Label>
              <Input
                type="text"
                name="pname"
                value={formData.pname}
                onChange={handleInputChange}
                onBlur={() => checkDuplicate(formData.pname)}
                placeholder="Enter party name"
              />
              {dupWarning && (
                <p className="mt-1 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800">{dupWarning}</p>
              )}
            </div>

            <div>
              <Label>Party Type</Label>
              <select name="partytype" value={formData.partytype} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select Party Type --</option>
                {getOpts("party_type").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <Label>Business Name</Label>
              <Input type="text" name="bname" value={formData.bname} onChange={handleInputChange} placeholder="Enter business name" />
            </div>

            <div>
              <Label>Business Type</Label>
              <select name="businesstype" value={formData.businesstype} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select Business Type --</option>
                {getOpts("business_type").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <Input
                type="text"
                name="group_name"
                value={formData.group_name}
                onChange={handleInputChange}
                placeholder="E.g., Group A"
              />
            </div>

            <div>
              <Label>Party Type (Category)</Label>
              <select name="party_type" value={formData.party_type} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select Category --</option>
                {getOpts("party_type").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <Label>Broker Name</Label>
              <Input
                type="text"
                name="broker_name"
                value={formData.broker_name}
                onChange={handleInputChange}
                placeholder="Enter broker name"
              />
            </div>

            <div>
              <Label>Detailed Business Type</Label>
              <select name="business_type" value={formData.business_type} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select --</option>
                {getOpts("business_type").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <Label>MSME Status</Label>
              <select name="msmestatus" value={formData.msmestatus} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select MSME Status --</option>
                {getOpts("msme_status").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            {/* Address Section */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Address Details</h3>
            </div>

            <div>
              <Label>Address Type</Label>
              <select name="address_type" value={formData.address_type} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select Address Type --</option>
                <option value="Head Office">Head Office</option>
                <option value="Registered Office">Registered Office</option>
                <option value="Corporate Office">Corporate Office</option>
                <option value="Branch Office">Branch Office</option>
                <option value="Factory">Factory</option>
              </select>
            </div>

            <div className="col-span-1 md:col-span-2">
              <Label>Full Address</Label>
              <Input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder="Enter full address"
              />
            </div>

            <div>
              <Label>Local Area</Label>
              <Input
                type="text"
                name="local"
                value={formData.local}
                onChange={handleInputChange}
                placeholder="Enter local area"
              />
            </div>

            <div>
              <Label>City</Label>
              <Input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleInputChange}
                placeholder="Enter city"
              />
            </div>

            <div>
              <Label>State</Label>
              <Input
                type="text"
                name="state"
                value={formData.state}
                onChange={handleInputChange}
                placeholder="Enter state"
              />
            </div>

            <div>
              <Label>Pincode</Label>
              <Input
                type="text"
                name="pincode"
                value={formData.pincode}
                onChange={handleInputChange}
                placeholder="Enter pincode"
              />
            </div>

            {/* Contact & Handler Section */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Contact Information</h3>
            </div>

            <div>
              <Label>Contact Number</Label>
              <Input
                type="text"
                name="contactno"
                value={formData.contactno}
                onChange={handleInputChange}
                placeholder="E.g., 9876543210"
              />
            </div>

            <div>
              <Label>Email</Label>
              <Input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Enter email address"
              />
            </div>

            {/* Handler Details */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Handler Details</h3>
            </div>

            <div>
              <Label>Handler Name</Label>
              <Input
                type="text"
                name="hname"
                value={formData.hname}
                onChange={handleInputChange}
                placeholder="Enter handler name"
              />
            </div>

            <div>
              <Label>Designation</Label>
              <select name="desig" value={formData.desig} onChange={handleInputChange} className={selectClass}>
                <option value="">-- Select Designation --</option>
                {getOpts("designation").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
              </select>
            </div>

            <div>
              <Label>Handler Phone</Label>
              <Input
                type="text"
                name="hNo"
                value={formData.hNo}
                onChange={handleInputChange}
                placeholder="E.g., 9876543210"
              />
            </div>

            <div className="col-span-1 md:col-span-2">
              <Label>Items (select one or more)</Label>
              <div className="mt-1 flex flex-wrap gap-2 mb-2">
                {selectedItems.map(item => (
                  <span key={item} className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 text-xs font-medium px-2.5 py-1 rounded-full">
                    {item}
                    <button type="button" onClick={() => toggleItem(item)} className="text-blue-500 hover:text-blue-700 font-bold">✕</button>
                  </span>
                ))}
                {selectedItems.length === 0 && <span className="text-xs text-gray-400 italic">No items selected</span>}
              </div>
              <div className="max-h-36 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-2 grid grid-cols-2 md:grid-cols-3 gap-1">
                {products.map((p: any) => (
                  <label key={p.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedItems.includes(p.name)}
                      onChange={() => toggleItem(p.name)}
                      className="rounded border-gray-300"
                    />
                    <span className="text-sm">{p.name}{p.grade ? ` (${p.grade})` : ''}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Foreign Customer */}
            <div className="col-span-1 md:col-span-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_foreign_customer}
                  onChange={e => setFormData({ ...formData, is_foreign_customer: e.target.checked, foreign_port: e.target.checked ? formData.foreign_port : "" })}
                  className="w-4 h-4 rounded border-gray-300"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">🌐 This is a Foreign Customer</span>
              </label>
            </div>
            {formData.is_foreign_customer && (
              <div className="col-span-1 md:col-span-2">
                <Label>Foreign Port / City</Label>
                <Input
                  type="text"
                  name="foreign_port"
                  value={formData.foreign_port}
                  onChange={handleInputChange}
                  placeholder="E.g., HCMC, Colombo, Durban, Mombasa"
                />
              </div>
            )}

            <div className="col-span-1 md:col-span-2">
              <Label>External Link (Website/Docs)</Label>
              <Input
                type="text"
                name="external_link"
                value={formData.external_link}
                onChange={handleInputChange}
                placeholder="https://..."
              />
            </div>

            <div className="col-span-1 md:col-span-2">
              <Label>Google Maps Location Link</Label>
              <Input
                type="text"
                name="google_location_link"
                value={formData.google_location_link}
                onChange={handleInputChange}
                placeholder="https://maps.app.goo.gl/..."
              />
            </div>

            <div className="col-span-1 md:col-span-2 flex gap-4 justify-end mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveParty}
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Party"}
              </Button>
            </div>
          </form>
        </ComponentCard>
      </div>
    </div>
  );
}
