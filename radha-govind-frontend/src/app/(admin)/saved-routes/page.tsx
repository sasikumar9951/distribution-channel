"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Button from "@/components/ui/button/Button";
import { TrashBinIcon } from "@/icons";

interface SavedRoute {
  id: number;
  origin: string;
  destination: string;
  distance: string;
  duration: string;
  cost: string;
  is_public: boolean;
  created_at: string;
}

export default function SavedRoutesPage() {
  const [routes, setRoutes] = useState<SavedRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const limit = 10;

  useEffect(() => {
    fetchRoutes(page);
  }, [page]);

  async function fetchRoutes(pageNum: number) {
    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes?page=${pageNum}&limit=${limit}`
      );
      if (res.ok) {
        const data = await res.json();
        setRoutes(data.data || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount || 0);
      } else {
        console.error("Failed to fetch routes");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="Saved Routes" />
      <ComponentCard title="Route History">
        {loading && (
          <div className="text-center text-gray-500 py-6">Loading routes...</div>
        )}
        {!loading && routes.length === 0 && (
          <div className="text-center text-gray-500 py-6">No saved routes found.</div>
        )}
        {!loading && routes.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Origin</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Destination</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Distance</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Duration</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Cost</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Public</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-700 dark:text-gray-300">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {routes.map((route) => (
                    <tr key={route.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="px-4 py-3 text-sm text-gray-800 dark:text-gray-200">{route.origin}</td>
                      <td className="px-4 py-3 text-sm text-gray-800 dark:text-gray-200">{route.destination}</td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{route.distance}</td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{route.duration}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-green-600">₹{route.cost}</td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-block px-2 py-1 rounded text-xs font-medium ${route.is_public
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                            }`}
                        >
                          {route.is_public ? "Public" : "Private"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm flex items-center gap-2">
                        <Link href={`/saved-routes/${route.id}`}>
                          <Button size="sm" variant="outline" className="text-xs">
                            View
                          </Button>
                        </Link>
                        {route.id ? (
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this saved route?')) return;
                              try {
                                const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes/${route.id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  fetchRoutes(page);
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
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            <div className="mt-6 flex items-center justify-between">
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Showing {(page - 1) * limit + 1} to {Math.min(page * limit, totalCount)} of {totalCount} routes
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <div className="flex items-center gap-2">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`px-3 py-1 rounded text-sm font-medium transition ${p === page
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-200"
                        }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage(page + 1)}
                  disabled={page === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </ComponentCard>
    </div>
  );
}
