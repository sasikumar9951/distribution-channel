"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";

import ListSearch from "@/components/common/ListSearch";
import Input from "@/components/form/input/InputField";
import { TrashBinIcon, PencilIcon, CheckLineIcon, CloseLineIcon } from "@/icons";

type Freight = {
  id?: number;
  fDate: string;
  fromParty: string;
  toParty: string;
  transportName: string;
  items: string;
  itemsQty: string;
  pmt: string;
  distance?: string | number;
};

export default function ViewFreightPage() {
  const [freight, setFreight] = useState<Freight[]>([]);
  const [query, setQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Freight | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const itemsPerPage = 20;

  useEffect(() => {
    fetchFreight();
  }, [currentPage, query]);

  const fetchFreight = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight?page=${currentPage}&limit=${itemsPerPage}&search=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      setFreight(data.data || []);
      setTotalRecords(data.total || 0);
    } catch (err) {
      console.error(err);
      alert("Failed to load freight data");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (f: Freight) => {
    console.log("Editing freight:", f);
    setEditingId(f.id || null);
    setEditData({ ...f });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (editData) {
      setEditData({
        ...editData,
        [e.target.name]: e.target.value,
      });
    }
  };

  const handleSaveEdit = async () => {
    if (!editData || !editingId) return;

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight/${editingId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editData),
        }
      );

      if (res.ok) {
        alert("Freight updated successfully!");
        setEditingId(null);
        setEditData(null);
        fetchFreight();
      } else {
        const errorText = await res.text();
        console.error("Update error:", errorText);
        alert("Failed to update freight");
      }
    } catch (err) {
      console.error(err);
      alert("Error updating freight");
    }
  };

  const handleDelete = async (id: number | undefined) => {
    if (!id || !confirm("Are you sure you want to delete this freight?"))
      return;

    try {
      const deleteUrl = `${process.env.NEXT_PUBLIC_API_BASE}/api/freight/${id}`;
      console.log("Deleting freight with ID:", id, "URL:", deleteUrl);
      const res = await fetch(deleteUrl, { method: "DELETE" });
      console.log("Delete response status:", res.status, res.statusText);

      if (res.ok) {
        alert("Freight deleted successfully!");
        fetchFreight();
      } else {
        let errorMessage = "Unknown error";
        try {
          const errData = await res.json();
          errorMessage = errData.message || errData.error || JSON.stringify(errData);
        } catch (e) {
          console.warn("Failed to parse error response:", e);
          errorMessage = `Server error: ${res.status} ${res.statusText}`;
        }
        console.error("Delete failed:", errorMessage);
        alert(`Failed to delete freight: ${errorMessage}`);
      }
    } catch (err) {
      console.error("Error deleting freight:", err);
      alert(`Error deleting freight: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  if (isLoading) {
    return (
      <div>
        <PageBreadcrumb pageTitle="View Freight" />
        <div className="flex flex-col items-center justify-center py-20 text-gray-700 dark:text-gray-300">
          <Loader size="md" />
          <p className="mt-4 text-sm">Loading Freight List...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="View Freight" />
      <div className="space-y-6">
        <div>
          <ListSearch value={query} onChange={setQuery} placeholder="Search freight (party, transport, items)" />
        </div>

        <ComponentCard title="Freight List">
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1400px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">From Main Party</th>
                  <th className="px-5 py-4">To Main Party</th>
                  <th className="px-5 py-4">Transport</th>
                  <th className="px-5 py-4">Items</th>
                  <th className="px-5 py-4">Quantity</th>
                  <th className="px-5 py-4">Distance (Km)</th>
                  <th className="px-5 py-4">Pmt</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {freight.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-10 text-gray-700 dark:text-gray-300">
                      No freight records found
                    </td>
                  </tr>
                ) : (
                  freight.map((f) => (
                      <tr
                        key={f.id}
                        className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                      >
                        {editingId === f.id ? (
                          <>
                            <td className="px-5 py-4">
                              <Input
                                type="date"
                                name="fDate"
                                value={editData?.fDate?.split('T')[0] || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="fromParty"
                                value={editData?.fromParty || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="toParty"
                                value={editData?.toParty || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="transportName"
                                value={editData?.transportName || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="items"
                                value={editData?.items || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="itemsQty"
                                value={editData?.itemsQty || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="number"
                                name="distance"
                                value={editData?.distance || ""}
                                onChange={handleInputChange}
                              />
                            </td>
                            <td className="px-5 py-4">
                              <Input
                                type="text"
                                name="pmt"
                                value={editData?.pmt || ""}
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
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {new Date(f.fDate).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white">
                              {f.fromParty || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.toParty || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.transportName || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.items || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.itemsQty || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.distance || "-"}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                              {f.pmt || "-"}
                            </td>
                            <td className="px-5 py-4 flex gap-2 whitespace-nowrap items-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleEdit(f);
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
                                  if (f.id) {
                                    handleDelete(f.id);
                                  }
                                }}
                                disabled={!f.id}
                                className="inline-flex items-center justify-center px-3 py-2 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title={f.id ? "Delete" : "ID not available"}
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

        {totalRecords > itemsPerPage && (
          <div className="flex items-center justify-between bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-800 shadow-sm mt-4">
            <div className="text-sm text-gray-500">
              Showing <span className="font-semibold text-gray-900 dark:text-white">{(currentPage - 1) * itemsPerPage + 1}</span> to <span className="font-semibold text-gray-900 dark:text-white">{Math.min(currentPage * itemsPerPage, totalRecords)}</span> of <span className="font-semibold text-gray-900 dark:text-white">{totalRecords}</span> records
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(Math.ceil(totalRecords / itemsPerPage), prev + 1))}
                disabled={currentPage >= Math.ceil(totalRecords / itemsPerPage)}
                className="px-4 py-2 border rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
