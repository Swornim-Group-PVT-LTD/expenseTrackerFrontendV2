import React from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { dailyLineChartService } from "@/app/services/chartService";
import { useState, useEffect } from "react";
import { useBalanceVisibility } from "@/app/context/BalanceHideShowContext";
import { useCurrency } from "@/app/context/CurrencyContext";

const IncomeLineChart = ({ refreshTrigger }: { refreshTrigger: number }) => {
  const [chartData, setChartData] = useState<{ day: string; amount: number }[]>(
    [],
  );
  const { currency } = useCurrency();
  const { isVisible } = useBalanceVisibility();

  useEffect(() => {
    const fetchChartData = async () => {
      try {
        const response = await dailyLineChartService("incomes");
        const transformedData = response.dates.map(
          (date: string, index: number) => ({
            day: new Date(date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            amount: Number(response.totals[index]),
          }),
        );
        setChartData(transformedData);
      } catch (error) {
        console.error("Error fetching income chart data:", error);
      }
    };
    fetchChartData();
  }, [refreshTrigger]);

  return (
    // <div className='w-full h-64 bg-white rounded-lg my-8 flex justify-center items-center'>
    //   <h1 className='font-bold text-md'>No Data Found</h1>
    // </div>

    <div
      style={{
        width: "100%",
        height: "100%",
        marginTop: "20px",
        backgroundColor: "white",
        borderRadius: "8px",
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ left: 10, right: 20 }}>
          {/* Y-Axis */}
          <YAxis tick={{ fontSize: 12 }} tickFormatter={(value) => isVisible ? String(value) : "XXX"} />

          {/* X-Axis */}
          <XAxis
            dataKey="day"
            tick={{ fontSize: 12 }}
            interval={0}
            angle={-45}
            textAnchor="end"
            height={60}
          />

          <Tooltip
            formatter={(value) => [
              isVisible ? `${currency}. ${Number(value).toLocaleString()}` : "XXX",
            ]}
          />

          {/* Line */}
          <Line
            type="monotone"
            dataKey="amount"
            stroke="#056455"
            strokeWidth={3}
            dot={{ r: 4 }} // small dots at points
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default IncomeLineChart;
