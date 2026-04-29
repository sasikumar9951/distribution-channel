"use client";

import { useSidebar } from "@/context/SidebarContext";
import AppHeader from "@/layout/AppHeader";
import AppSidebar from "@/layout/AppSidebar";
import Backdrop from "@/layout/Backdrop";
import Loader from "@/components/ui/loader/Loader";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  const router = useRouter(); // <-- Router hook-ah inga use pannunga
  const [isLoading, setIsLoading] = useState(true); // <-- Loading state add pannunga

  // --- ITHU THAN PUTHU AUTHENTICATION CHECK ---
  useEffect(() => {
    // Client-side la mattum localStorage-ah access pannurom
    const token = localStorage.getItem('token');

    if (token) {
      setIsLoading(false);
    } else {
      router.push('/signin');
    }
  }, [router]);
  // ----------------------------------------------


  // Dynamic class for main content margin based on sidebar state
  let mainContentMargin = "lg:ml-[90px]";
  if (isMobileOpen) {
    mainContentMargin = "ml-0";
  } else if (isExpanded || isHovered) {
    mainContentMargin = "lg:ml-[290px]";
  }

  // Token check aagura varaikum, onnum kaatatha
  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-full min-h-screen dark:bg-gray-900">
        <Loader size="lg" />
      </div>
    );
  }

  // Token iruntha mattum, main layout ah kaatu
  return (
    <div className="h-screen flex bg-gray-50 dark:bg-gray-900">
      {/* Sidebar and Backdrop */}
      <AppSidebar />
      <Backdrop />
      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col h-full transition-all duration-300 ease-in-out ${mainContentMargin} min-w-0 overflow-hidden`}
      >
        {/* Header */}
        <AppHeader />
        {/* Page Content — vertically scrollable, horizontally auto */}
        <div className="flex-1 overflow-y-auto overflow-x-auto p-4 md:p-6">
          <div className="w-full">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}