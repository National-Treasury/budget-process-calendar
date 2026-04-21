import type { ReactNode } from "react";
import { useState } from "react";
import Header from "./Header";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen lg:flex">
      <Sidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 p-5 md:p-8">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        <main>{children}</main>
      </div>
    </div>
  );
}
