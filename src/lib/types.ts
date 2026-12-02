export type Line = { s: "Maya" | "Sam"; t: string };
export type PodcastPart = { title: string; lines: Line[] };
export type Card = { id: string; q: string; a: string };
export type Question = {
  id: string;
  q: string;
  options: string[];
  answer: number;
  why: string;
  /** NCMHCE domain ids: `cur` = current outline (1-6), `n27` = 2027 outline (1-6). */
  cur?: string;
  n27?: string;
};
export type Note = { h: string; body: string };

export type Unit = {
  id: string;
  title: string;
  domain: "ad" | "cca";
  area: string;
  order: number;
  summary: string;
  keyPoints: string[];
  notes: Note[];
  podcast: PodcastPart[];
  flashcards: Card[];
  quiz: Question[];
  cur: string;
  n27: string;
};

export type UnitMeta = Pick<Unit, "id" | "title" | "domain" | "area" | "order" | "summary" | "cur" | "n27"> & {
  parts: number;
  cards: number;
  quiz: number;
  minutes: number;
};

export type CaseSection = { heading: string; text: string; questions: Question[] };
export type CaseStudy = {
  focus?: string[];
  id: string;
  title: string;
  summary: string;
  intake: Record<string, string>;
  sections: CaseSection[];
};
export type CaseMeta = Pick<CaseStudy, "id" | "title" | "summary"> & { questions: number; focus: string[] };

export type Domain = { id: string; name: string; weight: number };
export type Outline = { name: string; short: string; cases: number; minutes: number; from: string; domains: Domain[] };

export type ContentIndex = {
  book: { title: string; note: string };
  areas: { id: "ad" | "cca"; name: string }[];
  units: UnitMeta[];
  cases: CaseMeta[];
  outlines: { cur: Outline; n27: Outline };
  resources: { title: string; url: string; note: string }[];
};
