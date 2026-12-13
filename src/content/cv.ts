/**
 * Single source of truth for every piece of CV content.
 * Both the 3D arcade stations and /resume render from this file.
 */

export const profile = {
  name: "Abdalsalam Al Birawi",
  title: "Senior Software Engineer",
  tagline: "React · Next.js · Node.js · TypeScript",
  summary:
    "Senior Software Engineer with 6+ years building fintech and identity verification platforms used by 50+ companies and processing tens of thousands of verifications a month. Builds features end-to-end with React, Next.js, Node.js and TypeScript, from APIs and databases to UI, testing, CI/CD and deployment. Led a platform re-architecture to Next.js 14 and TypeScript and mentors developers through code review.",
  location: "Aleppo, Syria",
  availability: "Open to relocation & remote",
  email: "abdalsalamalbirawi@gmail.com",
  phone: "+963 932 583 562",
  linkedin: "https://www.linkedin.com/in/abdalsalam-albirawi",
  portfolio: "https://abdalsalam-albirawi.netlify.app",
  portfolioHandle: "abdalsalam_albirawi",
} as const;

export type Job = {
  company: string;
  role: string;
  location: string;
  period: string;
  start: string;
  bullets: { title: string; body: string }[];
};

export const experience: Job[] = [
  {
    company: "Authentica, T2",
    role: "Senior Software Engineer",
    location: "Riyadh, KSA",
    period: "Jan 2026 – Present",
    start: "2026",
    bullets: [
      {
        title: "Platform architecture",
        body: "Led the re-architecture of the platform to remove scalability and maintainability limits, moving it to Next.js 14 and TypeScript with server-side API routes and Redux Toolkit. Owned features end-to-end, from technical design to production release.",
      },
      {
        title: "Authentication & security",
        body: "Built OTP verification and Nafath single sign-on (SSO) flows across server and client.",
      },
      {
        title: "Identity verification system",
        body: "Built the multi-channel verification system (SMS, Email, Voice, WhatsApp and Nafath), with server-side provider integrations in Next.js API routes and server actions and a SQL data layer, processing tens of thousands of verifications per month.",
      },
      {
        title: "Testing & delivery",
        body: "Wrote unit and end-to-end tests with Jest, React Testing Library and Cypress, and worked on GitLab CI pipelines and Docker and Vercel deployments.",
      },
      {
        title: "Code review & mentoring",
        body: "Reviewed pull requests and mentored other developers on the team.",
      },
    ],
  },
  {
    company: "MOOLA, T2",
    role: "Software Engineer",
    location: "Riyadh, KSA",
    period: "Aug 2024 – Jan 2026",
    start: "2024",
    bullets: [
      {
        title: "Fintech platform",
        body: "Engineered core modules of a corporate expense management and card issuance platform used by 50+ companies, built with Next.js and React and handling real-time financial operations.",
      },
      {
        title: "Authentication",
        body: "Implemented JWT-based authentication and protected routes for the platform.",
      },
      {
        title: "Workflow automation",
        body: "Implemented automated financial workflows, including expense approvals and transaction categorization, across the API and database layers (SQL and MongoDB).",
      },
    ],
  },
  {
    company: "Growth Hacker",
    role: "Frontend Developer",
    location: "Montreal, Canada",
    period: "Jun 2023 – Aug 2024",
    start: "2023",
    bullets: [
      {
        title: "UI development",
        body: "Developed production user interfaces following web standards and accessibility best practices.",
      },
      {
        title: "Performance",
        body: "Cut page load times by more than 20% and improved responsiveness across devices by optimizing the frontend code.",
      },
      {
        title: "CMS & e-commerce",
        body: "Built and customized websites on WordPress and Shopify alongside custom frontend development, adapting themes to each project's design and requirements.",
      },
    ],
  },
  {
    company: "Uplink",
    role: "Frontend Developer",
    location: "Remote",
    period: "Jun 2021 – Jun 2023",
    start: "2021",
    bullets: [
      {
        title: "Production debugging",
        body: "Debugged and maintained live production systems, profiling with Chrome DevTools and React DevTools to find and fix performance bottlenecks.",
      },
      {
        title: "Load time",
        body: "Cut page load times by 20% through code splitting and rendering optimization.",
      },
      {
        title: "Delivery",
        body: "Worked in Agile sprints with cross-functional teams, planning and tracking work in Jira, to ship features on schedule.",
      },
    ],
  },
  {
    company: "Craft Code",
    role: "Frontend Developer",
    location: "Syria",
    period: "Feb 2020 – May 2021",
    start: "2020",
    bullets: [
      {
        title: "React development",
        body: "First professional role, building React web applications and turning UI designs into reusable, responsive components.",
      },
      {
        title: "UI quality",
        body: "Applied responsive design and accessibility standards to React components, building the practices behind later production work.",
      },
    ],
  },
];

export type StackGroup = { label: string; items: string[] };

/** Grouped exactly as on the CV. */
export const stack: StackGroup[] = [
  { label: "Frontend", items: ["React", "Next.js", "TypeScript", "JavaScript", "Redux Toolkit", "MUI", "React Native"] },
  { label: "Backend", items: ["Node.js", "Express", "Next.js API routes", "REST APIs", "JWT", "OAuth"] },
  { label: "Databases", items: ["PostgreSQL", "MySQL", "MongoDB", "Firebase", "Supabase"] },
  { label: "Testing & DevOps", items: ["Jest", "React Testing Library", "Cypress", "GitLab CI", "Docker", "Vercel"] },
  { label: "Familiar", items: ["WordPress", "Shopify", "Angular", "Python", "Java"] },
];

export const education = {
  school: "Aleppo University",
  degree: "B.Sc. Software Engineering",
  period: "Sep 2017 – Sep 2022",
};

export const awards = [
  {
    title: "Best graduation project in the faculty",
    detail:
      "Graded 98% and nominated for the Syrian competition for best projects.",
  },
  {
    title: "Imagine Foundation",
    detail: "Recommendation letter.",
  },
];

export const volunteering = {
  org: "SCPC – Syrian Collegiate Programming Contest",
  location: "Syria",
  role: "Director of Volunteers",
  bullets: [
    {
      title: "Volunteer leadership",
      body: "Led the volunteer team for Syria's national ICPC-affiliated programming contest, recruiting, training and organizing volunteers across the event.",
    },
    {
      title: "Event operations",
      body: "Coordinated volunteers with the organizing, judging and technical teams so registration and contest-day logistics ran on schedule.",
    },
  ],
};

export const languages = [
  { name: "Arabic", level: "Native", value: 100 },
  { name: "English", level: "Fluent", value: 85 },
  { name: "German", level: "A1, beginner", value: 20 },
];

export const references = [
  {
    name: "Abdel Rahman Bashir",
    role: "Tech Lead, Growth Hacker",
    email: "a.bashir@growth-hacker.ca",
  },
  {
    name: "Faris Shahateet",
    role: "Tech Lead, MOOLA",
    email: "f.shahateet@moolapay.io",
  },
];

/** Total years of professional experience. */
export const yearsOfExperience = 6;
