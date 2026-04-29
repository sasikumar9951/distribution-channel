"use client";
import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";

const API = process.env.NEXT_PUBLIC_API_BASE;
const sel = "w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2.5 px-4 text-sm outline-none focus:border-blue-500 transition-all";

type Party = { id: number; pname: string; email?: string; pemail?: string; city?: string; state?: string };
type Product = { id: number; name: string; grade?: string };

// Auto-increment quote number
function genQuoteNo() {
  return `QT-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
}

// Default export wraps in Suspense (required by Next.js App Router for useSearchParams)
export default function QuotationPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-gray-400 animate-pulse">Loading quotation form...</div>}>
      <QuotationContent />
    </Suspense>
  );
}

function QuotationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [quoteType, setQuoteType] = useState<"Overseas" | "Domestic">("Overseas");
  const [rateType, setRateType] = useState("FOB");
  const [parties, setParties] = useState<Party[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [quotes, setQuotes] = useState<any[]>([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quoteNo] = useState(genQuoteNo());

  // Extra dynamic columns (e.g. COC for Kenya)
  const [extraCols, setExtraCols] = useState<{ label: string; value: number }[]>([]);

  // Row form
  const [row, setRow] = useState({
    customer_id: "", date: new Date().toISOString().split("T")[0],
    item: "", grade: "",
    destination: "", load_unit: "", party_name: "",
    ex_price: 0, freight: 0, cha: 0, of: 0,
    additional_cost: 0, margin: 0,
    exchange_rate: 84, tax_rate: 0,
  });

  const rateTypeOptions = quoteType === "Overseas"
    ? ["FOB", "CFR", "CIF"]
    : ["EX", "FOR"];

  useEffect(() => {
    if (!rateTypeOptions.includes(rateType)) setRateType(rateTypeOptions[0]);
  }, [quoteType]);

  // Pre-fill from Route Planning URL params
  useEffect(() => {
    const origin = searchParams.get("origin") || "";
    const destination = searchParams.get("destination") || "";
    const cost = Number(searchParams.get("cost") || 0);
    const distance = searchParams.get("distance") || "";
    const vehicle = searchParams.get("vehicle") || "";
    const productId = searchParams.get("product") || "";
    const isSea = searchParams.get("is_sea") === "true";

    // Only auto-fill if we have meaningful params from route planning
    if (origin || destination || cost) {
      // Set quote type based on sea route
      if (isSea) {
        setQuoteType("Overseas");
        setRateType("FOB");
      } else {
        setQuoteType("Domestic");
        setRateType("EX");
      }

      setRow(prev => ({
        ...prev,
        load_unit: origin,
        destination: destination,
        ex_price: cost,
        freight: 0, // user can adjust
      }));

      // Match product name from products list by ID
      if (productId && products.length > 0) {
        const found = products.find(p => String(p.id) === productId);
        if (found) {
          setRow(prev => ({ ...prev, item: found.name, grade: found.grade || "" }));
        }
      }
    }
  }, [searchParams, products]);

  useEffect(() => {
    // Fetch ALL parties by paginating (API returns max 500 per page)
    const fetchAllParties = async () => {
      let all: any[] = [];
      let page = 1;
      while (true) {
        try {
          const res = await fetch(`${API}/api/party?page=${page}&limit=500`);
          const d = await res.json();
          const batch = d.data || [];
          all = [...all, ...batch];
          if (batch.length < 500) break; // no more pages
          page++;
        } catch { break; }
      }
      setParties(all);
    };
    fetchAllParties();
    fetch(`${API}/api/products?limit=200`).then(r => r.json()).then(d => setProducts(d.data || [])).catch(() => {});
    fetchQuotes();
  }, []);

  const fetchQuotes = async () => {
    setLoadingQuotes(true);
    try {
      const res = await fetch(`${API}/api/quotation`);
      const d = await res.json();
      setQuotes(d.data || []);
    } catch { setQuotes([]); }
    finally { setLoadingQuotes(false); }
  };

  // Parse legacy subject strings like:
  // "Domestic EX Quote [EX] — Iron Ore → Chennai, Tamil Nadu, India | QT-2026-12345"
  // "Overseas Quote [FOB] — Rice DDGS [Grade A] → HCMC | QT-2026-00001"
  function parseSubject(subject: string) {
    if (!subject) return {};
    const quoteNoMatch = subject.match(/\|\s*(QT-[\w-]+)/);
    const rateTypeMatch = subject.match(/\[([A-Z]{2,4})\]/);
    const itemMatch = subject.match(/—\s*([^\[\u2192]+?)(?:\s*\[|\s*→)/);
    const typeMatch = subject.match(/^(Overseas|Domestic)/);
    return {
      parsed_quote_no: quoteNoMatch?.[1] || "",
      parsed_rate_type: rateTypeMatch?.[1] || "",
      parsed_item: itemMatch?.[1]?.trim() || "",
      parsed_quote_type: typeMatch?.[1] || "",
    };
  }

  // Calculations
  const extraTotal = extraCols.reduce((s, c) => s + (Number(c.value) || 0), 0);
  const priceINR = quoteType === "Overseas"
    ? row.ex_price + row.freight + row.cha + row.of + row.additional_cost + extraTotal + row.margin
    : row.ex_price + row.freight + row.additional_cost + extraTotal + row.margin;
  const priceUSD = priceINR / (row.exchange_rate || 1);
  const priceTax = priceINR * (1 + row.tax_rate / 100);

  const handleSave = async () => {
    if (!row.item || !row.destination) return alert("Please fill Item and Destination");
    setSaving(true);
    try {
      // Build subject for backend (required field)
      const subject = `${quoteType} Quote [${rateType}] — ${row.item}${row.grade ? ` ${row.grade}` : ""} → ${row.destination} | ${quoteNo}`;
      const body = `Price: ₹${priceINR.toLocaleString()}${quoteType === "Overseas" ? ` / $${priceUSD.toFixed(2)}` : ""}. Route: ${row.load_unit || "TBD"} → ${row.destination}. Customer: ${row.party_name || "—"}.`;

      const fd = new FormData();
      fd.append("subject", subject);
      fd.append("body", body);
      fd.append("quote_no", quoteNo);
      fd.append("quote_type", quoteType);
      fd.append("rate_type", rateType);
      fd.append("item", row.item);
      fd.append("grade", row.grade || "");
      fd.append("party_name", row.party_name || "");
      fd.append("date", row.date);
      fd.append("origin", row.load_unit);
      fd.append("destination", row.destination);
      fd.append("price", String(priceINR));
      fd.append("price_given_by", "Self");
      // Always send at least a placeholder recipient so the backend doesn't reject
      const selectedParty = parties.find(p => String(p.id) === row.customer_id);
      const recipientEmail = selectedParty?.email || selectedParty?.pemail || "";
      fd.append("recipients", JSON.stringify([{ email: recipientEmail || "noreply@placeholder.local", name: row.party_name || "" }]));

      const res = await fetch(`${API}/api/quotation/send`, { method: "POST", body: fd });
      const d = await res.json();
      if (res.ok) { alert(`Quote #${quoteNo} saved! ID: ${d.quotation_id}`); fetchQuotes(); }
      else alert("Failed: " + (d.error || "unknown error"));
    } catch { alert("Connection error"); }
    finally { setSaving(false); }
  };

  const handleBulkSend = async () => {
    if (!row.item) return alert("Please select an item first");
    const emails = prompt("Enter customer emails (comma-separated) to bulk send this quote:");
    if (!emails) return;
    const recipients = emails.split(",").map(e => ({ email: e.trim() })).filter(r => r.email);
    if (recipients.length === 0) return alert("No valid emails entered");
    try {
      const subject = `${quoteType} Quote [${rateType}] — ${row.item}${row.grade ? ` ${row.grade}` : ""} → ${row.destination} | ${quoteNo}`;
      const body = `Price: ₹${priceINR.toLocaleString()}${quoteType === "Overseas" ? ` / $${priceUSD.toFixed(2)}` : ""}. Route: ${row.load_unit || "TBD"} → ${row.destination}.`;
      const fd = new FormData();
      fd.append("subject", subject);
      fd.append("body", body);
      fd.append("recipients", JSON.stringify(recipients));
      fd.append("origin", row.load_unit);
      fd.append("destination", row.destination);
      fd.append("price", String(priceINR));
      const res = await fetch(`${API}/api/quotation/send`, { method: "POST", body: fd });
      const d = await res.json();
      alert(res.ok ? `✅ Bulk quote sent to ${recipients.length} recipient(s)!` : `Error: ${d.error}`);
    } catch { alert("Error sending"); }
  };

  return (
    <div className="w-full">
      <PageBreadcrumb pageTitle="Quote Management" />
      <div className="space-y-6">

        {/* Type Switch */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex gap-2">
            {(["Overseas", "Domestic"] as const).map(t => (
              <button key={t} onClick={() => setQuoteType(t)}
                className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${quoteType === t ? "bg-blue-600 text-white shadow" : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200"}`}>
                {t === "Overseas" ? "🌍 Overseas" : "🏠 Domestic"}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {rateTypeOptions.map(rt => (
              <button key={rt} onClick={() => setRateType(rt)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${rateType === rt ? "bg-indigo-600 text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-500 hover:bg-gray-200"}`}>
                {rt}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-gray-400 font-mono bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-lg">
            Quote# {quoteNo}
          </span>
        </div>

        <ComponentCard title={`New ${quoteType} Quote — ${rateType}`}>
          <div className="space-y-5">
            {/* Row 1 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <Label>Date</Label>
                <Input type="date" value={row.date} onChange={e => setRow({ ...row, date: e.target.value })} />
              </div>
              <div>
                <Label>Customer / Party</Label>
                <select value={row.customer_id} onChange={e => {
                  const p = parties.find(x => String(x.id) === e.target.value);
                  setRow({ ...row, customer_id: e.target.value, party_name: p?.pname || "" });
                }} className={sel}>
                  <option value="">— Select Customer —</option>
                  {parties.map(p => <option key={p.id} value={p.id}>{p.pname}{p.city ? ` (${p.city})` : ""}</option>)}
                </select>
              </div>
              <div>
                <Label>Product / Item</Label>
                <select value={row.item} onChange={e => setRow({ ...row, item: e.target.value })} className={sel}>
                  <option value="">— Select Item —</option>
                  {products.map(p => <option key={p.id} value={p.name}>{p.name}{p.grade ? ` [${p.grade}]` : ""}</option>)}
                </select>
              </div>
              <div>
                <Label>Grade</Label>
                <Input type="text" value={row.grade} onChange={e => setRow({ ...row, grade: e.target.value })} placeholder="e.g. 45%" />
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <Label>{quoteType === "Overseas" ? "Destination Port" : "Destination Unit"}</Label>
                <Input type="text" value={row.destination} onChange={e => setRow({ ...row, destination: e.target.value })} placeholder={quoteType === "Overseas" ? "e.g. HCMC, Colombo" : "e.g. Baramati, MH"} />
              </div>
              <div>
                <Label>Load Unit / Port</Label>
                <Input type="text" value={row.load_unit} onChange={e => setRow({ ...row, load_unit: e.target.value })} placeholder="e.g. Vizag, Sankili" />
              </div>
              <div>
                <Label>Party Name (Origin)</Label>
                <Input type="text" value={row.party_name} onChange={e => setRow({ ...row, party_name: e.target.value })} placeholder="e.g. EID Parry" />
              </div>
            </div>

            {/* Row 3: Pricing */}
            <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Pricing Breakdown</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div><Label>Ex Price (₹)</Label>
                  <Input type="number" value={row.ex_price} onChange={e => setRow({ ...row, ex_price: Number(e.target.value) })} /></div>
                <div><Label>Freight (₹)</Label>
                  <Input type="number" value={row.freight} onChange={e => setRow({ ...row, freight: Number(e.target.value) })} /></div>
                {quoteType === "Overseas" && <>
                  <div><Label>CHA (₹)</Label>
                    <Input type="number" value={row.cha} onChange={e => setRow({ ...row, cha: Number(e.target.value) })} /></div>
                  <div><Label>Ocean Freight (₹)</Label>
                    <Input type="number" value={row.of} onChange={e => setRow({ ...row, of: Number(e.target.value) })} /></div>
                </>}
                <div><Label>Additional Cost (₹)</Label>
                  <Input type="number" value={row.additional_cost} onChange={e => setRow({ ...row, additional_cost: Number(e.target.value) })} /></div>
                <div><Label>Margin (₹)</Label>
                  <Input type="number" value={row.margin} onChange={e => setRow({ ...row, margin: Number(e.target.value) })} /></div>
                {quoteType === "Overseas"
                  ? <div><Label>Exchange Rate (₹/USD)</Label>
                      <Input type="number" value={row.exchange_rate} onChange={e => setRow({ ...row, exchange_rate: Number(e.target.value) })} /></div>
                  : <div><Label>Tax Rate (%)</Label>
                      <Input type="number" value={row.tax_rate} onChange={e => setRow({ ...row, tax_rate: Number(e.target.value) })} /></div>
                }

                {/* Dynamic extra columns */}
                {extraCols.map((c, i) => (
                  <div key={i}>
                    <div className="flex items-center gap-1 mb-1">
                      <input value={c.label} onChange={e => { const n = [...extraCols]; n[i].label = e.target.value; setExtraCols(n); }}
                        className="text-xs font-medium text-gray-600 dark:text-gray-400 bg-transparent border-b border-dashed border-gray-300 outline-none w-full" placeholder="Column name" />
                      <button onClick={() => setExtraCols(extraCols.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-600 text-xs">✕</button>
                    </div>
                    <Input type="number" value={c.value} onChange={e => { const n = [...extraCols]; n[i].value = Number(e.target.value); setExtraCols(n); }} />
                  </div>
                ))}
              </div>
              <button onClick={() => setExtraCols([...extraCols, { label: "New Column", value: 0 }])}
                className="mt-3 text-xs text-blue-600 hover:text-blue-800 underline">+ Add Custom Column (e.g. COC)</button>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-100 dark:border-blue-800">
                <p className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase">Price (INR)</p>
                <p className="text-2xl font-black text-blue-700 dark:text-blue-300">₹{priceINR.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
              </div>
              {quoteType === "Overseas" && (
                <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 border border-green-100 dark:border-green-800">
                  <p className="text-[10px] font-bold text-green-600 dark:text-green-400 uppercase">Price (USD)</p>
                  <p className="text-2xl font-black text-green-700 dark:text-green-300">${priceUSD.toFixed(2)}</p>
                </div>
              )}
              {quoteType === "Domestic" && (
                <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-100 dark:border-amber-800">
                  <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">Price incl. Tax</p>
                  <p className="text-2xl font-black text-amber-700 dark:text-amber-300">₹{priceTax.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={handleBulkSend}>📤 Bulk Send</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : "💾 Save Quote"}
              </Button>
            </div>
          </div>
        </ComponentCard>

        {/* Recent Quotes */}
        <ComponentCard title="📋 Recent Quotes">
          <div className="overflow-x-auto overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-800 scrollbar scrollbar-thumb-gray-400 scrollbar-track-gray-100 dark:scrollbar-thumb-gray-500 dark:scrollbar-track-gray-700 max-h-[500px]">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Quote #</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Item</th>
                  <th className="px-4 py-3 text-left">Destination</th>
                  <th className="px-4 py-3 text-right">Price (₹)</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loadingQuotes ? (
                  <tr><td colSpan={8} className="text-center py-10 text-gray-400">Loading...</td></tr>
                ) : quotes.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-10 text-gray-400 italic">No quotes yet</td></tr>
                ) : quotes.map((q: any, i: number) => {
                  const p = parseSubject(q.subject || "");
                  const displayQuoteNo = q.quote_no || p.parsed_quote_no || "—";
                  const displayType = q.quote_type || p.parsed_quote_type || "Domestic";
                  const displayRateType = q.rate_type || p.parsed_rate_type || "";
                  const displayItem = q.item || p.parsed_item || "—";
                  const displayCustomer = q.party_name || q.customer_name || "—";
                  return (
                  <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-blue-600 dark:text-blue-400 font-semibold">{displayQuoteNo}</td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${displayType === "Overseas" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"}`}>
                        {displayType} {displayRateType ? `· ${displayRateType}` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800 dark:text-white">{displayCustomer}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{displayItem}{q.grade ? ` [${q.grade}]` : ""}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{q.destination || "—"}</td>
                    <td className="px-4 py-3 text-right font-bold text-gray-900 dark:text-white">₹{Number(q.price_inr || q.total_cost || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{q.quote_date ? new Date(q.quote_date).toLocaleDateString("en-IN") : (q.created_at ? new Date(q.created_at).toLocaleDateString("en-IN") : "—")}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => router.push(`/quotation/${q.id}`)}
                        className="px-3 py-1 text-[11px] font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg transition-colors"
                      >
                        👁 View
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}