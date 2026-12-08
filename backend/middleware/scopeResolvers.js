const supabase = require("../config/supabaseClient")

// Helper to resolve student profile context (branch, year, section, batch)
const getStudentContext = async (studentId) => {
  const { data, error } = await supabase
    .from("student_profiles")
    .select("branch_id, year, section_id, batch_id")
    .eq("user_id", studentId)
    .maybeSingle()

  if (error || !data) return null
  return data
}

// Helper to resolve class semester
const getClassSemester = async (classId) => {
  const { data, error } = await supabase
    .from("classes")
    .select("semester")
    .eq("id", classId)
    .maybeSingle()

  if (error || !data) return null
  return data.semester
}

// 1. Attendance Resolver
const attendanceScopeResolver = async (req) => {
  const { classId, records } = req.body
  if (!classId || !records || records.length === 0) return {}

  const semester = await getClassSemester(classId)
  const studentCtx = await getStudentContext(records[0].studentId)
  if (!studentCtx) return {}

  return {
    subjectId: classId,
    branchId: studentCtx.branch_id,
    year: studentCtx.year,
    semester,
    sectionId: studentCtx.section_id,
    batchId: studentCtx.batch_id
  }
}

// 2. Marks Add Resolver
const addMarksScopeResolver = async (req) => {
  const { studentId, courseId } = req.body
  if (!studentId || !courseId) return {}

  const semester = await getClassSemester(courseId)
  const studentCtx = await getStudentContext(studentId)
  if (!studentCtx) return {}

  return {
    subjectId: courseId,
    branchId: studentCtx.branch_id,
    year: studentCtx.year,
    semester,
    sectionId: studentCtx.section_id,
    batchId: studentCtx.batch_id
  }
}

// 3. Notes/Materials Upload Resolver
const materialScopeResolver = async (req) => {
  const { courseId } = req.body
  if (!courseId) return {}

  const semester = await getClassSemester(courseId)

  return {
    subjectId: courseId,
    semester
  }
}

// 4. Create Assignment Resolver
const createAssignmentScopeResolver = async (req) => {
  const { classId } = req.body
  if (!classId) return {}

  const semester = await getClassSemester(classId)

  return {
    subjectId: classId,
    semester
  }
}

// 5. Assignment Submissions Resolver
const submissionsScopeResolver = async (req) => {
  const { assignmentId } = req.params
  if (!assignmentId) return {}

  const { data: assignment } = await supabase
    .from("assignments")
    .select("class_id")
    .eq("id", assignmentId)
    .maybeSingle()

  if (!assignment) return {}

  const semester = await getClassSemester(assignment.class_id)

  return {
    subjectId: assignment.class_id,
    semester
  }
}

// 6. Grade Submission Resolver
const gradeSubmissionScopeResolver = async (req) => {
  const { submissionId } = req.params
  if (!submissionId) return {}

  const { data: submission } = await supabase
    .from("assignment_submissions")
    .select(`
      student_id,
      assignments (class_id)
    `)
    .eq("id", submissionId)
    .maybeSingle()

  if (!submission) return {}

  const classId = submission.assignments.class_id
  const semester = await getClassSemester(classId)
  const studentCtx = await getStudentContext(submission.student_id)
  if (!studentCtx) return {}

  return {
    subjectId: classId,
    branchId: studentCtx.branch_id,
    year: studentCtx.year,
    semester,
    sectionId: studentCtx.section_id,
    batchId: studentCtx.batch_id
  }
}

// 7. Student Routes Resolver
const studentScopeResolver = async (req) => {
  if (!req.user) return {}
  return {
    studentId: req.user.id
  }
}

// 8. General / Wildcard Resolver
const wildcardScopeResolver = async (req) => {
  return {}
}

// 9. Material ID Scope Resolver (for material deletion)
const materialIdScopeResolver = async (req) => {
  const { id } = req.params
  if (!id) return {}

  const { data: material } = await supabase
    .from("study_materials")
    .select("course_id")
    .eq("id", id)
    .maybeSingle()

  if (!material) return {}

  const semester = await getClassSemester(material.course_id)

  return {
    subjectId: material.course_id,
    semester
  }
}

// 10. Query Class Scope Resolver (for query parameters)
const queryClassScopeResolver = async (req) => {
  const classId = req.query.classId || req.body.classId
  if (!classId) return {}
  const semester = await getClassSemester(classId)
  return {
    subjectId: classId,
    semester
  }
}

// 11. Correction Request ID Resolver
const correctionIdScopeResolver = async (req) => {
  const { id } = req.params
  if (!id) return {}
  const { data: request } = await supabase
    .from("attendance_correction_requests")
    .select("*, attendance(class_id)")
    .eq("id", id)
    .single()
  if (!request || !request.attendance) return {}
  const semester = await getClassSemester(request.attendance.class_id)
  return {
    subjectId: request.attendance.class_id,
    semester
  }
}

module.exports = {
  attendanceScopeResolver,
  addMarksScopeResolver,
  materialScopeResolver,
  createAssignmentScopeResolver,
  submissionsScopeResolver,
  gradeSubmissionScopeResolver,
  studentScopeResolver,
  wildcardScopeResolver,
  materialIdScopeResolver,
  queryClassScopeResolver,
  correctionIdScopeResolver
}
