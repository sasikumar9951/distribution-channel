"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation";

export default function AddPartyPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    pname: "",
    bname: "",
    businesstype: "",
    partytype: "",
    address: "",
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
  });
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/settings/logistics`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) setSettings(data.value);
      })
      .catch(err => console.error("Fetch Settings Error:", err));
  }, []);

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
          body: JSON.stringify(formData),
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
                placeholder="Enter party name"
              />
            </div>

            <div>
              <Label>Party Type</Label>
              <Input
                type="text"
                name="partytype"
                value={formData.partytype}
                onChange={handleInputChange}
                placeholder="E.g., Supplier, Customer"
              />
            </div>

            <div>
              <Label>Business Name</Label>
              <Input
                type="text"
                name="bname"
                value={formData.bname}
                onChange={handleInputChange}
                placeholder="Enter business name"
              />
            </div>

            <div>
              <Label>Business Type</Label>
              <select
                name="businesstype"
                value={formData.businesstype}
                onChange={handleInputChange}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="">-- Select Business Type --</option>
                {settings?.business_types?.map((t: string) => <option key={t} value={t}>{t}</option>)}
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
              <Input
                type="text"
                name="party_type"
                value={formData.party_type}
                onChange={handleInputChange}
                placeholder="E.g., Trader, Manufacturer"
              />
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
              <Input
                type="text"
                name="business_type"
                value={formData.business_type}
                onChange={handleInputChange}
                placeholder="E.g., Bulk Distributor"
              />
            </div>

            <div>
              <Label>MSME Status</Label>
              <select
                name="msmestatus"
                value={formData.msmestatus}
                onChange={handleInputChange}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="">-- Select MSME Status --</option>
                {settings?.msme_status?.map((s: string) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            {/* Address Section */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Unit Address</h3>
            </div>

            <div className="col-span-1 md:col-span-2">
              <Label>Unit Address</Label>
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
              <select
                name="desig"
                value={formData.desig}
                onChange={handleInputChange}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="">-- Select Designation --</option>
                {settings?.designations?.map((d: string) => <option key={d} value={d}>{d}</option>)}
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

            <div>
              <Label>Items</Label>
              <select
                name="items"
                value={formData.items}
                onChange={handleInputChange}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="">-- Select Item --</option>
                {settings?.item_names?.map((i: string) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>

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
