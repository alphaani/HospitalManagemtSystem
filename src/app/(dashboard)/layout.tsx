import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth/session";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { prisma } from "@/lib/db";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Server-side auth guard
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/login");
  }

  // Load hospital name for display
  let hospitalName = "Apex Memorial Academic Hospital";
  try {
    const hospital = await prisma.hospital.findUnique({
      where: { id: session.hospitalId },
      select: { name: true },
    });
    hospitalName = hospital?.name || hospitalName;
  } catch {
    // Non-critical — proceed with default
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden min-w-0">
        <Header
          user={{
            name: session.name,
            email: session.email,
            role: session.role,
            hospitalName,
          }}
        />
        <main className="flex-1 overflow-auto">
          <div className="px-6 py-4 border-b border-slate-100 bg-white">
            <Breadcrumbs />
          </div>
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
