"use client"; 
import React, { useState, useEffect } from "react"; 
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button"; 
import { PlusIcon } from "@/icons";
import { TrashBinIcon } from "@/icons";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";

type Party = {
  id?: number;
  pname: string;
  bname: string;
  businesstype: string;
  partytype: string;
  address: string;
  local: string;
  city: string;
  state: string;
  pincode: string;
  contactno: string;
  hname: string;
  desig: string;
  hNo: string;
  email: string;
  msmestatus: string;
  items: string;
  group: string;
};

export default function PartySectionPage() {
  const [partyData, setPartyData] = useState<Party[]>([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initialForm: Party = {
    pname: "",
    bname: "",
    businesstype: "",
    partytype: "",
    address: "",
    local: "",
    city: "",
    state: "",
    pincode: "",
    contactno: "",
    hname: "",
    desig: "",
    hNo: "",
    email: "",
    msmestatus: "",
    items: "",
    group: "",
  };
  const [formData, setFormData] = useState<Party>(initialForm);

  const fetchParties = () => {
    setIsLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party`)
      .then((response) => response.json())
      .then((data) => {
        if (data.data) {
          setPartyData(data.data);
        } else {
          console.error("API Error:", data.message || "Unknown error");
          setPartyData([]);
        }
        setIsLoading(false);
      })
      .catch((error) => {
        console.error("Fetch Error:", error);
        setIsLoading(false);
        setPartyData([]);
      });
  };

  useEffect(() => {
    fetchParties();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        alert("Party Added Successfully!");
        setIsModalOpen(false);
        setFormData(initialForm);
        fetchParties();
      } else {
        alert("Failed to add party");
      }
    } catch (err) {
      console.error(err);
      alert("Error connecting to server");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Party Section" />
      <div className="space-y-6">
        {/* Navigation Buttons */}
        <div className="flex gap-3 flex-wrap">
          <Button 
            size="sm" 
            startIcon={<PlusIcon />} 
            onClick={() => globalThis.location.href = '/admin/party-section/add-party'}
          >
            Add Party
          </Button>
          <Button 
            size="sm" 
            variant="outline"
            onClick={() => globalThis.location.href = '/admin/party-section/view-party'}
          >
            View All Parties
          </Button>
        </div>

        <ComponentCard title="All Parties (Customers & Clients)">
          <div className="mb-4 flex justify-end">
            <Button
              size="sm"
              variant="primary"
              startIcon={<PlusIcon />}
              onClick={() => {
                console.log("Add New Party clicked!");
              }}
            >
              Add New Party
            </Button>
          </div>

          {/* --- ITHA UPDATE PANNIRUKOM (TABLE) --- */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            {/* min-w-[1800px] nu maathirukom, ella columns theriyurathuku */}
            <table className="w-full min-w-[1800px] table-auto">
              {/* Table Header */}
              <thead className="border-b border-gray-200 dark:border-gray-800">
                <tr className="bg-gray-50 text-left text-sm font-medium text-gray-700 dark:bg-gray-900 dark:text-white/90">
                  <th className="px-5 py-4">Party Name</th>
                  <th className="px-5 py-4">Business Name</th>
                  <th className="px-5 py-4">Business Type</th>
                  <th className="px-5 py-4">Party Type</th>
                  <th className="px-5 py-4">Address</th>
                  <th className="px-5 py-4">City</th>
                  <th className="px-5 py-4">State</th>
                  <th className="px-5 py-4">Pincode</th>
                  <th className="px-5 py-4">Contact</th>
                  <th className="px-5 py-4">Handler</th>
                  <th className="px-5 py-4">MSME</th>
                  <th className="px-5 py-4">Items</th>
                  <th className="px-5 py-4">Group</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              {/* Table Body */}
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={17} className="text-center py-10">Loading data...</td>
                  </tr>
                ) : (
                  partyData.map((party, index) => (
                    <tr 
                      key={party.id || index} 
                      className="border-b border-gray-200 dark:border-gray-800"
                    >
                      <td className="px-5 py-4">{party.pname}</td>
                      <td className="px-5 py-4">{party.bname}</td>
                      <td className="px-5 py-4">{party.businesstype}</td>
                      <td className="px-5 py-4">{party.partytype}</td>
                      <td className="px-5 py-4">{party.address}</td>
                      <td className="px-5 py-4">{party.city}</td>
                      <td className="px-5 py-4">{party.state}</td>
                      <td className="px-5 py-4">{party.pincode}</td>
                      <td className="px-5 py-4">{party.contactno}</td>
                      <td className="px-5 py-4">{party.hname}</td>
                      <td className="px-5 py-4">{party.msmestatus}</td>
                      <td className="px-5 py-4">{party.items}</td>
                      <td className="px-5 py-4">{party.group}</td>
                      <td className="px-5 py-4">
                        {/** Only show delete when id exists on record */}
                        {(party as any).id ? (
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this party?')) return;
                              try {
                                const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party/${(party as any).id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  location.reload();
                                } else {
                                  alert('Delete not supported or failed');
                                }
                              } catch (err) {
                                console.error(err);
                                alert('Delete failed');
                              }
                            }}
                            className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50 ml-3"
                            title="Delete"
                          >
                            <img src="/icons/trash.svg" alt="delete" className="w-4 h-4" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
        </ComponentCard>
      </div>
    </div>
  );
}