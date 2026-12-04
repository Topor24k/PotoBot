import type { Metadata } from "next";
import { BoothCamera } from "@/components/booth/camera";

export const metadata: Metadata = { title: "Take your photos" };

export default function CameraPage() {
  return (
    <main id="main" className="flex-1">
      <BoothCamera />
    </main>
  );
}
