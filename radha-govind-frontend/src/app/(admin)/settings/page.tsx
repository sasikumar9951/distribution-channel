"use client";
import React from "react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import { TableIcon, ListIcon, BoxIcon, GroupIcon } from "@/icons";

export default function SettingsDashboard() {
  const settingsCategories = [
    {
      title: "Master Data Management",
      icon: <TableIcon className="w-6 h-6" />,
      description: "Manage Products, Parties, and Units in bulk.",
      links: [
        { label: "Product Specifications", href: "/admin/master-database/products" },
        { label: "Daily Pricing Pipeline", href: "/admin/master-database/pricing" },
        { label: "Bulk Upload/Download", href: "/admin/master-database/bulk" }
      ]
    },
    {
      title: "Logistics Configuration",
      icon: <BoxIcon className="w-6 h-6" />,
      description: "Configure Freight markers and Sea Route parameters.",
      links: [
        { label: "Freight Suggestion Logic", href: "/admin/freight-management/config" },
        { label: "Ocean Freight Multipliers", href: "/admin/transport-management/ocean" },
        { label: "Port Management", href: "/admin/location-management" }
      ]
    },
    {
      title: "User & Party Access",
      icon: <GroupIcon className="w-6 h-6" />,
      description: "Manage system users and party hierarchies.",
      links: [
        { label: "Hierarchical Party View", href: "/admin/party-section" },
        { label: "MSME/GST Validation", href: "/admin/party-section/validation" }
      ]
    }
  ];

  return (
    <div>
      <PageBreadcrumb pageTitle="Settings & Management" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {settingsCategories.map((cat, idx) => (
          <ComponentCard key={idx} title={cat.title}>
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600">
                {cat.icon}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{cat.description}</p>
            </div>
            <div className="space-y-2">
              {cat.links.map((link, lidx) => (
                <Button 
                  key={lidx} 
                  variant="outline" 
                  size="sm" 
                  className="w-full justify-start font-medium"
                  onClick={() => globalThis.location.href = link.href}
                >
                  {link.label}
                </Button>
              ))}
            </div>
          </ComponentCard>
        ))}
      </div>
    </div>
  );
}
