"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import { PlusIcon } from "@/icons";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { Modal } from "@/components/ui/modal";

type FreightRecord = {
  id?: number;
  fDate: string;
  fromParty: string;
  toParty: string;
  transportName: string;
  items: string;
  itemsQty: string;
  pmt: number;
  truck_number?: string;
  total_cost?: number;
};

export default function FreightManagementPage() {
  const [freightData, setFreightData] = useState<FreightRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const initialForm: FreightRecord = {
    fDate: "",
    fromParty: "",
    toParty: "",
    transportName: "",
    items: "",
    itemsQty: "",
    pmt: 0
  };
  const [formData, setFormData] = useState<FreightRecord>(initialForm);

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString("en-IN");
  };

  const fetchFreight = () => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight`)
      .then((res) => res.json())
      .then((data) => {
        setFreightData(data.data || []);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Fetch Error:", err);
        setIsLoading(false);
      });
  };

  useEffect(() => {
    fetchFreight();
  }, []);


  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        alert("Freight record added successfully!");
        setFormData(initialForm);
        setIsModalOpen(false);
        fetchFreight();
      } else {
        alert("Failed to add freight record");
      }
    } catch (err) {
      console.error(err);
      alert("Error adding freight record");
    } finally {
      setIsSubmitting(false);
    }
  };

  let tableContent;
  if (isLoading) {
    tableContent = (
      <tr>
        <td colSpan={7} className="text-center py-16">
          <div className="flex flex-col items-center justify-center">
            <Loader size="md" />
            <p className="mt-4 text-sm text-gray-500">Loading Freight...</p>
          </div>
        </td>
      </tr>
    );
  } else if (freightData.length === 0) {
    tableContent = (
      <tr>
        <td colSpan={8} className="text-center py-6 text-gray-500">No freight records yet</td>
      </tr>
    );
  } else {
    tableContent = freightData.map((f, idx) => (
      <tr key={f.id || idx} className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900">
        <td className="px-5 py-4 text-gray-700 dark:text-white">{formatDate(f.fDate)}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.fromParty}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.toParty}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.transportName}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.items}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.itemsQty}</td>
        <td className="px-5 py-4 text-gray-700 dark:text-white">{f.truck_number || "-"}</td>
        <td className="px-5 py-4 text-right">₹{f.pmt}</td>
        <td className="px-5 py-4 text-right text-blue-600 font-bold">₹{f.total_cost || (parseFloat(f.itemsQty) * f.pmt)}</td>
        <td className="px-5 py-4 text-center">
          <span className="text-xs text-gray-400">—</span>
        </td>
      </tr>
    ));
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="Freight Management" />
      <div className="space-y-6">
        {/* Navigation Buttons */}
        <div className="flex gap-3 flex-wrap">
          <Button
            size="sm"
            startIcon={<PlusIcon />}
            onClick={() => globalThis.location.href = '/admin/freight-management/add-freight'}
          >
            Add Freight
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => globalThis.location.href = '/admin/freight-management/view-freight'}
          >
            View All Freight
          </Button>
        </div>

        <ComponentCard title="Freight Records">
          <div className="mb-4 flex flex-wrap justify-end gap-3 items-center">
            <input
              id="freight-excel-upload"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!confirm('Upload Freight file? This will insert records.')) return;
                const fd = new FormData();
                fd.append('file', file);
                try {
                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/freight/upload-excel`, {
                    method: 'POST',
                    body: fd,
                  });
                  const data = await res.json();
                  if (res.ok) {
                    alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`);
                    fetchFreight();
                  } else {
                    alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                  }
                } catch (err) {
                  console.error(err);
                  alert('Error uploading file');
                } finally {
                  (document.getElementById('freight-excel-upload') as HTMLInputElement).value = '';
                }
              }}
              className="hidden"
            />
            <label htmlFor="freight-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all h-[40px]">
              Upload Excel
            </label>
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => setIsModalOpen(true)}>
              Add Freight Record
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1000px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">From Main Party</th>
                  <th className="px-5 py-4">To Main Party</th>
                  <th className="px-5 py-4">Transport</th>
                  <th className="px-5 py-4">Items</th>
                  <th className="px-5 py-4">Qty</th>
                  <th className="px-5 py-4">Truck No</th>
                  <th className="px-5 py-4 text-right">Rate PMT</th>
                  <th className="px-5 py-4 text-right">Total Cost</th>
                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {tableContent}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>

      {/* ADD MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} className="max-w-lg">
        <div className="p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">Add Freight (DB Fields)</h3>
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* 1. Date */}
            <div>
              <Label>Date (fDate)</Label>
              <Input type="date" name="fDate" value={formData.fDate} onChange={handleInputChange} />
            </div>

            {/* 2. Parties */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>From Main Party</Label>
                <Input type="text" name="fromParty" value={formData.fromParty} onChange={handleInputChange} placeholder="Ex: Chennai Hub" />
              </div>
              <div>
                <Label>To Main Party</Label>
                <Input type="text" name="toParty" value={formData.toParty} onChange={handleInputChange} placeholder="Ex: Madurai Branch" />
              </div>
            </div>

            {/* 3. Transport & Items */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Transport Name</Label>
                <Input type="text" name="transportName" value={formData.transportName} onChange={handleInputChange} placeholder="Ex: SRS Travels" />
              </div>
              <div>
                <Label>Items</Label>
                <Input type="text" name="items" value={formData.items} onChange={handleInputChange} placeholder="Ex: Electronics" />
              </div>
            </div>

            {/* 4. Qty & Payment */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Quantity (itemsQty)</Label>
                <Input type="text" name="itemsQty" value={formData.itemsQty} onChange={handleInputChange} placeholder="Ex: 50 Box" />
              </div>
              <div>
                <Label>Amount (pmt)</Label>
                <Input type="number" name="pmt" value={formData.pmt} onChange={handleInputChange} placeholder="0" />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Record"}</Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}