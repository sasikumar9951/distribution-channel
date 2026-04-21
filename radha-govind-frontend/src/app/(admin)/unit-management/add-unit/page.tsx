"use client";
import React, { useState, useRef, useEffect } from "react";
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from "@react-google-maps/api";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { useRouter } from "next/navigation"; // Redirect பண்ண

// Party interface
interface Party {
  id: number;
  pname: string;
}

interface Product {
  id: number;
  name: string;
}

interface Handler {
  handler_name: string;
  designation: string;
  mobile: string;
  email: string;
}

export default function AddLocationPage() {
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: "",
    party_id: "" as number | "",
    location: "",
    address: "",
    gst_no: "",
    is_overseas: false,
    foreign_port: "",
    ocean_freight: 0,
    cha_charges: 0,
    coords: "",
    google_link: "",
    designation: "",
    item_id: "" as number | "",
    broker_name: "",
    unit_group: "",
    comments: "",
    state: ""
  });
  const [handlers, setHandlers] = useState<Handler[]>([
    { handler_name: "", designation: "", mobile: "", email: "" }
  ]);
  const [products, setProducts] = useState<Product[]>([]);
  const [newCoords, setNewCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [parties, setParties] = useState<Party[]>([]);
  const [loadingParties, setLoadingParties] = useState(true);
  const mapRef = useRef<google.maps.Map | null>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const defaultCenter = { lat: 21.1458, lng: 79.0882 };

  const onPlaceChanged = () => {
    if (autocompleteRef.current !== null) {
      const place = autocompleteRef.current.getPlace();
      if (place.geometry && place.geometry.location) {
        const lat = place.geometry.location.lat();
        const lng = place.geometry.location.lng();
        setNewCoords({ lat, lng });

        // Extract city from address_components
        let city = "";
        place.address_components?.forEach((comp) => {
          if (comp.types.includes("locality")) city = comp.long_name;
        });

        setFormData((prev) => ({
          ...prev,
          address: place.formatted_address || "",
          location: city || prev.location,
        }));

        mapRef.current?.panTo({ lat, lng });
        mapRef.current?.setZoom(15);
      }
    }
  };

  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "",
    libraries: ["places"],
  });

  // Fetch parties on component mount
  useEffect(() => {
    const fetchParties = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/party?limit=1000`);
        if (response.ok) {
          const result = await response.json();
          setParties(result.data || []);
        }
      } catch (error) {
        console.error("Error fetching parties:", error);
      } finally {
        setLoadingParties(false);
      }
    };

    const fetchProducts = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/products?limit=1000`);
        if (response.ok) {
          const result = await response.json();
          setProducts(result.data || []);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };

    fetchParties();
    fetchProducts();
  }, []);

  const addHandler = () => {
    setHandlers([...handlers, { handler_name: "", designation: "", mobile: "", email: "" }]);
  };

  const removeHandler = (index: number) => {
    const newHandlers = [...handlers];
    newHandlers.splice(index, 1);
    setHandlers(newHandlers);
  };

  const updateHandler = (index: number, field: keyof Handler, value: string) => {
    const newHandlers = [...handlers];
    newHandlers[index][field] = value;
    setHandlers(newHandlers);
  };

  const handleSaveLocation = async () => {
    if (!formData.party_id) {
      alert("Please select a Party");
      return;
    }

    setIsSaving(true);
    const payload = {
      ...formData,
      handlers,
      coords: newCoords ? `${newCoords.lat},${newCoords.lng}` : ""
    };

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (response.ok) {
        alert("Location added successfully!");
        // Save ஆனதும் View Page-க்கு திருப்பி அனுப்புகிறோம்
        router.push('/unit-management');
      } else {
        alert("Error: " + (result.error || result.message));
      }
    } catch (error) {
      console.error("Save Error:", error);
      alert("An error occurred while saving.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Add New Location" />
      <div className="grid grid-cols-1 gap-9 sm:grid-cols-1">
        <div className="flex flex-col gap-9">
          <ComponentCard title="Location Details">
            <form onSubmit={(e) => e.preventDefault()} className="space-y-6 p-6.5">
              {/* Map & Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <Label>Search Location (Google Places Autocomplete)</Label>
                  {isLoaded && (
                    <Autocomplete
                      onLoad={(autocomplete) => {
                        autocompleteRef.current = autocomplete;
                      }}
                      onPlaceChanged={onPlaceChanged}
                    >
                      <input
                        type="text"
                        placeholder="Search for a city, port, or landmark..."
                        className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                      />
                    </Autocomplete>
                  )}
                </div>
                <div className="md:col-span-2 w-full h-80 rounded-xl border border-gray-200 shadow-inner overflow-hidden relative">
                  {isLoaded ? (
                    <GoogleMap
                      mapContainerStyle={{ width: "100%", height: "100%" }}
                      center={newCoords || defaultCenter}
                      zoom={newCoords ? 14 : 5}
                      onLoad={(map) => { mapRef.current = map; }}
                      onClick={(e) => {
                        const lat = e.latLng?.lat() ?? 0;
                        const lng = e.latLng?.lng() ?? 0;
                        setNewCoords({ lat, lng });
                        const geocoder = new globalThis.google.maps.Geocoder();
                        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                          if (status === "OK" && results?.[0]) {
                            setFormData(prev => ({ ...prev, address: results[0].formatted_address }));
                          }
                        });
                      }}
                    >
                      {newCoords && <Marker position={newCoords} />}
                    </GoogleMap>
                  ) : <div className="w-full h-full bg-gray-50 flex items-center justify-center font-medium text-gray-400 italic">Map Loading...</div>}
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Unit Nick Name*</Label>
                    <Input type="text" placeholder="E.g., Chennai Port" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} />
                  </div>
                  <div>
                    <Label>Main Party Name*</Label>
                    <select
                      value={formData.party_id}
                      onChange={(e) => setFormData({...formData, party_id: e.target.value === "" ? "" : Number(e.target.value)})}
                      className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800"
                    >
                      <option value="">-- Select a Party --</option>
                      {parties.map(p => <option key={p.id} value={p.id}>{p.pname}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Unit Address*</Label>
                    <Input type="text" placeholder="Select from map or enter address" value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>City / Unit*</Label>
                      <Input type="text" placeholder="E.g., Jabalpur" value={formData.location} onChange={(e) => setFormData({...formData, location: e.target.value})} />
                    </div>
                    <div>
                      <Label>State*</Label>
                      <Input type="text" placeholder="E.g., Madhya Pradesh" value={formData.state} onChange={(e) => setFormData({...formData, state: e.target.value})} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Advanced Unit Details */}
              <div className="border-t border-gray-100 dark:border-gray-800 pt-6">
                <h4 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-6">Unit Profiling</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <Label>Broker Name</Label>
                    <Input type="text" placeholder="E.g., Sharma Logistics" value={formData.broker_name} onChange={(e) => setFormData({...formData, broker_name: e.target.value})} />
                  </div>
                  <div>
                    <Label>Unit Group</Label>
                    <Input type="text" placeholder="E.g., North Region" value={formData.unit_group} onChange={(e) => setFormData({...formData, unit_group: e.target.value})} />
                  </div>
                  <div>
                    <Label>GST Number</Label>
                    <Input type="text" placeholder="22AAAAA0000A1Z5" value={formData.gst_no} onChange={(e) => setFormData({...formData, gst_no: e.target.value})} />
                  </div>
                </div>
                <div className="mt-4">
                  <Label>Comments / Internal Notes</Label>
                  <textarea 
                    value={formData.comments} 
                    onChange={(e) => setFormData({...formData, comments: e.target.value})}
                    placeholder="Add any specific instructions or notes for this unit..."
                    className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 dark:border-gray-700 min-h-[100px]"
                  />
                </div>
              </div>

              {/* Handler Details Section */}
              <div className="border-t border-gray-100 dark:border-gray-800 pt-6">
                <div className="space-y-4">
                  <div>
                    <Label>Google Maps Link</Label>
                    <Input type="text" placeholder="https://maps.google.com/..." value={formData.google_link} onChange={(e) => setFormData({...formData, google_link: e.target.value})} />
                  </div>
                  <div>
                    <Label>Default Product / Item</Label>
                    <select
                      value={formData.item_id}
                      onChange={(e) => setFormData({...formData, item_id: e.target.value === "" ? "" : Number(e.target.value)})}
                      className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 h-[50px]"
                    >
                      <option value="">-- Select a Product --</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-4">
                   <div>
                      <Label>Unit Code (Auto)</Label>
                      <Input type="text" placeholder="P?U?" value={formData.party_id ? `P${formData.party_id}Ux` : ""} disabled />
                   </div>
                   <div>
                      <Label>Designation (Internal)</Label>
                      <Input type="text" placeholder="E.g., Logistics Hub" value={formData.designation} onChange={(e) => setFormData({...formData, designation: e.target.value})} />
                   </div>
                </div>
              </div>

              {/* Handler Details Section */}
              <div className="border-t border-gray-100 dark:border-gray-800 pt-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-gray-400">Handler Details</h4>
                  <Button size="sm" variant="outline" onClick={addHandler}>+ Add More Handler</Button>
                </div>
                
                {handlers.map((handler, index) => (
                  <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 p-4 border border-gray-50 rounded-lg dark:border-gray-700">
                    <div>
                      <Label>Handler Name</Label>
                      <Input type="text" value={handler.handler_name} onChange={(e) => updateHandler(index, "handler_name", e.target.value)} />
                    </div>
                    <div>
                      <Label>Designation</Label>
                      <select 
                        value={handler.designation} 
                        onChange={(e) => updateHandler(index, "designation", e.target.value)}
                        className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 outline-none focus:border-blue-500 transition-all dark:bg-gray-800 dark:border-gray-700 h-[50px] text-sm"
                      >
                        <option value="">Select Role</option>
                        <option value="Logistics Manager">Logistics Manager</option>
                        <option value="Procurement Head">Procurement Head</option>
                        <option value="Unit In-charge">Unit In-charge</option>
                        <option value="Plant Head">Plant Head</option>
                        <option value="Accountant">Accountant</option>
                        <option value="Sales Rep">Sales Rep</option>
                      </select>
                    </div>
                    <div>
                      <Label>Mobile</Label>
                      <Input type="text" value={handler.mobile} onChange={(e) => updateHandler(index, "mobile", e.target.value)} />
                    </div>
                    <div className="relative">
                      <Label>Email</Label>
                      <div className="flex gap-2">
                         <Input type="email" value={handler.email} onChange={(e) => updateHandler(index, "email", e.target.value)} />
                         {handlers.length > 1 && (
                            <button onClick={() => removeHandler(index)} className="text-red-500 hover:text-red-700 px-2">✕</button>
                         )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* International Logistics Section */}
              <div className="border-t border-gray-100 dark:border-gray-800 pt-6">
                <div className="flex items-center justify-between mb-4">
                   <h4 className="text-sm font-bold uppercase tracking-wider text-gray-400">International Logistics</h4>
                   <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={formData.is_overseas} onChange={(e) => setFormData({...formData, is_overseas: e.target.checked})} className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
                      <span className="text-sm font-medium text-gray-600">Is Overseas?</span>
                   </label>
                </div>
                {formData.is_overseas && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div>
                      <Label>Foreign Port</Label>
                      <Input type="text" value={formData.foreign_port} onChange={(e) => setFormData({...formData, foreign_port: e.target.value})} />
                    </div>
                    <div>
                      <Label>Ocean Freight (USD/INR)</Label>
                      <Input type="number" value={formData.ocean_freight} onChange={(e) => setFormData({...formData, ocean_freight: Number(e.target.value)})} />
                    </div>
                    <div>
                      <Label>CHA Charges</Label>
                      <Input type="number" value={formData.cha_charges} onChange={(e) => setFormData({...formData, cha_charges: Number(e.target.value)})} />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4 justify-end pt-8">
                <Button size="sm" variant="outline" onClick={() => router.back()}>Cancel</Button>
                <Button size="sm" onClick={handleSaveLocation} disabled={isSaving}>{isSaving ? "Saving..." : "Save Unit Details"}</Button>
              </div>
            </form>
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}