import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../lib/auth.js';
import { z } from 'zod';

export const router = Router();

router.get('/answers/:courseId', async (req, res) => {
  const list = await prisma.answer.findMany({ where: { courseId: String(req.params.courseId) } });
  res.json(list);
});

const answerSchema = z.object({ content: z.string().min(3) });
router.post('/answers/:courseId', authMiddleware, async (req: any, res) => {
  const parsed = answerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const created = await prisma.answer.create({ data: { courseId: String(req.params.courseId), authorId: req.user.userId, content: parsed.data.content } });
  res.status(201).json(created);
});

router.post('/answers/:id/accept', authMiddleware, async (req: any, res) => {
  const ans = await prisma.answer.findUnique({ where: { id: String(req.params.id) } });
  if (!ans) return res.status(404).json({ error: 'Not found' });
  const updated = await prisma.answer.update({ where: { id: ans.id }, data: { accepted: true } });
  // Reward helpful TA in EDU from Treasury (small fixed amount)
  const treasury = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  if (treasury.edu > 0.5) {
    const acc = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: ans.authorId, symbol: 'EDU' } } });
    if (acc) {
      await prisma.$transaction(async (tx) => {
        await tx.treasury.update({ where: { id: 1 }, data: { edu: treasury.edu.minus(0.5) } });
        await tx.tokenAccount.update({ where: { id: acc.id }, data: { balance: acc.balance.plus(0.5) } });
      });
    }
  }
  res.json(updated);
});


