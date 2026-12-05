import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApplicationDetails } from "@/src/components/app-catalog";
import { getPublishedApplication } from "@/src/lib/applications";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const application = await getPublishedApplication(slug);
  if (!application) return { title: "Application not found" };
  return {
    title: application.name,
    description: application.summary,
  };
}

export default async function ApplicationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const application = await getPublishedApplication(slug);
  if (!application) notFound();
  return <ApplicationDetails application={application} />;
}
