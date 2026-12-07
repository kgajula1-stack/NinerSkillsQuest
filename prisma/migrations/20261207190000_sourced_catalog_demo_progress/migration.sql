ALTER TABLE "courses"
  ADD COLUMN "catalogYear" TEXT,
  ADD COLUMN "credits" INTEGER,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3);

ALTER TABLE "course_skills" ADD COLUMN "basis" TEXT;

ALTER TABLE "career_roadmaps"
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3);

ALTER TABLE "roadmap_skills" ADD COLUMN "basis" TEXT;

ALTER TABLE "recommendations"
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3);

CREATE TABLE "demo_progress" (
  "studentId" UUID NOT NULL,
  "category" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "demo_progress_pkey" PRIMARY KEY ("studentId", "category"),
  CONSTRAINT "demo_progress_category_check" CHECK ("category" IN ('goal', 'progress')),
  CONSTRAINT "demo_progress_revision_check" CHECK ("revision" > 0),
  CONSTRAINT "demo_progress_studentId_fkey" FOREIGN KEY ("studentId")
    REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "demo_progress" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "demo_progress" FROM PUBLIC;
DO $$
DECLARE
  api_role TEXT;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE "demo_progress" FROM %I', api_role);
    END IF;
  END LOOP;
END
$$;
