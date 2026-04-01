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
  truck_number: string;
  carrier_type: string;
  basic_freight: string;
  variable_freight: string;
  adjustment: string;
  packing: string;
  total_cost: string;
};

interface DropdownItem {
  id: number;
  name?: string;
  pname?: string;
  tname?: string;
  unit_name?: string;
}

export default function AddFreightPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<Freight>({
    fDate: new Date().toISOString().split('T')[0],
    fromParty: "",
    toParty: "",
    transportName: "",
    items: "",
    itemsQty: "",
    pmt: "",
    distance: "",
    truck_number: "",
    carrier_type: "Truck",
    basic_freight: "",
    variable_freight: "",
    adjustment: "",
    packing: "Bags",
    total_cost: "0",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [parties, setParties] = useState<DropdownItem[]>([]);
  const [units, setUnits] = useState<DropdownItem[]>([]);
  const [transporters, setTransporters] = useState<DropdownItem[]>([]);
  const [products, setProducts] = useState<DropdownItem[]>([]);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const [pRes, uRes, tRes, prRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party?limit=1000`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant?limit=1000`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/transport?limit=1000`),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products?limit=1000`),
        ]);

        const [pData, uData, tData, prData] = await Promise.all([
          pRes.json(), uRes.json(), tRes.json(), prRes.json()
        ]);

        setParties(pData.data || []);
        setUnits(uData.data || []);
        setTransporters(tData.data || []);
        setProducts(prData.data || []);
      } catch (err) {
        console.error("Fetch error:", err);
      }
    };
    fetchData();
  }, []);

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      
      // Auto-calculate total cost
      const qty = parseFloat(updated.itemsQty) || 0;
      const pmt = parseFloat(updated.pmt) || 0;
      const vFreight = parseFloat(updated.variable_freight) || 0;
      const adj = parseFloat(updated.adjustment) || 0;
      updated.total_cost = ((qty * pmt) + vFreight + adj).toFixed(2);
      
      return updated;
    });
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <Label htmlFor="fDate">Freight Date*</Label>
                <Input
                  id="fDate"
                  type="date"
                  name="fDate"
                  value={formData.fDate}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <Label htmlFor="fromParty">From Party*</Label>
                <select
                  id="fromParty"
                  name="fromParty"
                  value={formData.fromParty}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                  required
                >
                  <option value="">-- Select Party --</option>
                  {parties.map(p => <option key={p.id} value={p.pname}>{p.pname}</option>)}
                </select>
              </div>

              <div>
                <Label htmlFor="toParty">To Party / Unit*</Label>
                <select
                  id="toParty"
                  name="toParty"
                  value={formData.toParty}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                  required
                >
                  <option value="">-- Select Unit --</option>
                  {units.map(u => <option key={u.id} value={u.unit_name}>{u.unit_name}</option>)}
                  <option value="-----" disabled>----- Other Parties -----</option>
                  {parties.map(p => <option key={`p-${p.id}`} value={p.pname}>{p.pname}</option>)}
                </select>
              </div>

              <div>
                <Label htmlFor="items">Item Name*</Label>
                <select
                  id="items"
                  name="items"
                  value={formData.items}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                  required
                >
                  <option value="">-- Select Item --</option>
                  {products.map(pr => <option key={pr.id} value={pr.name}>{pr.name}</option>)}
                </select>
              </div>

              <div>
                <Label htmlFor="itemsQty">Quantity (MT / Units)*</Label>
                <Input
                  id="itemsQty"
                  type="number"
                  name="itemsQty"
                  placeholder="0.00"
                  value={formData.itemsQty}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <Label htmlFor="pmt">Rate PMT*</Label>
                <Input
                  id="pmt"
                  type="number"
                  name="pmt"
                  placeholder="0.00"
                  value={formData.pmt}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <Label htmlFor="transportName">Transporter Name*</Label>
                <select
                  id="transportName"
                  name="transportName"
                  value={formData.transportName}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                  required
                >
                  <option value="">-- Select Transporter --</option>
                  {transporters.map(t => <option key={t.id} value={t.tname}>{t.tname}</option>)}
                </select>
              </div>

              <div>
                <Label htmlFor="truck_number">Truck Number</Label>
                <Input
                  id="truck_number"
                  type="text"
                  name="truck_number"
                  placeholder="MH 01 AB 1234"
                  value={formData.truck_number}
                  onChange={handleChange}
                />
              </div>

              <div>
                <Label htmlFor="carrier_type">Carrier Type</Label>
                <select
                  id="carrier_type"
                  name="carrier_type"
                  value={formData.carrier_type}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                >
                  <option value="Truck">Truck</option>
                  <option value="Tanker">Tanker</option>
                  <option value="Container">Container</option>
                </select>
              </div>

              <div>
                <Label htmlFor="packing">Packing Type</Label>
                <select
                  id="packing"
                  name="packing"
                  value={formData.packing}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                >
                  <option value="Bags">Bags</option>
                  <option value="Loose">Loose</option>
                  <option value="Jumbo">Jumbo</option>
                </select>
              </div>

              <div>
                <Label htmlFor="distance">Distance (Km)</Label>
                <Input
                  id="distance"
                  type="number"
                  name="distance"
                  placeholder="0"
                  value={formData.distance}
                  onChange={handleChange}
                />
              </div>

              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg col-span-1 md:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                   <Label htmlFor="variable_freight">Variable Freight (Extra)</Label>
                   <Input
                     id="variable_freight"
                     type="number"
                     name="variable_freight"
                     placeholder="0.00"
                     value={formData.variable_freight}
                     onChange={handleChange}
                   />
                </div>
                <div>
                   <Label htmlFor="adjustment">Adjustment (+/-)</Label>
                   <Input
                     id="adjustment"
                     type="number"
                     name="adjustment"
                     placeholder="0.00"
                     value={formData.adjustment}
                     onChange={handleChange}
                   />
                </div>
                <div>
                   <Label>Total Calculated Cost</Label>
                   <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-2">
                      ₹ {formData.total_cost}
                   </div>
                   <p className="text-xs text-gray-400 mt-1">(Qty * Rate) + Variable + Adjustment</p>
                </div>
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
