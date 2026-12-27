const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  points: { type: Number, default: 0 }
}, { timestamps: true });

const ballSchema = new mongoose.Schema({
  matchId: { type: String, index: true, required: true },
  seq: { type: Number, required: true },
  innings: Number, over: Number, ball: Number,
  runs: Number, wicket: Boolean, isLegal: Boolean,
  commentary: String
}, { timestamps: true });
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

const predictionSchema = new mongoose.Schema({
  matchId: { type: String, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  innings: Number, over: Number, bucket: String,
  points: { type: Number, default: 0 }, scored: { type: Boolean, default: false }
}, { timestamps: true });
predictionSchema.index({ matchId: 1, user: 1, innings: 1, over: 1 }, { unique: true });

const chatSchema = new mongoose.Schema({
  matchId: { type: String, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String, text: String
}, { timestamps: true });

const matchSchema = new mongoose.Schema({
  matchId: { type: String, unique: true, required: true },
  teamA: { type: String, default: 'India' }, teamB: { type: String, default: 'Australia' },
  status: { type: String, enum: ['live','completed'], default: 'live' },
  innings: { type: Number, default: 1 },
  runs: { type: Number, default: 0 }, wickets: { type: Number, default: 0 }, legalBalls: { type: Number, default: 0 },
  firstInningsRuns: { type: Number, default: 0 }, firstInningsWickets: { type: Number, default: 0 }, firstInningsLegalBalls: { type: Number, default: 0 },
  target: { type: Number, default: null }, winner: { type: String, default: '' }, result: { type: String, default: '' },
  nextSeq: { type: Number, default: 1 }, currentOverRuns: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = {
  User: mongoose.model('User', userSchema),
  Ball: mongoose.model('Ball', ballSchema),
  Prediction: mongoose.model('Prediction', predictionSchema),
  Chat: mongoose.model('Chat', chatSchema),
  Match: mongoose.model('Match', matchSchema)
};
