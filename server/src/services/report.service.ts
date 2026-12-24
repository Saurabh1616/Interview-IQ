import { createRequire } from 'node:module';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { InterviewDoc } from '../models/Interview.js';
import { TYPE_LABEL } from '../utils/domain.js';
import { asked } from './interview.service.js';

const fontDir = path.join(path.dirname(createRequire(import.meta.url).resolve('@fontsource/geist-sans/package.json')), 'files');
const font = (weight: number) => path.join(fontDir, `geist-sans-latin-${weight}-normal.woff`);

const INK = '#12151C';
const MUTED = '#5A6274';
const RULE = '#DDE0E8';
const ACCENT = '#5B4BE0';
const GOOD = '#0E7C6B';
const WARN = '#A35C00';
const LEFT = 56;
const WIDTH = 595.28 - LEFT * 2;
const BOTTOM = 841.89 - 64;

export function renderReport(interview: InterviewDoc, candidate: string): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 56, bottom: 64, left: LEFT, right: LEFT }, bufferPages: true, info: { Title: `Interview report: ${interview.targetRole}`, Author: 'InterviewIQ' } });
  // Ligatures map to glyphs without a text equivalent, so "find" would copy out of the PDF as "fnd".
  const write = doc.text.bind(doc) as (...args: unknown[]) => PDFKit.PDFDocument;
  const plain = { features: { liga: false, dlig: false, clig: false } };
  doc.text = ((text: string, x?: number | object, y?: number, options?: object) =>
    typeof x === 'object' ? write(text, { ...plain, ...x }) : write(text, x, y, { ...plain, ...options })) as typeof doc.text;
  doc.registerFont('body', font(400)).registerFont('medium', font(500)).registerFont('bold', font(600));

  const room = (h: number) => {
    if (doc.y + h > BOTTOM) doc.addPage();
  };
  const gap = (h: number) => void (doc.y += h);
  const heading = (text: string) => {
    room(70);
    gap(20);
    doc.font('bold').fontSize(14).fillColor(INK).text(text, LEFT, doc.y, { width: WIDTH });
    gap(6);
  };
  const label = (text: string, color = MUTED) => {
    room(40);
    gap(8);
    doc.font('medium').fontSize(9.5).fillColor(color).text(text, LEFT, doc.y, { width: WIDTH });
    gap(2);
  };
  const para = (text: string, color = INK) => doc.font('body').fontSize(10).fillColor(color).text(text, LEFT, doc.y, { width: WIDTH, lineGap: 3 });
  const bullets = (items: string[]) => {
    for (const item of items) {
      room(doc.font('body').fontSize(10).heightOfString(item, { width: WIDTH - 14, lineGap: 3 }));
      const y = doc.y;
      doc.rect(LEFT, y + 6, 5, 1).fill(MUTED);
      doc.font('body').fontSize(10).fillColor(INK).text(item, LEFT + 14, y, { width: WIDTH - 14, lineGap: 3 });
      gap(3);
    }
  };
  /** The ten-notch scale used across the product. */
  const scale = (score: number, x: number, y: number, w = 100, h = 10) => {
    const color = score >= 7.5 ? GOOD : score <= 4.5 ? WARN : ACCENT;
    for (let i = 0; i < 10; i++) doc.rect(x + (i * w) / 10, y, w / 10 - 3, h).fill(i < Math.round(score) ? color : RULE);
  };

  doc.font('bold').fontSize(11).fillColor(ACCENT).text('InterviewIQ', LEFT, 56);
  gap(26);
  doc.font('bold').fontSize(24).fillColor(INK).text(interview.targetRole, { width: WIDTH });
  gap(4);
  const facts = [interview.company, `${TYPE_LABEL[interview.interviewType]} interview`, interview.difficulty, (interview.completedAt ?? new Date()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })];
  doc.font('body').fontSize(10).fillColor(MUTED).text(`${candidate}. ${facts.filter(Boolean).join(', ')}.`, { width: WIDTH });
  if (interview.demo) {
    gap(14);
    const y = doc.y;
    doc.rect(LEFT, y, WIDTH, 34).fill('#FFF4E0');
    doc.font('medium').fontSize(10).fillColor(WARN).text('Demo interview. Scores and feedback are samples, not an evaluation of these answers.', LEFT + 12, y + 11, { width: WIDTH - 24 });
    doc.y = y + 34;
  }

  gap(22);
  const top = doc.y;
  const list = asked(interview);
  const answered = interview.answers.filter((a) => !a.skipped).length;
  doc.font('bold').fontSize(40).fillColor(INK).text(interview.overallScore == null ? 'Not scored' : interview.overallScore.toFixed(1), LEFT, top, { continued: false });
  if (interview.overallScore != null) scale(interview.overallScore, LEFT, top + 56, 170, 12);
  doc.font('body').fontSize(10).fillColor(MUTED).text(`Average of ${interview.evaluations.length} scored answers, out of 10.\n${answered} of ${interview.questions.length} questions answered.`, LEFT + 230, top + 14, { width: WIDTH - 230, lineGap: 4 });
  doc.y = top + 78;

  const r = interview.report;
  if (r) {
    heading('Summary');
    para(r.summary ?? '');
    if (r.strengths.length) (label('Strengths', GOOD), bullets(r.strengths));
    if (r.weaknesses.length) (label('To work on', WARN), bullets(r.weaknesses));
    if (r.missingSkills.length) (label('Skills not yet shown'), para(r.missingSkills.join(', ')));
    if (r.topics.length) (label('Topics to study'), bullets(r.topics));
    if (r.plan.length) {
      heading('Practice plan');
      for (const step of r.plan) {
        room(44);
        const y = doc.y;
        doc.font('body').fontSize(9.5).fillColor(MUTED).text(step.when ?? '', LEFT, y, { width: 80 });
        doc.font('medium').fontSize(10).fillColor(INK).text(step.title ?? '', LEFT + 90, y, { width: WIDTH - 90 });
        doc.font('body').fontSize(10).fillColor(MUTED).text(step.detail ?? '', LEFT + 90, doc.y + 1, { width: WIDTH - 90, lineGap: 2 });
        gap(8);
      }
    }
  }

  list.forEach((q, i) => {
    const a = interview.answers.find((x) => x.questionId.equals(q._id));
    const e = interview.evaluations.find((x) => x.questionId.equals(q._id));
    if (i === 0) heading('Question by question');
    room(130);
    gap(10);
    doc.moveTo(LEFT, doc.y).lineTo(LEFT + WIDTH, doc.y).lineWidth(0.6).strokeColor(RULE).stroke();
    gap(12);
    const y = doc.y;
    doc.font('medium').fontSize(11.5).fillColor(INK).text(`${i + 1}. ${q.text}`, LEFT, y, { width: WIDTH - 130, lineGap: 3 });
    const after = doc.y;
    if (e) {
      doc.font('bold').fontSize(13).fillColor(INK).text(e.score.toFixed(1), LEFT + WIDTH - 100, y, { width: 100, align: 'right' });
      scale(e.score, LEFT + WIDTH - 97, y + 20, 100, 6);
    }
    doc.y = Math.max(after, y + 30);
    label('Your answer');
    para(a?.skipped || !a ? 'Skipped.' : a.text, a?.skipped || !a ? MUTED : INK);
    if (!e) return;
    if (e.wentWell.length) (label('What went well', GOOD), bullets(e.wentWell));
    if (e.missing.length) (label('What was missing', WARN), bullets(e.missing));
    if (e.improve.length) (label('What to improve'), bullets(e.improve));
    if (e.suggestions.length) (label('Try next'), bullets(e.suggestions));
    if (e.strongerAnswer) (label('A stronger answer', ACCENT), para(e.strongerAnswer));
  });

  const range = doc.bufferedPageRange();
  for (let p = 0; p < range.count; p++) {
    doc.switchToPage(p);
    doc.page.margins.bottom = 0;
    doc.font('body').fontSize(8.5).fillColor(MUTED);
    doc.text('AI-generated feedback for practice. It does not predict hiring outcomes.', LEFT, 800, { width: WIDTH - 60, lineBreak: false });
    doc.text(`${p + 1} / ${range.count}`, LEFT + WIDTH - 60, 800, { width: 60, align: 'right', lineBreak: false });
  }
  doc.end();
  return doc;
}
