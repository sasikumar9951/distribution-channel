"use client";
import React from "react";
import dynamic from "next/dynamic";
import { lineChartOptions, lineChartSeries } from "../chartConfig";

// Dynamically import the ReactApexChart component
const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
});

export default function LineChartOne() {
  return (
    <div className="max-w-full overflow-x-auto custom-scrollbar">
      <div id="chartEight" className="min-w-[1000px]">
        <ReactApexChart
          options={lineChartOptions}
          series={lineChartSeries}
          type="area"
          height={310}
        />
      </div>
    </div>
  );
}
