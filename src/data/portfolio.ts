import type { Planet, Project, Skill, Experience } from '../types'
import { TEXTURE_URL } from './textures'

/**
 * Content mirrors the résumé site (github.com/albertshkhyan/albert-shkhyan-portfolio,
 * src/data/resumeData.ts + projectsData.ts): update both together.
 */
export const DEVELOPER = {
  name: 'Albert Shkhyan',
  title: 'Senior Frontend & Mobile Engineer',
  subtitle:
    'I build front-end and mobile apps with React, Next.js, and React Native, and enjoy turning ideas into fast, accessible products.',
}

/**
 * Texture URLs come from src/data/textures.ts: build-time optimized WebP files (generated from
 * version-pinned jsDelivr originals, nothing committed to git), with the CDN original as fallback.
 * Both are persisted client-side by src/lib/textureCache.ts, so each downloads once per browser.
 */
export const TEXTURES = {
  sun: TEXTURE_URL.sun,
  mercury: TEXTURE_URL.mercury,
  venus: TEXTURE_URL.venus,
  earth: TEXTURE_URL.earthDay,
  mars: TEXTURE_URL.mars,
  jupiter: TEXTURE_URL.jupiter,
  saturn: TEXTURE_URL.saturn,
  saturnRing: TEXTURE_URL.saturnRing,
  neptune: TEXTURE_URL.neptune,
  moon: TEXTURE_URL.moon,
  /** Face-on Milky Way (ESA/Gaia/DPAC, Stefan Payne-Wardenaar, CC BY-SA 3.0 IGO) */
  milkyWay: TEXTURE_URL.milkyWay,
}

/**
 * Extra Earth layers (NASA-derived imagery). Loaded in the background after the scene appears,
 * so they never delay the loading screen. Data maps (normal/specular/clouds) are linear.
 */
export const EARTH_TEXTURES = {
  day: TEXTURE_URL.earthDay,
  /** City lights */
  night: TEXTURE_URL.earthNight,
  /** Tangent-space normal map */
  normal: TEXTURE_URL.earthNormal,
  /** Ocean mask (white = water) for sun glint */
  specular: TEXTURE_URL.earthSpecular,
  /** Cloud coverage 2K (~0.4 MB): used until/unless the HD layer is loaded (never on mobile) */
  clouds: TEXTURE_URL.earthClouds,
  /** Cloud coverage 4K (~1.3 MB): desktop only, fetched when the Earth section is opened */
  cloudsHD: TEXTURE_URL.earthCloudsHD,
} as const

/** Earth's spin in the scene (rad/s); other planets scale by their real day length */
const EARTH_SPIN = 0.012
const spinSpeed = (siderealDayInEarthDays: number) => EARTH_SPIN / siderealDayInEarthDays

/**
 * Not to scale (at true scale every planet would be a sub-pixel dot), but by one rule:
 * - size ∝ √(real radius), Earth = 0.65 (the Sun is capped: see Sun.tsx);
 * - distances: as close as the skills belt (Venus), the project moons (Mars) and Saturn's rings
 *   allow without overlapping a neighbour's orbit. That puts Mercury and Venus at almost their real
 *   proportions of Earth's distance (0.38 and 0.69; real 0.39 and 0.72), then the outer planets
 *   compressed, with a wider gap between Mars and Jupiter.
 * Orbits: real inclination and ascending node (degrees, relative to Earth's orbit) and axial
 * tilt; orbital speeds follow Kepler's third law from the distances (see lib/orbits).
 */
