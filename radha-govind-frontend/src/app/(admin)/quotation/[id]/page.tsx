"use client";
import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";

export default function QuotationDetailsPage() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [quotation, setQuotation] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;

    const fetchData = async () => {
      try {
        // Fetch quotation details
        const qRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${id}`);
        if (!qRes.ok) throw new Error("Failed to fetch quotation");
        const qData = await qRes.json();
        setQuotation(qData.quotation);

        // Fetch quotation details with recipients and feedback
        const detailRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${id}/details`);
        if (!detailRes.ok) throw new Error("Failed to fetch details");
        const detailData = await detailRes.json();

        // Merge recipient info with feedback
        const recipientMap = new Map();
        if (detailData.recipients) {
          detailData.recipients.forEach((r: any) => {
            recipientMap.set(r.id, { name: r.recipient_name, email: r.recipient_email, phone: r.recipient_phone });
          });
        }

        const enrichedFeedback = detailData.feedback?.map((fb: any) => ({
          ...fb,
          recipient_name: recipientMap.get(fb.recipient_id)?.name || "N/A",
          recipient_email: recipientMap.get(fb.recipient_id)?.email || "Unknown",
        })) || [];

        const feedbackData = {
          quotation_id: id,
          subject: qData.quotation.subject,
          total_recipients: detailData.recipients?.length || 0,
          total_feedback: enrichedFeedback.length,
          approved_count: enrichedFeedback.filter((fb: any) => fb.feedback_type === "Quote Accepted").length,
          rejected_count: enrichedFeedback.filter((fb: any) => fb.feedback_type === "Quote Rejected").length,
          pending_count: (detailData.recipients?.length || 0) - enrichedFeedback.length,
          feedback: enrichedFeedback,
        };

        setFeedback(feedbackData);
        setLoading(false);
      } catch (err: any) {
        console.error("Error:", err);
        setError(err.message || "Failed to load quotation details");
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Quotation Details" />
        <div className="p-8 flex flex-col items-center justify-center min-h-[400px]">
          <Loader size="md" />
          <p className="mt-4 text-gray-600">Loading quotation details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Quotation Details" />
        <div className="p-8">
          <div className="bg-red-100 border border-red-400 text-red-700 p-4 rounded">
            {error}
          </div>
        </div>
      </div>
    );
  }

  const getStatusClass = (status: string) => {
    if (status === "Sent") return "bg-blue-100 text-blue-800";
    if (status === "Failed") return "bg-red-100 text-red-800";
    return "bg-yellow-100 text-yellow-800";
  };

  const getRecipientDisplayName = (fb: any) => {
    if (fb.recipient_name && fb.recipient_name !== "N/A") return fb.recipient_name;
    if (fb.recipient_email) return fb.recipient_email.split("@")[0];
    return "—";
  };

  return (
    <div className="w-full pb-10">
      <PageBreadcrumb pageTitle="Quotation Details" />
      <div className="grid grid-cols-12 gap-6 px-2">
        {/* Quotation Details */}
        <div className="col-span-12 lg:col-span-8">
          <ComponentCard title="📋 Quotation Information">
            {quotation && (
              <div className="space-y-6 p-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm font-semibold text-gray-600 block mb-1">Subject</span>
                    <p className="text-lg font-bold">{quotation.subject}</p>
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-gray-600 block mb-1">Status</span>
                    <p className="text-lg font-bold">
                      <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusClass(quotation.status)}`}>
                        {quotation.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm font-semibold text-gray-600 block mb-1">From</span>
                    <p>{quotation.from_email}</p>
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-gray-600 block mb-1">Created At</span>
                    <p>
                      {new Date(quotation.created_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                <div>
                  <span className="text-sm font-semibold text-gray-600 block mb-1">Message Body</span>
                  <div className="mt-2 p-4 bg-gray-50 rounded border border-gray-300 max-h-64 overflow-y-auto prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: quotation.body }}
                  ></div>
                </div>
              </div>
            )}
          </ComponentCard>

          {/* Recipients List */}
          <ComponentCard title="👥 Recipients" className="mt-6">
            {quotation && feedback && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-[560px]">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-gray-800">
                      <th className="border px-4 py-3 text-left font-semibold">Email</th>
                      <th className="border px-4 py-3 text-left font-semibold">Name</th>
                      <th className="border px-4 py-3 text-left font-semibold">Status</th>
                      <th className="border px-4 py-3 text-center font-semibold">Feedback</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedback.feedback && feedback.feedback.length > 0 ? (
                      feedback.feedback.map((fb: any, idx: number) => (
                        <tr key={fb.id || idx} className="hover:bg-gray-50 dark:hover:bg-gray-800 border-b">
                          <td className="border px-4 py-3 text-sm">{fb.recipient_email || "—"}</td>
                          <td className="border px-4 py-3 text-sm">{getRecipientDisplayName(fb)}</td>
                          <td className="border px-4 py-3 text-sm">
                            <span className={`px-2 py-1 rounded text-xs font-semibold ${fb.feedback_type === "Quote Accepted" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                              }`}>
                              {fb.feedback_type === "Quote Accepted" ? "✅ Approved" : "❌ Rejected"}
                            </span>
                          </td>
                          <td className="border px-4 py-3 text-center">
                            {fb.feedback_rating && (
                              <span className="text-lg">
                                {"⭐".repeat(fb.feedback_rating)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-b">
                        <td colSpan={4} className="border px-4 py-6 text-center text-gray-500">
                          No feedback received yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Summary */}
                <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded border border-blue-200">
                  <p className="text-sm font-semibold text-blue-900 mb-3">📊 Feedback Summary</p>
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-2xl font-bold text-blue-600">{feedback.total_recipients}</p>
                      <p className="text-xs text-gray-600">Total Recipients</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600">{feedback.approved_count}</p>
                      <p className="text-xs text-gray-600">Approved</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-red-600">{feedback.rejected_count}</p>
                      <p className="text-xs text-gray-600">Rejected</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-yellow-600">{feedback.pending_count}</p>
                      <p className="text-xs text-gray-600">Pending</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </ComponentCard>
        </div>

        {/* Sidebar: Feedback Details */}
        <div className="col-span-12 lg:col-span-4">
          <ComponentCard title="💬 Detailed Feedback">
            {feedback?.feedback?.length > 0 ? (
              <div className="space-y-4 p-6 max-h-96 overflow-y-auto">
                {feedback.feedback.map((fb: any, idx: number) => (
                  <div
                    key={fb.id || idx}
                    className={`p-4 rounded border-l-4 ${fb.feedback_type === "Quote Accepted"
                        ? "bg-green-50 border-l-green-500"
                        : "bg-red-50 border-l-red-500"
                      }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold text-sm">{fb.recipient_email}</p>
                        <p className="text-xs text-gray-500">{fb.recipient_name}</p>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded whitespace-nowrap ${fb.feedback_type === "Quote Accepted"
                          ? "bg-green-200 text-green-800"
                          : "bg-red-200 text-red-800"
                        }`}>
                        {fb.feedback_type === "Quote Accepted" ? "Approved" : "Rejected"}
                      </span>
                    </div>

                    {fb.feedback_rating && (
                      <div className="mb-2">
                        <span className="text-lg">{"⭐".repeat(fb.feedback_rating)}</span>
                        <span className="ml-2 text-xs text-gray-600">{fb.feedback_rating}/5</span>
                      </div>
                    )}

                    {fb.feedback_comment && (
                      <div className="text-sm text-gray-700 p-2 bg-white rounded mb-2 border border-gray-200">
                        "{fb.feedback_comment}"
                      </div>
                    )}

                    <p className="text-xs text-gray-500">
                      {new Date(fb.received_at).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500">
                <p className="mb-2">📭 No feedback received yet</p>
                <p className="text-xs">Feedback will appear here as customers respond</p>
              </div>
            )}
          </ComponentCard>

          {/* Actions */}
          <div className="mt-6 space-y-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => globalThis.print()}
              className="w-full"
            >
              🖨️ Print Report
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => globalThis.history.back()}
              className="w-full"
            >
              ← Back to List
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
