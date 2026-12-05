import type { Metadata } from "next";
import { ServiceWorkspace } from "@/src/components/service-workspace";

export const metadata: Metadata = { title: "PDF Editor" };

export default function PdfEditorPage() {
  return <ServiceWorkspace kind="pdf" />;
}
