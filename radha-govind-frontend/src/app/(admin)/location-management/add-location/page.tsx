        "use client";
import React, { useState, useRef, useEffect } from "react";
import { GoogleMap, useJsApiLoader, Marker } from "@react-google-maps/api";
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
  city: string;
  state: string;
}

export default function AddLocationPage() {
  const router = useRouter();
  
  // Form States
  const [newLocationName, setNewLocationName] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState<number | "">("");
  const [newLocation, setNewLocation] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newCoords, setNewCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [parties, setParties] = useState<Party[]>([]);
  const [loadingParties, setLoadingParties] = useState(true);
  const mapRef = useRef<google.maps.Map | null>(null);
  const defaultCenter = { lat: 21.1458, lng: 79.0882 };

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
        } else {
          console.error("Failed to fetch parties");
        }
      } catch (error) {
        console.error("Error fetching parties:", error);
      } finally {
        setLoadingParties(false);
      }
    };

    fetchParties();
  }, []);

  const handleSaveLocation = async () => {
    if (!selectedPartyId) {
      alert("Please select a Party");
      return;
    }

    setIsSaving(true);
    
    const newPlantData = {
      name: newLocationName,
      party_id: selectedPartyId,
      location: newLocation,
      address: newAddress,
    };

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newPlantData),
      });

      const result = await response.json();

      if (response.ok) {
        alert("Location added successfully!");
        // Save ஆனதும் View Page-க்கு திருப்பி அனுப்புகிறோம்
        router.push('/location-management'); 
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
            <form onSubmit={(e) => e.preventDefault()}>
              <div className="p-6.5">
                
                {/* Interactive Map - click to set marker */}
                <div className="w-full h-64 mb-5 rounded-lg overflow-hidden">
                  {isLoaded ? (
                    <GoogleMap
                      mapContainerStyle={{ width: "100%", height: "100%" }}
                      center={newCoords || defaultCenter}
                      zoom={newCoords ? 12 : 5}
                      onLoad={(map) => { mapRef.current = map; }}
                      onClick={(e) => {
                        const lat = e.latLng?.lat() ?? 0;
                        const lng = e.latLng?.lng() ?? 0;
                        setNewCoords({ lat, lng });
                        // Reverse geocode to populate address when possible
                        try {
                          const geocoder = new globalThis.google.maps.Geocoder();
                          geocoder.geocode({ location: { lat, lng } }, (results, status) => {
                            if (status === "OK" && results && results[0]) {
                              setNewAddress(results[0].formatted_address || "");
                            }
                          });
                        } catch (err) {
                          // ignore geocode errors
                        }
                      }}
                    >
                      {newCoords && <Marker position={newCoords} />}
                    </GoogleMap>
                  ) : (
                    <div className="w-full h-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                      <p className="text-gray-500">Google Map Here (Requires API Key)</p>
                    </div>
                  )}
                </div>

                <div className="mb-4.5 flex flex-col gap-6 xl:flex-row">
                  <div className="w-full xl:w-1/2">
                    <Label>Location Name*</Label>
                    <Input 
                      type="text" 
                      placeholder="E.g., Chennai Port" 
                      value={newLocationName}
                      onChange={(e) => setNewLocationName(e.target.value)}
                    />
                  </div>

                  <div className="w-full xl:w-1/2">
                    <Label>Party*</Label>
                    {loadingParties ? (
                      <div className="w-full px-5 py-3 rounded-lg border border-gray-300 bg-gray-50 dark:bg-gray-800 text-gray-500">
                        Loading parties...
                      </div>
                    ) : (
                      <select 
                        value={selectedPartyId}
                        onChange={(e) => setSelectedPartyId(e.target.value === "" ? "" : Number.parseInt(e.target.value))}
                        className="w-full rounded-lg border border-gray-300 bg-transparent py-3 px-5 text-black outline-none transition focus:border-blue-500 active:border-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:border-blue-500"
                      >
                        <option value="">-- Select a Party --</option>
                        {parties.map((party) => (
                          <option key={party.id} value={party.id}>
                            {party.pname} {party.city ? `(${party.city}, ${party.state})` : ""}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="mb-4.5">
                  <Label>Address*</Label>
                  <Input 
                    type="text" 
                    placeholder="Map la select pannunga..." 
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                  />
                </div>

                <div className="mb-4.5">
                  <Label>Location / City*</Label>
                  <Input 
                    type="text" 
                    placeholder="E.g., Jabalpur, Madhya Pradesh" 
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                  />
                </div>

                <div className="flex gap-4 justify-end">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => router.back()} // Cancel பண்ணா பின்னாடி போகும்
                  >
                    Cancel
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={handleSaveLocation} 
                    disabled={isSaving}
                  >
                    {isSaving ? "Saving..." : "Save Location"}
                  </Button>
                </div>
              </div>
            </form>
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}