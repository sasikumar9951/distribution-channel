"use client";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import React from "react";

export default function MailMonitoringPage() {
  return (
    <div>
      <PageBreadcrumb pageTitle="Mail Monitoring" />
      <div className="space-y-6">
        <MailMonitoringContent />
      </div>
    </div>
  );
}

function MailMonitoringContent() {
  const [mails, setMails] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("all");
  const [selectedMail, setSelectedMail] = React.useState<any>(null);
  const [updateStatus, setUpdateStatus] = React.useState("");
  const [adminNotes, setAdminNotes] = React.useState("");

  React.useEffect(() => {
    fetchMails();
  }, [filter]);

  const fetchMails = async () => {
    setLoading(true);
    try {
      const url =
        filter === "all"
          ? `${process.env.NEXT_PUBLIC_API_BASE}/api/mail-monitor/replies`
          : `${process.env.NEXT_PUBLIC_API_BASE}/api/mail-monitor/replies/filter?status=${filter}`;

      const res = await fetch(url);
      const data = await res.json();
      setMails(data.data || []);
    } catch (error) {
      console.error("Error fetching mails:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (mailId: number) => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/mail-monitor/replies/${mailId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: updateStatus,
            admin_notes: adminNotes,
          }),
        }
      );

      if (res.ok) {
        alert("✅ Status updated successfully!");
        fetchMails();
        setSelectedMail(null);
        setUpdateStatus("");
        setAdminNotes("");
      }
    } catch (error) {
      console.error("Error updating status:", error);
      alert("❌ Failed to update status");
    }
  };

  return (
    <>
      {/* Filters */}
      <ComponentCard title="Filters">
        <div className="flex gap-2 flex-wrap">
          {["all", "Pending", "Active", "Rejected", "Accepted", "Follow-up Needed"].map(
            (status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`px-4 py-2 rounded text-sm font-medium transition ${filter === status
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200"
                  }`}
              >
                {status === "all" ? "All" : status}
              </button>
            )
          )}
        </div>
      </ComponentCard>

      {/* Mail List */}
      <ComponentCard title="Customer Replies">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500">
            <Loader size="md" />
            <p className="mt-4 text-sm">Loading Mails...</p>
          </div>
        ) : mails.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No mails found</div>
        ) : (
          <div className="space-y-3">
            {mails.map((mail: any) => (
              <div
                key={mail.id}
                className="p-4 border border-gray-200 dark:border-gray-700 rounded hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                onClick={() => setSelectedMail(mail)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedMail(mail);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white">
                      {mail.from_name || mail.from_email}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {mail.subject}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(mail.received_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded text-xs font-medium ${mail.status === "Pending"
                          ? "bg-yellow-100 text-yellow-800"
                          : mail.status === "Active"
                            ? "bg-blue-100 text-blue-800"
                            : mail.status === "Accepted"
                              ? "bg-green-100 text-green-800"
                              : mail.status === "Rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-purple-100 text-purple-800"
                        }`}
                    >
                      {mail.status || "Pending"}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ComponentCard>

      {/* Detail View */}
      {selectedMail && (
        <ComponentCard title="Mail Details & Update Status">
          <div className="space-y-4">
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    From
                  </p>
                  <p className="font-semibold">{selectedMail.from_email}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    Name
                  </p>
                  <p className="font-semibold">
                    {selectedMail.from_name || "Unknown"}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Subject
                </p>
                <p className="font-semibold">{selectedMail.subject}</p>
              </div>

              <div className="mt-4">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Message
                </p>
                <p className="mt-1 text-sm">
                  {selectedMail.body?.substring(0, 500)}...
                </p>
              </div>

              <div className="mt-4">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  Received
                </p>
                <p className="text-sm">
                  {new Date(selectedMail.received_at).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Status Update Form */}
            <div className="border-t pt-4">
              <h4 className="font-semibold mb-3">Update Status</h4>

              <div className="space-y-3">

                <div>
                  <label htmlFor="status-select" className="text-sm font-medium">Status</label>
                  <select
                    id="status-select"
                    value={updateStatus || selectedMail.status || "Pending"}
                    onChange={(e) => setUpdateStatus(e.target.value)}
                    className="w-full mt-1 p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Active">Active</option>
                    <option value="Accepted">Accepted</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Follow-up Needed">Follow-up Needed</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-notes" className="text-sm font-medium">Admin Notes</label>
                  <textarea
                    id="admin-notes"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Add notes for internal reference..."
                    className="w-full mt-1 p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-sm"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => handleUpdateStatus(selectedMail.id)}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                  >
                    Update Status
                  </button>
                  <button
                    onClick={() => setSelectedMail(null)}
                    className="px-4 py-2 bg-gray-300 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded hover:bg-gray-400 transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ComponentCard>
      )}
    </>
  );
}