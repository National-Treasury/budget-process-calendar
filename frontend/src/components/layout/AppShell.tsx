import type { ReactNode } from "react";
import { useState } from "react";
import Header from "./Header";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-[#f3f0e6] lg:flex">
      <Sidebar mobileOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        <main>{children}</main>
      </div>
    </div>
  );
}
