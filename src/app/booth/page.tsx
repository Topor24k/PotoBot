import type { Metadata } from "next";
import { Booth } from "@/components/booth/booth";

export const metadata: Metadata = { title: "Photobooth" };

export default function BoothPage() {
  return (
    <main id="main" className="flex-1">
      <Booth />
    </main>
  );
}
