import { useSidebar } from "@/context/SidebarContext";
import React from "react";

const Backdrop: React.FC = () => {
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();

  if (!isMobileOpen) return null;

  return (
    <div
      className="fixed left-0 right-0 top-14 bottom-0 z-40 bg-gray-900/50 lg:hidden"
      onClick={toggleMobileSidebar}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleMobileSidebar();
        }
      }}
      role="presentation"
    />
  );
};

export default Backdrop;
