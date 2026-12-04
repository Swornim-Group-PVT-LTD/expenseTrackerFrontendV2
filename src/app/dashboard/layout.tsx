"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isSuperadminPath, superadminRoutes } from "@/lib/superadminRoutes";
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

function DashboardContent({ children, superadmin }: { children: React.ReactNode; superadmin: boolean }) {
  const { collapsed } = useSidebar();

  return (
    <CurrencyProvider>
      <div
        className={`bg-[#F0F2F5] ${superadmin ? "" : "dark:bg-gray-900"} min-h-screen p-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:p-6 pt-16 md:pt-16 transition-all duration-500 ${
          collapsed ? "md:ml-20" : "md:ml-64"
        }`}
      >
        {!superadmin && <DashboardBreadcrumbs />}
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
  const superadmin = user?.access_role === "sa";
  const restrictedPage = isSuperadminPath(pathname);

  useEffect(() => {
    if (superadmin && !restrictedPage) {
      router.replace(superadminRoutes.requests);
    }
  }, [restrictedPage, router, superadmin]);

  if (superadmin && !restrictedPage) return null;
  if (restrictedPage && !superadmin) {
    return user ? <p role="alert" className="p-6">Superadmin access is required.</p> : null;
  }

  return (
    <SidebarProvider>
      <div
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Topbar superadmin={superadmin} />
        <Sidebar superadmin={superadmin} />
        <ToastContainer
          className="dashboard-toasts"
          position="bottom-right"
          autoClose={4000}
          hideProgressBar
        />
        <DashboardContent superadmin={superadmin}>{children}</DashboardContent>
      </div>
    </SidebarProvider>
  );
}
