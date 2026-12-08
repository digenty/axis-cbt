"use client";

import { use, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Cloud,
  Download,
  FileText,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  Star,
  Tag,
  Timer,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/common/PageHeader";
import { QuestionTypeBadge } from "@/components/common/QuestionTypeBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { QuestionBankModal } from "@/components/assessments/QuestionBankModal";
import { DeleteSectionDialog } from "@/components/assessments/DeleteSectionDialog";
import { RemoveQuestionDialog } from "@/components/assessments/RemoveQuestionDialog";
import { EditTestDetailsModal } from "@/components/assessments/EditTestDetailsModal";
import { AddAssessmentItemModal } from "@/components/question-bank/AddAssessmentItemModal";
import { QuestionEditForm } from "@/components/question-bank/QuestionEditForm";
import {
  apiQuestionToUI,
  apiToKebabType,
  questionToCreatePayload,
} from "@/types/question.mapper";
import {
  useGetSubjectsByArmId,
  useGetTeacherSubjects,
} from "@/hooks/queryHooks/useSubjects";
import { useLoggedInUser } from "@/hooks/useLoggedInUser";
import {
  useAddQuestionsToSection,
  useAddSection,
  useDeleteSection,
  useGetAssessment,
  useGetAssessmentSections,
  useGetAssessmentSettingsByClass,
  usePublishAssessment,
  useRemoveQuestionFromSection,
  useUpdateAssessment,
  useUpdateSection,
} from "@/hooks/queryHooks/useAssessment";
import {
  useDuplicateCbtQuestion,
  useGetQuestion,
  questionBankKeys,
  useGetTopics,
  useUpdateCbtQuestion,
} from "@/hooks/queryHooks/useQuestionBank";
import { getCbtQuestions } from "@/api/question";
import { useQueries } from "@tanstack/react-query";
import type { ApiAssessmentQuestion, ApiSection } from "@/types/question";
import type { Question, QuestionType } from "@/types";
import type { ApiTopic } from "@/types/question";
import type { Topic } from "@/types";
import { cn } from "@/lib/utils";
import { toast } from "@/components/common/Toast";
import { Draft } from "@digenty/icons";
import { utils as xlsxUtils, writeFile } from "xlsx";
import jsPDF from "jspdf";
import { getAssessmentPasscodes } from "@/api/assessment";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TestEditorProps {
  params: Promise<{
    classId: string;
    subjectId: string;
    assessmentId: string;
  }>;
}

const apiTopicToUI = (t: ApiTopic): Topic => ({
  id: String(t.id),
  name: t.name,
  subjectId: t.subjectId,
  questions: [],
  createdAt: "",
});

// ─── Question group read-only preview ────────────────────────────────────────

const QuestionGroupPreview = ({
  question,
  onDelete,
  canManage,
}: {
  question: Question;
  onDelete: () => void;
  canManage: boolean;
}) => (
  <div className="flex flex-col gap-4 border-t border-[var(--color-border-default)] px-4 py-4">
    {question.passage && (
      <div
        className="rounded-md bg-[var(--color-bg-subtle)] px-3 py-2 text-sm text-[var(--color-text-default)] [&_*]:!m-0 [&_*]:!p-0"
        dangerouslySetInnerHTML={{ __html: question.passage }}
      />
    )}

    {(question.subQuestions ?? []).map((sq, i) => (
      <div key={sq.id} className="flex flex-col gap-1.5">
        <div className="flex items-start gap-2">
          <span className="shrink-0 rounded bg-[var(--color-bg-badge-gray)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-subtle)]">
            {i + 1}
          </span>
          <div
            className="flex-1 text-sm text-[var(--color-text-default)] [&_*]:!inline [&_*]:!m-0 [&_*]:!p-0"
            dangerouslySetInnerHTML={{ __html: sq.text }}
          />
          <span className="shrink-0 text-[11px] text-[var(--color-text-muted)]">
            {sq.marks} mark{sq.marks === 1 ? "" : "s"}
          </span>
        </div>
        {(sq.type === "multiple-choice" || sq.type === "multiple-answers") &&
          sq.options &&
          sq.options.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">
                Options
              </span>
              {sq.options.map((opt, j) => (
                <div
                  key={opt.id}
                  className="flex items-center gap-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-input-soft)] px-3 py-2.5"
                >
                  <input
                    type="checkbox"
                    disabled
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="shrink-0 text-sm font-medium text-[var(--color-text-subtle)]">
                    {String.fromCharCode(65 + j)}.
                  </span>
                  <span
                    className="flex-1 text-sm text-[var(--color-text-default)] [&_*]:!inline [&_*]:!m-0 [&_*]:!p-0"
                    dangerouslySetInnerHTML={{ __html: opt.text }}
                  />
                </div>
              ))}
            </div>
          )}
      </div>
    ))}

    {canManage && (
      <div className="flex items-center justify-end border-t border-[var(--color-border-default)] pt-3">
        <Button
          variant="outline"
          size="sm"
          onClick={onDelete}
          className="text-[var(--color-text-destructive)] hover:bg-[var(--color-bg-destructive-soft)]"
        >
          Remove
        </Button>
      </div>
    )}
  </div>
);

