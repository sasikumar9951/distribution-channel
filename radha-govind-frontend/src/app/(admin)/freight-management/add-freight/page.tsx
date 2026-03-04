"use client";
import React, { useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation";

type Freight = {
  fDate: string;
  fromParty: string;
  toParty: string;
  transportName: string;
  items: string;
  itemsQty: string;
  pmt: string;
  distance: string;
};

export default function AddFreightPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<Freight>({
    fDate: "",
    fromParty: "",
    toParty: "",
    transportName: "",
    items: "",
    itemsQty: "",
    pmt: "",
    distance: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        }
      );

      if (res.ok) {
        alert("Freight added successfully!");
        router.push("/admin/freight-management");
      } else {
        alert("Failed to add freight");
      }
    } catch (err) {
      console.error(err);
      alert("Error submitting form");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Add Freight" />
      <div className="space-y-6">
        <ComponentCard title="Add New Freight">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <Label htmlFor="fDate">Date</Label>
                <Input
                  id="fDate"
                  type="date"
                  name="fDate"
                  value={formData.fDate}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="fromParty">From Party</Label>
                <Input
                  id="fromParty"
                  type="text"
                  name="fromParty"
                  placeholder="Enter source party"
                  value={formData.fromParty}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="toParty">To Party</Label>
                <Input
                  id="toParty"
                  type="text"
                  name="toParty"
                  placeholder="Enter destination party"
                  value={formData.toParty}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="transportName">Transport Name</Label>
                <Input
                  id="transportName"
                  type="text"
                  name="transportName"
                  placeholder="Enter transport name"
                  value={formData.transportName}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="items">Items</Label>
                <Input
                  id="items"
                  type="text"
                  name="items"
                  placeholder="Enter items"
                  value={formData.items}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="itemsQty">Quantity</Label>
                <Input
                  id="itemsQty"
                  type="text"
                  name="itemsQty"
                  placeholder="Enter quantity"
                  value={formData.itemsQty}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="pmt">Payment</Label>
                <Input
                  id="pmt"
                  type="text"
                  name="pmt"
                  placeholder="Enter payment amount"
                  value={formData.pmt}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="distance">Distance (Km)</Label>
                <Input
                  id="distance"
                  type="number"
                  name="distance"
                  placeholder="Enter distance in kilometers"
                  value={formData.distance}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-5">
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Saving..." : "Save Freight"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/admin/freight-management")}
              >
                Cancel
              </Button>
            </div>
          </form>
        </ComponentCard>
      </div>
    </div>
  );
}
