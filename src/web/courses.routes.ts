import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { z } from 'zod';
import { authMiddleware } from '../lib/auth.js';

export const router = Router();

const toNum = (v: any): number => (typeof v === 'number' ? v : Number(v));

router.get('/', async (_req, res) => {
  const courses = await prisma.course.findMany({ include: { modules: true } });
  res.json(courses);
});

const createCourseSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  priceValue: z.number().nonnegative(),
  priceSymbol: z.enum(['EDU', 'USDC']),
  isPremium: z.boolean().default(false)
});

router.post('/', authMiddleware, async (req: any, res) => {
  const parsed = createCourseSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const data = parsed.data;
  const course = await prisma.course.create({ data: { ...data, creatorId: req.user.userId } });
  res.status(201).json(course);
});

router.post('/:courseId/purchase', authMiddleware, async (req: any, res) => {
  const { courseId } = req.params;
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) return res.status(404).json({ error: 'Course not found' });
  const account = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol: course.priceSymbol } } });
  if (!account || toNum(account.balance) < toNum(course.priceValue)) return res.status(400).json({ error: 'Insufficient funds' });
  await prisma.$transaction([
    prisma.tokenAccount.update({ where: { id: account.id }, data: { balance: toNum(account.balance) - toNum(course.priceValue) } }),
    prisma.enrollment.create({ data: { userId: req.user.userId, courseId } })
  ]);
  res.json({ ok: true });
});

router.post('/:courseId/complete', authMiddleware, async (req: any, res) => {
  const { courseId } = req.params;
  const enrollment = await prisma.enrollment.findFirst({ where: { userId: req.user.userId, courseId } });
  if (!enrollment) return res.status(400).json({ error: 'Not enrolled' });
  await prisma.enrollment.update({ where: { id: enrollment.id }, data: { completed: true } });
  // Reward LEARN for completion (simple fixed amount)
  const learn = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol: 'LEARN' } } });
  if (learn) await prisma.tokenAccount.update({ where: { id: learn.id }, data: { balance: toNum(learn.balance) + 10 } });
  res.json({ ok: true, rewardLearn: 10 });
});

router.post('/:courseId/certificate/mint', authMiddleware, async (req: any, res) => {
  const { courseId } = req.params;
  const enrollment = await prisma.enrollment.findFirst({ where: { userId: req.user.userId, courseId, completed: true } });
  if (!enrollment) return res.status(400).json({ error: 'Complete the course first' });
  const learn = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: req.user.userId, symbol: 'LEARN' } } });
  if (!learn || toNum(learn.balance) < 20) return res.status(400).json({ error: 'Not enough LEARN to mint certificate' });
  const cert = await prisma.$transaction(async (tx) => {
    await tx.tokenAccount.update({ where: { id: learn.id }, data: { balance: toNum(learn.balance) - 20 } });
    return tx.certificate.create({ data: { userId: req.user.userId, courseId, txHash: `mock-${Date.now()}` } });
  });
  res.json({ ok: true, certificate: cert });
});


