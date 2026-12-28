export interface Project {
  id: string;
  index: string;
  name: string;
  category: string;
  description: string;
  role: string;
  technologies: string[];
  href: string;
  linkLabel: string;
  image: string;
  imageAlt: string;
  external: boolean;
  previewNote?: string;
}

/**
 * Contact details and profile links live here so they can be updated in one place.
 * Verify the email address and profile URLs before publishing.
 */
export const site = {
  name: 'Max Beullens',
  shortName: 'MB',
  role: 'Web designer & developer',
  email: 'hello@maxbeullens.com',
  profiles: [
    { label: 'GitHub', handle: '@beullens', href: 'https://github.com/beullens' },
    { label: 'LinkedIn', handle: '/in/maxbeullens', href: 'https://www.linkedin.com/in/maxbeullens' },
    { label: 'Instagram', handle: '@maxbeullens', href: 'https://www.instagram.com/maxbeullens/' },
  ],
};

export const intro = {
  eyebrow: 'Max Beullens — Independent web designer & developer',
  headingLead: 'I build websites',
  headingQuiet: 'that feel',
  headingItalic: 'like something.',
  body:
    'I’m Max Beullens, a web designer and developer. I work where design, code and motion meet — shaping fast, considered websites and interactive experiences that stay with people.',
  note: 'Design · Development · Motion · Cloudflare',
};

export const projects: Project[] = [
  {
    id: 'northframe',
    index: '01',
    name: 'Northframe',
    category: 'Independent digital practice · Strategy, design & software',
    description:
      'A dark, editorial website for an independent digital practice. Northframe presents strategy, design and software as one connected system — using restrained motion, technical typography and a structure built around solving the real problem, not selling a fixed menu.',
    role: 'Art direction, interface design, motion & front-end build',
    technologies: ['React', 'Vite', 'Cloudflare', 'Motion'],
    href: 'https://northframe.ee/en',
    linkLabel: 'Visit Northframe',
    image: '/work/northframe.webp',
    imageAlt: 'Screenshot of the Northframe website with the headline Beyond the visible is the system.',
    external: true,
  },
  {
    id: 'veylora',
    index: '02',
    name: 'Veylora Digital',
    category: 'Web design & GEO agency · Bristol',
    description:
      'A conversion-focused website for a Bristol web design studio. Clear service storytelling, live website previews and a direct booking path turn a broad offer into an experience that feels immediate and easy to act on.',
    role: 'Web design & front-end development',
    technologies: ['Next.js', 'React', 'Vercel', 'Responsive UI'],
    href: 'https://www.veyloradigital.com/',
    linkLabel: 'Visit Veylora Digital',
    image: '/work/veylora.webp',
    imageAlt: 'Screenshot of the Veylora Digital website with a dark hero section and a floating browser preview.',
    external: true,
  },
  {
    id: 'nexus-commons',
    index: '03',
    name: 'Nexus Commons',
    category: 'Open directory · Cooperative economy',
    description:
      'A global directory of cooperatives, mutual aid networks and solidarity economies. Built on open data and community submissions, it makes 4,691 co-ops across 58 countries searchable, comparable and visible.',
    role: 'Product design & front-end development',
    technologies: ['Wikidata', 'CoopCycle', 'Cloudflare', 'Open data'],
    href: 'https://nexus-commons.org/',
    linkLabel: 'Visit Nexus Commons',
    image: '/work/nexus-commons.webp',
    imageAlt: 'Editorial project preview for Nexus Commons showing its title, index statistics and sector data.',
    external: true,
    previewNote: 'Interpretive visual preview',
  },
  {
    id: 'particle-field',
    index: '04',
    name: 'Particle Field',
    category: 'Self-initiated · Interactive film',
    description:
      'The site you are looking at. A scroll-driven particle film forms every word from thousands of simulated points, then dissolves into the portfolio you are reading. No video, no image sequence — every frame is simulated live in WebGL.',
    role: 'Concept, design, creative development & sound',
    technologies: ['Three.js', 'WebGL', 'Web Audio API', 'Cloudflare Pages'],
    href: '#intro',
    linkLabel: 'You’re inside it',
    image: '/work/particle-field.webp',
    imageAlt: 'Still from the Particle Field film showing thousands of particles forming the name Max Beullens.',
    external: false,
  },
];

export interface Capability {
  index: string;
  title: string;
  description: string;
  detail: string;
}

export const capabilities: Capability[] = [
  {
    index: '01',
    title: 'Web design',
    description: 'Distinctive, editorial websites shaped around a clear idea — never a template.',
    detail: 'Art direction · Layout · Typography · Design systems',
  },
  {
    index: '02',
    title: 'Frontend development',
    description: 'Clean, fast interfaces built with modern component systems and careful detail.',
    detail: 'TypeScript · React · Semantic HTML · CSS',
  },
  {
    index: '03',
    title: 'Interactive experiences',
    description: 'Particle systems, WebGL and motion that serve the story instead of decorating it.',
    detail: 'Three.js · WebGL · Canvas · Generative systems',
  },
  {
    index: '04',
    title: 'Creative direction',
    description: 'One coherent visual and verbal point of view, from first sketch to final launch.',
    detail: 'Concept · Narrative · Visual language',
  },
  {
    index: '05',
    title: 'Motion design',
    description: 'Timing, rhythm and transitions that make every screen feel alive and intentional.',
    detail: 'Scroll choreography · Transitions · Micro-interactions',
  },
  {
    index: '06',
    title: 'Responsive web development',
    description: 'Layouts and interactions that hold together from wide displays to small phones.',
    detail: 'Fluid layout · Touch · Performance budgets',
  },
  {
    index: '07',
    title: 'Cloudflare deployments',
    description: 'Fast global delivery, preview environments and edge-ready static builds.',
    detail: 'Cloudflare Pages · Caching · Headers · CI builds',
  },
];

export const filmTranscript = [
  'Not everything starts with a plan.',
  'Sometimes it starts with an idea.',
  'Imagine.',
  'Create.',
  'Build.',
  'Max Beullens.',
  'Designer. Developer. Creator.',
  'I don’t just build websites.',
  'I build experiences.',
  'Every detail matters.',
  'Every experience is intentional.',
  'Let’s build something.',
];
