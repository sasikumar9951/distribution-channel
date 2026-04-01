"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { PlusIcon, TrashBinIcon } from "@/icons";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

type Plant = {
  id?: number;
  name: string;
  party: string;
  unit_name: string;
  address: string;
  unit_code?: string;
  designation?: string;
  is_overseas?: boolean;
  handlers?: any[];
};

export default function LocationManagementPage() {
  const [locations, setLocations] = useState<Plant[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch Data
  const fetchLocations = () => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`)
      .then((res) => res.json())
      .then((data) => {
        setLocations(data.data || []);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Fetch Error:", err);
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  return (
    <div>
      <PageBreadcrumb pageTitle="Unit Management" />
      <div className="space-y-6">
        {/* Navigation Buttons */}
        <div className="flex gap-3 flex-wrap">
          <Button
            size="sm"
            startIcon={<PlusIcon />}
            onClick={() => globalThis.location.href = '/admin/unit-management/add-unit'}
          >
            Add Unit
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => globalThis.location.href = '/admin/unit-management/view-unit'}
          >
            View All Units
          </Button>
        </div>

        <ComponentCard title="Units List">
          <div className="mb-4 flex flex-wrap justify-end gap-3 items-center">
            <input
              id="unit-excel-upload"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!confirm('Upload Unit/Plant file? This will insert records.')) return;
                const fd = new FormData();
                fd.append('file', file);
                try {
                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/upload-excel`, {
                    method: 'POST',
                    body: fd,
                  });
                  const data = await res.json();
                  if (res.ok) {
                    alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`);
                    fetchLocations();
                  } else {
                    alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                  }
                } catch (err) {
                  console.error(err);
                  alert('Error uploading file');
                } finally {
                  (document.getElementById('unit-excel-upload') as HTMLInputElement).value = '';
                }
              }}
              className="hidden"
            />
            <label htmlFor="unit-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all h-[40px]">
              Upload Excel
            </label>
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => window.location.href = '/admin/unit-management/add-unit'}>
              Add New Unit
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1000px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4">Unit Code</th>
                  <th className="px-5 py-4">Nick Name</th>
                  <th className="px-5 py-4">Main Party</th>
                  <th className="px-5 py-4">City / Unit</th>
                  <th className="px-5 py-4">Designation</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={6} className="text-center py-10">Loading...</td></tr>
                ) : (
                  locations.map((loc, idx) => (
                    <tr key={loc.id || idx} className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="px-5 py-4 text-sm font-medium text-blue-600 dark:text-blue-400">{loc.unit_code || "-"}</td>
                      <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white">{loc.name}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.party || "Loading..."}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.unit_name}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.designation || "-"}</td>
                      <td className="px-5 py-4 text-sm">
                         <span className={`px-2 py-1 rounded-full text-xs ${loc.is_overseas ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                            {loc.is_overseas ? 'Overseas' : 'Domestic'}
                         </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        {loc.id ? (
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this location?')) return;
                              try {
                                const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${loc.id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  fetchLocations();
                                } else {
                                  alert('Delete failed');
                                }
                              } catch (err) { console.error(err); alert('Delete failed'); }
                            }}
                            className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50 ml-3"
                            title="Delete"
                          >
                            <TrashBinIcon className="w-4 h-4" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}