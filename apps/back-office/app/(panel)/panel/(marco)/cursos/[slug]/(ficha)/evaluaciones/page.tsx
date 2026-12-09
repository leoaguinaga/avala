import { requirePanelAccess, requirePanelCourse } from "@/features/teacher-panel/access";
import { EvaluationsEditor } from "@/features/teacher-panel/components/evaluations-editor";
import { isOrgAdmin } from "@/server/policies";
import { getCourseEvaluations } from "@/server/services/teacher-panel.service";

/** P4 · Evaluaciones del curso. */
export default async function EvaluacionesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { access } = await requirePanelAccess();
  const course = await requirePanelCourse(slug);
  const data = await getCourseEvaluations(course);
  return (
    <EvaluationsEditor
      key={JSON.stringify(data.exam)}
      courseId={course.id}
      data={data}
      rule={{
        lessons: course.certRequireLessons,
        quizzes: course.certRequireQuizzes,
        tasks: course.certRequireTasks,
        exam: course.certRequireExam,
      }}
      canEdit={course.canEdit}
      canEditRule={isOrgAdmin(access)}
    />
  );
}
