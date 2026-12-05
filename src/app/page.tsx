import { LandingPage } from "@/src/components/landing-page";
import { listPublishedApplications } from "@/src/lib/applications";

export default async function HomePage() {
  const applications = await listPublishedApplications({ take: 3 });
  return <LandingPage applications={applications} />;
}
