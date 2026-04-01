"use client";
import React, { useState, useEffect } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { PlusIcon, ChevronDownIcon, ChevronUpIcon, TrashBinIcon } from "@/icons";

interface Party {
  id: number;
  pname: string;
  city: string;
  state: string;
  contactno: string;
  hname: string;
  desig: string;
  items: string;
  group_name?: string;
  party_type?: string;
}

type Unit = {
  id: number;
  name: string;
  unit_name: string;
  address: string;
  party: string;
};

export default function PartySectionPage() {
  const [partyData, setPartyData] = useState<Party[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [expandedParties, setExpandedParties] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  const fetchParties = async () => {
    setIsLoading(true);
    try {
      const [partyRes, unitRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party`),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`)
      ]);
      const pData = await partyRes.json();
      const uData = await unitRes.json();
      setPartyData(pData.data || []);
      setUnits(uData.data || []);
    } catch (error) {
      console.error("Fetch Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchParties();
  }, []);

  const toggleExpand = (id: number) => {
    const newExpanded = new Set(expandedParties);
    if (newExpanded.has(id)) newExpanded.delete(id);
    else newExpanded.add(id);
    setExpandedParties(newExpanded);
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Party Section" />
      <div className="space-y-6">
        <div className="flex gap-3 flex-wrap items-center">
          <Button size="sm" startIcon={<PlusIcon />} onClick={() => globalThis.location.href = '/admin/main-party-management/add-party'}>Add Party</Button>
          <Button size="sm" variant="outline" onClick={() => globalThis.location.href = '/admin/main-party-management/view-party'}>View All Parties</Button>
          
          <div className="ml-auto flex gap-3">
             <input
               id="party-excel-upload"
               type="file"
               accept=".xlsx,.xls,.csv"
               onChange={async (e) => {
                 const file = e.target.files?.[0];
                 if (!file) return;
                 if (!confirm('Upload Party file? This will insert records.')) return;
                 const fd = new FormData();
                 fd.append('file', file);
                 try {
                   const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party/upload-excel`, {
                     method: 'POST',
                     body: fd,
                   });
                   const data = await res.json();
                   if (res.ok) {
                     alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`);
                     fetchParties();
                   } else {
                     alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                   }
                 } catch (err) {
                   console.error(err);
                   alert('Error uploading file');
                 } finally {
                   (document.getElementById('party-excel-upload') as HTMLInputElement).value = '';
                 }
               }}
               className="hidden"
             />
             <label htmlFor="party-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all h-[40px]">
               Upload Excel
             </label>
          </div>
        </div>

        <ComponentCard title="All Parties (With Associated Units)">
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1200px] table-auto">
              <thead className="border-b border-gray-200 dark:border-gray-800">
                <tr className="bg-gray-50 text-left text-sm font-medium text-gray-700 dark:bg-gray-900 dark:text-white/90">
                  <th className="px-5 py-4 w-10"></th>
                  <th className="px-5 py-4">Main Party Name</th>
                  <th className="px-5 py-4">Group / Type</th>
                  <th className="px-5 py-4">City / State</th>
                  <th className="px-5 py-4">Contact</th>
                  <th className="px-5 py-4">Handler</th>
                  <th className="px-5 py-4">Items</th>
                  <th className="px-5 py-4 text-center">Units Count</th>
                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={8} className="text-center py-10">Loading data...</td></tr>
                ) : (
                  partyData.map((party, index) => {
                    const partyUnits = units.filter(u => u.party === party.pname);
                    const isExpanded = expandedParties.has(party.id!);
                    return (
                      <React.Fragment key={party.id || index}>
                        <tr className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                          <td className="px-5 py-4 cursor-pointer" onClick={() => toggleExpand(party.id!)}>
                            {isExpanded ? <ChevronUpIcon className="w-4 h-4" /> : <ChevronDownIcon className="w-4 h-4" />}
                          </td>
                          <td className="px-5 py-4 font-semibold">
                            <div className="flex flex-col">
                              <span>{party.pname}</span>
                              <span className="text-[10px] text-gray-400 font-normal uppercase">{party.id ? `ID: ${party.id}` : ""}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">{party.group_name || "-"}</span>
                              <span className="text-xs text-gray-500">{party.party_type || "-"}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm font-medium">{party.city}, {party.state}</td>
                          <td className="px-5 py-4 text-sm font-medium">{party.contactno}</td>
                          <td className="px-5 py-4 text-sm font-medium">
                            <span className="block">{party.hname}</span>
                            <span className="text-xs text-gray-400">{party.desig}</span>
                          </td>
                          <td className="px-5 py-4 text-sm font-medium">{party.items}</td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              {partyUnits.length} Units
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <button onClick={async () => { /* delete logic */ }} className="text-red-600 hover:text-red-900">
                              <TrashBinIcon className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                        {isExpanded && partyUnits.length > 0 && (
                          <tr className="bg-gray-50/50 dark:bg-gray-900/40">
                            <td colSpan={8} className="px-10 py-4">
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {partyUnits.map((u, ui) => (
                                  <div key={ui} className="p-4 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm">
                                    <h4 className="font-bold text-gray-800 dark:text-white">{u.name}</h4>
                                    <p className="text-xs text-blue-600 font-semibold mb-2">{u.unit_name}</p>
                                    <p className="text-xs text-gray-500 line-clamp-2">{u.address}</p>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                        {isExpanded && partyUnits.length === 0 && (
                          <tr className="bg-gray-50/50 dark:bg-gray-900/40">
                            <td colSpan={8} className="px-10 py-4 text-sm text-gray-400 italic">No units associated with this party.</td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>
    </div>
  );
}