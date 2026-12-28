import type { Metadata } from "next";
import { MyStyleView } from "@/components/views/MyStyleView";

export const metadata: Metadata = { title: "My style · Preview" };

export default function PreviewMyStyle() {
  return <MyStyleView demo />;
}
