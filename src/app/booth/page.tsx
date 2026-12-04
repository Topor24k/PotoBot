import type { Metadata } from "next";
import { FramePicker } from "@/components/booth/frame-picker";

export const metadata: Metadata = { title: "Choose your frame" };

export default function BoothPage() {
  return <FramePicker />;
}
