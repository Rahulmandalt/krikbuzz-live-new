const express = require('express');
const bcrypt = require('bcryptjs');
const { User, Match, Ball, Prediction, Chat } = require('./models');
const { auth, adminOnly, signToken } = require('./auth');
const { tick } = require('./simulator');
const router = express.Router();

router.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));

router.post('/auth/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) return res.status(400).json({ message: 'Name, email and password required' });
    if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    const normalized = String(email).toLowerCase().trim();
    if (await User.findOne({ email: normalized })) return res.status(409).json({ message: 'Email already registered' });
    const user = await User.create({ name: String(name).trim(), email: normalized, password: await bcrypt.hash(password, 12) });
    res.status(201).json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ message: e.message }); }
});
router.post('/auth/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password))) return res.status(401).json({ message: 'Invalid email or password' });
    res.json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ message: e.message }); }
});
router.get('/matches', async (_req, res) => {
  const matches = await Match.find().sort({ createdAt: -1 }).lean();
  res.json({ matches });
});
router.get('/matches/:id/balls', async (req, res) => {
  const since = Math.max(0, Number(req.query.since) || 0);
  const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: since } }).sort({ seq: 1 }).lean();
  res.json({ balls });
});
router.post('/matches/:id/predictions', auth, async (req, res) => {
  try {
    const { innings, over, bucket } = req.body;
    if (![1,2].includes(Number(innings)) || !Number.isInteger(Number(over)) || Number(over) < 0 || !['0-5','6-10','11+'].includes(bucket))
      return res.status(400).json({ message: 'Invalid prediction' });
    const prediction = await Prediction.findOneAndUpdate(
      { matchId: req.params.id, user: req.user._id, innings: Number(innings), over: Number(over) },
      { $set: { bucket, scored: false, points: 0 } }, { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.json({ prediction });
  } catch (e) { res.status(500).json({ message: e.message }); }
});
router.get('/matches/:id/leaderboard', async (req, res) => {
  const users = await User.find().sort({ points: -1 }).limit(20).select('name points').lean();
  res.json({ leaderboard: users });
});
router.post('/matches/:id/chat', auth, async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text || text.length > 500) return res.status(400).json({ message: 'Message must be 1-500 characters' });
  const message = await Chat.create({ matchId: req.params.id, user: req.user._id, name: req.user.name, text });
  const { broadcast } = require('./hub');
  broadcast(req.params.id, { type: 'chat', message: message.toObject() });
  res.status(201).json({ message });
});
router.post('/matches/:id/ask', auth, async (req, res) => {
  const question = String(req.body.question || '').trim();
  if (!question) return res.status(400).json({ message: 'Question required' });
  const match = await Match.findOne({ matchId: req.params.id }).lean();
  if (!match) return res.status(404).json({ message: 'Match not found' });
  if (process.env.GEMINI_API_KEY) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: `Answer using only this match data: ${JSON.stringify(match)}. Question: ${question}` }] }] })
      });
      const data = await response.json();
      const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text).join(' ') || 'AI could not generate an answer right now.';
      return res.json({ answer });
    } catch {}
  }
  res.json({ answer: `Current score: ${match.runs}/${match.wickets} in ${Math.floor(match.legalBalls/6)}.${match.legalBalls%6} overs. ${match.result || 'The match is in progress.'}` });
});
router.post('/matches/:id/simulate', auth, adminOnly, async (_req, res) => {
  await tick('demo');
  res.json({ message: 'Simulation tick requested' });
});
module.exports = router;
