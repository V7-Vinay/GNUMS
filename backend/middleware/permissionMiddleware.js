const supabase = require("../config/supabaseClient")

/**
 * requireScope Middleware
 * Checks if the authenticated user has a scoped assignment covering the requested resource scope.
 * 
 * @param {string[]} allowedRoles List of roles permitted to access (e.g., ['teacher', 'hod'])
 * @param {Function} scopeResolver Function (req) => Promise<{ branchId, year, semester, sectionId, batchId, subjectId, studentId }>
 */
const requireScope = (allowedRoles, scopeResolver) => {
  return async (req, res, next) => {
    try {
      const user = req.user
      if (!user) {
        return res.status(401).json({ message: "Not authenticated." })
      }

      const userRole = user.role
      if (allowedRoles && !allowedRoles.includes(userRole)) {
        return res.status(403).json({ message: `Forbidden: role '${userRole}' does not have access to this resource.` })
      }

      // 1. Global bypass for Admin and Principal
      if (userRole === "admin" || userRole === "principal") {
        return next()
      }

      // 2. Exam Cell bypass for marks/exams (global operations)
      if (userRole === "exam_cell") {
        return next()
      }

      // Resolve resource scope context
      const scope = await scopeResolver(req)
      if (!scope) {
        return res.status(400).json({ message: "Scope resolution failed: unable to verify access bounds." })
      }

      const { branchId, year, semester, sectionId, batchId, subjectId, studentId } = scope

      // 3. Student Check
      if (userRole === "student") {
        if (studentId && studentId === user.id) {
          return next()
        }
        return res.status(403).json({ message: "Forbidden: Students are restricted to accessing their own records only." })
      }

      // 4. HOD Check
      if (userRole === "hod") {
        const { data: assignment, error } = await supabase
          .from("hod_assignments")
          .select("branch_id")
          .eq("teacher_id", user.id)
          .single()

        if (!error && assignment && assignment.branch_id === branchId) {
          return next()
        }
        return res.status(403).json({ message: "Forbidden: HOD is not assigned to the branch of this resource." })
      }

      // 5. Class Coordinator Check
      if (userRole === "teacher" && sectionId) {
        const { data: assignment, error } = await supabase
          .from("class_coordinator_assignments")
          .select("section_id")
          .eq("teacher_id", user.id)
          .eq("branch_id", branchId)
          .eq("year", year)
          .eq("semester", semester)
          .eq("section_id", sectionId)
          .maybeSingle()

        if (!error && assignment) {
          return next()
        }
      }

      // 6. Subject Faculty Check
      if (userRole === "teacher" && subjectId && sectionId) {
        const { data: assignment, error } = await supabase
          .from("subject_assignments")
          .select("teacher_id")
          .eq("teacher_id", user.id)
          .eq("subject_id", subjectId)
          .eq("branch_id", branchId)
          .eq("year", year)
          .eq("semester", semester)
          .eq("section_id", sectionId)
          .maybeSingle()

        if (!error && assignment) {
          return next()
        }
      }

      // 7. Lab Instructor Check
      if (userRole === "lab_instructor" && subjectId && sectionId && batchId) {
        const { data: assignment, error } = await supabase
          .from("lab_assignments")
          .select("lab_instructor_id")
          .eq("lab_instructor_id", user.id)
          .eq("subject_id", subjectId)
          .eq("branch_id", branchId)
          .eq("year", year)
          .eq("semester", semester)
          .eq("section_id", sectionId)
          .eq("batch_id", batchId)
          .maybeSingle()

        if (!error && assignment) {
          return next()
        }
      }

      return res.status(403).json({ message: "Forbidden: Requester scope does not cover this resource." })
    } catch (err) {
      return res.status(500).json({ error: err.message })
    }
  }
}

module.exports = { requireScope }
