"use client";
import React, { useState } from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation";

const API = process.env.NEXT_PUBLIC_API_BASE;
const selectClass = "w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 dark:border-gray-600";

export default function AddTransportPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [ddOptions, setDdOptions] = useState<Record<string, any[]>>({});
  const [formData, setFormData] = useState({
    tname: "",
    tnickname: "",
    city: "",
    state: "",
    hname: "",
    mobile: "",
    lorrytype: "",
    loadings: "",
    destinations: "",
    nick_name: "",
    handler_name: "",
    email: "",
    carrier_type_category: "",
    operating_regions: "",
    complete_address: "",
  });

  React.useEffect(() => {
    fetch(`${API}/api/master-data/dropdown-options`)
      .then(res => res.json())
      .then(data => { if (data?.grouped) setDdOptions(data.grouped); })
      .catch(() => {});
  }, []);

  const getOpts = (cat: string) => ddOptions[cat] || [];

  const [contacts, setContacts] = useState([
    { name: "", mobile: "", designation: "" }
  ]);

  const handleInputChange = (e: any) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const addContact = () => {
    setContacts([...contacts, { name: "", mobile: "", designation: "" }]);
  };

  const removeContact = (index: number) => {
    const newContacts = [...contacts];
    newContacts.splice(index, 1);
    setContacts(newContacts);
  };

  const updateContact = (index: number, field: string, value: string) => {
    const newContacts = [...contacts];
    (newContacts[index] as any)[field] = value;
    setContacts(newContacts);
  };

  const handleSaveTransport = async () => {
    if (!formData.tname.trim()) {
      alert("Transport Name is required");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        `${API}/api/transport`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...formData, contacts }),
        }
      );

      if (res.ok) {
        alert("Transport saved successfully!");
        router.back();
      } else {
        alert("Failed to save transport");
      }
    } catch (err) {
      console.error("Error saving transport:", err);
      alert("Error connecting to server");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Add Transport" />
      <div className="space-y-6">
        <ComponentCard title="Add New Transport">
          <form className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <Label>Transporter Official Name*</Label>
                <Input
                  type="text"
                  name="tname"
                  value={formData.tname}
                  onChange={handleInputChange}
                  placeholder="E.g., SRS Travels & Logistics"
                  required
                />
              </div>

              <div>
                <Label>Nickname (Internal)</Label>
                <Input
                  type="text"
                  name="nick_name"
                  value={formData.nick_name}
                  onChange={handleInputChange}
                  placeholder="E.g., SRS Main"
                />
              </div>

              <div>
                <Label>City</Label>
                <Input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <Label>State</Label>
                <Input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleInputChange}
                />
              </div>

              <div>
                <Label>Lorry Type</Label>
                <Input
                  type="text"
                  name="lorrytype"
                  value={formData.lorrytype}
                  onChange={handleInputChange}
                  placeholder="E.g., 10 Wheeler, 12 Wheeler"
                />
              </div>

              <div>
                <Label>Carrier Category</Label>
                <select name="carrier_type_category" value={formData.carrier_type_category} onChange={handleInputChange} className={selectClass}>
                  <option value="">-- Select Carrier Category --</option>
                  {getOpts("transport_carrier_type").map((o: any) => <option key={o.id} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                />
              </div>

              <div className="col-span-1 md:col-span-2">
                <Label>Complete Address</Label>
                <Input
                  type="text"
                  name="complete_address"
                  value={formData.complete_address}
                  onChange={handleInputChange}
                  placeholder="Full registered address"
                />
              </div>

              <div className="col-span-1 md:col-span-2">
                <Label>Operating Regions</Label>
                <Input
                  type="text"
                  name="operating_regions"
                  value={formData.operating_regions}
                  onChange={handleInputChange}
                  placeholder="E.g., Rajasthan, Gujarat, Maharashtra"
                />
              </div>


              <div className="col-span-1 md:col-span-2">
                 <Label>Service Areas (Destinations)</Label>
                 <Input
                   type="text"
                   name="destinations"
                   value={formData.destinations}
                   onChange={handleInputChange}
                   placeholder="E.g., Nagpur, Indore, Jabalpur, Mumbai"
                 />
              </div>
            </div>

            {/* Contacts Section */}
            <div className="border-t pt-6 mt-6">
               <div className="flex justify-between items-center mb-4">
                  <h4 className="text-lg font-semibold">Contact Persons (Handlers)</h4>
                  <Button type="button" size="sm" variant="outline" onClick={addContact}>+ Add Contact</Button>
               </div>
               
               {contacts.map((contact, index) => (
                  <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 border rounded-lg mb-4 bg-gray-50 dark:bg-gray-900">
                     <div>
                        <Label>Name</Label>
                        <Input type="text" value={contact.name} onChange={(e) => updateContact(index, "name", e.target.value)} />
                     </div>
                     <div>
                        <Label>Mobile</Label>
                        <Input type="text" value={contact.mobile} onChange={(e) => updateContact(index, "mobile", e.target.value)} />
                     </div>
                     <div>
                        <Label>Designation</Label>
                        <Input type="text" value={contact.designation} onChange={(e) => updateContact(index, "designation", e.target.value)} />
                     </div>
                     <div className="flex items-end">
                        {contacts.length > 1 && (
                           <Button type="button" size="sm" variant="outline" className="text-red-500 border-red-500 hover:bg-red-50 mb-1" onClick={() => removeContact(index)}>Remove</Button>
                        )}
                     </div>
                  </div>
               ))}
            </div>

            <div className="flex gap-4 justify-end mt-8">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSaveTransport}
                className="bg-blue-600 text-white"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Transporter"}
              </Button>
            </div>
          </form>
        </ComponentCard>
      </div>
    </div>
  );
}
