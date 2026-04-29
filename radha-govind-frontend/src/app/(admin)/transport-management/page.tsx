"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Select from "@/components/form/Select";
import ListSearch from "@/components/common/ListSearch";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";

interface FreightOrder {
  id: number;
  order_date: string;
  source_party: string;
  destination_party: string;
  product_name: string;
  quantity: number;
  cost: string;
  status: string;
  carrier_name: string;
  carrier_phone: string;
  estimated_delivery: string;
  actual_delivery?: string;
  current_location?: string;
}

interface ShipmentTimeline {
  id: number;
  status: string;
  notes: string;
  created_at: string;
}

export default function FreightManagementPage() {
  const [orders, setOrders] = useState<FreightOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<FreightOrder | null>(null);
  const [timeline, setTimeline] = useState<ShipmentTimeline[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [stats, setStats] = useState<any>({});

  useEffect(() => {
    fetchOrders(page);
    fetchStats();
  }, [page, statusFilter]);

  async function fetchOrders(pageNum: number) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: limit.toString(),
      });

      if (statusFilter) {
        params.append("status", statusFilter);
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight-management/orders?${params}`
      );

      if (res.ok) {
        const data = await res.json();
        setOrders(data.data || []);
        setTotalPages(data.pagination.pages || 1);
      } else {
        // Failed to fetch orders
      }
    } catch (err) {
      console.error("Error fetching orders:", err);
    } finally {
      setLoading(false);
    }
  }

  async function fetchStats() {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight-management/stats`
      );

      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  }

  async function fetchOrderDetails(orderId: number) {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/freight-management/orders/${orderId}`
      );

      if (res.ok) {
        const data = await res.json();
        setSelectedOrder(data.order);
        setTimeline(data.timeline || []);
        setShowDetails(true);
      }
    } catch (err) {
      console.error("Error fetching order details:", err);
    }
  }

  const getStatusBadge = (status: string) => {
    const statusStyles: Record<string, string> = {
      PENDING: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
      ASSIGNED: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
      IN_TRANSIT:
        "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
      OUT_FOR_DELIVERY:
        "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
      DELIVERED:
        "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
      CANCELLED: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
    };

    return statusStyles[status] || statusStyles.PENDING;
  };

  const filteredOrders = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      [o.source_party, o.destination_party, o.product_name, o.carrier_name]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [orders, searchQuery]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Freight Management" />

      {/* Stats Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ComponentCard title="Active" className="p-4!">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">
              {stats.active_shipments || 0}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Active Shipments
            </div>
          </div>
        </ComponentCard>

        <ComponentCard title="Delivered" className="p-4!">
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {stats.delivered || 0}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Delivered
            </div>
          </div>
        </ComponentCard>

        <ComponentCard title="Delayed" className="p-4!">
          <div className="text-center">
            <div className="text-2xl font-bold text-red-600">
              {stats.delayed || 0}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Delayed
            </div>
          </div>
        </ComponentCard>

        <ComponentCard title="Avg Days" className="p-4!">
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">
              {stats.avg_delivery_time?.toFixed(1) || "N/A"}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Avg Days
            </div>
          </div>
        </ComponentCard>
      </div>

      {/* Filters */}
      <ComponentCard title="Shipments" className="mb-6">
        <div className="mb-4 flex gap-4">
          <div className="flex-1">
            <ListSearch value={searchQuery} onChange={setSearchQuery} placeholder="Search shipments by party, product or carrier" />
          </div>
          <div className="w-full md:w-48">
            <Label>Filter by Status</Label>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_TRANSIT">In Transit</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
          </div>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500">
            <Loader size="md" />
            <p className="mt-4 text-sm">Loading Shipments...</p>
          </div>
        )}

        {!loading && filteredOrders.length === 0 && (
          <div className="text-center py-8 text-gray-500">No shipments match your search</div>
        )}

        {!loading && filteredOrders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Order ID
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    From → To
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Product
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Carrier
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Est. Delivery
                  </th>
                  <th className="text-left px-4 py-3 font-semibold text-sm text-gray-700 dark:text-gray-300">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900"
                  >
                    <td className="px-4 py-3 text-sm font-medium">#{order.id}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {(order.source_party || "Unknown").substring(0, 22)}{(order.source_party || "").length > 22 ? "…" : ""} →{" "}
                      {(order.destination_party || "Unknown").substring(0, 22)}{(order.destination_party || "").length > 22 ? "…" : ""}
                    </td>
                    <td className="px-4 py-3 text-sm">{order.product_name}</td>
                    <td className="px-4 py-3 text-sm">
                      {order.carrier_name || "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-block px-2 py-1 rounded text-xs font-medium ${getStatusBadge(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {order.estimated_delivery
                        ? new Date(order.estimated_delivery).toLocaleDateString()
                        : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fetchOrderDetails(order.id)}
                        className="text-xs"
                      >
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="mt-4 flex justify-between items-center">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Page {page} of {totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(Math.max(1, page - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page === totalPages}
              onClick={() => setPage(Math.min(totalPages, page + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </ComponentCard>

      {/* Details Modal */}
      {showDetails && selectedOrder && (
        <ComponentCard title={`Order #${selectedOrder.id} Details`} className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <Label className="text-gray-600 dark:text-gray-400">From</Label>
              <p className="text-sm font-medium">{selectedOrder.source_party}</p>
            </div>
            <div>
              <Label className="text-gray-600 dark:text-gray-400">To</Label>
              <p className="text-sm font-medium">{selectedOrder.destination_party}</p>
            </div>
            <div>
              <Label className="text-gray-600 dark:text-gray-400">Product</Label>
              <p className="text-sm">{selectedOrder.product_name}</p>
            </div>
            <div>
              <Label className="text-gray-600 dark:text-gray-400">Quantity</Label>
              <p className="text-sm">{selectedOrder.quantity}</p>
            </div>
            <div>
              <Label className="text-gray-600 dark:text-gray-400">Carrier</Label>
              <p className="text-sm">
                {selectedOrder.carrier_name} ({selectedOrder.carrier_phone})
              </p>
            </div>
            <div>
              <Label className="text-gray-600 dark:text-gray-400">Cost</Label>
              <p className="text-sm font-medium">₹{selectedOrder.cost}</p>
            </div>
          </div>

          {/* Timeline */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h4 className="font-semibold mb-4 text-gray-700 dark:text-gray-300">
              Shipment Timeline
            </h4>
            <div className="space-y-3">
              {timeline.map((event, idx) => (
                <div key={event.id} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-3 h-3 rounded-full ${idx === timeline.length - 1
                        ? "bg-blue-500"
                        : "bg-green-500"
                        }`}
                    ></div>
                    {idx < timeline.length - 1 && (
                      <div className="w-0.5 h-12 bg-gray-200 dark:bg-gray-700"></div>
                    )}
                  </div>
                  <div className="pb-6">
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {event.status}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {event.notes}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {new Date(event.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowDetails(false)}
            >
              Close
            </Button>
          </div>
        </ComponentCard>
      )}
    </div>
  );
}