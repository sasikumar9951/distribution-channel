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

type Plant = {
  id?: number;
  name: string;
  party: string;
  location: string;
  address: string;
  "Handler Name"?: string;
  "Handler Mobile"?: string;
  "Handler E-Mail"?: string;
  gstNo?: string;
};

export default function LocationManagementPage()
{
  const [ locations, setLocations ] = useState<Plant[]>( [] );
  const [ isLoading, setIsLoading ] = useState( true );
  const [ isModalOpen, setIsModalOpen ] = useState( false );
  const [ isSubmitting, setIsSubmitting ] = useState( false );

  // Form State
  const initialForm = { name: "", party: "", location: "", address: "", handler_name: "", handler_mobile: "", handler_email: "", gst_no: "" };
  const [ formData, setFormData ] = useState( initialForm );

  // Fetch Data
  const fetchLocations = () =>
  {
    setIsLoading( true );
    fetch( `${process.env.NEXT_PUBLIC_API_BASE}/api/plant` )
      .then( ( res ) => res.json() )
      .then( ( data ) =>
      {
        setLocations( data.data || [] );
        setIsLoading( false );
      } )
      .catch( ( err ) =>
      {
        console.error( "Fetch Error:", err );
        setIsLoading( false );
      } );
  };

  useEffect( () =>
  {
    fetchLocations();
  }, [] );

  // Handle Submit
  const handleSubmit = async ( e: React.FormEvent ) =>
  {
    e.preventDefault();
    setIsSubmitting( true );
    try
    {
      const res = await fetch( `${process.env.NEXT_PUBLIC_API_BASE}/api/plant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify( formData ),
      } );
      if ( res.ok )
      {
        alert( "Location Added Successfully!" );
        setIsModalOpen( false );
        setFormData( initialForm );
        fetchLocations();
      } else
      {
        alert( "Failed to add location" );
      }
    } catch ( err )
    {
      console.error( err );
      alert( "Error connecting to server" );
    } finally
    {
      setIsSubmitting( false );
    }
  };

  const handleInputChange = ( e: React.ChangeEvent<HTMLInputElement> ) =>
  {
    setFormData( { ...formData, [ e.target.name ]: e.target.value } );
  };

  return (
    <div>
      <PageBreadcrumb pageTitle="Location Management" />
      <div className="space-y-6">
        {/* Navigation Buttons */}
        <div className="flex gap-3 flex-wrap">
          <Button 
            size="sm" 
            startIcon={<PlusIcon />} 
            onClick={() => globalThis.location.href = '/admin/location-management/add-location'}
          >
            Add Location
          </Button>
          <Button 
            size="sm" 
            variant="outline"
            onClick={() => globalThis.location.href = '/admin/location-management/view-location'}
          >
            View All Locations
          </Button>
        </div>

        <ComponentCard title="Plant / Locations List">
          <div className="mb-4 flex justify-end">
            <Button size="sm" startIcon={<PlusIcon />} onClick={() => setIsModalOpen( true )}>
              Add New Location
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full min-w-[1000px] table-auto">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
                <tr className="text-left text-sm font-medium text-gray-700 dark:text-white">
                  <th className="px-5 py-4">Name</th>
                  <th className="px-5 py-4">Party</th>
                  <th className="px-5 py-4">Location</th>
                  <th className="px-5 py-4">Address</th>
                  <th className="px-5 py-4">Handler</th>
                  <th className="px-5 py-4">Mobile</th>
                  <th className="px-5 py-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={6} className="text-center py-10">Loading...</td></tr>
                ) : (
                  locations.map( ( loc, idx ) => (
                    <tr key={plant.id || idx} className="border-b border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900">
                      <td className="px-5 py-4 text-sm font-medium text-gray-800 dark:text-white">{loc.name}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.party}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.location}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc.address}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc[ "Handler Name" ] || "-"}</td>
                      <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{loc[ "Handler Mobile" ] || "-"}</td>
                      <td className="px-5 py-4 text-center">
                        {loc.id ? (
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this location?')) return;
                              try {
                                const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/plant/${loc.id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  fetchLocations();
                                } else {
                                  alert('Delete failed');
                                }
                              } catch (err) { console.error(err); alert('Delete failed'); }
                            }}
                            className="inline-flex items-center justify-center p-2 rounded text-red-600 hover:bg-red-50 ml-3"
                            title="Delete"
                          >
                            <TrashBinIcon className="w-4 h-4" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ) )
                )}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      </div>

      {/* ADD MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen( false )} className="max-w-2xl">
        <div className="p-6">
          <h3 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white">Add Location</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="col-span-1"><Label>Location Name*</Label><Input type="text" name="name" value={formData.name} onChange={handleInputChange}/></div>
            <div className="col-span-1"><Label>Party Name</Label><Input type="text" name="party" value={formData.party} onChange={handleInputChange} /></div>
            <div className="col-span-1"><Label>City / Location</Label><Input type="text" name="location" value={formData.location} onChange={handleInputChange} /></div>
            <div className="col-span-1"><Label>GST No</Label><Input type="text" name="gst_no" value={formData.gst_no} onChange={handleInputChange} /></div>
            <div className="col-span-2"><Label>Full Address</Label><Input type="text" name="address" value={formData.address} onChange={handleInputChange} /></div>

            <div className="col-span-2 border-t pt-4 mt-2"><p className="font-semibold text-gray-700 dark:text-gray-300">Contact Handler Details</p></div>

            <div className="col-span-1"><Label>Handler Name</Label><Input type="text" name="handler_name" value={formData.handler_name} onChange={handleInputChange} /></div>
            <div className="col-span-1"><Label>Handler Mobile</Label><Input type="text" name="handler_mobile" value={formData.handler_mobile} onChange={handleInputChange} /></div>
            <div className="col-span-2"><Label>Handler Email</Label><Input type="email" name="handler_email" value={formData.handler_email} onChange={handleInputChange} /></div>

            <div className="col-span-2 flex justify-end gap-3 mt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen( false )}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Location"}</Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}