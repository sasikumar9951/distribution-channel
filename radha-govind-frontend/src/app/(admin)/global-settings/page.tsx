"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

type LogisticsSettings = {
  usd_to_inr: number;
  default_cha_fixed: number;
  default_cha_variable: number;
  item_names: string[];
  business_types: string[];
  msme_status: string[];
  brokers: string[];
  designations: string[];
};

export default function GlobalSettingsPage() {
  const [settings, setSettings] = useState<LogisticsSettings>({
    usd_to_inr: 83.5,
    default_cha_fixed: 5000,
    default_cha_variable: 2.5,
    item_names: ["Soybean DOC", "Rice Bran", "DDGS"],
    business_types: ["Manufacturer", "Trader", "Distillery"],
    msme_status: ["Registered", "Not Registered"],
    brokers: ["Direct", "Local Broker"],
    designations: ["Owner", "Manager", "Sales Executive"]
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/settings/logistics`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
            setSettings(prev => ({ ...prev, ...data.value }));
        }
        setIsLoading(false);
      })
      .catch(err => {
        console.error("Fetch Settings Error:", err);
        setIsLoading(false);
      });
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/settings/logistics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: settings })
      });
      if (res.ok) {
        alert("Settings saved successfully!");
      } else {
        alert("Failed to save settings");
      }
    } catch (err) {
      console.error(err);
      alert("Error connecting to server");
    } finally {
      setIsSaving(false);
    }
  };

  const updateList = (field: keyof LogisticsSettings, value: string, index: number, action: 'edit' | 'add' | 'remove') => {
    const list = [...(settings[field] as string[])];
    if (action === 'edit') list[index] = value;
    else if (action === 'add') list.push("");
    else if (action === 'remove') list.splice(index, 1);
    setSettings({ ...settings, [field]: list });
  };

  if (isLoading) return <div className="p-10 text-center">Loading Settings...</div>;

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Global Master Settings" />
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* International & Logistics */}
        <ComponentCard title="Logistics & Currency Constants">
          <div className="space-y-4 p-4">
            <div>
              <Label>USD to INR Exchange Rate</Label>
              <Input type="number" step={0.01} value={String(settings.usd_to_inr)} onChange={e => setSettings({ ...settings, usd_to_inr: Number(e.target.value) })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Default CHA (Fixed/Cont.)</Label>
                <Input type="number" value={String(settings.default_cha_fixed)} onChange={e => setSettings({ ...settings, default_cha_fixed: Number(e.target.value) })} />
              </div>
              <div>
                <Label>Default CHA (Variable/MT)</Label>
                <Input type="number" value={String(settings.default_cha_variable)} onChange={e => setSettings({ ...settings, default_cha_variable: Number(e.target.value) })} />
              </div>
            </div>
          </div>
        </ComponentCard>

        {/* Master Lists Management */}
        <ComponentCard title="Dropdown Data Management">
          <div className="space-y-6 p-4">
            {(['item_names', 'business_types', 'msme_status', 'brokers', 'designations'] as const).map(field => (
              <div key={field} className="border-b dark:border-gray-800 pb-4 last:border-0">
                <div className="flex justify-between items-center mb-2">
                  <Label className="capitalize">{field.replace('_', ' ')}</Label>
                  <Button size="sm" variant="outline" onClick={() => updateList(field, "", 0, 'add')}>+ Add</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(settings[field] as string[]).map((val, idx) => (
                    <div key={idx} className="flex items-center gap-1 bg-gray-50 dark:bg-gray-800 p-1 pl-2 rounded border border-gray-200 dark:border-gray-700">
                      <input 
                        className="bg-transparent text-sm border-none focus:ring-0 w-24" 
                        value={val} 
                        onChange={e => updateList(field, e.target.value, idx, 'edit')}
                      />
                      <button className="text-red-500 hover:text-red-700 p-1" onClick={() => updateList(field, "", idx, 'remove')}>×</button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ComponentCard>
      </div>

      <div className="flex justify-end pt-4">
        <Button size="md" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save All Master Settings"}
        </Button>
      </div>
    </div>
  );
}
