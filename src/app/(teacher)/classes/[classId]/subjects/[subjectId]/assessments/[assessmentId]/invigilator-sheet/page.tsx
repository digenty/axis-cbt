import { InvigilatorSheetView } from "@/components/pins/InvigilatorSheetView";

export default function InvigilatorSheetPage({
  params,
}: {
  params: Promise<{
    classId: string;
    subjectId: string;
    assessmentId: string;
  }>;
}) {
  return <InvigilatorSheetView params={params} />;
}
