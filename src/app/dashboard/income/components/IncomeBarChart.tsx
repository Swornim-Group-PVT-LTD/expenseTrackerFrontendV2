import { monthlyBarChartService } from "@/app/services/chartService";
import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import { useBalanceVisibility } from "@/app/context/BalanceHideShowContext";
import { useCurrency } from "@/app/context/CurrencyContext";

const MonthlyIncomeChart = ({ refreshTrigger }: { refreshTrigger: number }) => {
  const [monthlyIncomes, setMonthlyIncomes] = useState<
    { month: string; amount: number }[]
  >([]);
  const { currency } = useCurrency();
  const { isVisible } = useBalanceVisibility();

  useEffect(() => {
    const fetchMonthlyIncomes = async () => {
      try {
        const response = await monthlyBarChartService("incomes");
        const transformedData = response.months.map(
          (month: string, index: number) => ({
            month: month.substring(0, 3),
            amount: Number(response.totals[index]),
          }),
        );

        // Get only the latest 4 months with non-zero data
        const filteredData = transformedData.slice(-4);
        setMonthlyIncomes(filteredData);
      } catch (error) {
        console.error("Error fetching monthly Incomes:", error);
      }
    };

    fetchMonthlyIncomes();
  }, [refreshTrigger]);

  return (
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
        <BarChart
          data={monthlyIncomes}
          margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
        >
          {/* Y-Axis (with amount labels) */}
          <YAxis
            tick={{ fontSize: 12 }}
            tickFormatter={(value) => isVisible ? `${(value / 1000).toFixed(0)}K` : "XXX"}
            interval={0}
            tickCount={6}
          />

          <XAxis dataKey="month" />
          <Tooltip
            formatter={(value) => [
              isVisible ? `${currency}. ${Number(value).toLocaleString()}` : "XXX",
            ]}
          />

          <Bar dataKey="amount" fill="#056455">
            {/* Amount labels at top of each bar */}
            <LabelList dataKey="amount" position="top" formatter={(value) => isVisible ? String(value) : "XXX"} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default MonthlyIncomeChart;
