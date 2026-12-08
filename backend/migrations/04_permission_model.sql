-- Migration 04: Permission Model & Institution Structure

-- 1. Insert new roles into public.roles table
INSERT INTO public.roles (name) VALUES 
('lab_instructor'),
('hod'),
('exam_cell'),
('principal')
ON CONFLICT (name) DO NOTHING;

-- 2. Create public.branches table
CREATE TABLE IF NOT EXISTS public.branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    code VARCHAR(10) UNIQUE NOT NULL
);

-- 3. Create public.sections table
CREATE TABLE IF NOT EXISTS public.sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    year INTEGER NOT NULL CHECK (year >= 1 AND year <= 4),
    name VARCHAR(10) NOT NULL,
    semester_type VARCHAR(10) NOT NULL CHECK (semester_type IN ('odd', 'even')),
    UNIQUE(branch_id, year, name)
);

-- 4. Create public.batches table (Lab batches)
CREATE TABLE IF NOT EXISTS public.batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    UNIQUE(section_id, name)
);

-- 5. Create public.institution_configs table
CREATE TABLE IF NOT EXISTS public.institution_configs (
    key VARCHAR(100) PRIMARY KEY,
    value VARCHAR(255) NOT NULL
);

-- Seed configuration value
INSERT INTO public.institution_configs (key, value)
VALUES ('current_semester_type', 'odd')
ON CONFLICT (key) DO NOTHING;

-- 6. Create public.subject_assignments table
CREATE TABLE IF NOT EXISTS public.subject_assignments (
    teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    year INTEGER NOT NULL CHECK (year >= 1 AND year <= 4),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
    PRIMARY KEY (teacher_id, subject_id, branch_id, year, semester, section_id)
);

-- 7. Create public.lab_assignments table
CREATE TABLE IF NOT EXISTS public.lab_assignments (
    lab_instructor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    year INTEGER NOT NULL CHECK (year >= 1 AND year <= 4),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
    batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
    PRIMARY KEY (lab_instructor_id, subject_id, branch_id, year, semester, section_id, batch_id)
);

-- 8. Create public.hod_assignments table
CREATE TABLE IF NOT EXISTS public.hod_assignments (
    teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL UNIQUE REFERENCES public.branches(id) ON DELETE CASCADE,
    PRIMARY KEY (teacher_id, branch_id)
);

-- 9. Create public.class_coordinator_assignments table
CREATE TABLE IF NOT EXISTS public.class_coordinator_assignments (
    teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    year INTEGER NOT NULL CHECK (year >= 1 AND year <= 4),
    semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 8),
    section_id UUID NOT NULL UNIQUE REFERENCES public.sections(id) ON DELETE CASCADE,
    PRIMARY KEY (teacher_id, section_id)
);

-- 10. Update public.student_profiles table to support scoped assignments
ALTER TABLE public.student_profiles 
ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS year INTEGER CHECK (year >= 1 AND year <= 4),
ADD COLUMN IF NOT EXISTS section_id UUID REFERENCES public.sections(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.batches(id) ON DELETE SET NULL;

-- 11. Create indexes for student_profiles scoped fields
CREATE INDEX IF NOT EXISTS idx_student_profiles_branch ON public.student_profiles(branch_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_year ON public.student_profiles(year);
CREATE INDEX IF NOT EXISTS idx_student_profiles_section ON public.student_profiles(section_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_batch ON public.student_profiles(batch_id);
