import { SummaryScreen } from "@/components/summary/summary-screen";

export default async function SummaryPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { c } = await searchParams;
  return <SummaryScreen conversationId={c} autoGenerate={Boolean(c)} />;
}
