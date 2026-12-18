import type { Metadata } from "next";
import { UsabilityTest } from "@/components/usability/UsabilityTest";
import { isParticipantCode } from "@/lib/usability/questions";

export const metadata: Metadata = {
  title: "Kasutajatestimine",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ id?: string | string[] }> };

export default async function UsabilityTestPage({ searchParams }: Props) {
  const raw = (await searchParams).id;
  const id = typeof raw === "string" ? raw.toUpperCase() : undefined;
  return <UsabilityTest presetCode={isParticipantCode(id) ? id : null} />;
}
