"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { TrashBinIcon, PencilIcon, CopyIcon, ExternalLinkIcon } from "@/icons";
import ListSearch from "@/components/common/ListSearch";
import { useRouter } from "next/navigation";

// Excel-style Plant Type reflecting the joined backend data
type Plant = {
  id: number;
  name: string;
  party_name: string;
  location: string;
  unit_name: string;
  address: string;
  state: string;
  broker_name: string;
  unit_group: string;
  unit_code: string;
  product_name: string;
  gstno: string;
  google_link: string;
  legacy_handler_name?: string;
  legacy_handler_mobile?: string;
  legacy_handler_designation?: string;
  handlers: Array<{
    handler_name: string;
    mobile: string;
    designation: string;
    email: string;
  }>;
};

export default function UnifiedUnitManagementPage() {
  const router = useRouter();
  const [plantData, setPlantData] = useState<Plant[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const rowsPerPage = 50; // Increased for Excel-like view

  useEffect(() => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant?page=${currentPage}`)
      .then(response => response.json())
      .then(data => {
        if (data.data) {
          setPlantData(data.data);
          setTotalCount(data.totalCount || data.data.length);
        } else {
          setPlantData([]);
        }
        setIsLoading(false);
      })
      .catch(error => {
        console.error("Fetch Error:", error);
        setIsLoading(false);
      });
  }, [currentPage]);

  const totalPages = Math.ceil(totalCount / rowsPerPage) || 1;

  const filteredPlants = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return plantData;
    return plantData.filter((p) =>
      [p.name, p.party_name, p.location, p.unit_code, p.broker_name, p.unit_group]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [plantData, searchQuery]);

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this unit?")) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${id}`, { method: "DELETE" });
      if (res.ok) {
        alert("Deleted successfully");
        setPlantData(prev => prev.filter(p => p.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-full overflow-hidden">
      <PageBreadcrumb pageTitle="Unified Unit & Party Management" />
      
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-96">
                <ListSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search by name, party, group, or city..." />
            </div>
            <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => router.push('/unit-management/add-unit')}>+ Add New Unit</Button>
                <Button size="sm" onClick={() => window.print()} variant="outline">Export PDF</Button>
            </div>
        </div>

        <ComponentCard title="Unit Data Master (High Density View)">
          <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
            <table className="w-full table-auto border-collapse text-[11px]">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 font-bold uppercase tracking-tight">
                  <th className="px-3 py-3 text-left sticky left-0 bg-gray-100 dark:bg-gray-900 z-10 border-r border-gray-200 dark:border-gray-800">Main Party</th>
                  <th className="px-3 py-3 text-left">State</th>
                  <th className="px-3 py-3 text-left">Unit Nick Name</th>
                  <th className="px-3 py-3 text-left">Unit Location</th>
                  <th className="px-3 py-3 text-left">Broker Name</th>
                  <th className="px-3 py-3 text-left">Group</th>
                  <th className="px-3 py-3 text-left">Handler Details</th>
                  <th className="px-3 py-3 text-left">Main Items</th>
                  <th className="px-3 py-3 text-center">Unit Code</th>
                  <th className="px-3 py-3 text-center sticky right-0 bg-gray-100 dark:bg-gray-900 z-10 border-l border-gray-200 dark:border-gray-800">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {isLoading ? (
                  <tr><td colSpan={10} className="py-20 text-center text-gray-400 italic">Synchronizing with central database...</td></tr>
                ) : filteredPlants.length === 0 ? (
                  <tr><td colSpan={10} className="py-20 text-center text-gray-400">No records found Matching your criteria.</td></tr>
                ) : (
                  filteredPlants.map((p) => (
                    <tr key={p.id} className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors group">
                      <td className="px-3 py-2 font-bold text-gray-900 dark:text-white sticky left-0 bg-white dark:bg-gray-950 group-hover:bg-blue-50/50 dark:group-hover:bg-blue-900/10 border-r border-gray-100 dark:border-gray-800">
                        {p.party_name || "N/A"}
                      </td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-[10px] font-medium uppercase tracking-tighter">
                            {p.state || "N/A"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{p.name}</td>
                      <td className="px-3 py-2 text-gray-600 dark:text-gray-400 italic">
                        <div className="flex items-center gap-1">
                            {p.location}
                            {p.google_link && <a href={p.google_link} target="_blank" className="text-blue-500 hover:text-blue-700"><ExternalLinkIcon size={12} /></a>}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-orange-600 dark:text-orange-400 font-medium">{p.broker_name || "-"}</td>
                      <td className="px-3 py-2 text-gray-500 dark:text-gray-500 font-mono">{p.unit_group || "-"}</td>
                      <td className="px-3 py-2 min-w-[150px]">
                        {(p.handlers && p.handlers.length > 0) ? (
                            <div className="flex flex-col">
                                <span className="font-bold text-gray-800 dark:text-gray-200">{p.handlers[0].handler_name}</span>
                                <span className="text-[10px] text-gray-500">{p.handlers[0].mobile}</span>
                            </div>
                        ) : (p.legacy_handler_name && p.legacy_handler_name !== 'NAME') ? (
                            <div className="flex flex-col">
                                <span className="font-bold text-gray-800 dark:text-gray-200">{p.legacy_handler_name}</span>
                                <span className="text-[10px] text-gray-500">{p.legacy_handler_mobile}</span>
                            </div>
                        ) : "-"}
                      </td>
                      <td className="px-3 py-2">
                         <span className="text-blue-600 dark:text-blue-400">{p.product_name || "All Products"}</span>
                      </td>
                      <td className="px-3 py-2 text-center text-gray-400 font-mono tracking-widest uppercase">
                        {p.unit_code || "-"}
                      </td>
                      <td className="px-3 py-2 text-center sticky right-0 bg-white dark:bg-gray-950 group-hover:bg-blue-50/50 dark:group-hover:bg-blue-900/10 border-l border-gray-100 dark:border-gray-800">
                        <div className="flex items-center justify-center gap-1">
                            <button onClick={() => router.push(`/unit-management/add-unit?id=${p.id}`)} className="p-1.5 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded transition-all"><PencilIcon size={14} /></button>
                            <button onClick={() => handleDelete(p.id)} className="p-1.5 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-all"><TrashBinIcon size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-4">
            <div>Displaying {(currentPage - 1) * rowsPerPage + 1} to {Math.min(currentPage * rowsPerPage, totalCount)} of {totalCount} records</div>
            <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Previous</Button>
                {[...Array(totalPages)].map((_, i) => (
                    <button key={i} onClick={() => setCurrentPage(i + 1)} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${currentPage === i + 1 ? 'bg-blue-600 text-white font-bold' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}>{i + 1}</button>
                ))}
                <Button size="sm" variant="outline" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</Button>
            </div>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}