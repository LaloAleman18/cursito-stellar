import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware } from '../lib/auth.js';
import { z } from 'zod';

export const router = Router();

router.get('/', async (_req, res) => {
  const list = await prisma.bounty.findMany({ include: { submissions: true } });
  res.json(list);
});

const createSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  rewardValue: z.number().positive(),
  rewardSymbol: z.enum(['EDU', 'USDC'])
});

router.post('/', authMiddleware, async (req: any, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const data = parsed.data;
  const created = await prisma.bounty.create({ data: { ...data, status: 'open', creatorId: req.user.userId } });
  res.status(201).json(created);
});

router.post('/:id/claim', authMiddleware, async (req: any, res) => {
  const bounty = await prisma.bounty.findUnique({ where: { id: req.params.id } });
  if (!bounty || bounty.status !== 'open') return res.status(400).json({ error: 'Not claimable' });
  const updated = await prisma.bounty.update({ where: { id: bounty.id }, data: { status: 'claimed', claimantId: req.user.userId } });
  res.json(updated);
});

const submitSchema = z.object({ url: z.string().url(), notes: z.string().min(3) });
router.post('/:id/submit', authMiddleware, async (req: any, res) => {
  const bounty = await prisma.bounty.findUnique({ where: { id: req.params.id } });
  if (!bounty || (bounty.claimantId && bounty.claimantId !== req.user.userId)) return res.status(400).json({ error: 'Not allowed' });
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const submission = await prisma.bountySubmission.create({ data: { bountyId: bounty.id, authorId: req.user.userId, ...parsed.data, status: 'submitted' } });
  await prisma.bounty.update({ where: { id: bounty.id }, data: { status: 'submitted' } });
  res.json(submission);
});

router.post('/:id/approve', authMiddleware, async (req: any, res) => {
  const bounty = await prisma.bounty.findUnique({ where: { id: req.params.id } });
  if (!bounty || bounty.status !== 'submitted') return res.status(400).json({ error: 'Not in submitted state' });
  if (bounty.creatorId !== req.user.userId) return res.status(403).json({ error: 'Only creator can approve' });
  const updated = await prisma.bounty.update({ where: { id: bounty.id }, data: { status: 'approved' } });
  res.json(updated);
});

router.post('/:id/pay', authMiddleware, async (req: any, res) => {
  const bounty = await prisma.bounty.findUnique({ where: { id: req.params.id } });
  if (!bounty || bounty.status !== 'approved' || !bounty.claimantId) return res.status(400).json({ error: 'Not payable' });
  if (bounty.creatorId !== req.user.userId) return res.status(403).json({ error: 'Only creator can pay' });

  // Pay from Treasury to claimant (mock ledger transfer)
  const treasury = await prisma.treasury.upsert({ where: { id: 1 }, update: {}, create: { id: 1, edu: 0, usdc: 0 } });
  if (bounty.rewardSymbol === 'EDU' && treasury.edu < bounty.rewardValue) return res.status(400).json({ error: 'Treasury insufficient EDU' });
  if (bounty.rewardSymbol === 'USDC' && treasury.usdc < bounty.rewardValue) return res.status(400).json({ error: 'Treasury insufficient USDC' });

  const claimantAccount = await prisma.tokenAccount.findUnique({ where: { userId_symbol: { userId: bounty.claimantId, symbol: bounty.rewardSymbol } } });
  if (!claimantAccount) return res.status(400).json({ error: 'Claimant account not found' });

  await prisma.$transaction(async (tx) => {
    if (bounty.rewardSymbol === 'EDU') {
      await tx.treasury.update({ where: { id: 1 }, data: { edu: treasury.edu.minus(bounty.rewardValue) } });
    } else {
      await tx.treasury.update({ where: { id: 1 }, data: { usdc: treasury.usdc.minus(bounty.rewardValue) } });
    }
    await tx.tokenAccount.update({ where: { id: claimantAccount.id }, data: { balance: claimantAccount.balance.plus(bounty.rewardValue) } });
    await tx.bounty.update({ where: { id: bounty.id }, data: { status: 'paid' } });
  });
  res.json({ ok: true });
});


