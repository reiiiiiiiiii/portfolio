// Everything the sheet says, from the resume. The sections in src/sections lay it out.

// Words that must stay on one line (their spaces become no-break spaces), so on
// phones a date and place only break where a plain space is left: after the dot.
const keep = (words: string) => words.replaceAll(' ', String.fromCharCode(0xa0));

/** Logos printed in their own colours (styles/logo.css). */
export type Brand = 'aws' | 'dfr' | 'acm' | 'utd';
/** Marks in front of the links: three inks, or their owners' colours when asked (<SiteLink colour>). */
export type Mark = 'mail' | 'github' | 'linkedin';

export interface LinkItem {
  label: string;
  href: string;
  mark: Mark;
}

export interface RoleItem {
  logo: Brand;
  /** One printed line, or several (each its own line). */
  title: string | readonly string[];
  /** Dates and places, one small line each, under the title. */
  when: readonly string[];
}

export interface ProjectItem {
  name: string;
  stack: string;
  href?: string;
}

export interface SkillRow {
  group: string;
  items: readonly string[];
}

export const name = 'Rei';

/** Where the bar at the top of the screen jumps to, in page order: each id is on its
 *  section's heading (src/sections). */
export const sections = [
  { id: 'experience', label: 'Experience' },
  { id: 'projects', label: 'Projects' },
  { id: 'skills', label: 'Skills' },
] as const;

export const links: readonly LinkItem[] = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/rei-shibatani-321017335/', mark: 'linkedin' },
  { label: 'GitHub', href: 'https://github.com/reiiiiiiiiii', mark: 'github' },
  { label: 'Email', href: 'mailto:shibatani.rei@gmail.com', mark: 'mail' },
];

export const experience: RoleItem = {
  logo: 'aws',
  title: 'Incoming SDE Intern',
  when: [`${keep('Summer 2027 ·')} ${keep('Seattle, WA')}`],
};

export const organizations: readonly RoleItem[] = [
  { logo: 'dfr', title: 'Software Engineer', when: ['Sept. 2025 – Present'] },
  { logo: 'acm', title: 'Development Officer', when: ['Jan. 2026 – Present'] },
];

export const education: RoleItem = {
  logo: 'utd',
  title: ['Bachelor of Science', 'in Computer Science'],
  when: [`${keep('May 2028 ·')} ${keep('Richardson, TX')}`, keep('GPA 3.92 / 4.00')],
};

/** Two projects: the layout (sections/Projects.css) has a spot for each. */
export const projects: readonly ProjectItem[] = [
  { name: 'Dezine', stack: 'Python, Rust' },
  { name: 'CoStudy', stack: 'SpringBoot, Next.js, Spring Security, OAuth2, AWS', href: 'https://costudy.online' },
];

export const skills: readonly SkillRow[] = [
  { group: 'Languages', items: ['Python', 'Golang', 'Java', 'TypeScript', 'C/C++', 'SQL', 'HTML/CSS'] },
  { group: 'Frameworks', items: ['SpringBoot', 'FastAPI', 'Gin', 'NodeJS', 'JUnit'] },
  { group: 'Tools', items: ['Git', 'Docker', 'Linux', 'npm', 'Kubernetes', 'Terraform'] },
  { group: 'Cloud', items: ['AWS', 'Firebase'] },
];
