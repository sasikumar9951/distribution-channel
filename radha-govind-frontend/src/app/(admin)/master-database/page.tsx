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
      document.body.removeChild(link);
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
          <Button 
            onClick={() => handleDownload("freight")} 
            disabled={downloading === "freight"}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {downloading === "freight" ? "Downloading..." : "📥 Freight List"}
          </Button>
          <Button 
            onClick={() => handleDownload("party")} 
            disabled={downloading === "party"}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {downloading === "party" ? "Downloading..." : "📥 Party List"}
          </Button>
          <Button 
            onClick={() => handleDownload("plant")} 
            disabled={downloading === "plant"}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {downloading === "plant" ? "Downloading..." : "📥 Plant List"}
          </Button>
          <Button 
            onClick={() => handleDownload("transport")} 
            disabled={downloading === "transport"}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {downloading === "transport" ? "Downloading..." : "📥 Transport List"}
          </Button>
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
            <label className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Select Data Type</label>
            <select
              value={tableType}
              onChange={(e) => setTableType(e.target.value)}
              className="w-full rounded border border-gray-300 p-2 bg-white dark:bg-gray-800 dark:border-gray-700"
            >
              <option value="freight">Freight List (Rates History)</option>
              <option value="party">Party List (Customers)</option>
              <option value="plant">Plant List (Manufacturers)</option>
              <option value="transport">Transport List</option>
            </select>
          </div>

          {/* 2. File Input */}
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Upload File (.xlsx, .csv)</label>
            <input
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
    </div>
  );
}