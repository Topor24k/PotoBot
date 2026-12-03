import type { Metadata } from "next";
import { Gallery } from "@/components/gallery/gallery";

export const metadata: Metadata = { title: "My gallery", robots: { index: false } };

export default function GalleryPage() {
  return <Gallery />;
}