export const PLANETS: Planet[] = [
  {
    id: 'about',
    name: 'Mercury',
    label: 'About Me',
    distance: 5,
    size: 0.4,
    color: '#8c8c8c',
    /** Mercury: the most tilted orbit; spins once per ~59 days */
    inclination: 7.0,
    ascendingNode: 48.3,
    axialTilt: 0.03,
    rotationSpeed: spinSpeed(58.65),
    initialAngle: 0,
    cameraOffset: [2, 1, 2],
    texture: TEXTURES.mercury,
  },
  {
    id: 'skills',
    name: 'Venus',
    label: 'Skills',
    distance: 9,
    size: 0.63,
    color: '#e6b800',
    emissive: '#ff9500',
    /** Venus: axis flipped (177°), so it spins backwards, once per 243 days */
    inclination: 3.39,
    ascendingNode: 76.7,
    axialTilt: 177.4,
    rotationSpeed: spinSpeed(243.0),
    initialAngle: Math.PI / 3,
    cameraOffset: [3, 1.5, 3],
    texture: TEXTURES.venus,
  },
  {
    id: 'experience',
    name: 'Earth',
    label: 'Experience',
    distance: 13,
    size: 0.65,
    color: '#4a90d9',
    emissive: '#2d5a87',
    /** Earth: the reference plane (the ecliptic) */
    inclination: 0,
    ascendingNode: 0,
    axialTilt: 23.44,
    rotationSpeed: spinSpeed(0.997),
    initialAngle: Math.PI / 2,
    cameraOffset: [2.0, 0.9, 2.0],
    /** ~70° from the sun: mostly day side, with the terminator and city lights on one limb.
     *  Also keeps the camera outside Venus's orbit. */
    cameraSunAngle: 1.2,
    texture: TEXTURES.earth,
  },
  {
    id: 'projects',
    name: 'Mars',
    label: 'Projects',
    distance: 17,
    size: 0.47,
    color: '#c1440e',
    emissive: '#8b0000',
    inclination: 1.85,
    ascendingNode: 49.6,
    axialTilt: 25.19,
    rotationSpeed: spinSpeed(1.026),
    initialAngle: Math.PI,
    cameraOffset: [4, 2, 4],
    texture: TEXTURES.mars,
  },
  {
    id: 'architecture',
    name: 'Jupiter',
    label: 'Architecture',
    distance: 24,
    size: 2.2,
    color: '#d4a574',
    emissive: '#8b6914',
    inclination: 1.3,
    ascendingNode: 100.5,
    axialTilt: 3.13,
    rotationSpeed: spinSpeed(0.414),
    initialAngle: (4 * Math.PI) / 3,
    cameraOffset: [9, 4.5, 9],
    texture: TEXTURES.jupiter,
  },
  {
    id: 'devops',
    name: 'Saturn',
    label: 'DevOps',
    distance: 31,
    size: 2.0,
    color: '#c9b896',
    emissive: '#8b7355',
    inclination: 2.49,
    ascendingNode: 113.7,
    axialTilt: 26.73,
    rotationSpeed: spinSpeed(0.444),
    initialAngle: (5 * Math.PI) / 3,
    hasRings: true,
    cameraOffset: [12, 6, 12],
    texture: TEXTURES.saturn,
    ringTexture: TEXTURES.saturnRing,
  },
  {
    id: 'contact',
    name: 'Neptune',
    label: 'Contact',
    distance: 39,
    size: 1.3,
    color: '#4169e1',
    emissive: '#191970',
    inclination: 1.77,
    ascendingNode: 131.8,
    axialTilt: 28.32,
    rotationSpeed: spinSpeed(0.671),
    initialAngle: (7 * Math.PI) / 4,
    cameraOffset: [6.5, 3.2, 6.5],
    texture: TEXTURES.neptune,
  },
]

