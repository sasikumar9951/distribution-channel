"use client";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import TextArea from "@/components/form/input/TextArea";
import { CheckCircleIcon } from "@/icons";

function FeedbackContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const quotationId = searchParams.get("quotation_id");
  const recipientId = searchParams.get("recipient_id");
  const action = searchParams.get("action") || "approve"; // approve or reject

  // State
  const [loading, setLoading] = useState(true);
  const [validating, setValidating] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [quotation, setQuotation] = useState<any>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Form State
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackType, setFeedbackType] = useState(action === "reject" ? "Reject" : "Approve");

  // Validate token and fetch quotation on mount
  useEffect(() => {
    const validateAndFetch = async () => {
      if (!token || !quotationId || !recipientId) {
        setError("Invalid or missing parameters (token, quotation_id, recipient_id)");
        setValidating(false);
        setLoading(false);
        return;
      }

      try {
        // Fetch quotation details to display
        const qRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${quotationId}`
        );

        if (!qRes.ok) {
          setError("Quotation not found");
          setValidating(false);
          setLoading(false);
          return;
        }

        const qData = await qRes.json();
        setQuotation(qData.quotation);

        // Token validation will happen on submit, not here
        // This allows users to see the quotation even if token is about to expire
        setValidating(false);
        setLoading(false);
      } catch (err: any) {
        console.error("Error fetching quotation:", err);
        setError(err.message || "Failed to load quotation");
        setValidating(false);
        setLoading(false);
      }
    };

    validateAndFetch();
  }, [token, quotationId, recipientId]);

  const handleSubmitFeedback = async () => {
    if (!token || !quotationId || !recipientId) {
      setError("Invalid parameters");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${quotationId}/feedback/validate-token`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            token,
            recipient_id: Number.parseInt(recipientId),
            feedback_rating: feedbackType === "Reject" ? null : feedbackRating,
            feedback_comment: feedbackComment || null,
            feedback_type: feedbackType,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to submit feedback");
        setSubmitting(false);
        return;
      }

      // Success!
      setSuccess(true);
      setSubmitting(false);
    } catch (err: any) {
      console.error("Error submitting feedback:", err);
      setError(err.message || "Failed to submit feedback");
      setSubmitting(false);
    }
  };

  // Loading state
  if (validating || loading) {
    return (
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12">
          <ComponentCard title="Loading Quotation...">
            <div className="p-8 flex flex-col items-center justify-center min-h-[300px]">
              <Loader size="md" />
              <p className="mt-4 text-gray-600">Please wait while we load your quotation...</p>
            </div>
          </ComponentCard>
        </div>
      </div>
    );
  }

  // Error state - Missing parameters
  if (error && !quotation) {
    return (
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12">
          <ComponentCard title="❌ Error">
            <div className="p-8">
              <p className="text-red-600 mb-4">{error}</p>
              <p className="text-gray-600 text-sm">
                Please check if you clicked the correct link from your email. If the problem persists, please contact support.
              </p>
            </div>
          </ComponentCard>
        </div>
      </div>
    );
  }

  // Success state
  if (success) {
    return (
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12">
          <ComponentCard title="✅ Thank You!">
            <div className="p-8 text-center">
              <CheckCircleIcon className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h3 className="text-2xl font-bold text-green-600 mb-2">Feedback Submitted Successfully</h3>
              <p className="text-gray-600 mb-4">
                Thank you for your {feedbackType === "Approve" ? "approval" : "feedback"}!
              </p>
              <p className="text-gray-500 text-sm">
                Your response has been recorded and the team will review it shortly.
              </p>
              {feedbackComment && (
                <div className="mt-6 p-4 bg-gray-100 rounded border border-gray-300">
                  <p className="text-xs text-gray-600 mb-2">Your Comment:</p>
                  <p className="text-gray-800">{feedbackComment}</p>
                </div>
              )}
            </div>
          </ComponentCard>
        </div>
      </div>
    );
  }

  // Main form state
  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Quotation Details */}
      <div className="col-span-12 lg:col-span-8">
        <ComponentCard title="📋 Quotation Details">
          {quotation && (
            <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-800 rounded">
              <div>
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-400 block">Subject</span>
                <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                  {quotation.subject}
                </p>
              </div>

              <div className="border-t pt-4">
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-400 block">Details</span>
                <div
                  className="mt-2 text-gray-700 dark:text-gray-300 prose prose-sm dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: quotation.body }}
                ></div>
              </div>

              <div className="border-t pt-4">
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-400 block">From</span>
                <p className="text-gray-900 dark:text-white mt-1">{quotation.from_email}</p>
              </div>

              <div className="border-t pt-4">
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-400 block">Sent On</span>
                <p className="text-gray-900 dark:text-white mt-1">
                  {new Date(quotation.created_at).toLocaleDateString("en-IN", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          )}
        </ComponentCard>
      </div>

      {/* Feedback Form */}
      <div className="col-span-12 lg:col-span-4">
        <ComponentCard title="💬 Your Feedback">
          <form className="space-y-5 p-4" onSubmit={(e) => e.preventDefault()}>
            {error && (
              <div className="p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                {error}
              </div>
            )}

            {/* Feedback Type */}
            <fieldset>
              <legend className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Your Decision</legend>
              <div className="space-y-3 mt-2">
                <label htmlFor="decision-approve" aria-label="Approve" className="flex items-center p-3 border-2 rounded cursor-pointer"
                  style={{ borderColor: feedbackType === "Approve" ? "#28a745" : "#ccc" }}>
                  <input
                    id="decision-approve"
                    name="decision"
                    type="radio"
                    checked={feedbackType === "Approve"}
                    onChange={() => setFeedbackType("Approve")}
                    className="mr-3"
                  />
                  <span className="flex-1">
                    <span className="font-semibold text-green-600">✅ Approve</span>
                    <p className="text-xs text-gray-600 mt-1">I approve this quotation</p>
                  </span>
                </label>

                <label htmlFor="decision-reject" aria-label="Reject" className="flex items-center p-3 border-2 rounded cursor-pointer"
                  style={{ borderColor: feedbackType === "Reject" ? "#dc3545" : "#ccc" }}>
                  <input
                    id="decision-reject"
                    name="decision"
                    type="radio"
                    checked={feedbackType === "Reject"}
                    onChange={() => setFeedbackType("Reject")}
                    className="mr-3"
                  />
                  <span className="flex-1">
                    <span className="font-semibold text-red-600">❌ Reject</span>
                    <p className="text-xs text-gray-600 mt-1">I cannot accept this quotation</p>
                  </span>
                </label>
              </div>
            </fieldset>

            {/* Rating (only for Approve) */}
            {feedbackType === "Approve" && (
              <div>
                <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Rating (out of 5)</span>
                <div className="flex gap-2 mt-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      className={`text-2xl transition-transform transform hover:scale-110 ${star <= feedbackRating ? "text-yellow-400" : "text-gray-300"
                        }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-600 mt-2">You selected: {feedbackRating}/5 ⭐</p>
              </div>
            )}

            {/* Comment */}
            <div>
              <Label htmlFor="feedback_comment">Additional Comments (Optional)</Label>
              <TextArea
                id="feedback_comment"
                rows={4}
                placeholder="Share any thoughts, questions, or reasons for your decision..."
                value={feedbackComment}
                onChange={(val) => setFeedbackComment(val)}
              />
            </div>

            {/* Submit Button */}
            <div className="flex gap-2 pt-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setFeedbackType("Approve");
                  setFeedbackRating(5);
                  setFeedbackComment("");
                }}
              >
                Clear
              </Button>
              <Button
                size="sm"
                onClick={handleSubmitFeedback}
                disabled={submitting || !feedbackType}
              >
                {submitting ? "Submitting..." : `Submit ${feedbackType} Feedback`}
              </Button>
            </div>

            <div className="text-xs text-gray-500 border-t pt-3 mt-3">
              <p>✅ Your feedback is secure and confidential</p>
              <p>⏰ This link expires in 48 hours</p>
            </div>
          </form>
        </ComponentCard>
      </div>
    </div>
  );
}

export default function QuotationFeedbackPage() {
  return (
    <div>
      <PageBreadcrumb pageTitle="Quotation Feedback" />
      <Suspense fallback={<div className="p-8 flex flex-col items-center justify-center min-h-[300px]"><Loader size="md" /><p className="mt-4 text-gray-600">Loading...</p></div>}>
        <FeedbackContent />
      </Suspense>
    </div>
  );
}
