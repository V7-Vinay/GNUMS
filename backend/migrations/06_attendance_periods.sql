-- Migration 06: Attendance Period Support & Correction Requests

-- 1. Add period column to public.attendance
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS period INTEGER DEFAULT 1;

-- 2. Drop old unique constraint
ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS unique_class_student_date;

-- 3. Add new unique constraint including period
ALTER TABLE public.attendance ADD CONSTRAINT unique_class_student_date_period UNIQUE (class_id, student_id, date, period);

-- 4. Create attendance correction requests table
CREATE TABLE IF NOT EXISTS public.attendance_correction_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attendance_id UUID REFERENCES public.attendance(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    requested_status VARCHAR(20) NOT NULL CHECK (requested_status IN ('present', 'absent', 'late', 'excused')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'escalated')),
    teacher_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    teacher_notes TEXT,
    hod_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    hod_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Seed configs
INSERT INTO public.institution_configs (key, value)
VALUES 
('attendance_edit_window_days', '3'),
('attendance_defaulter_threshold_percent', '75')
ON CONFLICT (key) DO NOTHING;
