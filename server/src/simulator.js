const { Match, Ball, Prediction } = require('./models');
const { broadcast } = require('./hub');
let timer = null;
let busy = false;
const MAX_BALLS = 120;
const MAX_WICKETS = 10;
const outcomes = [0,0,0,1,1,1,2,2,3,4,4,6,'W'];

async function settleOver(matchId, innings, over, runs) {
  const docs = await Prediction.find({ matchId, innings, over, scored: false });
  const actual = runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+';
  const order = ['0-5','6-10','11+'];
  for (const p of docs) {
    const distance = Math.abs(order.indexOf(p.bucket) - order.indexOf(actual));
    p.points = distance === 0 ? 10 : distance === 1 ? 3 : 0;
    p.scored = true;
    await p.save();
    await require('./models').User.updateOne({ _id: p.user }, { $inc: { points: p.points } });
  }
}
async function endInnings(match) {
  if (match.innings === 1) {
    match.firstInningsRuns = match.runs;
    match.firstInningsWickets = match.wickets;
    match.firstInningsLegalBalls = match.legalBalls;
    match.target = match.runs + 1;
    match.innings = 2;
    match.runs = 0; match.wickets = 0; match.legalBalls = 0; match.currentOverRuns = 0;
    await match.save();
    broadcast(match.matchId, { type: 'innings_change', match: match.toObject() });
    return;
  }
  if (match.runs === match.firstInningsRuns) {
    match.result = 'Match Tied'; match.winner = '';
  } else {
    const margin = match.firstInningsRuns - match.runs;
    match.winner = match.teamA;
    match.result = `${match.teamA} won by ${margin} runs`;
  }
  match.status = 'completed';
  await match.save();
  broadcast(match.matchId, { type: 'match_completed', match: match.toObject() });
}
async function tick(matchId = 'demo') {
  if (busy) return;
  busy = true;
  try {
    const match = await Match.findOne({ matchId });
    if (!match || match.status !== 'live') return;
    const outcome = outcomes[Math.floor(Math.random() * outcomes.length)];
    const wicket = outcome === 'W';
    const runs = wicket ? 0 : outcome;
    const over = Math.floor(match.legalBalls / 6);
    const ballNo = match.legalBalls % 6 + 1;
    const ball = await Ball.create({
      matchId, seq: match.nextSeq, innings: match.innings, over, ball: ballNo,
      runs, wicket, isLegal: true,
      commentary: wicket ? 'Wicket! The batter is out.' : `${runs} run${runs === 1 ? '' : 's'} scored.`
    });
    match.nextSeq += 1; match.runs += runs; match.wickets += wicket ? 1 : 0;
    match.legalBalls += 1; match.currentOverRuns += runs;
    await match.save();
    broadcast(matchId, { ...ball.toObject(), type: 'ball' });

    if (match.innings === 2 && match.runs >= match.target) {
      match.status = 'completed';
      const remaining = MAX_WICKETS - match.wickets;
      match.winner = match.teamB;
      match.result = `${match.teamB} won by ${remaining} wickets`;
      await match.save();
      broadcast(matchId, { type: 'match_completed', match: match.toObject() });
      return;
    }
    if (match.legalBalls % 6 === 0) {
      await settleOver(matchId, match.innings, over, match.currentOverRuns);
      const overRuns = match.currentOverRuns;
      match.currentOverRuns = 0; await match.save();
      broadcast(matchId, { type: 'over_complete', innings: match.innings, over, runs: overRuns });
    }
    if (match.legalBalls >= MAX_BALLS || match.wickets >= MAX_WICKETS) await endInnings(match);
  } catch (e) {
    console.error('Simulator tick:', e.message);
  } finally { busy = false; }
}
async function start() {
  await Match.updateOne({ matchId: 'demo' }, { $setOnInsert: { matchId: 'demo' } }, { upsert: true });
  if (!timer) timer = setInterval(() => tick(), 5000);
}
module.exports = { start, tick };
