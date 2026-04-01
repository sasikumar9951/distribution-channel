"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import { TrashBinIcon, PencilIcon, CheckLineIcon, CloseLineIcon } from "@/icons";
import ListSearch from "@/components/common/ListSearch";

// Data kaga oru puthu type create pannurom
type Plant = {
  id?: number;
  name: string;
  party: string;
  gstNo: string;
  location: string;
  address: string;
  "Handler Name": string;
  "Handler Mobile": string;
  "Handler E-Mail": string;
};

export default function LocationManagementPage() {
  const [plantData, setPlantData] = useState<Plant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Plant | null>(null);
  const rowsPerPage = 100;

  useEffect(() => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant?page=${currentPage}`)
      .then(response => response.json())
      .then(data => {
        if (data.data) {
          console.log("Plant API response - First row:", data.data[0]);
          setPlantData(data.data);
          setTotalCount(data.totalCount);
        } else {
          console.error("API Error:", data.message || "Unknown error");
          setPlantData([]);
        }
        setIsLoading(false);
      })
      .catch(error => {
        console.error("Fetch Error:", error);
        setIsLoading(false);
        setPlantData([]);
      });
  }, [currentPage]);

  const totalPages = Math.ceil(totalCount / rowsPerPage);

  const filteredPlants = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return plantData;
    return plantData.filter((p) =>
      [p.name, p.party, p.location, p.address]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [plantData, searchQuery]);

  const handleEdit = (plant: Plant) => {
    console.log("Editing plant:", plant);
    setEditingId(plant.id || null);
    setEditData({ ...plant });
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
        `${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${editingId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editData),
        }
      );

      if (res.ok) {
        alert("Plant updated successfully!");
        setEditingId(null);
        setEditData(null);
        setCurrentPage(1);
      } else {
        const errorText = await res.text();
        console.error("Update error:", errorText);
        alert("Failed to update plant");
      }
    } catch (err) {
      console.error(err);
      alert("Error updating plant");
    }
  };

  const handleDelete = async (plantId: number | undefined) => {
    if (!plantId || !confirm("Delete this plant?")) return;

    try {
      const deleteUrl = `${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${plantId}`;
      console.log("Deleting plant with ID:", plantId, "URL:", deleteUrl);
      const res = await fetch(deleteUrl, { method: "DELETE" });
      console.log("Delete response status:", res.status, res.statusText);

      if (res.ok) {
        alert("Plant deleted successfully!");
        setCurrentPage(1);
      } else {
        let errorMessage = "Unknown error";
        try {
          const errData = await res.json();
          errorMessage = errData.message || errData.error || JSON.stringify(errData);
        } catch (e) {
          console.warn("Parse error:", e);
          errorMessage = `Server error: ${res.status} ${res.statusText}`;
        }
        console.error("Delete failed:", errorMessage);
        alert(`Delete failed: ${errorMessage}`);
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert(`Delete failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Location (Plant List)" />
      <div className="space-y-6">
        <ComponentCard title="All Plants">
          <div className="mb-4">
            <div className="flex-1">
              <ListSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search plants by name, party, or location" />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1400px] table-auto">
              {/* Table Header */}
              <thead className="border-b border-gray-200 dark:border-gray-800">
                <tr className="bg-gray-50 text-left text-sm font-medium text-gray-700 dark:bg-gray-900 dark:text-white/90">
                  <th className="px-5 py-4">Plant Name</th>
                  <th className="px-5 py-4">Main Party</th>
                  <th className="px-5 py-4">Unit</th>
                  <th className="px-5 py-4">Unit Address</th>
                  <th className="px-5 py-4">Handler</th>
                  <th className="px-5 py-4">Mobile</th>
                  <th className="px-5 py-4">Email</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              {/* Table Body */}
              <tbody>
                {isLoading && (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-700 dark:text-gray-300">Loading data...</td>
                  </tr>
                )}
                {!isLoading && filteredPlants.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-10 text-gray-700 dark:text-gray-300">No plants found</td>
                  </tr>
                )}
                {!isLoading && filteredPlants.length > 0 && (
                  filteredPlants.map((plant) => (
                    <tr
                      key={plant.id}
                      className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/50"
                    >
                      {editingId === plant.id ? (
                        <>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="name"
                              value={editData?.name || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="party"
                              value={editData?.party || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="location"
                              value={editData?.location || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="address"
                              value={editData?.address || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="Handler Name"
                              value={editData?.["Handler Name"] || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="Handler Mobile"
                              value={editData?.["Handler Mobile"] || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="Handler E-Mail"
                              value={editData?.["Handler E-Mail"] || ""}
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
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant.name || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant.party || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant.location || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant.address || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant["Handler Name"] || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant["Handler Mobile"] || "-"}</td>
                          <td className="px-5 py-4 text-sm text-gray-700 dark:text-gray-200">{plant["Handler E-Mail"] || "-"}</td>
                          <td className="px-5 py-4 flex gap-2 whitespace-nowrap items-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleEdit(plant);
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
                                if (plant.id) {
                                  handleDelete(plant.id);
                                }
                              }}
                              disabled={!plant.id}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={plant.id ? "Delete" : "ID not available"}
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

          {/* --- Pagination --- */}
          <div className="flex items-center justify-between mt-4">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Page {currentPage} of {totalPages}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={handlePreviousPage} disabled={currentPage === 1}>
                Previous
              </Button>
              <Button size="sm" variant="outline" onClick={handleNextPage} disabled={currentPage === totalPages}>
                Next
              </Button>
            </div>
          </div>

        </ComponentCard>
      </div>
    </div>
  );
}