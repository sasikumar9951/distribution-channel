"use client";
import React, { useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation";

export default function AddTransportPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    type: "",
    capacity: "",
    owner: "",
    contact: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSaveTransport = async () => {
    if (!formData.name.trim()) {
      alert("Transport Name is required");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/transport`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      if (res.ok) {
        alert("Transport saved successfully!");
        router.back();
      } else {
        alert("Failed to save transport");
      }
    } catch (err) {
      console.error("Error saving transport:", err);
      alert("Error connecting to server");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Add Transport" />
      <div className="space-y-6">
        <ComponentCard title="Add New Transport">
          <form className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label>Transport Name*</Label>
              <Input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="E.g., SRS Travels"
              />
            </div>

            <div>
              <Label>Code</Label>
              <Input
                type="text"
                name="code"
                value={formData.code}
                onChange={handleInputChange}
                placeholder="E.g., TRN001"
              />
            </div>

            <div>
              <Label>Type</Label>
              <Input
                type="text"
                name="type"
                value={formData.type}
                onChange={handleInputChange}
                placeholder="E.g., Truck, Tempo, Van"
              />
            </div>

            <div>
              <Label>Capacity</Label>
              <Input
                type="text"
                name="capacity"
                value={formData.capacity}
                onChange={handleInputChange}
                placeholder="E.g., 5 Ton"
              />
            </div>

            <div>
              <Label>Owner Name</Label>
              <Input
                type="text"
                name="owner"
                value={formData.owner}
                onChange={handleInputChange}
                placeholder="E.g., John Doe"
              />
            </div>

            <div>
              <Label>Contact Number</Label>
              <Input
                type="text"
                name="contact"
                value={formData.contact}
                onChange={handleInputChange}
                placeholder="E.g., 9876543210"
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
                onClick={handleSaveTransport}
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Transport"}
              </Button>
            </div>
          </form>
        </ComponentCard>
      </div>
    </div>
  );
}
