"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import ListSearch from "@/components/common/ListSearch";
import Input from "@/components/form/input/InputField";
import { PencilIcon, CheckLineIcon, CloseLineIcon, TrashBinIcon } from "@/icons";

type Transport = {
  id?: number;
  tname: string;
  tnickname?: string | null;
  city?: string | null;
  state?: string | null;
  hname?: string | null;
  mobile?: string | null;
  lorrytype?: string | null;
  loadings?: string | null;
  destinations?: string | null;
  email?: string | null;
};

export default function ViewTransportPage() {
  const [transports, setTransports] = useState<Transport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Transport | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchTransports();
  }, []);

  const fetchTransports = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/transport`
      );
      const data = await res.json();
      setTransports(data.data || []);
    } catch (err) {
      console.error("Error loading transports:", err);
      alert("Failed to load transports");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (transport: Transport) => {
    setEditingId(transport.id || null);
    setEditData(transport);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (editData) {
      setEditData({ ...editData, [e.target.name]: e.target.value });
    }
  };

  const handleSaveEdit = async () => {
    if (!editData || !editingId) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/transport/${editingId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editData),
        }
      );

      if (res.ok) {
        alert("Transport updated successfully!");
        setEditingId(null);
        setEditData(null);
        fetchTransports();
      } else {
        const errorText = await res.text();
        console.error("Update failed:", errorText);
        alert("Failed to update transport");
      }
    } catch (err) {
      console.error("Error updating transport:", err);
      alert("Error updating transport");
    }
  };

  const handleDelete = async (id: number | undefined) => {
    if (!id || !confirm("Are you sure you want to delete this transport?"))
      return;

    try {
      // Deleting transport
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/transport/${id}`,
        { method: "DELETE" }
      );

      if (res.ok) {
        alert("Transport deleted successfully!");
        fetchTransports();
      } else {
        const errorText = await res.text();
        console.error("Delete failed:", errorText);
        alert("Failed to delete transport");
      }
    } catch (err) {
      console.error("Error deleting transport:", err);
      alert("Error deleting transport");
    }
  };

  const filteredTransports = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transports;
    return transports.filter((t) =>
      [t.tname, t.tnickname, t.city, t.state, t.hname]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [transports, searchQuery]);

  if (isLoading) {
    return (
      <div>
        <PageBreadcrumb pageTitle="View Transport" />
        <div className="flex flex-col items-center justify-center py-20 text-gray-700 dark:text-gray-300">
          <Loader size="md" />
          <p className="mt-4 text-sm">Loading Transport List...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="View Transport" />
      <div className="space-y-6">
        <ComponentCard title="Transport List">
          <div className="mb-4 flex flex-wrap justify-between items-center gap-3">
            <div className="flex-1 min-w-[300px]">
              <ListSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search transports by name, city, or handler" />
            </div>
            <div className="flex gap-2">
              <input
                id="transport-excel-upload"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (!confirm('Upload Transporters file? This will insert records.')) return;
                  const fd = new FormData();
                  fd.append('file', file);
                  try {
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/transport/upload-excel`, {
                      method: 'POST',
                      body: fd,
                    });
                    const data = await res.json();
                    if (res.ok) {
                      alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`);
                      fetchTransports();
                    } else {
                      alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                    }
                  } catch (err) {
                    console.error(err);
                    alert('Error uploading file');
                  } finally {
                    (document.getElementById('transport-excel-upload') as HTMLInputElement).value = '';
                  }
                }}
                className="hidden"
              />
              <label htmlFor="transport-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all h-[40px]">
                Upload Excel
              </label>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1200px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4">Name</th>
                  <th className="px-5 py-4">Nickname</th>
                  <th className="px-5 py-4">City</th>
                  <th className="px-5 py-4">State</th>
                  <th className="px-5 py-4">Handler Name</th>
                  <th className="px-5 py-4">Mobile</th>
                  <th className="px-5 py-4">Email</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransports.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-700 dark:text-gray-300">
                      No transports match your search
                    </td>
                  </tr>
                ) : (
                  filteredTransports.map((transport) => (
                    <tr
                      key={transport.id}
                      className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                    >
                      {editingId === transport.id ? (
                        <>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="tname"
                              value={editData?.tname || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="tnickname"
                              value={editData?.tnickname || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="city"
                              value={editData?.city || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="state"
                              value={editData?.state || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="hname"
                              value={editData?.hname || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="mobile"
                              value={editData?.mobile || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="email"
                              value={editData?.email || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4 flex gap-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                              title="Save"
                            >
                              <CheckLineIcon className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditData(null);
                              }}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-gray-600 hover:bg-gray-50 dark:hover:bg-gray-900/20 transition-colors"
                              title="Cancel"
                            >
                              <CloseLineIcon className="w-5 h-5" />
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white">
                            {transport.tname || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.tnickname || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.city || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.state || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.hname || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.mobile || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {transport.email || "-"}
                          </td>
                          <td className="px-5 py-4 flex gap-2 whitespace-nowrap items-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleEdit(transport);
                              }}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                              title="Edit"
                            >
                              <PencilIcon className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (transport.id) {
                                  handleDelete(transport.id);
                                }
                              }}
                              disabled={!transport.id}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={transport.id ? "Delete" : "ID not available"}
                            >
                              <TrashBinIcon className="w-5 h-5" />
                            </button>
                          </td>
                        </>
                      )}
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