export const PROJECTS: Project[] = [
  {
    id: 'purgatory',
    name: 'Purgatory',
    tagline: 'Dating & matchmaking app',
    period: '2026 – Present',
    role: 'Senior Mobile Engineer · Shiftr',
    description:
      'Dating and social connection app with a matchmaker marketplace: users browse potentials across Dating and Couple Friends spaces, and professional matchmakers send curated picks for clients to approve or decline.',
    highlights: [
      'Built the end-to-end Matchmaker flow: requests and invitations, client shortlists, pick offers with approve/decline/cancel, matchmaker chat, reviews and client feedback.',
      'Implemented a schema-driven filter system (sliders, pickers, locks) that renders from the API contract, plus seed scripts that generate QA fixtures for every render variant.',
      'Shipped Stripe Identity verification, Google/Apple/Facebook sign-in, Expo push notifications with deep-link routing, and over-the-air EAS Updates.',
      'Kept the client in sync with the backend through OpenAPI contract snapshots, 380+ Jest test suites, and a release QA checklist with recorded evidence.',
    ],
    technologies: ['React Native', 'Expo', 'TypeScript', 'TanStack Query', 'Zustand', 'MMKV', 'Sentry'],
    orbitDistance: 1.1,
    size: 0.16,
  },
  {
    id: 'six-app',
    name: 'Six App',
    tagline: 'Local task marketplace',
    period: '2026 – Present',
    role: 'Senior Mobile Engineer · Shiftr',
    description:
      'Local task marketplace: posters publish tasks, providers send offers, and both sides chat, pay, complete and review the job, with disputes handled in-app.',
    highlights: [
      'Architected the app with Feature-Sliced Design and a mock-first repository layer, so screens shipped before the backend endpoints were live.',
      'Built the full task lifecycle: multi-step task creation with validation, offers, acceptance with payment hold, completion, tips, reviews and disputes.',
      'Integrated Stripe payments and Stripe Identity, real-time chat over Ably, and a clustered task map (react-native-maps + supercluster).',
      'Covered the app with 540+ Jest test suites and Maestro end-to-end flows; shipped releases up to v5.0.5 on iOS and Android.',
    ],
    technologies: ['React Native', 'Expo', 'TypeScript', 'Stripe', 'Ably', 'React Native Maps', 'Maestro'],
    orbitDistance: 1.4,
    size: 0.14,
  },
  {
    id: 'yeraz',
    name: 'Yeraz',
    tagline: 'Concierge gifting app',
    period: '2026 – Present',
    role: 'Senior Mobile Engineer · Shiftr',
    description:
      'Concierge gifting app ("Dreams, delivered"): users create gift requests for occasions, review curated gift options, pay, and coordinate delivery with the Yeraz team over chat.',
    highlights: [
      'Built the multi-step gift request wizard with React Hook Form + Yup and user-scoped draft persistence.',
      'Implemented Stripe card payments with saved methods, vouchers and mixed voucher/card checkout, and delivery-zone pricing.',
      'Delivered real-time chat over Socket.IO with attachments, Firebase Google/Apple sign-in, and deep-linked investor invite and account-restore flows.',
      'Kept the app current with Expo SDK 55 and the Xcode 27 / iOS UIScene migration, with Jest, MSW and Maestro smoke tests.',
    ],
    technologies: ['React Native', 'Expo Router', 'TypeScript', 'TanStack Query', 'Stripe', 'Socket.IO'],
    orbitDistance: 1.7,
    size: 0.15,
  },
  {
    id: 'mementix',
    name: 'Mementix',
    tagline: 'Events, tickets & raffles',
    period: '2023 – 2024',
    role: 'Frontend Engineer',
    description:
      'Events, tickets, raffles, and social features. Create/join events, ticket management & resale, in-app chat (Twilio Conversations), raffles, and affiliate ticket links.',
    highlights: [
      'React Native app with real-time updates and offline support.',
      'Backend APIs for events, tickets, and user management.',
    ],
    technologies: ['React Native', 'TypeScript', 'NestJS', 'PostgreSQL'],
    // The résumé site links the App Store listing and mementix.com; both returned 404 on 2026-12-03,
    // so they're left out here until they're back.
    orbitDistance: 2.0,
    size: 0.14,
  },
  {
    id: 'myfits',
    name: 'MyFits',
    tagline: 'Wardrobe & outfit tracking',
    period: '2025 – 2026',
    role: 'Frontend Engineer',
    description:
      'Wardrobe and outfit tracking app: manage your closet, log what you wear each day, and save items straight from shopping sites.',
    highlights: [
      'Built an iOS Share Extension that scrapes product details when users share a page from a store.',
      'Integrated REST APIs and deep linking.',
      'Managed server state with React Query and client state with Zustand.',
    ],
    technologies: ['React Native', 'Expo', 'TypeScript', 'React Query', 'Zustand'],
    orbitDistance: 2.3,
    size: 0.13,
  },
  {
    id: 'unico',
    name: 'Unico',
    tagline: 'Custom sneaker builder',
    period: '2020 – 2021',
    role: 'Frontend Engineer',
    description:
      'Custom sneaker store with a 2D sneaker builder: customers pick materials and colors for each part of the shoe, preview it live, and order it.',
    highlights: [
      'Built the canvas-based sneaker configurator with Fabric.js, with real-time preview as materials and colors change.',
      'Exported finished designs into the order flow so each order carries its custom design.',
      'Built admin screens for managing products, orders and labels.',
    ],
    technologies: ['React', 'TypeScript', 'Fabric.js', 'Canvas'],
    orbitDistance: 2.6,
    size: 0.15,
  },
]

