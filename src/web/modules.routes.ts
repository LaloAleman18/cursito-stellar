import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../lib/auth.js';
import { z } from 'zod';

export const router = Router();

router.get('/:courseId', async (req, res) => {
  const mods = await prisma.module.findMany({ where: { courseId: String(req.params.courseId), approved: true } });
  res.json(mods);
});

const submitSchema = z.object({
  title: z.string().min(3),
  kind: z.enum(['lesson', 'quiz', 'game']),
  content: z.string().min(3),
  rewardLearn: z.number().int().nonnegative().default(0)
});

router.post('/:courseId/submit', authMiddleware, async (req: any, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const created = await prisma.module.create({ data: { courseId: String(req.params.courseId), authorId: req.user.userId, ...parsed.data, approved: false } });
  res.status(201).json(created);
});

router.post('/:moduleId/approve', authMiddleware, async (req: any, res) => {
  const mod = await prisma.module.findUnique({ where: { id: String(req.params.moduleId) }, include: { course: true } });
  if (!mod) return res.status(404).json({ error: 'Not found' });
  // Only course creator can approve
  if (mod.course.creatorId !== req.user.userId) return res.status(403).json({ error: 'Forbidden' });
  const updated = await prisma.module.update({ where: { id: mod.id }, data: { approved: true } });
  // Pay author a small EDU fee from Treasury upon approval
  const treasury = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  const acc = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: mod.authorId, symbol: 'EDU' } } });
  if (acc && treasury.edu > 1) {
    await prisma.$transaction(async (tx: { treasury: { update: (arg0: { where: { id: number; }; data: { edu: any; }; }) => any; }; tokenAccount: { update: (arg0: { where: { id: any; }; data: { balance: any; }; }) => any; }; }) => {
      await tx.treasury.update({ where: { id: 1 }, data: { edu: treasury.edu.minus(1) } });
      await tx.tokenAccount.update({ where: { id: acc.id }, data: { balance: acc.balance.plus(1) } });
    });
  }
  res.json(updated);
});


