"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import ListSearch from "@/components/common/ListSearch";
import { TrashBinIcon, PencilIcon } from "@/icons";

type Party = {
  id: number;
  pname: string;
  bname?: string;
  businesstype?: string;
  partytype?: string;
  address?: string;
  local?: string;
  city?: string;
  state?: string;
  pincode?: string;
  contactno?: string;
  hname?: string;
  desig?: string;
  hNo?: string;
  email?: string;
  msmestatus?: string;
  items?: string;
  group?: string;
};

export default function ViewPartyPage() {
  const [parties, setParties] = useState<Party[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Party | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchParties(currentPage);
  }, [currentPage]);

  const fetchParties = async (page: number) => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/party?page=${page}`
      );
      const data = await res.json();
      setParties(data.data || []);
      const total = data.totalCount || 0;
      setTotalPages(Math.ceil(total / 100));
    } catch (err) {
      console.error(err);
      alert("Failed to load parties");
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (party: Party) => {
    console.log("Editing party:", party);
    setEditingId(party.id || null);
    setEditData({ ...party });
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
        `${process.env.NEXT_PUBLIC_API_BASE}/api/party/${editingId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editData),
        }
      );

      if (res.ok) {
        alert("Party updated successfully!");
        setEditingId(null);
        fetchParties(currentPage);
      } else {
        alert("Failed to update party");
      }
    } catch (err) {
      console.error(err);
      alert("Error updating party");
    }
  };

  const handleDelete = async (id: number | undefined) => {
    if (!id) {
      console.error("No ID provided for delete");
      return;
    }
    
    if (!confirm("Are you sure you want to delete this party?")) {
      return;
    }

    try {
      console.log("Deleting party with ID:", id);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/party/${id}`,
        { method: "DELETE" }
      );

      console.log("Delete response status:", res.status);
      if (res.ok) {
        alert("Party deleted successfully!");
        fetchParties(currentPage);
      } else {
        const errorText = await res.text();
        console.error("Delete error response:", errorText);
        alert("Failed to delete party");
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Error deleting party");
    }
  };

  const filteredParties = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter((p) =>
      [p.pname, p.bname, p.city, p.contactno, p.email]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [parties, searchQuery]);

  if (isLoading && parties.length === 0) {
    return (
      <div>
        <PageBreadcrumb pageTitle="View Party" />
        <div className="flex flex-col items-center justify-center py-20 text-gray-700 dark:text-gray-300">
          <Loader size="md" />
          <p className="mt-4 text-sm">Loading Party List...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="View Party" />
      <div className="space-y-6">
        <ComponentCard title="Party List">
          <div className="mb-4">
            <ListSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search parties by name, city, or contact" />
          </div>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1400px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4 min-w-[150px]">Party Name</th>
                  <th className="px-5 py-4 min-w-[150px]">Business Name</th>
                  <th className="px-5 py-4 min-w-[120px]">City</th>
                  <th className="px-5 py-4 min-w-[130px]">Contact</th>
                  <th className="px-5 py-4 min-w-[180px]">Email</th>
                  <th className="px-5 py-4 min-w-[120px]">Party Type</th>
                  <th className="px-5 py-4 min-w-[180px]">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredParties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-gray-700 dark:text-gray-300">
                      No parties match your search
                    </td>
                  </tr>
                ) : (
                  filteredParties.map((party, index) => (
                    <tr
                      key={party.id || index}
                      className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                    >
                      {editingId === party.id ? (
                        <>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="pname"
                              value={editData?.pname || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="bname"
                              value={editData?.bname || ""}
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
                              name="contactno"
                              value={editData?.contactno || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="email"
                              name="email"
                              value={editData?.email || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4">
                            <Input
                              type="text"
                              name="partytype"
                              value={editData?.partytype || ""}
                              onChange={handleInputChange}
                            />
                          </td>
                          <td className="px-5 py-4 flex gap-2 whitespace-nowrap">
                            <Button
                              size="sm"
                              onClick={handleSaveEdit}
                              variant="primary"
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </Button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white">
                            {party.pname}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {party.bname || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {party.city || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {party.contactno || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {party.email || "-"}
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">
                            {party.partytype || "-"}
                          </td>
                          <td className="px-5 py-4 flex gap-2 whitespace-nowrap items-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleEdit(party);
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
                                if (party.id) {
                                  handleDelete(party.id);
                                }
                              }}
                              disabled={!party.id}
                              className="inline-flex items-center justify-center px-3 py-2 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={party.id ? "Delete" : "ID not available"}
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

          {/* Pagination */}
          {!isLoading && totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setCurrentPage(Math.max(1, currentPage - 1))
                  }
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setCurrentPage(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}