/** Where the rest of the work lives (most commercial projects have no public link) */
export const MORE_PROJECTS_LINKS = [
  { label: 'GitHub', href: 'https://github.com/albertshkhyan' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/albert-shkhyan-a7b200199/' },
]

export const SKILLS: Skill[] = [
  { name: 'React', category: 'frontend', icon: 'react' },
  { name: 'Next.js', category: 'frontend', icon: 'nextjs' },
  { name: 'TypeScript', category: 'frontend', icon: 'ts' },
  { name: 'Redux Toolkit', category: 'frontend', icon: 'redux' },
  { name: 'TanStack Query', category: 'frontend' },
  { name: 'Zustand', category: 'frontend' },
  { name: 'Tailwind CSS', category: 'frontend', icon: 'tailwind' },
  { name: 'Three.js', category: 'frontend', icon: 'threejs' },
  { name: 'React Native', category: 'mobile', icon: 'react' },
  { name: 'Expo / EAS', category: 'mobile' },
  { name: 'Firebase', category: 'mobile', icon: 'firebase' },
  { name: 'Node.js', category: 'backend', icon: 'nodejs' },
  { name: 'NestJS', category: 'backend', icon: 'nestjs' },
  { name: 'Express', category: 'backend', icon: 'express' },
  { name: 'Socket.IO', category: 'backend' },
  { name: 'Stripe', category: 'backend' },
  { name: 'PostgreSQL', category: 'database', icon: 'postgres' },
  { name: 'MongoDB', category: 'database', icon: 'mongodb' },
  { name: 'TypeORM / Prisma', category: 'database', icon: 'prisma' },
  { name: 'Jest', category: 'testing', icon: 'jest' },
  { name: 'Vitest', category: 'testing', icon: 'vitest' },
  { name: 'Playwright', category: 'testing' },
  { name: 'Maestro', category: 'testing' },
  { name: 'Docker', category: 'devops', icon: 'docker' },
  { name: 'AWS', category: 'devops', icon: 'aws' },
  { name: 'GitHub Actions', category: 'devops', icon: 'githubactions' },
  { name: 'Sentry', category: 'devops', icon: 'sentry' },
  { name: 'Git', category: 'devops', icon: 'git' },
]

export const EXPERIENCES: Experience[] = [
  {
    title: 'Senior Mobile Engineer',
    company: 'Shiftr',
    period: 'Mar 2026 – Present',
    location: 'Yerevan, Armenia',
    description: [
      'Main mobile engineer on three production React Native + Expo + TypeScript apps: Purgatory (dating and matchmaking), Six App (task marketplace) and Yeraz (concierge gifting). Author of most of the code in each (850+ commits across the three).',
      'Built complex multi-step flows (task creation, gift requests, matchmaker offers) with React Hook Form, Zod/Yup validation and persisted drafts.',
      'Integrated Stripe payments and Stripe Identity, Firebase and Google/Apple sign-in, and real-time chat over Socket.IO and Ably.',
      'Built API layers on TanStack Query and Axios with token refresh, caching, retries and OpenAPI contract snapshots that catch backend drift early.',
      'Set up quality gates: 1,000+ Jest test suites, Maestro end-to-end flows, pre-push lint/typecheck/test hooks, and EAS build and OTA update pipelines.',
    ],
    technologies: ['React Native', 'Expo', 'TypeScript', 'TanStack Query', 'Stripe', 'Socket.IO', 'Ably', 'Jest', 'Maestro'],
  },
  {
    title: 'Software Engineer',
    company: 'Brainstorm Technologies',
    period: 'Jan 2021 – Present',
    location: 'Yerevan, Armenia',
    description: [
      'Designing, developing, and maintaining responsive and high-performance frontend applications using modern frameworks like React, Next.js, Node.js, Nest.js.',
      'Leading a team to architect and develop complex front-end applications integrated with backend systems using React.js, Next.js and React Native.',
      'Developing a sophisticated mobile application, using React Native, Firebase, Twilio for streamlined ticket collection and management.',
      'Handling APIs and data synchronization in React Native apps using RESTful APIs, and WebSockets for real-time updates.',
      'Managing state and data flow across large-scale applications using Redux, Context API, and hooks.',
      'Ensuring cross-browser compatibility, responsive design, and a high level of accessibility (WCAG) for all users.',
      'Developed interactive Canvas-based applications using Three.js, Fabric.js, and SVG, including a 2D sneaker builder and a floor planner for restaurant layouts, enhancing user interactivity and customization.',
    ],
    technologies: ['React', 'Next.js', 'React Native', 'Node.js', 'NestJS', 'Firebase', 'Twilio', 'Three.js', 'Fabric.js'],
  },
  {
    title: 'Front-End Developer & Mentor',
    company: 'Level Up IT Center LLC',
    period: 'Jan 2019 – Dec 2020',
    location: 'Yerevan, Armenia',
    description: [
      'Designed and developed responsive front-end solutions using HTML, CSS, JavaScript, and React.js.',
      "Architected and built the company's main website, levelup.am, optimizing performance and enhancing user experience.",
      'Led the development of interactive and user-friendly interfaces, ensuring cross-browser compatibility and high performance.',
      'Instructed and mentored junior developers and students in web programming, covering key technologies such as HTML, CSS, JavaScript, and React.js.',
    ],
    technologies: ['React', 'JavaScript', 'HTML', 'CSS'],
  },
]

export const ABOUT_CONTENT = {
  bio: 'Senior Frontend & Mobile Engineer with 7+ years of experience building web and mobile applications with React, Next.js and React Native, backed by Node.js and NestJS on the server side. Currently the main mobile engineer at Shiftr on three production Expo apps covering dating and matchmaking, a task marketplace, and concierge gifting. Focused on performance, maintainable UI systems, and test coverage that lets teams ship often.',
  highlights: [
    'Built production mobile apps used by real users: dating and matchmaking, a task marketplace, concierge gifting, events and ticketing, and booking platforms',
    'Implemented real-time systems: live messaging and notifications with WebSockets, Socket.IO, Ably, Twilio Conversations and push',
    'Designed scalable frontend architecture with Redux Toolkit, TanStack Query and Zustand, backed by 1,000+ automated test suites',
  ],
  location: 'Yerevan, Armenia',
}

/** Engineering practice, grounded in shipped work (résumé experience and projects) */
export const ARCHITECTURE_CONTENT = {
  title: 'Architecture & Engineering',
  topics: [
    {
      name: 'Frontend architecture',
      description:
        'Feature-Sliced Design and a mock-first repository layer, so screens ship before backend endpoints are live.',
    },
    {
      name: 'API layer',
      description:
        'TanStack Query + Axios with token refresh, caching and retries; OpenAPI contract snapshots catch backend drift early.',
    },
    {
      name: 'Real-time systems',
      description: 'Chat and live updates over WebSockets, Socket.IO, Ably and Twilio Conversations, plus push notifications.',
    },
    {
      name: 'Payments & identity',
      description: 'Stripe card payments, holds, vouchers and Stripe Identity verification; Google, Apple and Facebook sign-in.',
    },
    {
      name: 'State management',
      description: 'Server state with TanStack Query / RTK Query, client state with Redux Toolkit and Zustand, persisted drafts.',
    },
    {
      name: 'Interactive graphics',
      description: 'Three.js, Fabric.js, Canvas and SVG: a 2D sneaker builder, a restaurant floor planner, and this site.',
    },
  ],
}

export const DEVOPS_CONTENT = {
  title: 'Delivery & Quality',
  tools: [
    { name: 'EAS Build & Updates', description: 'Expo build pipelines and over-the-air updates for iOS and Android' },
    { name: 'CI/CD', description: 'GitHub Actions: lint, typecheck, tests and deploys on every push' },
    { name: 'Testing', description: '1,000+ Jest suites, React Testing Library, MSW, Playwright and Maestro E2E' },
    { name: 'Quality gates', description: 'Pre-push lint / typecheck / test hooks and release QA checklists' },
    { name: 'Monitoring', description: 'Sentry error and performance monitoring in production apps' },
    { name: 'Cloud & hosting', description: 'Docker, AWS (S3), Vercel, Netlify and GitHub Pages' },
  ],
}

export const CONTACT_CONTENT = {
  email: 'alikshkhyan@gmail.com',
  github: 'https://github.com/albertshkhyan',
  linkedin: 'https://www.linkedin.com/in/albert-shkhyan-a7b200199/',
  /** The full résumé site (same content, print-friendly layout) */
  resumeSite: 'https://albertshkhyan.github.io/albert-shkhyan-portfolio/',
}
