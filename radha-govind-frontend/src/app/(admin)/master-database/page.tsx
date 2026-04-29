"use client";
import React, { useState } from "react";
import Link from "next/link";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";

export default function MasterDatabasePage() {
  const [file, setFile] = useState<File | null>(null);
  const [tableType, setTableType] = useState("freight"); // Default
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleDownload = async (table: string) => {
    setDownloading(table);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/download?table=${table}`);

      if (!res.ok) {
        const error = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(error.error || `HTTP ${res.status}: Download failed`);
      }

      const blob = await res.blob();
      const url = globalThis.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${table}_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      globalThis.URL.revokeObjectURL(url);
      link.remove();
    } catch (err) {
      console.error("Download error:", err);
      alert(`Download failed: ${err instanceof Error ? err.message : "Unknown error"}`);
    } finally {
      setDownloading(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return alert("Please select a file!");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("tableType", tableType);

    setUploading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/upload`, {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (res.ok) {
        alert(result.message);
        setFile(null);
      } else {
        alert("Error: " + (result.error || "Upload failed"));
      }
    } catch (err) {
      console.error(err);
      alert("Server Connection Error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Master Database Management</h2>

      {/* Download Section */}
      <ComponentCard title="Export Data (CSV)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
          {[
            { id: "freight", label: "📥 Freight List" },
            { id: "party", label: "📥 Main Party List" },
            { id: "plant", label: "📥 Plant List" },
            { id: "transport", label: "📥 Transport List" },
          ].map(({ id, label }) => (
            <Button
              key={id}
              onClick={() => handleDownload(id)}
              disabled={downloading === id}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              {downloading === id ? "Downloading..." : label}
            </Button>
          ))}
        </div>
        <div className="mt-4 p-3 bg-green-50 dark:bg-gray-900 text-green-800 dark:text-green-300 text-sm rounded border border-green-100 dark:border-gray-700">
          <strong>Info:</strong> Download data from any table as CSV file with today's date in filename.
        </div>
      </ComponentCard>

      {/* Upload Section */}
      <ComponentCard title="Bulk Data Import (Excel/CSV)">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 items-end">

          {/* 1. Select Table Type */}
          <div>
            <label htmlFor="tableType" className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Select Data Type</label>
            <select
              id="tableType"
              value={tableType}
              onChange={(e) => setTableType(e.target.value)}
              className="w-full rounded border border-gray-300 p-2 bg-white dark:bg-gray-800 dark:border-gray-700"
            >
              <option value="freight">Freight List (Rates History)</option>
              <option value="party">Main Party List (Customers)</option>
              <option value="plant">Plant List (Manufacturers)</option>
              <option value="transport">Transport List</option>
            </select>
          </div>

          {/* 2. File Input */}
          <div>
            <label htmlFor="fileUpload" className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Upload File (.xlsx, .csv)</label>
            <input
              id="fileUpload"
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={(e) => e.target.files && setFile(e.target.files[0])}
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-gray-700 dark:file:text-white"
            />
          </div>

          {/* 3. Button */}
          <div className="sm:mb-0.5">
            <Button onClick={handleUpload} disabled={uploading} className="w-full">
              {uploading ? "Uploading..." : "Start Upload"}
            </Button>
          </div>
        </div>

        <div className="mt-4 p-3 bg-blue-50 dark:bg-gray-900 text-blue-800 dark:text-blue-300 text-sm rounded border border-blue-100 dark:border-gray-700">
          <strong>Tip:</strong> Upload the correct CSV file matching the selected type (e.g., Select "Freight List" before uploading <code>freight.csv</code>).
        </div>
      </ComponentCard>

      {/* Products Management Section */}
      <ComponentCard title="Product Master Database">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Manage your product master data including product names, grades, status, attachments, and more.
          </p>
          <Link href="/master-database/products" className="inline-block">
            <Button className="bg-purple-600 hover:bg-purple-700 text-white">
              📦 Manage Products
            </Button>
          </Link>
        </div>
        <div className="mt-4 p-3 bg-purple-50 dark:bg-gray-900 text-purple-800 dark:text-purple-300 text-sm rounded border border-purple-100 dark:border-gray-700">
          <strong>Features:</strong> Create, edit, delete products • Upload attachments • Manage product status with date ranges • View product parameters
        </div>
      </ComponentCard>

      {/* Dropdown Options Manager */}
      <DropdownOptionsManager />

      {/* Bulk Product Price Upload */}
      <BulkPriceUpload />
    </div>
  );
}

// ===== DROPDOWN OPTIONS MANAGER =====
function DropdownOptionsManager() {
  const [options, setOptions] = React.useState<any[]>([]);
  const [grouped, setGrouped] = React.useState<Record<string, any[]>>({});
  const [selectedCategory, setSelectedCategory] = React.useState("");
  const [newLabel, setNewLabel] = React.useState("");
  const [newValue, setNewValue] = React.useState("");
  const [newCategory, setNewCategory] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const categories = ["party_type", "business_type", "designation", "product_category", "packing_type", "freight_type", "carrier_type", "payment_terms"];

  const fetchOptions = async (cat?: string) => {
    setLoading(true);
    try {
      const url = cat ? `${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/dropdown-options?category=${cat}` : `${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/dropdown-options`;
      const res = await fetch(url);
      const data = await res.json();
      setOptions(data.data || []);
      setGrouped(data.grouped || {});
    } catch { /* ignore */ }
    finally { setLoading(false); }
  };

  React.useEffect(() => { fetchOptions(selectedCategory || undefined); }, [selectedCategory]);

  const handleAdd = async () => {
    const cat = newCategory || selectedCategory;
    if (!cat || !newLabel || !newValue) return alert("Category, Label, and Value are required");
    try {
      await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/dropdown-options`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: cat, label: newLabel, value: newValue })
      });
      setNewLabel(""); setNewValue(""); setNewCategory("");
      fetchOptions(selectedCategory || undefined);
    } catch { alert("Failed to add option"); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Remove this option?")) return;
    await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/master-data/dropdown-options/${id}`, { method: "DELETE" });
    fetchOptions(selectedCategory || undefined);
  };

  const displayCategories = selectedCategory ? [selectedCategory] : Object.keys(grouped);

  return (
    <ComponentCard title="🔧 Dropdown Options Manager">
      <div className="space-y-4 p-4">
        {/* Filter + Add */}
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block mb-1 text-xs font-semibold text-gray-500 uppercase">Filter Category</label>
            <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm w-48">
              <option value="">All Categories</option>
              {categories.map(c => <option key={c} value={c}>{c.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</option>)}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-xs font-semibold text-gray-500 uppercase">Category</label>
            <select value={newCategory || selectedCategory} onChange={e => setNewCategory(e.target.value)} className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm w-44">
              {categories.map(c => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-xs font-semibold text-gray-500 uppercase">Label</label>
            <input type="text" value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="Display text" className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm w-40" />
          </div>
          <div>
            <label className="block mb-1 text-xs font-semibold text-gray-500 uppercase">Value</label>
            <input type="text" value={newValue} onChange={e => setNewValue(e.target.value)} placeholder="Stored value" className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm w-40" />
          </div>
          <Button size="sm" onClick={handleAdd}>+ Add</Button>
        </div>

        {/* Display grouped */}
        {loading ? <p className="text-sm text-gray-400">Loading...</p> : (
          <div className="space-y-4">
            {displayCategories.map(cat => (
              <div key={cat} className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
                <div className="bg-gray-50 dark:bg-gray-800 px-4 py-2.5 flex justify-between items-center">
                  <span className="text-sm font-bold text-gray-700 dark:text-gray-300">{cat.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</span>
                  <span className="text-[10px] bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">{(grouped[cat] || []).length}</span>
                </div>
                <div className="p-3 flex flex-wrap gap-2">
                  {(grouped[cat] || []).map((opt: any) => (
                    <span key={opt.id} className="inline-flex items-center gap-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm">
                      {opt.label}
                      <button onClick={() => handleDelete(opt.id)} className="text-red-400 hover:text-red-600 text-xs font-bold ml-1">✕</button>
                    </span>
                  ))}
                  {(grouped[cat] || []).length === 0 && <span className="text-xs text-gray-400 italic">No options</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ComponentCard>
  );
}

// ===== BULK PRICE UPLOAD =====
function BulkPriceUpload() {
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [result, setResult] = React.useState<any>(null);

  const handleUpload = async () => {
    if (!file) return alert("Select an Excel file first");
    setUploading(true); setResult(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/product-prices/upload-excel`, { method: "POST", body: fd });
      const data = await res.json();
      setResult(data);
      if (res.ok) setFile(null);
    } catch { alert("Upload failed"); }
    finally { setUploading(false); }
  };

  return (
    <ComponentCard title="💰 Bulk Product Price Upload">
      <div className="p-4 space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Upload an Excel file with columns: <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">product_name</code>, <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">unit_name</code>, <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">price</code>, <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">price_given_by</code> (optional), <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-xs">date</code> (optional)
        </p>
        <div className="flex gap-4 items-end">
          <div className="flex-1">
            <input type="file" accept=".xlsx,.xls,.csv" onChange={e => e.target.files && setFile(e.target.files[0])}
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-green-50 file:text-green-700 hover:file:bg-green-100 dark:file:bg-gray-700 dark:file:text-white" />
          </div>
          <Button onClick={handleUpload} disabled={uploading || !file} className="bg-green-600 hover:bg-green-700 text-white">
            {uploading ? "Uploading..." : "Upload Prices"}
          </Button>
        </div>

        {result && (
          <div className={`p-4 rounded-lg border ${result.success ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" : "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800"}`}>
            <p className="font-bold text-sm">{result.success ? `✅ ${result.inserted} prices uploaded successfully` : `❌ Error: ${result.error}`}</p>
            {result.failed && result.failed.length > 0 && (
              <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                <p className="text-xs font-bold text-red-600">Failed rows ({result.failed.length}):</p>
                {result.failed.slice(0, 10).map((f: any, i: number) => (
                  <div key={i} className="text-[10px] text-red-500">{JSON.stringify(f.row)} — {f.error}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ComponentCard>
  );
}