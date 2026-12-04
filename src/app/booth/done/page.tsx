import type { Metadata } from "next";
import { BoothDone } from "@/components/booth/done";

export const metadata: Metadata = { title: "Your photo" };

export default function DonePage() {
  return <BoothDone />;
}
