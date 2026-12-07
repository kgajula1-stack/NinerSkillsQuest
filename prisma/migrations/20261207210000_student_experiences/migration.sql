CREATE TABLE "student_experiences" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "portfolioUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_experiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "experience_skills" (
    "experienceId" UUID NOT NULL,
    "skillId" TEXT NOT NULL,
    CONSTRAINT "experience_skills_pkey" PRIMARY KEY ("experienceId", "skillId")
);

CREATE INDEX "student_experiences_studentId_idx" ON "student_experiences"("studentId");
CREATE INDEX "experience_skills_skillId_idx" ON "experience_skills"("skillId");
ALTER TABLE "student_experiences" ADD CONSTRAINT "student_experiences_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "experience_skills" ADD CONSTRAINT "experience_skills_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "student_experiences"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "experience_skills" ADD CONSTRAINT "experience_skills_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_experiences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "experience_skills" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "student_experiences", "experience_skills" FROM PUBLIC;
DO $$
DECLARE
    api_role TEXT;
BEGIN
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
            EXECUTE format('REVOKE ALL ON TABLE "student_experiences", "experience_skills" FROM %I', api_role);
        END IF;
    END LOOP;
END
$$;
