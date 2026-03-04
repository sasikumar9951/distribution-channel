"use client";
import React, { useState } from "react";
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
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSaveParty = async () => {
    if (!formData.pname.trim()) {
      alert("Party Name is required");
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

      if (res.ok) {
        alert("Party saved successfully!");
        router.back();
      } else {
        alert("Failed to save party");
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
              <h3 className="text-lg font-semibold mb-4">Party Information</h3>
            </div>

            <div>
              <Label>Party Name*</Label>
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
              <Input
                type="text"
                name="businesstype"
                value={formData.businesstype}
                onChange={handleInputChange}
                placeholder="E.g., Manufacturing, Trading"
              />
            </div>

            <div>
              <Label>Group</Label>
              <Input
                type="text"
                name="group"
                value={formData.group}
                onChange={handleInputChange}
                placeholder="E.g., Premium, Standard"
              />
            </div>

            <div>
              <Label>MSME Status</Label>
              <Input
                type="text"
                name="msmestatus"
                value={formData.msmestatus}
                onChange={handleInputChange}
                placeholder="E.g., Registered, Not Registered"
              />
            </div>

            {/* Address Section */}
            <div className="col-span-1 md:col-span-2">
              <h3 className="text-lg font-semibold mb-4">Address</h3>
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
              <Input
                type="text"
                name="desig"
                value={formData.desig}
                onChange={handleInputChange}
                placeholder="E.g., Manager, Director"
              />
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
              <Input
                type="text"
                name="items"
                value={formData.items}
                onChange={handleInputChange}
                placeholder="E.g., Electronics, Textiles"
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