// ─── Question row ─────────────────────────────────────────────────────────────

interface QuestionRowProps {
  aq: ApiAssessmentQuestion;
  index: number;
  isExpanded: boolean;
  onToggle: () => void;
  classId: number;
  subjectId: number;
  topicId: number | null;
  section: ApiSection;
  updateQuestion: ReturnType<typeof useUpdateCbtQuestion>;
  onDuplicateQuestion: (questionId: number, sectionId: number) => void;
  onRemoveQuestion: (assessmentQuestionId: number) => void;
  canManage: boolean;
}

const QuestionRow = ({
  aq,
  index,
  isExpanded,
  onToggle,
  classId,
  subjectId,
  topicId,
  section,
  updateQuestion,
  onDuplicateQuestion,
  onRemoveQuestion,
  canManage,
}: QuestionRowProps) => {
  // View-only users can see the question list but not open the editable form,
  // so the row never expands into it for them.
  const expanded = isExpanded && canManage;
  const { data: individualRes, isLoading: questionLoading } = useGetQuestion(
    expanded ? aq.id : 0,
  );

  const fullQuestion = individualRes?.data
    ? apiQuestionToUI(individualRes.data)
    : undefined;

  return (
    <div
      className={cn(
        "rounded-lg border transition-colors hover:bg-[var(--color-bg-state-soft)]",
        expanded
          ? "border-blue-500 ring-1 ring-blue-500/20"
          : "border-[var(--color-border-default)]",
      )}
    >
      <button
        type="button"
        onClick={canManage ? onToggle : undefined}
        className="flex w-full items-center gap-2 px-3 py-4.5 text-left"
      >
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--color-icon-default-muted)]" />
        <span className="shrink-0 rounded bg-[var(--color-bg-badge-gray)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-text-subtle)]">
          Q{index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="truncate text-sm text-[var(--color-text-default)] [&_*]:!inline [&_*]:!m-0 [&_*]:!p-0"
            dangerouslySetInnerHTML={{
              __html: aq.questionText || "(untitled)",
            }}
          />
          <div className="mt-1 flex items-center gap-2">
            <QuestionTypeBadge type={apiToKebabType(aq.questionType)} />
            <span className="text-[11px] text-[var(--color-text-muted)]">
              • {aq.marks} mark{aq.marks === 1 ? "" : "s"}
            </span>
          </div>
        </div>
        {canManage && (
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[var(--color-icon-default-muted)] transition-transform",
              expanded && "rotate-180",
            )}
          />
        )}
      </button>

      {expanded &&
        (fullQuestion ? (
          aq.questionType === "QUESTION_GROUP" ? (
            <QuestionGroupPreview
              question={fullQuestion}
              onDelete={() => onRemoveQuestion(aq.assessmentQuestionId)}
              canManage={canManage}
            />
          ) : (
            <QuestionEditForm
              question={fullQuestion}
              onUpdate={(updated) => {
                const targetTopicId = topicId ?? fullQuestion.topicId;
                updateQuestion.mutate({
                  id: Number(updated.id),
                  payload: questionToCreatePayload(updated, {
                    classId,
                    subjectId,
                    topicId: Number(targetTopicId),
                  }),
                });
              }}
              onDuplicate={() =>
                onDuplicateQuestion(Number(fullQuestion.id), section.id)
              }
              onDelete={() => onRemoveQuestion(aq.assessmentQuestionId)}
            />
          )
        ) : questionLoading ? (
          <div className="flex justify-center px-3 pb-4">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-icon-default-muted)]" />
          </div>
        ) : null)}
    </div>
  );
};

