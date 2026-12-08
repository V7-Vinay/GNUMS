-- Migration 05: Assignment Grade Publishing & Lock

ALTER TABLE public.assignments 
ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
