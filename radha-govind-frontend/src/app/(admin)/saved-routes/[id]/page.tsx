"use client";
import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ComponentCard from "@/components/common/ComponentCard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Loader from "@/components/ui/loader/Loader";
import Button from "@/components/ui/button/Button";

export default function SavedRouteDetailPage() {
  const params: any = useParams();
  const id = params.id;
  const [route, setRoute] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    async function fetchRoute() {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes/${id}`);
        if (res.ok) {
          const data = await res.json();
          setRoute(data.data || data);
        } else {
          console.error("Failed to fetch route");
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    if (id) fetchRoute();
  }, [id]);

  const shareUrl = route?.share_token 
    ? `${typeof globalThis !== 'undefined' ? globalThis.location.origin : ''}/share/${route.share_token}` 
    : null;

  async function handleRegenerateToken() {
    setUpdating(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes/${id}/regenerate-token`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        setRoute(data.data);
        alert("Share token regenerated successfully!");
      } else {
        alert("Failed to regenerate token");
      }
    } catch (err) {
      console.error(err);
      alert("Error regenerating token");
    } finally {
      setUpdating(false);
    }
  }

  async function handleRevokeToken() {
    if (!confirm("Are you sure? This will make the route private.")) return;
    setUpdating(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/saved-routes/${id}/revoke-token`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        setRoute(data.data);
        alert("Route is now private");
      } else {
        alert("Failed to revoke token");
      }
    } catch (err) {
      console.error(err);
      alert("Error revoking token");
    } finally {
      setUpdating(false);
    }
  }

  function copyToClipboard() {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (loading) return <div className="p-6 flex flex-col items-center justify-center min-h-[400px]"><Loader size="md" /><p className="mt-4 text-gray-600">Loading Route...</p></div>;
  if (!route) return <div className="p-6">Route not found.</div>;

  return (
    <div>
      <PageBreadcrumb pageTitle={`Route #${route.id}`} />
      <ComponentCard title="Route Details">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Origin:</strong>
              <p className="text-gray-600 dark:text-gray-400">{route.origin}</p>
            </div>
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Destination:</strong>
              <p className="text-gray-600 dark:text-gray-400">{route.destination}</p>
            </div>
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Distance:</strong>
              <p className="text-gray-600 dark:text-gray-400">{route.distance}</p>
            </div>
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Duration:</strong>
              <p className="text-gray-600 dark:text-gray-400">{route.duration}</p>
            </div>
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Cost:</strong>
              <p className="text-green-600 font-semibold">₹{route.cost}</p>
            </div>
            <div>
              <strong className="text-gray-700 dark:text-gray-300">Waypoints:</strong>
              <p className="text-gray-600 dark:text-gray-400">{route.waypoints || "None"}</p>
            </div>
          </div>

          {/* Privacy & Sharing Section */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-3">Privacy & Sharing</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Status: <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${
                    route.is_public 
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' 
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}>
                    {route.is_public ? 'Public' : 'Private'}
                  </span>
                </p>
              </div>

              {shareUrl && route.is_public && (
                <div>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Share Link:</p>
                  <div className="flex gap-2 items-center">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded bg-gray-50 dark:bg-gray-800 text-sm text-gray-600 dark:text-gray-400"
                    />
                    <Button
                      size="sm"
                      variant={copied ? "primary" : "outline"}
                      onClick={copyToClipboard}
                      className={copied ? "bg-green-600 text-white" : ""}
                    >
                      {copied ? "✓ Copied" : "Copy"}
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                {route.is_public ? (
                  <>
                    <Button
                      size="sm"
                      onClick={handleRegenerateToken}
                      disabled={updating}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {updating ? "Updating..." : "🔄 Regenerate Link"}
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleRevokeToken}
                      disabled={updating}
                      variant="outline"
                      className="text-red-600 border-red-300"
                    >
                      {updating ? "Updating..." : "🔒 Make Private"}
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    onClick={handleRegenerateToken}
                    disabled={updating}
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {updating ? "Updating..." : "🔓 Make Public & Generate Link"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </ComponentCard>
    </div>
  );
}
