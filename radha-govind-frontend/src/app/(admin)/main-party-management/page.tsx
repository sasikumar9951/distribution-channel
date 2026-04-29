"use client";
import React, { useState, useEffect, useMemo } from "react";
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

type SortKey = keyof Party;
type SortDir = "asc" | "desc";

export default function PartySectionPage() {
  const [partyData, setPartyData] = useState<Party[]>([]);
  const [expandedParties, setExpandedParties] = useState<Set<number>>(new Set());
  const [partyUnitsMap, setPartyUnitsMap] = useState<Record<number, Unit[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterGroup, setFilterGroup] = useState("");
  const [filterState, setFilterState] = useState("");
  const [filterType, setFilterType] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("pname");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const fetchParties = async () => {
    setIsLoading(true);
    try {
      const partyRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party`);
      const pData = await partyRes.json();
      setPartyData(pData.data || []);
    } catch (error) {
      console.error("Fetch Error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchParties(); }, []);

  const toggleExpand = async (id: number) => {
    const newExpanded = new Set(expandedParties);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
      if (!partyUnitsMap[id]) {
        try {
          const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party/${id}/units`);
          const data = await res.json();
          setPartyUnitsMap(prev => ({ ...prev, [id]: data.units || [] }));
        } catch {
          setPartyUnitsMap(prev => ({ ...prev, [id]: [] }));
        }
      }
    }
    setExpandedParties(newExpanded);
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortIcon = ({ col }: { col: SortKey }) => (
    <span className="ml-1 inline-block text-gray-400">
      {sortKey === col ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
    </span>
  );

  // Derive unique filter options
  const uniqueGroups = useMemo(() => [...new Set(partyData.map(p => p.group_name).filter(Boolean))] as string[], [partyData]);
  const uniqueStates = useMemo(() => [...new Set(partyData.map(p => p.state).filter(Boolean))] as string[], [partyData]);
  const uniqueTypes = useMemo(() => [...new Set(partyData.map(p => p.party_type).filter(Boolean))] as string[], [partyData]);

  const filteredAndSorted = useMemo(() => {
    let list = partyData.filter(p => {
      const q = searchTerm.toLowerCase();
      const matchSearch = !q ||
        p.pname?.toLowerCase().includes(q) ||
        p.city?.toLowerCase().includes(q) ||
        p.state?.toLowerCase().includes(q) ||
        p.items?.toLowerCase().includes(q);
      const matchGroup = !filterGroup || p.group_name === filterGroup;
      const matchState = !filterState || p.state === filterState;
      const matchType = !filterType || p.party_type === filterType;
      return matchSearch && matchGroup && matchState && matchType;
    });

    list = [...list].sort((a, b) => {
      const av = (a[sortKey] || "") as string;
      const bv = (b[sortKey] || "") as string;
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });

    return list;
  }, [partyData, searchTerm, filterGroup, filterState, filterType, sortKey, sortDir]);

  const selectClass = "rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-3 text-sm outline-none focus:border-blue-500";

  return (
    <div>
      <PageBreadcrumb pageTitle="Main Party Management" />
      <div className="space-y-6">
        <div className="flex gap-3 flex-wrap items-center">
          <Button size="sm" startIcon={<PlusIcon />} onClick={() => globalThis.location.href = '/admin/main-party-management/add-party'}>Add Main Party</Button>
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
                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party/upload-excel`, { method: 'POST', body: fd });
                  const data = await res.json();
                  if (res.ok) { alert(`Upload completed. Inserted: ${data.inserted}, Failed: ${data.failed.length}`); fetchParties(); }
                  else alert(`Upload failed: ${data.error || JSON.stringify(data)}`);
                } catch { alert('Error uploading file'); }
                finally { (document.getElementById('party-excel-upload') as HTMLInputElement).value = ''; }
              }}
              className="hidden"
            />
            <label htmlFor="party-excel-upload" className="inline-flex items-center px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-sm font-medium transition-all h-[40px]">
              📤 Upload Excel
            </label>
          </div>
        </div>

        <ComponentCard title="All Main Parties (With Associated Units)">
          {/* Search + Filters */}
          <div className="mb-4 flex flex-wrap gap-3 items-center">
            <input
              type="text"
              placeholder="Search by name, city, state, item..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 py-2 px-4 text-sm w-72 outline-none focus:border-blue-500"
            />
            <select value={filterGroup} onChange={e => setFilterGroup(e.target.value)} className={selectClass}>
              <option value="">All Groups</option>
              {uniqueGroups.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={filterState} onChange={e => setFilterState(e.target.value)} className={selectClass}>
              <option value="">All States</option>
              {uniqueStates.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className={selectClass}>
              <option value="">All Party Types</option>
              {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            {(searchTerm || filterGroup || filterState || filterType) && (
              <button onClick={() => { setSearchTerm(""); setFilterGroup(""); setFilterState(""); setFilterType(""); }} className="text-xs text-red-500 hover:text-red-700 underline">Clear Filters</button>
            )}
            <span className="ml-auto text-xs text-gray-400">{filteredAndSorted.length} of {partyData.length} parties</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1200px] table-auto">
              <thead className="border-b border-gray-200 dark:border-gray-800">
                <tr className="bg-gray-50 text-left text-xs font-semibold text-gray-500 dark:bg-gray-900 dark:text-gray-400 uppercase tracking-wider">
                  <th className="px-5 py-3 w-10"></th>
                  <th className="px-5 py-3 cursor-pointer hover:text-blue-600 select-none" onClick={() => handleSort("pname")}>
                    Main Party Name <SortIcon col="pname" />
                  </th>
                  <th className="px-5 py-3 cursor-pointer hover:text-blue-600 select-none" onClick={() => handleSort("group_name")}>
                    Group / Type <SortIcon col="group_name" />
                  </th>
                  <th className="px-5 py-3 cursor-pointer hover:text-blue-600 select-none" onClick={() => handleSort("state")}>
                    City / State <SortIcon col="state" />
                  </th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Handler</th>
                  <th className="px-5 py-3 cursor-pointer hover:text-blue-600 select-none" onClick={() => handleSort("items")}>
                    Items <SortIcon col="items" />
                  </th>
                  <th className="px-5 py-3 text-center">Units</th>
                  <th className="px-5 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={9} className="text-center py-10">Loading data...</td></tr>
                ) : filteredAndSorted.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-10 text-gray-400">No parties found matching your filters</td></tr>
                ) : (
                  filteredAndSorted.map((party, index) => {
                    const partyUnits = partyUnitsMap[party.id] || [];
                    const isExpanded = expandedParties.has(party.id);
                    return (
                      <React.Fragment key={party.id || index}>
                        <tr className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors">
                          <td className="px-5 py-4 cursor-pointer" onClick={() => toggleExpand(party.id)}>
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
                          <td className="px-5 py-4 text-sm font-medium">{party.city}{party.city && party.state ? ", " : ""}{party.state}</td>
                          <td className="px-5 py-4 text-sm font-medium">{party.contactno || "-"}</td>
                          <td className="px-5 py-4 text-sm font-medium">
                            <span className="block">{party.hname || "-"}</span>
                            <span className="text-xs text-gray-400">{party.desig}</span>
                          </td>
                          <td className="px-5 py-4 text-sm">
                            {party.items ? (
                              <div className="flex flex-wrap gap-1">
                                {party.items.split(",").map((item, i) => (
                                  <span key={i} className="inline-block bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 text-[10px] font-medium px-2 py-0.5 rounded-full">
                                    {item.trim()}
                                  </span>
                                ))}
                              </div>
                            ) : "-"}
                          </td>
                          <td className="px-5 py-4 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                              {isExpanded ? partyUnits.length : "?"} Units
                            </span>
                          </td>
                          <td className="px-5 py-4 text-center">
                            <button
                              onClick={async () => {
                                if (!confirm(`Delete ${party.pname}?`)) return;
                                try {
                                  const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party/${party.id}`, { method: 'DELETE' });
                                  if (res.ok) fetchParties();
                                  else alert('Delete failed');
                                } catch { alert('Delete failed'); }
                              }}
                              className="text-red-600 hover:text-red-900 p-1"
                            >
                              <TrashBinIcon className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                        {isExpanded && partyUnits.length > 0 && (
                          <tr className="bg-gray-50/50 dark:bg-gray-900/40">
                            <td colSpan={9} className="px-10 py-4">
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
                            <td colSpan={9} className="px-10 py-4 text-sm text-gray-400 italic">No units associated with this party.</td>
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