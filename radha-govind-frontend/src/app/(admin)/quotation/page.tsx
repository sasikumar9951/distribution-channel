"use client";
import React, { useState, Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import Select from "@/components/form/Select";
import { PaperPlaneIcon } from "@/icons";

function QuotationContent() {
  const searchParams = useSearchParams();

  const origin = searchParams.get("origin") || "";
  const destination = searchParams.get("destination") || "";
  const cost = searchParams.get("cost") || "0";
  const distance = searchParams.get("distance") || "";
  const initialVehicle = searchParams.get("vehicle") || "Standard Truck";
  const productId = searchParams.get("product") || "";
  const initialPriceGivenBy = searchParams.get("price_given_by") || "Manufacturer";

  // Form States
  const [clientName, setClientName] = useState("");
  const [toEmail, setToEmail] = useState("");
  const [message, setMessage] = useState(
    "Please find the quotation details attached."
  );
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [vehicle, setVehicle] = useState<string>(initialVehicle);
  const [product] = useState<string>(productId);
  const [priceGivenBy, setPriceGivenBy] = useState<string>(initialPriceGivenBy);

  // Schedule States
  const [scheduleType, setScheduleType] = useState<
    "immediate" | "once" | "weekly" | "monthly" | "custom"
  >("immediate");
  const [scheduleCron, setScheduleCron] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");

  // Feedback & Reminder States
  const [sendReminder, setSendReminder] = useState(false);
  const [reminderType, setReminderType] = useState("pending_quote");
  const [reminderDays, setReminderDays] = useState(1);

  // WhatsApp States
  const [sendViaWhatsApp, setSendViaWhatsApp] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState("");

  // Recent Quotations
  const [recentQuotations, setRecentQuotations] = useState<any[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(false);

  // Load recent quotations on mount
  useEffect(() => {
    const fetchRecentQuotations = async () => {
      setLoadingRecent(true);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/quotation`);
        if (res.ok) {
          const data = await res.json();
          setRecentQuotations(data.data?.slice(0, 5) || []);
        }
      } catch (err) {
        console.error("Error fetching recent quotations:", err);
      }
      setLoadingRecent(false);
    };
    fetchRecentQuotations();
  }, []);

  const getStatusClass = (status: string) => {
    switch (status) {
      case "Sent": return "bg-blue-100 text-blue-800";
      case "Failed": return "bg-red-100 text-red-800";
      case "Partial Send": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const handleSendQuote = async () => {
    if (!toEmail || !clientName) {
      alert("Please fill Client Name and Email");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    const subject = `Quotation for ${clientName}`;
    formData.append("clientName", clientName);
    formData.append("clientEmail", toEmail);
    // include subject and body so backend stores the quotation content
    formData.append("subject", subject);
    formData.append("body", message);
    formData.append("origin", origin);
    formData.append("destination", destination);
    formData.append("price", cost);
    formData.append("vehicle", vehicle || "Standard Truck");
    if (product) {
      formData.append("product_id", product);
    }
    formData.append("price_given_by", priceGivenBy);

    if (file) {
      formData.append("attachments", file);
    }

    // Add schedule info if not immediate
    if (scheduleType !== "immediate") {
      const nextRun = new Date(
        `${scheduleDate}T${scheduleTime}`
      ).toISOString();

      formData.append("schedule_type", scheduleType);
      if (scheduleType === "custom") {
        formData.append("schedule_cron", scheduleCron);
      }
      formData.append("next_run", nextRun);
    }

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/send`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (response.ok) {
        const quotationId = data.quotation_id;

        // Send reminder if enabled
        if (sendReminder && quotationId) {
          const reminderTime = new Date();
          reminderTime.setDate(reminderTime.getDate() + reminderDays);

          await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${quotationId}/send-reminder`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                reminder_type: reminderType,
                recipient_email: toEmail,
                recipient_type: "client",
                scheduled_for: reminderTime.toISOString(),
              }),
            }
          );
        }

        // Send WhatsApp if enabled
        if (sendViaWhatsApp && whatsappPhone && quotationId) {
          await fetch(
            `${process.env.NEXT_PUBLIC_API_BASE}/api/quotation/${quotationId}/send-whatsapp`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                recipient_phone: whatsappPhone,
                recipient_name: clientName,
                recipient_email: toEmail,
                quotation_link: globalThis.location.origin,
              }),
            }
          );
        }

        alert("✅ Quotation sent successfully!");
        // Reset form
        setClientName("");
        setToEmail("");
        setFile(null);
        setScheduleType("immediate");
      } else {
        alert("⚠️ Error: " + (data.error || "Failed"));
      }
    } catch (error) {
      console.error(error);
      alert("❌ Server Connection Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-12 gap-6">
      {/* Main Form */}
      <div className="col-span-12 xl:col-span-8">
        <ComponentCard title="Create New Quotation">
          <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Client Name</Label>
                <Input
                  type="text"
                  placeholder="Enter Name"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  placeholder="client@example.com"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Vehicle Type</Label>
                <select value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="w-full rounded-lg border border-gray-300 py-2 px-3">
                  <option value="Standard Truck">Standard Truck</option>
                  <option value="Container">Container</option>
                  <option value="Trailer">Trailer</option>
                  <option value="Mini Truck">Mini Truck</option>
                </select>
              </div>
              <div>
                <Label>Price Given By</Label>
                <select value={priceGivenBy} onChange={(e) => setPriceGivenBy(e.target.value)} className="w-full rounded-lg border border-gray-300 py-2 px-3">
                  <option value="Manufacturer">Manufacturer</option>
                  <option value="Market">Market</option>
                  <option value="Self">Self</option>
                </select>
              </div>
            </div>

            <div>
              <Label>Attach File (PDF/Image - Optional)</Label>
              <input
                type="file"
                className="w-full p-2 border border-gray-300 rounded text-sm mt-1 bg-white dark:bg-gray-800 dark:border-gray-700"
                onChange={(e) =>
                  setFile(e.target.files ? e.target.files[0] : null)
                }
              />
            </div>

            <div>
              <Label>Message</Label>
              <TextArea
                rows={3}
                value={message}
                onChange={(val) => setMessage(val)}
              />
            </div>

            {/* Schedule Section */}
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded border border-blue-200 dark:border-blue-800">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-3">
                📅 Schedule Options
              </h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Send Type</Label>
                  <Select
                    options={[
                      { label: "Send Immediately", value: "immediate" },
                      { label: "Send Once", value: "once" },
                      { label: "Weekly", value: "weekly" },
                      { label: "Monthly", value: "monthly" },
                      { label: "Custom (Cron)", value: "custom" },
                    ]}
                    value={scheduleType}
                    onChange={(e) => setScheduleType(e.target.value as any)}
                  />
                </div>

                {scheduleType !== "immediate" && (
                  <>
                    <div>
                      <Label>Date</Label>
                      <Input
                        type="date"
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Time</Label>
                      <Input
                        type="time"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                      />
                    </div>
                  </>
                )}

                {scheduleType === "custom" && (
                  <div className="col-span-2">
                    <Label>Cron Expression</Label>
                    <Input
                      type="text"
                      placeholder="0 9 * * MON (Every Monday at 9 AM)"
                      value={scheduleCron}
                      onChange={(e) => setScheduleCron(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Reminders Section */}
            <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded border border-yellow-200 dark:border-yellow-800">
              <h4 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-3">
                🔔 Reminders
              </h4>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    id="send-reminder"
                    type="checkbox"
                    checked={sendReminder}
                    onChange={(e) => setSendReminder(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="send-reminder" className="ml-2">Send Reminder</label>
                </div>

                {sendReminder && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Reminder Type</Label>
                      <Select
                        options={[
                          { label: "Pending Quote", value: "pending_quote" },
                          {
                            label: "Pending Feedback",
                            value: "pending_feedback",
                          },
                          { label: "Follow-up", value: "follow_up" },
                        ]}
                        value={reminderType}
                        onChange={(e) => setReminderType(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label>Remind after (days)</Label>
                      <Input
                        type="number"
                        min="1"
                        value={reminderDays}
                        onChange={(e) =>
                          setReminderDays(Number.parseInt(e.target.value))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* WhatsApp Section */}
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded border border-green-200 dark:border-green-800">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-3">
                💬 WhatsApp (Optional)
              </h4>
              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    id="send-whatsapp"
                    type="checkbox"
                    checked={sendViaWhatsApp}
                    onChange={(e) => setSendViaWhatsApp(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="send-whatsapp" className="ml-2">Send via WhatsApp</label>
                </div>

                {sendViaWhatsApp && (
                  <div>
                    <Label>WhatsApp Phone Number</Label>
                    <Input
                      type="tel"
                      placeholder="+1234567890"
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Send Button */}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => { }}>
                Save as Draft
              </Button>
              <Button
                size="sm"
                startIcon={<PaperPlaneIcon />}
                onClick={handleSendQuote}
                disabled={loading}
              >
                {loading ? "Sending..." : "Send Quotation 📧"}
              </Button>
            </div>
          </form>
        </ComponentCard>
      </div>

      {/* Summary Sidebar */}
      <div className="col-span-12 xl:col-span-4">
        <ComponentCard title="Summary">
          <div className="space-y-4 p-4 bg-gray-50 dark:bg-gray-800 rounded">
            <p className="font-bold">
              {origin} ➝ {destination}
            </p>
            <p className="text-sm text-gray-500">Distance: {distance}</p>
            <div className="border-t border-gray-200 pt-2 mt-2">
              <p className="text-2xl font-bold text-green-600">₹{cost}</p>
            </div>

            {/* Schedule Summary */}
            {scheduleType !== "immediate" && (
              <div className="border-t pt-2 mt-2">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  📅 {scheduleType.toUpperCase()} send
                </p>
                {scheduleDate && <p className="text-xs">{scheduleDate}</p>}
              </div>
            )}

            {/* Reminders Summary */}
            {sendReminder && (
              <div className="border-t pt-2 mt-2">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  🔔 Reminder in {reminderDays} day(s)
                </p>
              </div>
            )}

            {/* WhatsApp Summary */}
            {sendViaWhatsApp && (
              <div className="border-t pt-2 mt-2">
                <p className="text-xs text-gray-600 dark:text-gray-400">
                  💬 + WhatsApp
                </p>
              </div>
            )}
          </div>
        </ComponentCard>
      </div>

      {/* Recent Quotations */}
      <div className="col-span-12 mt-8">
        <ComponentCard title="📨 Recent Quotations & Feedback">
          {loadingRecent && (
            <div className="p-8 flex flex-col items-center justify-center min-h-[300px] text-gray-500">
              <Loader size="md" />
              <p className="mt-4 text-sm">Loading recent quotations...</p>
            </div>
          )}

          {!loadingRecent && recentQuotations.length === 0 && (
            <div className="p-8 text-center text-gray-500">No quotations sent yet</div>
          )}

          {!loadingRecent && recentQuotations.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800">
                    <th className="border px-4 py-3 text-left font-semibold text-sm">Subject</th>
                    <th className="border px-4 py-3 text-left font-semibold text-sm">Status</th>
                    <th className="border px-4 py-3 text-left font-semibold text-sm">Created</th>
                    <th className="border px-4 py-3 text-center font-semibold text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentQuotations.map((q: any) => (
                    <tr key={q.id} className="hover:bg-gray-50 dark:hover:bg-gray-800 border-b">
                      <td className="border px-4 py-3 text-sm font-medium">{q.subject}</td>
                      <td className="border px-4 py-3 text-sm">
                        <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusClass(q.status)}`}>
                          {q.status}
                        </span>
                      </td>
                      <td className="border px-4 py-3 text-sm text-gray-600">
                        {new Date(q.created_at).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="border px-4 py-3 text-center">
                        <Link href={`/quotation/${q.id}`}>
                          <Button size="sm" variant="outline">
                            View Feedback 📊
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}

export default function QuotationPage() {
  return (
    <div>
      <PageBreadcrumb pageTitle="Quotation & Email" />
      <Suspense fallback={<div className="p-8 flex flex-col items-center justify-center min-h-[300px]"><Loader size="md" /><p className="mt-4 text-gray-600">Loading...</p></div>}>
        <QuotationContent />
      </Suspense>
    </div>
  );
}