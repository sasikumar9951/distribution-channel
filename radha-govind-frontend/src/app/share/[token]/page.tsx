"use client";
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Loader from "@/components/ui/loader/Loader";

export default function SharedRoutePage() {
  const params: any = useParams();
  const token = params.token;
  const [route, setRoute] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchShared() {
      setLoading(true);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes/share/token/${token}`);
        if (res.ok) {
          const data = await res.json();
          setRoute(data.data || null);
        } else {
          const txt = await res.text();
          setError(`Failed to fetch shared route: ${txt}`);
        }
      } catch (err: any) {
        setError(err.message || "Unknown error");
      } finally {
        setLoading(false);
      }
    }

    if (token) fetchShared();
  }, [token]);

  if (loading) return <div className="p-6 flex flex-col items-center justify-center min-h-[400px]"><Loader size="md" /><p className="mt-4 text-gray-600">Loading shared route...</p></div>;
  if (error) return <div className="p-6 text-red-600">{error}</div>;
  if (!route) return <div className="p-6">Shared route not found or not public.</div>;

  // Build a Google Maps directions link as a convenience
  const gmapsLinkBase = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    route.origin || ""
  )}&destination=${encodeURIComponent(route.destination || "")}`;

  const gmapsLink = route.waypoints
    ? `${gmapsLinkBase}&waypoints=${encodeURIComponent(route.waypoints)}`
    : gmapsLinkBase;

  return (
    <div className="p-6">
      <h2 className="text-2xl font-semibold mb-3">Shared Route #{route.id}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <strong>Origin:</strong>
          <p className="text-gray-700">{route.origin}</p>
        </div>
        <div>
          <strong>Destination:</strong>
          <p className="text-gray-700">{route.destination}</p>
        </div>
        <div>
          <strong>Distance:</strong>
          <p className="text-gray-700">{route.distance || "N/A"}</p>
        </div>
        <div>
          <strong>Duration:</strong>
          <p className="text-gray-700">{route.duration || "N/A"}</p>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <strong>Cost:</strong>
          <p className="text-green-600 font-semibold">{route.cost ? `₹${route.cost}` : "N/A"}</p>
        </div>
        <div className="col-span-1 sm:col-span-2">
          <strong>Waypoints:</strong>
          <p className="text-gray-700">{route.waypoints || "None"}</p>
        </div>
      </div>

      <div className="mt-4">
        <a href={gmapsLink} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded bg-blue-600 text-white">Open in Google Maps</a>
      </div>
    </div>
  );
}
