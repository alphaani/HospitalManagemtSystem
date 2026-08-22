import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full text-center space-y-4 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
        <div className="h-12 w-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">404 - Page Not Found</h2>
        <p className="text-sm text-slate-500">
          The healthcare resource or module you are attempting to access does not exist or has been relocated.
        </p>
        <div className="pt-2">
          <Button asChild className="gap-1.5 bg-teal-600 hover:bg-teal-700">
            <Link href="/dashboard">
              <Home className="h-3.5 w-3.5" />
              Return to Dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
