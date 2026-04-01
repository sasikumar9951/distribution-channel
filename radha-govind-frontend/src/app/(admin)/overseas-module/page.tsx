"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

type Unit = {
  id: number;
  name: string;
  is_overseas: boolean;
  foreign_port: string;
  ocean_freight: number;
  cha_charges: number;
};

export default function OverseasModulePage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<number | "">("");
  const [weight, setWeight] = useState<number>(25);
  const [exPrice, setExPrice] = useState<number>(0);
  const [containerType, setContainerType] = useState<"20_FCL" | "40_FCL">("20_FCL");
  
  const [calculationResult, setCalculationResult] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant?is_overseas=true`)
      .then(res => res.json())
      .then(data => setUnits(data.data || []))
      .catch(err => console.error(err));
  }, []);

  const handleCalculate = async () => {
    if (!selectedUnitId) return alert("Select an Origin Unit");
    setIsLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/international-logistics/calculate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: selectedUnitId,
          weight: weight,
          containerType: containerType,
          exPrice: exPrice
        })
      });
      const data = await res.json();
      setCalculationResult(data.data);
    } catch (err) {
      console.error(err);
      alert("Calculation failed");
    } finally {
      setIsLoading(false);
    }
  };

  const selectedUnit = units.find(u => u.id === selectedUnitId);

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Overseas Logistics Module" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Section */}
        <div className="lg:col-span-1 space-y-6">
          <ComponentCard title="Shipment Parameters">
            <div className="space-y-4 p-4">
              <div>
                <Label>Origin Unit (Overseas)</Label>
                <select 
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 dark:bg-gray-800"
                  value={selectedUnitId}
                  onChange={e => setSelectedUnitId(Number(e.target.value))}
                >
                  <option value="">-- Select Origin --</option>
                  {units.map(u => <option key={u.id} value={u.id}>{u.name} ({u.foreign_port})</option>)}
                </select>
              </div>

              <div>
                <Label>Container Type</Label>
                <select 
                  className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 dark:bg-gray-800"
                  value={containerType}
                  onChange={e => setContainerType(e.target.value as any)}
                >
                  <option value="20_FCL">20 FCL (25 MT Cap)</option>
                  <option value="40_FCL">40 FCL (28 MT Cap)</option>
                </select>
              </div>

              <div>
                <Label>Weight (Metric Tons)</Label>
                <Input type="number" value={String(weight)} onChange={e => setWeight(Number(e.target.value))} />
              </div>

              <div>
                <Label>Ex-Price at Origin (USD or Local)</Label>
                <Input type="number" value={String(exPrice)} onChange={e => setExPrice(Number(e.target.value))} />
              </div>

              <Button size="md" className="w-full mt-4" onClick={handleCalculate} disabled={isLoading}>
                {isLoading ? "Calculating..." : "Calculate Delivered Cost"}
              </Button>
            </div>
          </ComponentCard>
        </div>

        {/* Result Section */}
        <div className="lg:col-span-2 space-y-6">
          <ComponentCard title="Cost Breakdown (INR)">
            {!calculationResult ? (
              <div className="p-20 text-center text-gray-400 italic">
                Enter parameters and click calculate to see the breakdown.
              </div>
            ) : (
              <div className="p-6 space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/50">
                        <p className="text-xs font-semibold text-blue-600 uppercase mb-1">Exchange Rate</p>
                        <p className="text-2xl font-bold">₹{calculationResult.exchangeRate.toFixed(2)}</p>
                    </div>
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-100 dark:border-green-800/50">
                        <p className="text-xs font-semibold text-green-600 uppercase mb-1">Delivered Price (PMT)</p>
                        <p className="text-2xl font-bold">₹{calculationResult.deliveredPricePMT.toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-xl border border-purple-100 dark:border-purple-800/50">
                        <p className="text-xs font-semibold text-purple-600 uppercase mb-1">Total CHA Cost</p>
                        <p className="text-2xl font-bold">₹{calculationResult.totalCHACost.toLocaleString()}</p>
                    </div>
                    <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-xl border border-orange-100 dark:border-orange-800/50">
                        <p className="text-xs font-semibold text-orange-600 uppercase mb-1">Total Weight</p>
                        <p className="text-2xl font-bold">{calculationResult.weight} MT</p>
                    </div>
                </div>

                <div className="space-y-4">
                    <h4 className="font-bold text-gray-800 dark:text-white border-b pb-2">Detailed Components</h4>
                    <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Ex-Price (INR Equivalent):</span>
                            <span className="font-medium">₹{calculationResult.exPriceINR.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Ocean Freight (INR Equivalent):</span>
                            <span className="font-medium">₹{calculationResult.oceanFreightINR.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">CHA (Fixed Portion):</span>
                            <span className="font-medium">₹{calculationResult.chaFixedINR.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-gray-500">CHA (Variable Portion):</span>
                            <span className="font-medium">₹{calculationResult.chaVariableINR.toLocaleString()}</span>
                        </div>
                        <div className="pt-4 border-t flex justify-between items-center">
                            <span className="text-lg font-bold">Total CIF / Delivered Cost:</span>
                            <span className="text-2xl font-extrabold text-blue-600">₹{calculationResult.totalCostINR.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
              </div>
            )}
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}
