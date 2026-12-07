import type { Course, Skill } from "../types";
import { catalogCourseRecords } from "./catalogCourses";
import { roadmapSkills } from "./roadmapSkills";

export const skills: Skill[] = [
  { id: "java", name: "Java" },
  { id: "object-oriented-programming", name: "OOP" },
  { id: "information-security", name: "InfoSec" },
  { id: "networking", name: "Networking" },
  { id: "agile", name: "Agile" },
  { id: "api-development", name: "API Development" },
  { id: "database-design", name: "Database Design" },
  { id: "web-development", name: "Web Development" },
  { id: "programming", name: "Programming" },
  { id: "data-structures", name: "Data Structures" },
  { id: "algorithms", name: "Algorithms" },
  { id: "operating-systems", name: "Operating Systems" },
  ...roadmapSkills.map(({ id, name }) => ({ id, name })),
  { id: "communication", name: "Communication" },
  { id: "teamwork", name: "Teamwork" },
  { id: "problem-solving", name: "Problem Solving" },
];

const curatedCourses: Course[] = [
  {
    id: "itcs-2214",
    code: "ITSC 2214",
    title: "Data Structures and Algorithms",
    skillIds: ["java", "object-oriented-programming", "data-structures", "algorithms", "version-control", "software-testing"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147963",
    catalogYear: "2026-2027",
  },
  {
    id: "itis-3200",
    code: "ITIS 3200",
    title: "Introduction to Information Security and Privacy",
    credits: 3,
    skillIds: ["information-security", "networking"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=148019",
    catalogYear: "2026-2027",
  },
  {
    id: "itcs-3155",
    code: "ITSC 3155",
    title: "Software Engineering",
    skillIds: ["agile", "software-testing", "software-architecture"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147974",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-1212",
    code: "ITSC 1212",
    title: "Introduction to Computer Science I",
    skillIds: ["programming"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147954",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-1213",
    code: "ITSC 1213",
    title: "Introduction to Computer Science II",
    credits: 4,
    skillIds: ["programming", "data-structures", "algorithms", "software-testing"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147955",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-2175",
    code: "ITSC 2175",
    title: "Logic and Algorithms",
    credits: 3,
    skillIds: ["algorithms", "discrete-mathematics"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147962",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-2181",
    code: "ITSC 2181",
    title: "Introduction to Computer Systems",
    skillIds: ["programming", "operating-systems", "networking", "computer-architecture"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=149950",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-3146",
    code: "ITSC 3146",
    title: "Introduction to Operating Systems and Networking",
    credits: 3,
    skillIds: ["operating-systems", "networking", "http-fundamentals"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147971",
    catalogYear: "2026-2027",
  },
  {
    id: "itsc-3160",
    code: "ITSC 3160",
    title: "Database Design and Implementation",
    skillIds: ["database-design", "sql-querying", "relational-data"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=147975",
    catalogYear: "2026-2027",
  },
  {
    id: "itis-4166",
    code: "ITIS 4166",
    title: "Backend Application Development",
    skillIds: ["api-development", "information-security", "authentication-authorization", "application-deployment", "api-security"],
    sourceUrl: "https://catalog.charlotte.edu/preview_course_nopop.php?catoid=42&coid=148023",
    catalogYear: "2026-2027",
  },
];

const additionalMappings: Record<string, string[]> = {
  "ITCS 2215": ["algorithms"],
  "ITCS 3166": ["networking"],
  "ITCS 4141": ["computer-architecture"],
  "ITIS 3135": ["web-development", "html-markup", "css-styling", "javascript-programming", "responsive-design"],
  "ITIS 3310": ["software-architecture"],
  "ITIS 3320": ["software-testing"],
  "ITIS 4210": ["authentication-authorization"],
  "ITIS 4355": ["web-accessibility"],
};

const curatedByCode = new Map(curatedCourses.map((course) => [course.code, course]));
const sourcedCourses = catalogCourseRecords.map((record): Course => {
  const curated = curatedByCode.get(record.code);
  return {
    id: curated?.id ?? record.code.toLowerCase().replace(" ", "-"),
    code: record.code,
    title: record.title,
    skillIds: curated?.skillIds ?? additionalMappings[record.code] ?? [],
    sourceUrl: curated?.sourceUrl ??
      `https://catalog.charlotte.edu/mime/media/view/10/5658/2026-2027-Undergraduate-Catalog.pdf#page=${record.page}`,
    catalogYear: "2026-2027",
    ...(record.credits !== undefined ? { credits: record.credits } : {}),
  };
});

const sourcedByCode = new Map(sourcedCourses.map((course) => [course.code, course]));
export const courses: Course[] = [
  ...curatedCourses.map((course) => {
    const sourced = sourcedByCode.get(course.code);
    if (!sourced) throw new Error(`Catalog source missing for ${course.code}`);
    return sourced;
  }),
  ...sourcedCourses.filter((course) => !curatedByCode.has(course.code)),
];

export const skillsById = new Map(skills.map((skill) => [skill.id, skill]));
