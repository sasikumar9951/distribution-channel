"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import Loader from "@/components/ui/loader/Loader";

export default function OceanFreightCalculator() {
  const [loading, setLoading] = useState(false);
  const [units, setUnits] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    origin_unit_id: "",
    weight: 25,
    container_type: "20ft",
  });
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    async function fetchUnits() {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`);
        const data = await res.json();
        if (data.success) {
          setUnits(data.data.filter((u: any) => u.is_overseas));
        }
      } catch (err) {
        console.error("Failed to fetch overseas units", err);
      }
    }
    fetchUnits();
  }, []);

  const handleCalculate = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        origin_unit_id: formData.origin_unit_id,
        weight: formData.weight.toString(),
        container_type: formData.container_type
      }).toString();

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/international/calculator?${query}`);
      const data = await res.json();
      if (data.success) {
        setResult(data.data);
      }
    } catch (err) {
      console.error("Calculation error", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Ocean Freight Calculator" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ComponentCard title="Input Parameters">
          <div className="space-y-4 p-4">
            <div>
              <Label>Overseas Origin/Port</Label>
              <select
                value={formData.origin_unit_id}
                onChange={(e) => setFormData({ ...formData, origin_unit_id: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="">-- Select Overseas Port --</option>
                {units.map((u) => (u.is_overseas && <option key={u.id} value={u.id}>{u.name} ({u.foreign_port})</option>))}
              </select>
            </div>
            <div>
              <Label>Cargo Weight (MT)</Label>
              <Input
                type="number"
                value={formData.weight}
                onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Container Type</Label>
              <select
                value={formData.container_type}
                onChange={(e) => setFormData({ ...formData, container_type: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
              >
                <option value="20ft">20ft Standard</option>
                <option value="40ft">40ft Standard</option>
                <option value="40ftHC">40ft High Cube</option>
              </select>
            </div>
            <Button onClick={handleCalculate} disabled={loading || !formData.origin_unit_id} className="w-full">
              {loading ? <Loader size="sm" /> : "Calculate Delivered Cost"}
            </Button>
          </div>
        </ComponentCard>

        {result && (
          <ComponentCard title="Calculation Result">
            <div className="p-4 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Ex-Port Cost (USD)</span>
                <span className="font-bold text-lg">${result.ocean_freight_usd}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">Exchange Rate (1 USD)</span>
                <span className="font-bold">₹{result.exchange_rate}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-gray-800 text-blue-600">
                <span className="font-medium">Total Ocean Freight (INR)</span>
                <span className="font-bold text-lg">₹{result.ocean_freight_inr.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center pb-2 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-500">CHA Charges (Fixed + Var)</span>
                <span className="font-bold">₹{result.cha_charges.toLocaleString()}</span>
              </div>
              <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800">
                <div className="flex justify-between items-center">
                  <span className="text-blue-800 dark:text-blue-300 font-bold text-lg">Delivered PMT (INR)</span>
                  <span className="text-blue-800 dark:text-blue-300 font-bold text-2xl">
                    ₹{((result.total_international_cost) / result.breakdown.weight).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </ComponentCard>
        )}
      </div>
    </div>
  );
}
