import type { Metadata } from "next";
import { BoothReview } from "@/components/booth/review";

export const metadata: Metadata = { title: "Pick your best" };

export default function ReviewPage() {
  return <BoothReview />;
}
