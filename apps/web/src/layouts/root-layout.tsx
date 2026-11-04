import { Outlet } from "react-router-dom";
import { Toaster } from "sonner";

export function RootLayout() {
  return (
    <div className="bg-background text-foreground relative min-h-screen font-sans antialiased">
      <Outlet />
      <Toaster position="top-right" richColors />
    </div>
  );
}