// ─── Section panel ────────────────────────────────────────────────────────────

interface SectionPanelProps {
  section: ApiSection;
  classId: number;
  subjectId: number;
  topicId: number | null;
  bankQuestions: Question[];
  subjectTopics: Topic[];
  onRenameSection: (newTitle: string) => void;
  onUpdateInstructions: (instructions: string) => void;
  onDeleteSection: () => void;
  onAddFromBank: (questionIds: number[]) => void;
  onRemoveQuestion: (assessmentQuestionId: number) => void;
  onAddQuestion: (type: QuestionType, materialKind?: string) => void;
  onDuplicateQuestion: (questionId: number, sectionId: number) => void;
  busy: boolean;
  canManage: boolean;
}

const SectionPanel = ({
  section,
  classId,
  subjectId,
  topicId,
  bankQuestions,
  subjectTopics,
  onRenameSection,
  onUpdateInstructions,
  onDeleteSection,
  onAddFromBank,
  onRemoveQuestion,
  onAddQuestion,
  onDuplicateQuestion,
  busy,
  canManage,
}: SectionPanelProps) => {
  const updateQuestion = useUpdateCbtQuestion();
  const [open, setOpen] = useState(true);
  const [showBankModal, setShowBankModal] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [instructionsDraft, setInstructionsDraft] = useState<string | null>(
    null,
  );

  const toggleExpand = (id: number) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const alreadyAddedQuestionIds = useMemo(
    () => section.questions.map((q) => String(q.id)),
    [section.questions],
  );

  return (
    <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3"
      >
        <div className="flex flex-col items-start text-left">
          <span className="text-lg font-semibold text-[var(--color-text-default)]">
            {section.name}
          </span>
          <span className="text-sm text-[var(--color-text-muted)]">
            {section.instructions
              ? section.instructions
              : "Instructions (optional)"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* <div
            role="button"
            onClick={(e) => {
              e.stopPropagation();
              const name = window.prompt("Section name", section.name);
              if (name?.trim()) onRenameSection(name.trim());
            }}
            className="text-[var(--color-icon-default-muted)] hover:text-[var(--color-icon-default-subtle)]"
          >
            <Pencil className="h-3.5 w-3.5" />
          </div> */}
          {canManage && (
            <div
              role="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteSection();
              }}
              // disabled={busy}
              className="text-[var(--color-icon-default-muted)] hover:text-[var(--color-icon-destructive)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </div>
          )}
          <ChevronDown
            className={cn(
              "h-4 w-4 text-[var(--color-icon-default-muted)] transition-transform",
              open && "rotate-180",
            )}
          />
        </div>
      </button>

      {open && (
        <div className="border-t border-[var(--color-border-default)] px-4 py-3">
          <div className="mb-3 space-y-1.5">
            <Label className="text-xs">Instructions (optional)</Label>
            <textarea
              rows={2}
              value={instructionsDraft ?? section.instructions ?? ""}
              onChange={(e) => setInstructionsDraft(e.target.value)}
              onBlur={() => {
                if (instructionsDraft === null) return;
                if (instructionsDraft !== (section.instructions ?? "")) {
                  onUpdateInstructions(instructionsDraft);
                }
                setInstructionsDraft(null);
              }}
              readOnly={!canManage}
              placeholder="Anything candidates should know about this section…"
              className="w-full rounded-md border border-[var(--color-border-default)] bg-[var(--color-bg-default)] px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          {canManage && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => setShowAddItemModal(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Question
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowBankModal(true)}
              >
                <BookOpen className="mr-1 h-3.5 w-3.5" />
                Add from Question Bank
              </Button>
            </div>
          )}

          {section.questions.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-7 w-7" />}
              title="No questions yet"
              description="Add question to get started"
              action={
                canManage ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddItemModal(true)}
                  >
                    <Plus className="mr-1 h-3.5 w-3.5" />
                    Add Question
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="flex flex-col gap-2">
              {section.questions.map((aq, i) => (
                <QuestionRow
                  key={aq.assessmentQuestionId ?? aq.id}
                  aq={aq}
                  index={i}
                  isExpanded={expandedIds.has(aq.id)}
                  onToggle={() => toggleExpand(aq.id)}
                  classId={classId}
                  subjectId={subjectId}
                  topicId={topicId}
                  section={section}
                  updateQuestion={updateQuestion}
                  onDuplicateQuestion={onDuplicateQuestion}
                  onRemoveQuestion={onRemoveQuestion}
                  canManage={canManage}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <QuestionBankModal
        open={showBankModal}
        setOpen={setShowBankModal}
        questions={bankQuestions}
        alreadyAddedIds={alreadyAddedQuestionIds}
        topics={subjectTopics}
        onAdd={(ids) => onAddFromBank(ids.map((id) => Number(id)))}
      />

      <AddAssessmentItemModal
        open={showAddItemModal}
        setOpen={setShowAddItemModal}
        onSelectType={(type, materialKind) => {
          setShowAddItemModal(false);
          onAddQuestion(type, materialKind);
        }}
      />
    </div>
  );
};

// ─── Main editor ─────────────────────────────────────────────────────────────

export const TestEditor = ({ params }: TestEditorProps) => {
  const {
    classId: classIdStr,
    subjectId: subjectIdStr,
    assessmentId: assessmentIdStr,
  } = use(params);
  const classId = Number(classIdStr);
  const subjectId = Number(subjectIdStr);
  const assessmentId = Number(assessmentIdStr);
  const router = useRouter();

  const baseUrl = `/classes/${classIdStr}/subjects/${subjectIdStr}`;
  const searchParams = useSearchParams();
  const armId = Number(searchParams.get("armId") ?? "");
  const canManage = searchParams.get("canManage") === "1";

  // ─── Server data ─────────────────────────────────────────────────────────
  const { data: teacherSubjects } = useGetTeacherSubjects();
  const { data: armSubjects } = useGetSubjectsByArmId(armId);
  const {
    data: assessmentRes,
    isLoading: assessmentLoading,
    isError: assessmentError,
  } = useGetAssessment(assessmentId);
  const { data: sectionsRes, isLoading: sectionsLoading } =
    useGetAssessmentSections(assessmentId);
  const { data: settingsRes, isLoading: settingsLoading } =
    useGetAssessmentSettingsByClass(classId);
  const settings = useMemo(
    () => settingsRes?.data?.assessments ?? [],
    [settingsRes],
  );
  const { data: topicsRes } = useGetTopics({ classId, subjectId });

  const assessment = assessmentRes?.data;
  const sections = useMemo(() => sectionsRes?.data ?? [], [sectionsRes]);
  const subjectTopics = useMemo(
    () => (topicsRes?.data ?? []).map(apiTopicToUI),
    [topicsRes],
  );

  // Questions are fetched per topic (same as the question bank page): the
  // unfiltered endpoint doesn't reliably return questions with their topicId.
  const topicQuestionQueries = useQueries({
    queries: (topicsRes?.data ?? []).map((t) => ({
      queryKey: questionBankKeys.questionsList(classId, subjectId, t.id),
      queryFn: () => getCbtQuestions({ classId, subjectId, topicId: t.id }),
      staleTime: 1000 * 60 * 5,
    })),
  });
  const bankQuestions = useMemo<Question[]>(
    () =>
      (topicsRes?.data ?? []).flatMap((t, i) =>
        (topicQuestionQueries[i]?.data ?? []).map((q) =>
          apiQuestionToUI({ ...q, topicId: q.topicId ?? t.id }),
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topicsRes, topicQuestionQueries.map((q) => q.dataUpdatedAt).join(",")],
  );

  const subjectName =
    searchParams.get("subjectName") ??
    teacherSubjects?.data?.find((s) => s.subjectId === subjectId)
      ?.subjectName ??
    "";

  const className =
    searchParams.get("className") ??
    (() => {
      const subject = teacherSubjects?.data?.find(
        (s) => s.subjectId === subjectId,
      );
      return (
        subject?.classArmReportDtos.find((a) => a.classId === classId)
          ?.classArmName ?? ""
      );
    })();

  // Teachers can't call the admin class/subject lookup endpoints, so the branch
  // is resolved from the arm (CBT-scoped, works for teacher and admin alike),
  // falling back to the logged-in user's own branch if no armId made it into the URL.
  const { branchIds } = useLoggedInUser();
  const branchId = armSubjects?.data?.branchId ?? branchIds?.[0];

  // ─── Mutations ───────────────────────────────────────────────────────────
  const updateMutation = useUpdateAssessment(assessmentId);
  const publishMutation = usePublishAssessment(assessmentId);
  const addSectionMutation = useAddSection(assessmentId);
  const deleteSectionMutation = useDeleteSection(assessmentId);
  const updateSectionMutation = useUpdateSection(assessmentId);
  const addQuestionsToSectionMutation = useAddQuestionsToSection(assessmentId);
  const removeQuestionMutation = useRemoveQuestionFromSection(assessmentId);
  const duplicateQuestionMutation = useDuplicateCbtQuestion({
    classId,
    subjectId,
  });

  // ─── Local UI state for the title editor ─────────────────────────────────
  const [deleteSectionTargetId, setDeleteSectionTargetId] = useState<
    number | null
  >(null);
  const [removeQuestionTargetId, setRemoveQuestionTargetId] = useState<
    number | null
  >(null);
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [editingDetails, setEditingDetails] = useState(false);
  const [editDetailsError, setEditDetailsError] = useState<string | null>(null);
  const [isExportingPasscodes, setIsExportingPasscodes] = useState(false);
  const handleConfirmDeleteSection = () => {
    if (deleteSectionTargetId === null) return;
    deleteSectionMutation.mutate(deleteSectionTargetId, {
      onSuccess: () => {
        toast({ title: "Section deleted", type: "success" });
        setDeleteSectionTargetId(null);
      },
      onError: () => {
        toast({ title: "Failed to delete section", type: "error" });
        setDeleteSectionTargetId(null);
      },
    });
  };

  const handleConfirmRemoveQuestion = () => {
    if (removeQuestionTargetId === null) return;
    removeQuestionMutation.mutate(removeQuestionTargetId, {
      onSuccess: () => {
        toast({ title: "Question removed", type: "success" });
        setRemoveQuestionTargetId(null);
      },
      onError: () => {
        toast({ title: "Failed to remove question", type: "error" });
        setRemoveQuestionTargetId(null);
      },
    });
  };

  if (assessmentLoading || sectionsLoading) {
    return (
      <div className="flex justify-center px-6 py-12">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--color-icon-default-muted)]" />
      </div>
    );
  }

  if (assessmentError || !assessment) {
    return (
      <div className="px-6 py-6">
        <PageHeader title="Test not found" showBack />
      </div>
    );
  }

  const totalMarks = sections
    .flatMap((s) => s.questions)
    .reduce((acc, q) => acc + q.marks, 0);

  // ─── Handlers ────────────────────────────────────────────────────────────
  const patchAssessment = (
    patch: Partial<Parameters<typeof updateMutation.mutate>[0]>,
  ) => {
    updateMutation.mutate(
      {
        name: assessment.name,
        classId: assessment.classId,
        subjectId: assessment.subjectId,
        branchId: assessment.branchId,
        term: assessment.term,
        testType: assessment.testType,
        assessmentSettingId: assessment.assessmentSettingId,
        durationMinutes: assessment.durationMinutes,
        totalMarks: assessment.totalMarks,
        passingMarks: assessment.passingMarks,
        startDateTime: assessment.startDateTime,
        endDateTime: assessment.endDateTime,
        instructions: assessment.instructions,
        shuffleQuestions: assessment.shuffleQuestions,
        shuffleOptions: assessment.shuffleOptions,
        showResultsImmediately: assessment.showResultsImmediately,
        allowReview: assessment.allowReview,
        ...patch,
      },
      {
        onError: () => toast({ title: "Failed to update test", type: "error" }),
      },
    );
  };

  const handlePublish = () => {
    publishMutation.mutate(undefined, {
      onSuccess: () => toast({ title: "Test published", type: "success" }),
      onError: (err) => {
        const msg =
          (err as { message?: string } | undefined)?.message ??
          "Failed to publish test";
        toast({ title: msg, type: "error" });
      },
    });
  };

  const handleAddSection = () => {
    const letter = String.fromCharCode(65 + sections.length);
    addSectionMutation.mutate(
      {
        name: `Section ${letter}`,
        instructions: "",
        sectionOrder: sections.length + 1,
      },
      {
        onError: () => toast({ title: "Failed to add section", type: "error" }),
      },
    );
  };

  const handleAddQuestion = (
    type: QuestionType,
    materialKind?: string,
    sectionId?: number,
  ) => {
    const searchParams = new URLSearchParams({ type });
    if (materialKind) searchParams.set("materialKind", materialKind);
    searchParams.set("returnTo", `${baseUrl}/assessments/${assessmentIdStr}`);
    searchParams.set("assessmentId", assessmentIdStr);
    if (sectionId !== undefined)
      searchParams.set("sectionId", String(sectionId));
    router.push(`${baseUrl}/question-bank/new?${searchParams}`);
  };

  type PasscodeRow = {
    "S/N": number;
    "Student Name": string;
    "Admission Number": string;
    Passcode: string;
  };

  const fetchPasscodeRows = async (): Promise<PasscodeRow[]> => {
    const response = await getAssessmentPasscodes(assessmentId);
    const raw = Array.isArray(response)
      ? response
      : Array.isArray((response as Record<string, unknown>)?.data)
        ? ((response as Record<string, unknown>).data as unknown[])
        : [];
    return (raw as Record<string, unknown>[]).map((row, i) => ({
      "S/N": i + 1,
      "Student Name": String(row.studentName ?? ""),
      "Admission Number": String(row.admissionNumber ?? ""),
      Passcode: String(row.passcode ?? ""),
    }));
  };

  const handleExportExcel = async () => {
    setIsExportingPasscodes(true);
    try {
      const rows = await fetchPasscodeRows();
      if (rows.length === 0) {
        toast({
          title: "No passcodes found for this assessment.",
          type: "info",
        });
        return;
      }
      const ws = xlsxUtils.json_to_sheet(rows);
      const wb = xlsxUtils.book_new();
      xlsxUtils.book_append_sheet(wb, ws, "Passcodes");
      writeFile(wb, `passcodes-assessment-${assessmentId}.xlsx`);
    } catch {
      toast({
        title: "Failed to export passcodes. Please try again.",
        type: "error",
      });
    } finally {
      setIsExportingPasscodes(false);
    }
  };

  const handleExportPdf = async () => {
    setIsExportingPasscodes(true);
    try {
      const rows = await fetchPasscodeRows();
      if (rows.length === 0) {
        toast({
          title: "No passcodes found for this assessment.",
          type: "info",
        });
        return;
      }
      const doc = new jsPDF();
      const headers: (keyof PasscodeRow)[] = [
        "S/N",
        "Student Name",
        "Admission Number",
        "Passcode",
      ];
      const colX = [10, 30, 100, 160];
      let y = 20;
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      headers.forEach((h, i) => doc.text(h, colX[i], y));
      y += 8;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      for (const row of rows) {
        if (y > 280) {
          doc.addPage();
          y = 20;
        }
        headers.forEach((h, i) => doc.text(String(row[h] ?? ""), colX[i], y));
        y += 7;
      }
      doc.save(`passcodes-assessment-${assessmentId}.pdf`);
    } catch {
      toast({
        title: "Failed to export passcodes. Please try again.",
        type: "error",
      });
    } finally {
      setIsExportingPasscodes(false);
    }
  };

  return (
    <div className="px-4 py-5 md:px-6 md:py-6">
      <PageHeader
        title={
          canManage ? (
            <input
              value={titleDraft ?? assessment.name}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (titleDraft !== null && titleDraft !== assessment.name) {
                  patchAssessment({ name: titleDraft });
                }
                setTitleDraft(null);
              }}
              className="bg-transparent text-lg font-semibold focus:outline-none"
            />
          ) : (
            <span className="text-lg font-semibold">{assessment.name}</span>
          )
        }
        showBack
        right={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isExportingPasscodes}
                  className="text-text-default"
                >
                  {isExportingPasscodes ? (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1 h-3.5 w-3.5" />
                  )}
                  Export Student Passcodes
                  <ChevronDown className="ml-1 h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportExcel}>
                  Export as Excel
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportPdf}>
                  Export as PDF
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {assessment.status === "DRAFT" && canManage ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingDetails((v) => !v)}
                >
                  <Pencil className="mr-1 h-3.5 w-3.5" />
                  Edit Details
                </Button>
                <Button variant="outline" size="sm">
                  <Draft
                    fill="var(--color-icon-default-muted)"
                    className="mr-1 h-3.5 w-3.5"
                  />
                  Save as Draft
                </Button>
                <Button
                  size="sm"
                  onClick={handlePublish}
                  disabled={publishMutation.isPending}
                >
                  {publishMutation.isPending ? (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Cloud className="mr-1 h-3.5 w-3.5" />
                  )}
                  Publish Test
                </Button>
              </>
            ) : assessment.status !== "DRAFT" ? (
              <Button
                size="sm"
                disabled
                className="bg-green-600 text-white opacity-100 hover:bg-green-600"
              >
                <Check className="mr-1 h-3.5 w-3.5" />
                {assessment.status.charAt(0) +
                  assessment.status.slice(1).toLowerCase()}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-bg-badge-blue)] px-2 py-1 text-[11px] h-7 border border-bg-basic-blue-accent text-[var(--blue-700)]">
          <BookOpen className="h-3 w-3 text-bg-basic-blue-accent" />
          {className} • {subjectName}
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-bg-badge-gray)] px-2 py-1 h-7 border border-bg-basic-gray-accent text-[11px] text-[var(--color-text-subtle)]">
          <FileText className="h-3 w-3" />
          {sections.reduce((n, s) => n + s.questions.length, 0)} questions
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-bg-badge-amber)] px-2 py-1 h-7 border border-bg-basic-amber-accent text-[11px] text-[var(--amber-700)]">
          <Star className="h-3 w-3" />
          {totalMarks} marks
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-bg-badge-purple)] px-2 py-1 h-7 border border-bg-basic-purple-accent text-[11px] text-[var(--purple-700)]">
          <Timer className="h-3 w-3" />
          {assessment.durationMinutes} minutes
        </span>
        {(() => {
          const matched = settings.find(
            (s) => s.id === assessment.assessmentSettingId,
          );
          if (!matched) return null;
          return (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-bg-badge-green)] px-2 py-1 h-7 border border-bg-basic-green-accent text-[11px] text-[var(--green-700)]">
              <Tag className="h-3 w-3" />
              {matched.name} ({matched.weight}%)
            </span>
          );
        })()}
        {assessment.startDateTime && (
          <span className="inline-flex items-center gap-1 rounded-md bg-bg-badge-teal px-2 py-1 h-7 border border-bg-basic-teal-accent text-[11px] text-(--teal-700)">
            <Calendar className="h-3 w-3" />
            {format(new Date(assessment.startDateTime), "do MMMM, h:mmaaa")}
          </span>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {sections.map((section) => (
          <SectionPanel
            key={section.id}
            section={section}
            classId={classId}
            subjectId={subjectId}
            canManage={canManage}
            topicId={subjectTopics[0] ? Number(subjectTopics[0].id) : null}
            bankQuestions={bankQuestions}
            subjectTopics={subjectTopics}
            busy={
              deleteSectionMutation.isPending ||
              addQuestionsToSectionMutation.isPending ||
              removeQuestionMutation.isPending
            }
            onRenameSection={(name) =>
              updateSectionMutation.mutate(
                {
                  sectionId: section.id,
                  payload: {
                    name,
                    instructions: section.instructions ?? "",
                    sectionOrder: section.sectionOrder,
                    timeLimitMinutes: section.timeLimitMinutes,
                  },
                },
                {
                  onSuccess: () =>
                    toast({ title: "Section renamed", type: "success" }),
                  onError: () =>
                    toast({ title: "Failed to rename section", type: "error" }),
                },
              )
            }
            onUpdateInstructions={(instructions) =>
              updateSectionMutation.mutate(
                {
                  sectionId: section.id,
                  payload: {
                    name: section.name,
                    instructions,
                    sectionOrder: section.sectionOrder,
                    timeLimitMinutes: section.timeLimitMinutes,
                  },
                },
                {
                  onSuccess: () =>
                    toast({ title: "Instructions saved", type: "success" }),
                  onError: () =>
                    toast({
                      title: "Failed to save instructions",
                      type: "error",
                    }),
                },
              )
            }
            onDeleteSection={() => setDeleteSectionTargetId(section.id)}
            onAddFromBank={(ids) =>
              addQuestionsToSectionMutation.mutate(
                { sectionId: section.id, questionIds: ids },
                {
                  onSuccess: () =>
                    toast({ title: "Questions added", type: "success" }),
                  onError: (err) => {
                    const msg =
                      (err as { message?: string } | undefined)?.message ??
                      "Failed to add questions";
                    toast({ title: msg, type: "error" });
                  },
                },
              )
            }
            onRemoveQuestion={(aqId) => setRemoveQuestionTargetId(aqId)}
            onAddQuestion={(type, materialKind) =>
              handleAddQuestion(type, materialKind, section.id)
            }
            onDuplicateQuestion={(questionId, sectionId) =>
              duplicateQuestionMutation.mutate(questionId, {
                onSuccess: (res) => {
                  const newId = res.data?.id;
                  if (typeof newId === "number") {
                    addQuestionsToSectionMutation.mutate(
                      { sectionId, questionIds: [newId] },
                      {
                        onSuccess: () =>
                          toast({
                            title: "Question duplicated",
                            type: "success",
                          }),
                        onError: (err) => {
                          const msg =
                            (err as { message?: string } | undefined)
                              ?.message ??
                            "Duplicated question, but failed to attach to section";
                          toast({ title: msg, type: "error" });
                        },
                      },
                    );
                  } else {
                    toast({ title: "Question duplicated", type: "success" });
                  }
                },
                onError: () =>
                  toast({
                    title: "Failed to duplicate question",
                    type: "error",
                  }),
              })
            }
          />
        ))}

        {canManage && (
          <button
            type="button"
            onClick={handleAddSection}
            disabled={addSectionMutation.isPending}
            className="flex h-9 items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg-card)] py-3 text-sm text-[var(--color-text-subtle)] hover:bg-[var(--color-bg-state-soft-hover)] disabled:opacity-50"
          >
            {addSectionMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Add New Section
          </button>
        )}
      </div>

      <DeleteSectionDialog
        open={deleteSectionTargetId !== null}
        setOpen={(open) => {
          if (!open) setDeleteSectionTargetId(null);
        }}
        onConfirm={handleConfirmDeleteSection}
        isLoading={deleteSectionMutation.isPending}
      />

      <RemoveQuestionDialog
        open={removeQuestionTargetId !== null}
        setOpen={(open) => {
          if (!open) setRemoveQuestionTargetId(null);
        }}
        onConfirm={handleConfirmRemoveQuestion}
        isLoading={removeQuestionMutation.isPending}
      />

      <EditTestDetailsModal
        open={editingDetails}
        setOpen={(v) => {
          setEditingDetails(v);
          if (v) setEditDetailsError(null);
        }}
        assessment={assessment}
        classId={classId}
        subjectId={subjectId}
        branchId={branchId}
        className={className}
        subjectName={subjectName}
        settings={settings}
        settingsLoading={settingsLoading}
        onSave={(patch) =>
          updateMutation.mutate(patch, {
            onSuccess: () => {
              toast({ title: "Test updated", type: "success" });
              setEditDetailsError(null);
              setEditingDetails(false);
            },
            onError: (err) => {
              const msg =
                (err as { message?: string } | undefined)?.message ??
                "Failed to update test";
              setEditDetailsError(msg);
              toast({ title: msg, type: "error" });
            },
          })
        }
        saving={updateMutation.isPending}
        error={editDetailsError}
      />
    </div>
  );
};
