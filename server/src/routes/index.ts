import { Router } from 'express';
import multer from 'multer';
import { databaseReady } from '../config/db.js';
import * as auth from '../controllers/auth.controller.js';
import * as interview from '../controllers/interview.controller.js';
import * as job from '../controllers/job.controller.js';
import * as resume from '../controllers/resume.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authIpLimiter, credentialLimiter, heavyAILimiter, interviewLimiter } from '../middleware/rateLimit.js';
import { aiInfo } from '../services/ai/index.js';
import * as analytics from '../services/analytics.service.js';
import { googleConfigured } from '../services/google.service.js';
import { unprocessable } from '../utils/errors.js';

export const api = Router();

api.get('/health', (_req, res) => {
  const ok = databaseReady();
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', database: ok ? 'connected' : 'disconnected' });
});
api.get('/meta', (_req, res) => void res.json({ ai: aiInfo(), auth: { google: googleConfigured() } }));

const authRoutes = Router();
authRoutes.use(authIpLimiter);
authRoutes.post('/register', credentialLimiter, auth.register);
authRoutes.post('/login', credentialLimiter, auth.login);
authRoutes.post('/forgot-password', credentialLimiter, auth.forgotPassword);
authRoutes.post('/reset-password', credentialLimiter, auth.resetPassword);
authRoutes.get('/google', auth.googleStart);
authRoutes.get('/google/callback', auth.googleCallback);
api.post('/auth/refresh', auth.refresh);
api.post('/auth/logout', auth.logout);
api.get('/auth/me', requireAuth, auth.me);
api.patch('/auth/me', requireAuth, auth.updateMe);
api.delete('/auth/me', requireAuth, credentialLimiter, auth.deleteAccount);
api.use('/auth', authRoutes);

// Everything below belongs to one user.
api.use(requireAuth);

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (_req, file, done) =>
    file.mimetype === 'application/pdf' ? done(null, true) : done(unprocessable('Only PDF files are accepted.', 'not_a_pdf')),
}).single('file');

api.post('/resumes/upload', heavyAILimiter, pdfUpload, resume.upload);
api.get('/resumes', resume.list);
api.get('/resumes/:id', resume.get);
api.get('/resumes/:id/file', resume.file);
api.post('/resumes/:id/reanalyze', heavyAILimiter, resume.reanalyze);
api.delete('/resumes/:id', resume.remove);

api.post('/jobs', heavyAILimiter, job.create);
api.get('/jobs', job.list);
api.get('/jobs/:id', job.get);
api.post('/jobs/:id/analyze', heavyAILimiter, job.analyze);
api.delete('/jobs/:id', job.remove);

api.post('/interviews/generate', heavyAILimiter, interview.generate);
api.post('/interviews/start', interview.start);
api.get('/interviews', interview.list);
api.get('/interviews/:id', interview.get);
api.get('/interviews/:id/report.pdf', interview.report);
api.post('/interviews/:id/answer', interviewLimiter, interview.answer);
api.post('/interviews/:id/answers/:questionId/evaluate', interviewLimiter, interview.evaluate);
api.post('/interviews/:id/next-question', interviewLimiter, interview.nextQuestion);
api.post('/interviews/:id/complete', interviewLimiter, interview.complete);
api.post('/interviews/:id/finalize', interviewLimiter, interview.finalize);
api.delete('/interviews/:id', interview.remove);

api.get('/analytics/dashboard', async (req, res) => void res.json(await analytics.dashboard(req.user._id)));
api.get('/analytics/progress', async (req, res) => void res.json(await analytics.progress(req.user._id)));
