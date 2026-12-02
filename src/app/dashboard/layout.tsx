"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Geist, Geist_Mono } from "next/font/google";
import DashboardBreadcrumbs from "./DashboardBreadcrumbs";
import Sidebar from "../components/sidenav";
import Topbar from "../components/topbar";
import { SidebarProvider, useSidebar } from "@/context/SidebarContext";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { CurrencyProvider } from "@/app/context/CurrencyContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

function DashboardContent({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();

  return (
    <CurrencyProvider>
      <div
        className={`bg-[#F0F2F5] dark:bg-gray-900 min-h-screen p-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:p-6 pt-16 md:pt-16 transition-all duration-500 ${
          collapsed ? "md:ml-20" : "md:ml-64"
        }`}
      >
        <DashboardBreadcrumbs />
        {children}
      </div>
    </CurrencyProvider>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const approvalPath = "/dashboard/admin-approvals";

  useEffect(() => {
    if (user?.access_role === "sa" && pathname !== approvalPath) {
      router.replace(approvalPath);
    }
  }, [pathname, router, user?.access_role]);

  if (pathname === approvalPath) return children;
  if (user?.access_role === "sa") return null;

  return (
    <SidebarProvider>
      <div
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Topbar />
        <Sidebar />
        <ToastContainer position="top-right" autoClose={2000} />
        <DashboardContent>{children}</DashboardContent>
      </div>
    </SidebarProvider>
  );
}
