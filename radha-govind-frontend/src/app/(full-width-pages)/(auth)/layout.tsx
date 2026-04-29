import GridShape from "@/components/common/GridShape";
import ThemeTogglerTwo from "@/components/common/ThemeTogglerTwo";

import { ThemeProvider } from "@/context/ThemeContext";
import Image from "next/image";
import Link from "next/link";
import React from "react";

export default function AuthLayout({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <div className="relative p-6 bg-white z-1 dark:bg-gray-900 sm:p-0 h-screen overflow-hidden">
      <ThemeProvider>
        <div className="relative flex lg:flex-row w-full h-screen justify-center flex-col  dark:bg-gray-900 sm:p-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            {children}
          </div>
          <div className="lg:w-1/2 w-full h-full bg-brand-950 dark:bg-white/5 lg:grid items-center hidden">
            <div className="relative items-center justify-center  flex z-1">
              {/* <!-- ===== Common Grid Shape Start ===== --> */}
              <GridShape />

              <div className="flex flex-col items-center max-w-xs">
                <Link href="/" className="block mb-4">
                  <Image
                    width={280} // Adjust width as needed
                    height={60} // Adjust height as needed
                    src="/images/logo/radha-govind-logo-full.png" // <--- Update: Use your full logo
                    alt="Radha Govind Extractions"
                    className="dark:invert" // Optional: invert colors for dark mode if needed
                  />
                </Link>
                <p className="text-center text-gray-400 dark:text-white/60">
                  Distribution Channel Management
                </p>
              </div>

            </div>
          </div>
          <div className="fixed bottom-6 right-6 z-50 hidden sm:block">
            <ThemeTogglerTwo />
          </div>
        </div>
      </ThemeProvider>
    </div>
  );
}
