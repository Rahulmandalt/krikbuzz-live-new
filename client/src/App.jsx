import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Trophy, Send, Sparkles, Radio, LogIn, LogOut } from 'lucide-react';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const getToken = () => localStorage.getItem('krikbuzz_token');
async function request(path, options = {}) {
  const response = await fetch(`${API}/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}
export default function App() {
  const [match,setMatch] = useState(null), [balls,setBalls] = useState([]), [online,setOnline] = useState(false);
  const [user,setUser] = useState(JSON.parse(localStorage.getItem('krikbuzz_user') || 'null'));
  const [email,setEmail] = useState(''), [password,setPassword] = useState(''), [name,setName] = useState('');
  const [mode,setMode] = useState('login'), [chat,setChat] = useState(''), [question,setQuestion] = useState('');
  const [answer,setAnswer] = useState(''), [messages,setMessages] = useState([]), [error,setError] = useState('');
  const [bucket,setBucket] = useState('0-5'), [notice,setNotice] = useState('');
  const batting = match?.innings === 2 ? match?.teamB : match?.teamA;
  const bowling = match?.innings === 2 ? match?.teamA : match?.teamB;
  const overs = match ? `${Math.floor(match.legalBalls/6)}.${match.legalBalls%6}` : '0.0';
  const currentBalls = useMemo(() => balls.filter(b => b.innings === match?.innings).slice(-18).reverse(), [balls,match?.innings]);

  async function refresh() {
    const data = await request('/matches');
    const found = data.matches?.find(m => m.matchId === 'demo');
    if (found) setMatch(found);
    const b = await request('/matches/demo/balls?since=0');
    setBalls(b.balls || []);
  }
  useEffect(() => {
    refresh().catch(e => setError(e.message));
    const poll = setInterval(() => refresh().catch(() => {}), 5000);
    const wsUrl = `${API.replace(/^http/, 'ws')}/ws?matchId=demo&since=0`;
    const socket = new WebSocket(wsUrl);
    socket.onopen = () => setOnline(true);
    socket.onclose = () => setOnline(false);
    socket.onerror = () => setOnline(false);
    socket.onmessage = event => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'ball') {
          setBalls(prev => prev.some(x => x.seq === data.seq) ? prev : [...prev, data].sort((a,b)=>a.seq-b.seq));
        }
        if (data.match) setMatch(data.match);
        if (data.type === 'chat' && data.message) setMessages(prev => [...prev,data.message].slice(-50));
      } catch (err) {
        console.error('Invalid WebSocket message', err);
      }
    };
    return () => { clearInterval(poll); socket.close(); };
  }, []);
  async function submitAuth(e) {
    e.preventDefault(); setError('');
    try {
      const payload = mode === 'signup' ? { name,email,password } : { email,password };
      const data = await request(`/auth/${mode === 'signup' ? 'signup' : 'login'}`, { method:'POST', body:JSON.stringify(payload) });
      localStorage.setItem('krikbuzz_token',data.token); localStorage.setItem('krikbuzz_user',JSON.stringify(data.user)); setUser(data.user);
    } catch(e) { setError(e.message); }
  }
  function logout() { localStorage.removeItem('krikbuzz_token'); localStorage.removeItem('krikbuzz_user'); setUser(null); }
  async function sendChat(e) {
    e.preventDefault(); try { const data=await request('/matches/demo/chat',{method:'POST',body:JSON.stringify({text:chat})}); setMessages(p=>[...p,data.message]); setChat(''); } catch(e){setError(e.message);}
  }
  async function ask(e) {
    e.preventDefault(); try { const data=await request('/matches/demo/ask',{method:'POST',body:JSON.stringify({question})}); setAnswer(data.answer); } catch(e){setError(e.message);}
  }
  async function predict() {
    try { await request('/matches/demo/predictions',{method:'POST',body:JSON.stringify({innings:match.innings,over:Math.floor(match.legalBalls/6),bucket})}); setNotice('Prediction saved'); } catch(e){setError(e.message);}
  }
  const [leaderboard,setLeaderboard] = useState([]);
  useEffect(()=>{ request('/matches/demo/leaderboard').then(d=>setLeaderboard(d.leaderboard||[])).catch(()=>{}); const t=setInterval(()=>request('/matches/demo/leaderboard').then(d=>setLeaderboard(d.leaderboard||[])).catch(()=>{}),10000); return ()=>clearInterval(t); },[]);
  return <main className="shell">
    <header><div className="brand"><div className="logo">K</div><div><b>KRIKBUZZ LIVE</b><small>THE MATCH CENTRE</small></div></div><div className="right"><span className={online?'live':'offline'}><i/> {online?'LIVE CONNECTED':'CONNECTING'}</span>{user?<button className="ghost" onClick={logout}><LogOut size={16}/> Logout</button>:<span className="muted">Guest mode</span>}</div></header>
    <section className="hero"><div><span className="eyebrow"><Radio size={14}/> LIVE MATCH CENTRE</span><h1>Every ball.<br/><em>Every moment.</em></h1><p>Follow the action, predict the over and talk cricket.</p></div><div className="hero-mark">🏏</div></section>
    {error && <div className="error">{error}<button onClick={()=>setError('')}>×</button></div>}
    <section className="scorecard">
      <div className="score-head"><span><Activity size={15}/> {match?.status==='completed'?'MATCH COMPLETED':'T20 • LIVE'}</span><span>INNINGS {match?.innings || 1} OF 2</span></div>
      <div className="teams"><div><small>TEAM A</small><h2>{match?.teamA || 'India'}</h2><strong>{match?.innings===2?`${match.firstInningsRuns}/${match.firstInningsWickets}`:'—'}</strong></div><div className="versus">VS</div><div className="align-right"><small>TEAM B</small><h2>{match?.teamB || 'Australia'}</h2><strong>{match?.innings===2?`${match.runs}/${match.wickets}`:'—'}</strong></div></div>
      <div className="score-main"><div><small>NOW BATTING · {batting || 'India'}</small><div className="bigscore">{match?.runs ?? 0}<span>/{match?.wickets ?? 0}</span></div></div><div className="overs"><small>OVERS</small><b>{overs}</b><small>RUN RATE</small><b>{match?.legalBalls ? (match.runs/(match.legalBalls/6)).toFixed(2) : '0.00'}</b></div></div>
      {match?.innings===2 && match?.status==='live' && <div className="target">TARGET <b>{match.target}</b><span>{Math.max(0,match.target-match.runs)} runs needed</span></div>}
      {match?.status==='completed' && <div className="result"><Trophy/>{match.result || 'Match tied'}</div>}
      <div className="score-foot"><span>Bowling: {bowling || 'Australia'}</span><span>MAX 20 OVERS · 10 WICKETS</span></div>
    </section>
    <div className="grid">
      <section className="panel"><div className="panel-title"><h3>Ball by Ball</h3><span>{balls.length} deliveries</span></div><div className="ball-list">{currentBalls.length?currentBalls.map(b=><div className="ball" key={b.seq}><b>{b.wicket?'W':b.runs}</b><span>{Math.floor(b.over)}.{b.ball}</span><small>{b.commentary || (b.wicket?'Wicket':'Runs scored')}</small></div>):<p className="muted">Waiting for the first ball...</p>}</div></section>
      <section className="panel"><div className="panel-title"><h3><Sparkles size={17}/> Predict the over</h3></div><p className="muted">Predict total runs in the current over.</p><div className="choices">{['0-5','6-10','11+'].map(x=><button className={bucket===x?'selected':''} onClick={()=>setBucket(x)} key={x}>{x}</button>)}</div><button className="primary" disabled={!user || match?.status!=='live'} onClick={predict}>Submit prediction</button>{notice&&<p className="success">{notice}</p>}<p className="tiny">{user?'Predictions earn points on over completion.':'Login to submit predictions.'}</p></section>
      <section className="panel"><div className="panel-title"><h3><Trophy size={17}/> Leaderboard</h3></div>{leaderboard.map((u,i)=><div className="leader" key={u._id}><span>{i+1}</span><b>{u.name}</b><strong>{u.points} pts</strong></div>)}</section>
      <section className="panel"><div className="panel-title"><h3>Ask the Match AI</h3></div><form onSubmit={ask}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Who is batting right now?" required/><button className="primary">Ask AI</button></form>{answer&&<p className="answer">{answer}</p>}</section>
      <section className="panel"><div className="panel-title"><h3>Fan Chat</h3></div><div className="chat-list">{messages.map((m,i)=><p key={m._id||i}><b>{m.name}:</b> {m.text}</p>)}</div><form onSubmit={sendChat}><input value={chat} onChange={e=>setChat(e.target.value)} placeholder="Say something about the match..." required/><button className="primary" disabled={!user}><Send size={16}/></button></form><small className="tiny">{user?'Be respectful.':'Login to join the chat.'}</small></section>
      <section className="panel auth-panel"><div className="panel-title"><h3><LogIn size={17}/> {user?'You are signed in':mode==='login'?'Welcome back':'Create account'}</h3></div>{user?<p className="success">Signed in as {user.name}</p>:<form onSubmit={submitAuth}>{mode==='signup'&&<input value={name} onChange={e=>setName(e.target.value)} placeholder="Full name" required/>}<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" required/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (min 6 characters)" required/><button className="primary">{mode==='login'?'Login':'Sign up'}</button><button type="button" className="text-button" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'Create an account':'Already have an account? Login'}</button></form>}</section>
    </div>
    <footer>KRIKBUZZ LIVE <span>Built for cricket fans · Demo simulator</span></footer>
  </main>;
}
