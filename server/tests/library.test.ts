import { beforeEach, describe, expect, it } from 'vitest';
import { AIError, setProviders } from '../src/services/ai/index.js';
import { ResumeChunk } from '../src/models/ResumeChunk.js';
import { JOB, client, pdf, scriptedAI, signedUp, uploadResume } from './helpers.js';

beforeEach(() => setProviders([]));
const upload = (agent: ReturnType<typeof client>, data: Buffer, filename = 'cv.pdf', contentType = 'application/pdf') =>
  agent.post('/api/resumes/upload').attach('file', data, { filename, contentType });

describe('resume upload', () => {
  it('extracts text, skills and sections from a real PDF, and serves the file back', async () => {
    const { agent } = await signedUp();
    const resume = await uploadResume(agent);
    expect(resume.extractedText).toContain('Built a payments dashboard');
    expect(resume.skills).toEqual(expect.arrayContaining(['React', 'Node.js', 'MongoDB', 'Docker']));
    expect(resume.analysisSource).toBe('keywords');
    expect(resume.projects[0].name).toBe('CampusCart');
    expect(resume.experience[0]).toMatchObject({ title: 'Software Engineering Intern', organization: 'Finlane', period: 'Jun 2024 - Dec 2024' });
    expect(resume.storagePath).toBeUndefined();
    const file = await agent.get(`/api/resumes/${resume._id}/file`).buffer(true).parse((r, cb) => {
      const parts: Buffer[] = [];
      r.on('data', (c: Buffer) => parts.push(c)).on('end', () => cb(null, Buffer.concat(parts)));
    });
    expect((file.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });
  it('rejects other types, disguised files, oversized files, scans and damaged PDFs', async () => {
    const { agent } = await signedUp();
    const code = async (r: ReturnType<typeof upload>) => {
      const res = await r;
      return [res.status, res.body.error.code];
    };
    expect(await code(upload(agent, Buffer.from('hello'), 'cv.txt', 'text/plain'))).toEqual([422, 'not_a_pdf']);
    expect(await code(upload(agent, Buffer.from('MZ not really a pdf')))).toEqual([422, 'not_a_pdf']);
    expect(await code(upload(agent, Buffer.alloc(4 * 1024 * 1024 + 10)))).toEqual([413, 'file_too_large']);
    expect(await code(upload(agent, await pdf([''])))).toEqual([422, 'pdf_no_text']);
    expect(await code(upload(agent, Buffer.from('%PDF-1.7 broken')))).toEqual([422, 'pdf_unreadable']);
  });
  it('drops skills the AI made up and falls back when the AI is down', async () => {
    const { agent } = await signedUp();
    const ai = scriptedAI();
    const good = await uploadResume(agent);
    expect(good.analysisSource).toBe('ai');
    expect(good.skills).toEqual(['React', 'MongoDB']);
    ai.failures.push(new AIError('quota', 'x'));
    const fallback = await uploadResume(agent);
    expect(fallback.analysisSource).toBe('keywords');
    const again = await agent.post(`/api/resumes/${fallback._id}/reanalyze`);
    expect(again.body.resume.analysisSource).toBe('ai');
  });
  it('removes the passages with the resume', async () => {
    const { agent } = await signedUp();
    const resume = await uploadResume(agent);
    expect(await ResumeChunk.countDocuments({ resumeId: resume._id })).toBeGreaterThan(0);
    expect((await agent.delete(`/api/resumes/${resume._id}`)).status).toBe(204);
    expect(await ResumeChunk.countDocuments({ resumeId: resume._id })).toBe(0);
    expect((await agent.get(`/api/resumes/${resume._id}`)).status).toBe(404);
  });
});

describe('job descriptions', () => {
  it('saves a posting and compares it by keywords without an AI key', async () => {
    const { agent } = await signedUp();
    const resume = await uploadResume(agent);
    const res = await agent.post('/api/jobs').send({ ...JOB, resumeId: resume._id });
    expect(res.status).toBe(201);
    const { analysis } = res.body.job;
    expect(analysis.source).toBe('keywords');
    expect(analysis.matchingSkills).toEqual(expect.arrayContaining(['React', 'Node.js', 'MongoDB']));
    expect(analysis.missingSkills).toEqual(expect.arrayContaining(['AWS', 'Kubernetes']));
    expect(analysis.score).toBeGreaterThan(0);
  });
  it('uses the AI when configured, and keeps the posting when the AI fails', async () => {
    const { agent } = await signedUp();
    const resume = await uploadResume(agent);
    const ai = scriptedAI();
    const ok = await agent.post('/api/jobs').send({ ...JOB, resumeId: resume._id });
    expect(ok.body.job.analysis).toMatchObject({ source: 'ai', score: 62 });
    ai.failures.push(new AIError('auth', 'x'));
    const failed = await agent.post('/api/jobs').send({ ...JOB, resumeId: resume._id });
    expect(failed.status).toBe(201);
    expect(failed.body.job.analysis).toBeNull();
    expect(failed.body.analysisError).toMatch(/key was rejected/);
  });
  it('validates input', async () => {
    const { agent } = await signedUp();
    const res = await agent.post('/api/jobs').send({ ...JOB, description: 'too short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields.description).toBeTruthy();
  });
});

describe('data isolation', () => {
  it("hides one user's records from another", async () => {
    const a = await signedUp();
    const b = await signedUp('Someone Else');
    const resume = await uploadResume(a.agent);
    const job = (await a.agent.post('/api/jobs').send(JOB)).body.job;
    const calls = [
      b.agent.get(`/api/resumes/${resume._id}`),
      b.agent.get(`/api/resumes/${resume._id}/file`),
      b.agent.delete(`/api/resumes/${resume._id}`),
      b.agent.get(`/api/jobs/${job._id}`),
      b.agent.delete(`/api/jobs/${job._id}`),
      b.agent.post('/api/jobs').send({ ...JOB, resumeId: resume._id }),
      b.agent.post(`/api/jobs/${job._id}/analyze`).send({ resumeId: resume._id }),
    ];
    for (const call of calls) expect((await call).status).toBe(404);
    expect((await b.agent.get('/api/resumes')).body.resumes).toEqual([]);
    expect((await a.agent.get(`/api/resumes/${resume._id}`)).status).toBe(200);
  });
});
