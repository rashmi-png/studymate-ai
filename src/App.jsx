import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen, BrainCircuit, CalendarDays, Check, ChevronLeft, ChevronRight,
  ClipboardList, FileText, GraduationCap, LogOut, Menu, MessageCircle,
  Moon, Plus, Send, Sparkles, Sun, Trash2, X, RotateCw, Save
} from 'lucide-react';
import { auth, db, isFirebaseConfigured } from './lib/firebase';
import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut as firebaseSignOut
} from 'firebase/auth';
import {
  addDoc, collection, deleteDoc, doc, getDocs, orderBy,
  query, updateDoc
} from 'firebase/firestore';

const NAV = [
  ['Dashboard', GraduationCap], ['AI Study Chat', MessageCircle], ['Smart Notes', FileText],
  ['Quiz Practice', BrainCircuit], ['Flashcards', BookOpen], ['Study Planner', CalendarDays]
];
const today = () => new Date().toISOString().slice(0,10);
const uid = () => crypto.randomUUID();

export default function App() {
  const [session,setSession]=useState(null);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [authMode,setAuthMode]=useState('signin');
  const [authBusy,setAuthBusy]=useState(false);
  const [authError,setAuthError]=useState('');
  const [authInfo,setAuthInfo]=useState('');
  const [active,setActive]=useState('Dashboard');
  const [dark,setDark]=useState(false);
  const [mobileNav,setMobileNav]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [chatInput,setChatInput]=useState('');
  const [messages,setMessages]=useState([]);
  const [notes,setNotes]=useState([]);
  const [noteTitle,setNoteTitle]=useState('');
  const [noteBody,setNoteBody]=useState('');
  const [noteSearch,setNoteSearch]=useState('');
  const [tasks,setTasks]=useState([]);
  const [taskTitle,setTaskTitle]=useState('');
  const [taskSubject,setTaskSubject]=useState('');
  const [taskDate,setTaskDate]=useState(today());
  const [topic,setTopic]=useState('');
  const [questionCount,setQuestionCount]=useState('5');
  const [quiz,setQuiz]=useState([]);
  const [quizAnswers,setQuizAnswers]=useState({});
  const [quizSubmitted,setQuizSubmitted]=useState(false);
  const [cards,setCards]=useState([]);
  const [cardTopic,setCardTopic]=useState('');
  const [cardIndex,setCardIndex]=useState(0);
  const [showAnswer,setShowAnswer]=useState(false);
  const [savedCards,setSavedCards]=useState([]);

  useEffect(()=>{
    if(!auth)return;
    const unsubscribe=onAuthStateChanged(auth,(user)=>setSession(user?{user}:null));
    return ()=>unsubscribe();
  },[]);
  useEffect(()=>{if(session?.user?.uid) loadPrivateData();},[session?.user?.uid]);

  async function handleAuth(e){
    e.preventDefault(); setAuthError('');setAuthInfo('');
    if(!isFirebaseConfigured){setAuthError('Firebase is not configured. Check the Firebase values in the root .env file, then restart Vite.');return;}
    if(password.length<6){setAuthError('Password must be at least 6 characters.');return;}
    setAuthBusy(true);
    try{
      if(authMode==='signup'){
        await createUserWithEmailAndPassword(auth,email.trim(),password);
        setAuthInfo('Account created successfully. You are signed in!');
      }else{
        await signInWithEmailAndPassword(auth,email.trim(),password);
      }
    }catch(err){
      const messages={
        'auth/email-already-in-use':'An account already exists with this email. Please sign in.',
        'auth/invalid-credential':'Incorrect email or password. Please try again.',
        'auth/weak-password':'Choose a password with at least 6 characters.',
        'auth/invalid-email':'Please enter a valid email address.',
        'auth/too-many-requests':'Too many attempts. Please wait a little and try again.'
      };
      setAuthError(messages[err.code]||err.message||'Authentication failed.');
    }finally{setAuthBusy(false);}
  }
  async function signOut(){
    if(auth) await firebaseSignOut(auth);
    setSession(null);setActive('Dashboard');setMessages([]);
  }

  const userCollection=(name)=>collection(db,'users',session.user.uid,name);
  async function loadPrivateData(){
    if(!db||!session?.user?.uid)return;
    setError('');
    try{
      const [n,t,f]=await Promise.all([
        getDocs(query(userCollection('notes'),orderBy('updatedAt','desc'))),
        getDocs(query(userCollection('tasks'),orderBy('dueDate','asc'))),
        getDocs(query(userCollection('flashcards'),orderBy('createdAt','desc')))
      ]);
      setNotes(n.docs.map(d=>({id:d.id,...d.data(),updated_at:d.data().updatedAt,created_at:d.data().createdAt})));
      setTasks(t.docs.map(d=>({id:d.id,...d.data(),due_date:d.data().dueDate,is_completed:d.data().isCompleted})));
      setSavedCards(f.docs.map(d=>({id:d.id,...d.data()})));
    }catch(err){setError('Could not load your study data. Check that the Firestore security rules have been added. '+err.message);}
  }
  async function addNote(e){
    e.preventDefault();if(!noteTitle.trim()||!noteBody.trim())return;
    try{
      const now=new Date().toISOString();
      const item={title:noteTitle.trim(),content:noteBody.trim(),createdAt:now,updatedAt:now};
      const ref=await addDoc(userCollection('notes'),item);
      setNotes(v=>[{id:ref.id,...item,created_at:now,updated_at:now},...v]);setNoteTitle('');setNoteBody('');
    }catch(err){setError(err.message);}
  }
  async function deleteNote(id){
    try{await deleteDoc(doc(db,'users',session.user.uid,'notes',id));setNotes(v=>v.filter(x=>x.id!==id));}
    catch(err){setError(err.message);}
  }
  async function addTask(e){
    e.preventDefault();if(!taskTitle.trim())return;
    try{
      const item={title:taskTitle.trim(),subject:taskSubject.trim(),dueDate:taskDate,isCompleted:false,createdAt:new Date().toISOString()};
      const ref=await addDoc(userCollection('tasks'),item);
      setTasks(v=>[...v,{id:ref.id,...item,due_date:item.dueDate,is_completed:false}].sort((a,b)=>(a.due_date||'').localeCompare(b.due_date||'')));
      setTaskTitle('');setTaskSubject('');
    }catch(err){setError(err.message);}
  }
  async function toggleTask(task){
    try{
      const next=!task.is_completed;
      await updateDoc(doc(db,'users',session.user.uid,'tasks',task.id),{isCompleted:next});
      setTasks(v=>v.map(x=>x.id===task.id?{...x,is_completed:next,isCompleted:next}:x));
    }catch(err){setError(err.message);}
  }
  async function deleteTask(id){
    try{await deleteDoc(doc(db,'users',session.user.uid,'tasks',id));setTasks(v=>v.filter(x=>x.id!==id));}
    catch(err){setError(err.message);}
  }
  async function askAI(path,payload){
    setLoading(true);setError('');
    try{
      const res=await fetch(`${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await res.json();if(!res.ok)throw new Error(data.detail||'AI request failed.');
      return data;
    }catch(err){setError(err.message==='Failed to fetch'?'Cannot reach StudyMate AI backend. Make sure the backend terminal is running.':err.message);return null;}
    finally{setLoading(false);}
  }
  async function sendChat(e){
    e.preventDefault();const q=chatInput.trim();if(!q||loading)return;
    setMessages(v=>[...v,{role:'user',text:q}]);setChatInput('');
    const result=await askAI('/api/chat',{question:q});
    if(result)setMessages(v=>[...v,{role:'assistant',text:result.answer}]);
  }
  async function generateQuiz(e){
    e.preventDefault();if(!topic.trim())return;
    const data=await askAI('/api/quiz',{topic:topic.trim(),count:Number(questionCount)});
    if(data){setQuiz(data.questions||[]);setQuizAnswers({});setQuizSubmitted(false);}
  }
  async function generateCards(e){
    e.preventDefault();if(!cardTopic.trim())return;
    const data=await askAI('/api/flashcards',{topic:cardTopic.trim(),count:8});
    if(data){setCards(data.cards||[]);setCardIndex(0);setShowAnswer(false);}
  }
  async function saveCardSet(){
    if(!cards.length)return;
    try{
      const item={title:cardTopic.trim()||'Revision cards',cards,createdAt:new Date().toISOString()};
      const ref=await addDoc(userCollection('flashcards'),item);
      setSavedCards(v=>[{id:ref.id,...item},...v]);
    }catch(err){setError(err.message);}
  }
  async function deleteCardSet(id){
    try{await deleteDoc(doc(db,'users',session.user.uid,'flashcards',id));setSavedCards(v=>v.filter(x=>x.id!==id));}
    catch(err){setError(err.message);}
  }
  const score=useMemo(()=>quiz.reduce((n,q,i)=>n+(Number(quizAnswers[i])===Number(q.answer)?1:0),0),[quiz,quizAnswers]);
  const filteredNotes=notes.filter(n=>(n.title+' '+n.content).toLowerCase().includes(noteSearch.toLowerCase()));
  const display=session?.user?.displayName||session?.user?.email?.split('@')[0]||'Student';

  if(!session)return <main className="auth-shell"><section className="auth-hero"><div className="brand"><span className="brand-icon"><GraduationCap/></span>StudyMate <b>AI</b></div><div><div className="eyebrow"><Sparkles size={15}/> YOUR PERSONAL AI STUDY COMPANION</div><h1>Make learning<br/><em>feel simpler.</em></h1><p>Understand topics, organise notes, practise quizzes and build better study habits — all in one place.</p><ul><li><Check/> Beginner-friendly explanations</li><li><Check/> Private personal study space</li><li><Check/> Secure email and password</li></ul></div><small>STUDY SMARTER · GROW EVERY DAY</small></section><section className="auth-panel"><div className="auth-card"><div className="mobile-brand brand"><span className="brand-icon"><GraduationCap/></span>StudyMate <b>AI</b></div><div className="auth-symbol"><MessageCircle/></div><h2>{authMode==='signin'?'Welcome back':'Create your account'}</h2><p>{authMode==='signin'?'Sign in to continue to your private study space.':'Create an account to save your study progress privately.'}</p>{!isFirebaseConfigured&&<div className="notice">Firebase setup is required. Check the Firebase values in the root .env file and restart the frontend.</div>}<form onSubmit={handleAuth}><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={authMode==='signin'?'current-password':'new-password'} minLength={6} required/></label>{authError&&<div className="error">{authError}</div>}{authInfo&&<div className="success">{authInfo}</div>}<button className="primary" disabled={authBusy}>{authBusy?'Please wait…':authMode==='signin'?'Sign in':'Create account'} <ChevronRight size={17}/></button></form><button className="text-button auth-switch" type="button" onClick={()=>{setAuthMode(v=>v==='signin'?'signup':'signin');setAuthError('');setAuthInfo('');}}>{authMode==='signin'?"New to StudyMate AI? Create an account":"Already have an account? Sign in"}</button><div className="privacy"><span>🔒</span> Your study data is private to your account.</div></div></section></main>;

  return <div className={dark?'app dark':'app'}><aside className={mobileNav?'sidebar open':'sidebar'}><div className="brand"><span className="brand-icon"><GraduationCap/></span>StudyMate <b>AI</b><button className="close-nav" onClick={()=>setMobileNav(false)}><X/></button></div><div className="nav-caption">YOUR WORKSPACE</div><nav>{NAV.map(([label,Icon])=><button key={label} className={active===label?'nav-item active':'nav-item'} onClick={()=>{setActive(label);setMobileNav(false);setError('');}}><Icon size={18}/>{label}{label==='Dashboard'&&<ChevronRight className="nav-arrow" size={15}/>}</button>)}</nav><div className="sidebar-bottom"><div className="student-mini"><div className="avatar">{display.slice(0,1).toUpperCase()}</div><div><b>{display}</b><small>Student account</small></div></div><button className="nav-item" onClick={signOut}><LogOut size={17}/> Sign out</button></div></aside>
  <main className="main-area"><header className="main-header"><button className="menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div><span className="header-kicker">YOUR PERSONAL LEARNING SPACE</span><h2>{active}</h2></div><button className="theme-btn" onClick={()=>setDark(v=>!v)} title="Toggle theme">{dark?<Sun/>:<Moon/>}</button></header>
  <div className="content">{error&&<div className="error-banner">{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}
  {active==='Dashboard'&&<><section className="welcome-card"><div><div className="eyebrow"><Sparkles size={14}/> LET'S MAKE PROGRESS</div><h1>Hello, {display}!</h1><p>What would you like to study today?</p></div><div className="welcome-art"><BookOpen size={64}/></div></section><div className="stats"><div><b>{notes.length}</b><span>Saved notes</span></div><div><b>{tasks.filter(t=>!t.is_completed).length}</b><span>Pending tasks</span></div><div><b>{savedCards.length}</b><span>Flashcard sets</span></div></div><h3 className="section-heading">Your study tools</h3><div className="tool-grid">{NAV.slice(1).map(([label,Icon],i)=><button className="tool-card" key={label} onClick={()=>setActive(label)}><span className={'tool-icon tint-'+i}><Icon/></span><span><b>{label}</b><small>{['Ask questions and understand topics.','Create and organise your study material.','Generate quizzes and check your score.','Create cards for quick revision.','Track tasks and upcoming deadlines.'][i]}</small></span><ChevronRight className="tool-arrow"/></button>)}</div></>}
  {active==='AI Study Chat'&&<section className="panel"><div className="panel-intro"><h3>Ask anything about your studies</h3><p>I'll explain it in simple language with examples.</p></div><div className="chat-history">{messages.length===0?<div className="empty-state"><MessageCircle size={34}/><b>What would you like to learn today?</b><span>Try: “Explain photosynthesis in simple words.”</span></div>:messages.map((m,i)=><div className={'chat-bubble '+m.role} key={i}><b>{m.role==='user'?'You':'StudyMate AI'}</b><p>{m.text}</p></div>)}{loading&&<div className="chat-bubble assistant"><b>StudyMate AI</b><p>Thinking…</p></div>}</div><form className="chat-form" onSubmit={sendChat}><input value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Ask your study question…" /><button className="primary send-btn" disabled={loading||!chatInput.trim()}><Send size={17}/></button></form></section>}
  {active==='Smart Notes'&&<div className="two-col"><section className="panel"><h3>Create a note</h3><form className="stack-form" onSubmit={addNote}><label>Note title<input value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="e.g. Database Management" required/></label><label>Notes<textarea value={noteBody} onChange={e=>setNoteBody(e.target.value)} placeholder="Write your important points here…" rows="8" required/></label><button className="primary"><Plus size={17}/> Save note</button></form></section><section className="panel"><div className="panel-heading"><div><h3>Your notes</h3><p>{notes.length} saved</p></div><input className="search-input" value={noteSearch} onChange={e=>setNoteSearch(e.target.value)} placeholder="Search notes…"/></div><div className="saved-list">{filteredNotes.map(n=><article className="saved-item" key={n.id}><div><b>{n.title}</b><p>{n.content}</p><small>{new Date(n.updated_at||n.created_at).toLocaleDateString()}</small></div><button className="icon-btn danger" onClick={()=>deleteNote(n.id)} title="Delete note"><Trash2 size={16}/></button></article>)}{!filteredNotes.length&&<div className="empty-small">No notes yet. Create your first note.</div>}</div></section></div>}
  {active==='Quiz Practice'&&<div className="two-col quiz-layout"><section className="panel"><h3>Generate an AI quiz</h3><p className="muted">Choose a topic and practise what you have learned.</p><form className="stack-form" onSubmit={generateQuiz}><label>Topic<input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="e.g. Operating Systems" required/></label><label>Number of questions<select value={questionCount} onChange={e=>setQuestionCount(e.target.value)}><option value="5">5 questions</option><option value="10">10 questions</option><option value="15">15 questions</option></select></label><button className="primary" disabled={loading}>{loading?'Generating…':'Generate quiz'} <Sparkles size={17}/></button></form></section><section className="panel"><div className="panel-heading"><div><h3>Quiz practice</h3><p>{quiz.length?`${quiz.length} questions`: 'Your generated questions will appear here.'}</p></div>{quiz.length>0&&<button className="outline-btn" onClick={()=>{setQuiz([]);setQuizSubmitted(false);setQuizAnswers({});}}>New quiz</button>}</div>{quiz.map((q,i)=><article className="question-card" key={i}><b>{i+1}. {q.question}</b><div className="option-list">{q.options.map((o,j)=><label className={quizSubmitted&&j===Number(q.answer)?'option correct':quizSubmitted&&Number(quizAnswers[i])===j?'option incorrect':'option'} key={j}><input type="radio" name={'q'+i} checked={Number(quizAnswers[i])===j} disabled={quizSubmitted} onChange={()=>setQuizAnswers(v=>({...v,[i]:j}))}/>{o}</label>)}</div>{quizSubmitted&&<p className="explanation">Explanation: {q.explanation}</p>}</article>)}{quiz.length>0&&!quizSubmitted&&<button className="primary" disabled={Object.keys(quizAnswers).length!==quiz.length} onClick={()=>setQuizSubmitted(true)}>Submit answers</button>}{quizSubmitted&&<div className="score-card"><b>Your score: {score} / {quiz.length}</b><span>{score===quiz.length?'Excellent work!':'Keep practising. You can do it!'}</span></div>}</section></div>}
  {active==='Flashcards'&&<div className="two-col"><section className="panel"><h3>Create AI flashcards</h3><p className="muted">Generate question-and-answer cards for any topic.</p><form className="stack-form" onSubmit={generateCards}><label>Study topic<input value={cardTopic} onChange={e=>setCardTopic(e.target.value)} placeholder="e.g. Computer Networks" required/></label><button className="primary" disabled={loading}>{loading?'Creating…':'Generate flashcards'} <Sparkles size={17}/></button></form><div className="divider"/><h3>Saved sets</h3>{savedCards.map(set=><div className="saved-set" key={set.id}><button onClick={()=>{setCards(set.cards||[]);setCardTopic(set.title);setCardIndex(0);setShowAnswer(false);}}><BookOpen size={17}/><span>{set.title}<small>{(set.cards||[]).length} cards</small></span></button><button className="icon-btn danger" onClick={()=>deleteCardSet(set.id)}><Trash2 size={16}/></button></div>)}{!savedCards.length&&<div className="empty-small">Your saved flashcard sets will appear here.</div>}</section><section className="panel"><div className="panel-heading"><div><h3>Revision cards</h3><p>{cards.length?`Card ${cardIndex+1} of ${cards.length}`:'Generate a set to begin.'}</p></div>{cards.length>0&&<button className="outline-btn" onClick={saveCardSet}><Save size={15}/> Save set</button>}</div>{cards.length>0&&<><button className="flashcard" onClick={()=>setShowAnswer(v=>!v)}><small>{showAnswer?'ANSWER':'QUESTION'} · CLICK TO FLIP</small><b>{showAnswer?cards[cardIndex].answer:cards[cardIndex].question}</b><span>{showAnswer?'Tap to see question':'Tap to reveal answer'}</span></button><div className="card-controls"><button className="outline-btn" onClick={()=>{setCardIndex(v=>(v-1+cards.length)%cards.length);setShowAnswer(false);}}>Previous</button><button className="primary" onClick={()=>{setCardIndex(v=>(v+1)%cards.length);setShowAnswer(false);}}>Next card <ChevronRight size={16}/></button></div></>}</section></div>}
  {active==='Study Planner'&&<div className="two-col"><section className="panel"><h3>Add a study task</h3><form className="stack-form" onSubmit={addTask}><label>Task<input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder="e.g. Revise Unit 2" required/></label><label>Subject<input value={taskSubject} onChange={e=>setTaskSubject(e.target.value)} placeholder="e.g. Mathematics"/></label><label>Due date<input type="date" value={taskDate} onChange={e=>setTaskDate(e.target.value)} required/></label><button className="primary"><Plus size={17}/> Add task</button></form></section><section className="panel"><div className="panel-heading"><div><h3>Your study plan</h3><p>{tasks.filter(t=>!t.is_completed).length} tasks remaining</p></div></div><div className="task-list">{tasks.map(t=><article className={t.is_completed?'task done':'task'} key={t.id}><button className="check-task" onClick={()=>toggleTask(t)}>{t.is_completed&&<Check size={15}/>}</button><div><b>{t.title}</b><small>{t.subject||'General'} · Due {t.due_date||'No date'}</small></div><button className="icon-btn danger" onClick={()=>deleteTask(t.id)}><Trash2 size={16}/></button></article>)}{!tasks.length&&<div className="empty-small">No tasks yet. Add a task to plan your study time.</div>}</div></section></div>}
  </div><footer className="app-footer">StudyMate AI · Learn clearly. Learn confidently.</footer></main></div>;
}
