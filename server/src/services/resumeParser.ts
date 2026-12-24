import { extractText, getDocumentProxy } from 'unpdf';
import { unprocessable } from '../utils/errors.js';
import type { ResumeAnalysis } from '../prompts/resumeAnalysis.js';
import { detectSkills } from '../utils/skills.js';
import { truncate } from '../utils/text.js';

const MAX_PAGES = 12;
const MAX_TEXT = 40_000;

export async function extractPdfText(file: Buffer): Promise<{ text: string; pageCount: number }> {
  let pages: string[];
  let pageCount: number;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(file));
    pageCount = pdf.numPages;
    if (pageCount > MAX_PAGES) throw unprocessable(`This PDF has ${pageCount} pages. Upload a resume of ${MAX_PAGES} pages or fewer.`, 'too_many_pages');
    pages = (await extractText(pdf, { mergePages: false })).text;
  } catch (e) {
    if ((e as { code?: string }).code === 'too_many_pages') throw e;
    if ((e as Error).name === 'PasswordException') throw unprocessable('This PDF is password protected. Remove the password and upload it again.', 'pdf_locked');
    throw unprocessable('This PDF could not be read. Export it again from your editor and retry.', 'pdf_unreadable');
  }
  const text = pages
    .join('\n')
    .replaceAll('\0', '')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT);
  if (text.replace(/\s/g, '').length < 80) {
    throw unprocessable('No text found in this PDF. It may be a scan: upload a version exported from a text editor.', 'pdf_no_text');
  }
  return { text, pageCount };
}

type Section = 'intro' | 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'other';
const HEADINGS: [Section, RegExp][] = [
  ['experience', /^(work |professional |relevant |employment )?(experience|history|employment|internships?)$/i],
  ['education', /^(education|academic (background|qualifications)|qualifications)$/i],
  ['projects', /^((personal|academic|selected|key|side) )?projects?$/i],
  ['skills', /^((technical|key|core) )?(skills|technologies|competencies)( (and|&) .+)?$/i],
  ['summary', /^((professional|career) )?(summary|profile|objective|about( me)?)$/i],
  ['other', /^(certifications?|awards?|achievements|publications|languages|interests|hobbies|references|volunteering|activities|contact)$/i],
];
const DATE = /((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? ?'?\d{2,4}|\b(19|20)\d{2}\b)\s*(?:[-–—]|to)\s*((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? ?'?\d{2,4}|\b(19|20)\d{2}\b|present|current|now)|\b(19|20)\d{2}\b/i;
const BULLET = /^[•▪◦●○∙·*–—-]\s*/;

/** Rule-based profile used when no AI provider is available. Copies lines, never infers. */
export function profileFromRules(text: string): ResumeAnalysis {
  const sections: Record<Section, string[]> = { intro: [], summary: [], experience: [], education: [], projects: [], skills: [], other: [] };
  let current: Section = 'intro';
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const bare = line.replace(/[:\s]+$/, '');
    const heading = bare.length < 40 ? HEADINGS.find(([, re]) => re.test(bare)) : undefined;
    if (heading) current = heading[0];
    else sections[current].push(line);
  }
  /** An entry is a run of plain lines followed by its bullets. */
  const entries = (lines: string[]) => {
    const out: { head: string[]; bullets: string[] }[] = [];
    let last: { head: string[]; bullets: string[] } | undefined;
    for (const line of lines) {
      if (BULLET.test(line)) {
        if (!last) out.push((last = { head: [], bullets: [] }));
        last.bullets.push(line.replace(BULLET, ''));
      } else if (last?.bullets.length && /^[a-z]/.test(line)) {
        last.bullets[last.bullets.length - 1] += ` ${line}`;
      } else if (last && !last.bullets.length && last.head.length < 3) {
        last.head.push(line);
      } else {
        out.push((last = { head: [line], bullets: [] }));
      }
    }
    return out;
  };
  const split = (head: string[]) => {
    const joined = head.join(' | ');
    const period = DATE.exec(joined)?.[0] ?? '';
    const parts = joined
      .replace(period, '')
      .split(/\s+[|–—]\s+|\s{2,}|\s\|\s|, (?=[A-Z])/)
      .map((s) => s.replace(/^[\s,|()–—-]+|[\s,|()–—-]+$/g, ''))
      .filter(Boolean);
    return { first: truncate(parts[0] ?? '', 120), second: truncate(parts[1] ?? '', 120), period };
  };
  return {
    headline: '',
    summary: truncate(sections.summary.join(' '), 600),
    skills: detectSkills(text),
    experience: entries(sections.experience).slice(0, 10).map((e) => {
      const { first, second, period } = split(e.head);
      return { title: first, organization: second, period, highlights: e.bullets.slice(0, 5).map((b) => truncate(b, 280)) };
    }),
    education: entries(sections.education).slice(0, 6).map((e) => {
      const { first, second, period } = split(e.head);
      return { degree: first, institution: second, period };
    }),
    projects: entries(sections.projects).slice(0, 8).map((e) => ({
      name: split(e.head.slice(0, 1)).first,
      description: truncate([...e.head.slice(1), ...e.bullets].join(' '), 320),
      technologies: detectSkills([...e.head, ...e.bullets].join('\n')).slice(0, 12),
    })).filter((p) => p.name),
  };
}
