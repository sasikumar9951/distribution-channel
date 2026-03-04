"use client";
import React from "react";
import dynamic from "next/dynamic";
import { barChartOptions, barChartSeries } from "../chartConfig";

// Dynamically import the ReactApexChart component
const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

export default function BarChartOne() {
  return (
    <div className="max-w-full overflow-x-auto custom-scrollbar">
      <div id="chartOne" className="min-w-[1000px]">
        <ReactApexChart
          options={barChartOptions}
          series={barChartSeries}
          type="bar"
          height={180}
        />
      </div>
    </div>
  );
}
