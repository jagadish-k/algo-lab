import React, { useState, useEffect } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { Tldraw } from 'tldraw';
import 'tldraw/tldraw.css';
import {
  Code,
  Brush,
  GitBranch,
  Play,
  Pause,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Sparkles,
  Award,
  Zap,
  CheckCircle,
  AlertTriangle,
  Lightbulb,
  Cpu,
  Bookmark,
  Moon,
  Sun,
  Globe
} from 'lucide-react';

// Types representing Go Backend payload mappings
interface Question {
  id: number;
  title: string;
  slug: string;
  description: string;
  difficulty: string;
  category: string;
  is_frontend: boolean;
  starter_boilerplates: string;
}

interface Profile {
  user_id: number;
  solve_count: number;
  attempt_count: number;
  system_design_count: number;
  learning_progress: number;
  points: number;
  preferences: string;
}

interface Diagram {
  id: number;
  name: string;
  description: string;
  template_key: string;
  canvas_json: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'playground' | 'visualizer' | 'sysdesign' | 'admin'>('dashboard');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('dark');

  // Authentication State
  const [userToken, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [userName, setUserName] = useState<string>('');
  const [userProfile, setProfile] = useState<Profile | null>(null);

  // Playground States
  const [questions, setQuestions] = useState<Question[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<Question | null>(null);
  const [code, setCode] = useState<string>('');
  const [lang, setLang] = useState<string>('typescript');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [runOutput, setRunOutput] = useState<any>(null);
  const [aiReview, setAIReview] = useState<any>(null);
  const [aiHints, setAIHints] = useState<string>('');
  const [loadingAI, setLoadingAI] = useState<boolean>(false);

  // System Design Whiteboard States
  const [diagrams, setDiagrams] = useState<Diagram[]>([]);
  const [diagramName, setDiagramName] = useState<string>('My System Architecture');
  const [diagramDesc, setDiagramNameDesc] = useState<string>('Description of layout blocks');
  const [tldrawEditor, setTldrawEditor] = useState<any>(null);

  // Interactive DP LCS Visualizer States
  const [string1, setString1] = useState<string>('ABCD');
  const [string2, setString2] = useState<string>('AEFC');
  const [dpSteps, setDpSteps] = useState<any[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Fetch API base endpoint URL
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

  // Toggle standard themes
  const toggleTheme = () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  };

  // Setup headers with bearer token dynamically
  const getHeaders = () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (userToken) {
      headers['Authorization'] = `Bearer ${userToken}`;
    }
    return headers;
  };

  // Guest Authentication automatic provisioning
  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;

    try {
      const response = await fetch(`${API_URL}/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: userName })
      });
      const data = await response.json();
      if (data.token) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        fetchProfile(data.token);
      }
    } catch (e) {
      console.error('Guest registration failed:', e);
    }
  };

  // Google Login OAuth Handler
  const handleGoogleLoginMock = async () => {
    // Standard mock credential mapping for local self-hosted environments
    try {
      const response = await fetch(`${API_URL}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'google_oauth_mock_credentials_token',
          email: 'developer@algolab.local',
          name: 'Homelab Developer'
        })
      });
      const data = await response.json();
      if (data.token) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        fetchProfile(data.token);
      }
    } catch (e) {
      console.error('Google login failed:', e);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setProfile(null);
  };

  // Profile retrieval
  const fetchProfile = async (token: string) => {
    try {
      const resp = await fetch(`${API_URL}/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await resp.json();
      if (data.profile) {
        setProfile(data.profile);
      }
    } catch (e) {
      console.error('Failed to retrieve user profile:', e);
    }
  };

  // Fetch seed questions & settings
  useEffect(() => {
    if (!userToken) return;

    fetchProfile(userToken);

    // Questions list fetch
    fetch(`${API_URL}/questions`, { headers: getHeaders() })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setQuestions(data);
          if (data.length > 0) {
            setSelectedQuestion(data[0]);
            parseSkeleton(data[0]);
          }
        }
      });

    // Saved Diagram lists fetch
    fetch(`${API_URL}/system-design/diagrams`, { headers: getHeaders() })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setDiagrams(data);
      });

  }, [userToken]);

  // DP LCS Animation playback controls interval
  useEffect(() => {
    let timer: any;
    if (isPlaying && dpSteps.length > 0) {
      timer = setInterval(() => {
        setCurrentStepIndex(prev => {
          if (prev < dpSteps.length - 1) {
            return prev + 1;
          } else {
            setIsPlaying(false);
            return prev;
          }
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isPlaying, dpSteps]);

  const fetchLcsSteps = () => {
    fetch(`${API_URL}/dp/lcs?text1=${string1}&text2=${string2}`)
      .then(res => res.json())
      .then(data => {
        if (data.steps) {
          setDpSteps(data.steps);
          setCurrentStepIndex(0);
        }
      });
  };

  // Trigger LCS calculation on variables update
  useEffect(() => {
    fetchLcsSteps();
  }, [string1, string2]);

  const parseSkeleton = (q: Question) => {
    try {
      const boilerplates = JSON.parse(q.starter_boilerplates);
      setCode(boilerplates[lang] || Object.values(boilerplates)[0] || '');
    } catch (e) {
      setCode('// Write your solution here');
    }
  };

  // Submission handler
  const handleSubmitCode = async () => {
    if (!selectedQuestion) return;
    setIsRunning(true);
    setRunOutput(null);

    try {
      const resp = await fetch(`${API_URL}/questions/${selectedQuestion.id}/submit`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ language: lang, code })
      });
      const data = await resp.json();
      setRunOutput(data);
      fetchProfile(userToken!); // Refresh tracking scores
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunning(false);
    }
  };

  // Ask LLM for reviews & metrics
  const handleAIAnalyze = async () => {
    if (!selectedQuestion) return;
    setLoadingAI(true);
    setAIReview(null);

    try {
      const resp = await fetch(`${API_URL}/questions/${selectedQuestion.id}/analyze`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ code })
      });
      const data = await resp.json();
      setAIReview(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAI(false);
    }
  };

  // Ask LLM for non-revealing hints
  const handleAIHints = async () => {
    if (!selectedQuestion) return;
    setLoadingAI(true);
    setAIHints('');

    try {
      const resp = await fetch(`${API_URL}/questions/${selectedQuestion.id}/hints`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await resp.json();
      setAIHints(data.hints);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAI(false);
    }
  };

  // Tldraw Layout seeding helper templates
  const loadSystemDesignTemplate = (key: string) => {
    if (!tldrawEditor) return;

    // Clear board and seed templates
    tldrawEditor.selectAll();
    tldrawEditor.deleteShapes(tldrawEditor.getSelectedShapeIds());

    if (key === 'rate_limiter') {
      tldrawEditor.createShapes([
        { type: 'geo', x: 100, y: 100, props: { text: 'Client App (Mobile/Web)', fill: 'semi-fluid', w: 180, h: 80 } },
        { type: 'arrow', x: 280, y: 140, props: { start: { x: 0, y: 0 }, end: { x: 100, y: 0 } } },
        { type: 'geo', x: 380, y: 100, props: { text: 'Nginx Gateway (Rate Limiter)', fill: 'pattern', w: 220, h: 80 } },
        { type: 'arrow', x: 490, y: 180, props: { start: { x: 0, y: 0 }, end: { x: 0, y: 80 } } },
        { type: 'geo', x: 380, y: 260, props: { text: 'Redis Cluster (Token Bucket)', fill: 'solid', w: 220, h: 80 } }
      ]);
    } else if (key === 'url_shortener') {
      tldrawEditor.createShapes([
        { type: 'geo', x: 100, y: 150, props: { text: 'User Request', w: 150, h: 80 } },
        { type: 'geo', x: 300, y: 150, props: { text: 'Snowflake ID Service', w: 180, h: 80 } },
        { type: 'geo', x: 520, y: 150, props: { text: 'MongoDB Shards', w: 180, h: 80 } }
      ]);
    } else if (key === 'chat') {
      tldrawEditor.createShapes([
        { type: 'geo', x: 100, y: 100, props: { text: 'User Device', w: 120, h: 60 } },
        { type: 'geo', x: 280, y: 100, props: { text: 'WebSocket Server', w: 180, h: 80 } },
        { type: 'geo', x: 500, y: 100, props: { text: 'Kafka Queue', w: 180, h: 80 } }
      ]);
    }
  };

  // Persist Diagram in GORM
  const handleSaveDiagram = async () => {
    if (!tldrawEditor) return;
    const storeSnapshot = JSON.stringify(tldrawEditor.store.getSnapshot());

    try {
      const resp = await fetch(`${API_URL}/system-design/diagrams`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          name: diagramName,
          description: diagramDesc,
          template_key: 'custom',
          canvas_json: storeSnapshot
        })
      });
      const data = await resp.json();
      if (data.id) {
        // Refresh Diagrams List
        const listResp = await fetch(`${API_URL}/system-design/diagrams`, { headers: getHeaders() });
        const listData = await listResp.json();
        if (Array.isArray(listData)) setDiagrams(listData);
        alert('Diagram saved successfully in PostgreSQL!');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadDiagram = (diagram: Diagram) => {
    if (!tldrawEditor) return;
    try {
      const snapshot = JSON.parse(diagram.canvas_json);
      tldrawEditor.store.loadSnapshot(snapshot);
      setDiagramName(diagram.name);
      setDiagramNameDesc(diagram.description);
    } catch (e) {
      console.error('Failed to load diagram state:', e);
    }
  };

  // If user is not logged in, prompt for credentials
  if (!userToken) {
    return (
      <div className="min-h-screen bg-[#0b1326] flex items-center justify-center text-slate-100 p-4">
        <div className="w-full max-w-md bg-[#131b2e] border border-slate-800 rounded-xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-indigo-600 bg-clip-text text-transparent">DSA Prep Lab</h1>
            <p className="text-sm text-slate-400">Master Data Structures, Algorithms, and System Design inside your local homelab.</p>
          </div>

          <form onSubmit={handleGuestLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs uppercase font-semibold text-slate-400">Your Developer Name</label>
              <input
                type="text"
                placeholder="e.g. Jules"
                value={userName}
                onChange={e => setUserName(e.target.value)}
                className="w-full px-4 py-2 bg-[#0b1326] border border-slate-700 rounded-lg text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 transition text-white rounded-lg font-medium flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4" /> Start Practising Instantly (Guest Mode)
            </button>
          </form>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-800"></div>
            <span className="flex-shrink mx-4 text-slate-500 text-xs">OR SECURE GOOGLE SIGN-IN</span>
            <div className="flex-grow border-t border-slate-800"></div>
          </div>

          <button
            onClick={handleGoogleLoginMock}
            className="w-full py-2 bg-[#0b1326] hover:bg-[#131b2e] border border-slate-700 hover:border-slate-500 transition text-slate-200 rounded-lg font-medium flex items-center justify-center gap-2"
          >
            <Globe className="w-4 h-4" /> Google Sign-In (Mock/OAuth)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${themeMode === 'dark' ? 'bg-[#0b1326] text-slate-100' : 'bg-slate-50 text-slate-900'} transition-colors duration-200`}>
      {/* Top Header Navigation Panel */}
      <header className={`border-b ${themeMode === 'dark' ? 'border-[#1e293b] bg-[#131b2e]' : 'border-slate-200 bg-white'} px-6 py-4 flex items-center justify-between shadow-sm`}>
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg text-white">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">DSA Prep Lab</h1>
            <p className="text-xs text-slate-400">Self-Hosted Homelab Companion</p>
          </div>
        </div>

        {/* Global tab options */}
        <nav className="hidden md:flex items-center gap-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <Award className="w-4 h-4" /> User Dashboard
          </button>
          <button
            onClick={() => setActiveTab('playground')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'playground' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <Code className="w-4 h-4" /> Sandbox Playground
          </button>
          <button
            onClick={() => setActiveTab('visualizer')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'visualizer' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <GitBranch className="w-4 h-4" /> Interactive LCS DP Visualizer
          </button>
          <button
            onClick={() => setActiveTab('sysdesign')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'sysdesign' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <Brush className="w-4 h-4" /> System Design whiteboard
          </button>
        </nav>

        {/* Action Widgets */}
        <div className="flex items-center gap-3">
          <button onClick={toggleTheme} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200">
            {themeMode === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <div className="h-6 w-px bg-slate-800"></div>
          <button onClick={handleLogout} className="text-xs font-semibold px-3 py-1 bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-900 rounded-lg transition">
            Sign Out
          </button>
        </div>
      </header>

      {/* Primary Layout Scaffolder */}
      <main className="max-w-7xl mx-auto p-6">

        {/* 1. GAMIFIED USER DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl flex items-center gap-4">
                <div className="p-3 bg-indigo-900/40 text-indigo-400 rounded-lg">
                  <Zap className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-slate-500">Points & Score</p>
                  <p className="text-2xl font-black">{userProfile?.points || 0}</p>
                </div>
              </div>
              <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl flex items-center gap-4">
                <div className="p-3 bg-emerald-900/40 text-emerald-400 rounded-lg">
                  <CheckCircle className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-slate-500">Problems Solved</p>
                  <p className="text-2xl font-black">{userProfile?.solve_count || 0}</p>
                </div>
              </div>
              <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl flex items-center gap-4">
                <div className="p-3 bg-blue-900/40 text-blue-400 rounded-lg">
                  <Brush className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-slate-500">Whiteboards Saved</p>
                  <p className="text-2xl font-black">{userProfile?.system_design_count || 0}</p>
                </div>
              </div>
              <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl flex items-center gap-4">
                <div className="p-3 bg-amber-900/40 text-amber-400 rounded-lg">
                  <Award className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-xs uppercase font-bold text-slate-500">Rank tier</p>
                  <p className="text-lg font-bold">Algorithms Apprentice</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 bg-[#131b2e] border border-slate-800 p-6 rounded-xl space-y-4">
                <h2 className="text-lg font-bold">Your Dynamic Problem Library</h2>
                <div className="space-y-3">
                  {questions.map(q => (
                    <div key={q.id} className="p-4 bg-[#0b1326] border border-slate-800 rounded-lg flex items-center justify-between hover:border-slate-600 transition">
                      <div className="space-y-1">
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 font-mono">{q.category}</span>
                        <h3 className="font-bold">{q.title}</h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded font-semibold ${q.difficulty === 'Hard' ? 'bg-red-950 text-red-400 border border-red-900' : q.difficulty === 'Medium' ? 'bg-amber-950 text-amber-400 border border-amber-900' : 'bg-emerald-950 text-emerald-400 border border-emerald-900'}`}>{q.difficulty}</span>
                        <button
                          onClick={() => { setSelectedQuestion(q); parseSkeleton(q); setActiveTab('playground'); }}
                          className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold transition"
                        >
                          Code Sandbox
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Learning path sidebar */}
              <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl space-y-4">
                <h2 className="text-lg font-bold">Interactive Learning Path</h2>
                <div className="space-y-3">
                  <div className="p-4 bg-indigo-950/20 border border-indigo-900/60 rounded-lg space-y-2">
                    <p className="text-xs uppercase font-bold text-indigo-400">Dynamic Programming (LCS)</p>
                    <p className="text-xs text-slate-400">Visualize string match matrix evaluation tables step-by-step with optimal sub-pointer extractions.</p>
                    <button
                      onClick={() => setActiveTab('visualizer')}
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                      Open DP Visualizer <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="p-4 bg-[#0b1326] border border-slate-800 rounded-lg space-y-2">
                    <p className="text-xs uppercase font-bold text-slate-500">Recursion Splits & Trees</p>
                    <p className="text-xs text-slate-500">Failing-case recursion tree simulation for dynamic sequence builders (Designed for Extension).</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. CORE SANDBOX PLAYGROUND */}
        {activeTab === 'playground' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            {/* Left description block */}
            <div className="lg:col-span-4 bg-[#131b2e] border border-slate-800 rounded-xl p-5 space-y-6 max-h-[80vh] overflow-y-auto">
              <div className="space-y-2">
                <span className="text-xs px-2 py-0.5 bg-indigo-950 text-indigo-400 border border-indigo-900 rounded font-mono">{selectedQuestion?.category}</span>
                <h2 className="text-2xl font-bold">{selectedQuestion?.title}</h2>
                <p className="text-sm text-slate-400 leading-relaxed whitespace-pre-wrap">{selectedQuestion?.description}</p>
              </div>

              {/* Incremental Hints Panel */}
              <div className="border-t border-slate-800 pt-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-1.5"><Lightbulb className="w-4 h-4 text-amber-400" /> Incremental Hints</h3>
                  <button onClick={handleAIHints} className="text-xs px-3 py-1 bg-[#0b1326] border border-slate-700 hover:border-slate-500 rounded text-slate-300 font-semibold transition">
                    Get Hints from Ollama
                  </button>
                </div>
                {aiHints && (
                  <div className="p-3 bg-[#0b1326] border border-slate-800 rounded-lg text-xs leading-relaxed whitespace-pre-wrap">
                    {aiHints}
                  </div>
                )}
              </div>
            </div>

            {/* Right Sandbox + Execution Status Tabs */}
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-[#131b2e] border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-[#0b1326] px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-xs uppercase font-bold text-slate-400">Sandbox Code Runner</span>
                    <select
                      value={lang}
                      onChange={e => { setLang(e.target.value); if(selectedQuestion) parseSkeleton(selectedQuestion); }}
                      className="bg-[#131b2e] text-xs font-semibold px-2 py-1 rounded border border-slate-800 focus:outline-none"
                    >
                      <option value="typescript">TypeScript</option>
                      <option value="javascript">JavaScript</option>
                      <option value="python">Python 3</option>
                      <option value="elixir">Elixir</option>
                      <option value="clojure">Clojure</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleAIAnalyze}
                      disabled={loadingAI}
                      className="px-3 py-1.5 bg-[#131b2e] hover:bg-[#1e293b] border border-slate-700 hover:border-slate-500 rounded text-xs font-semibold flex items-center gap-1.5 transition text-indigo-400"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> {loadingAI ? 'Analyzing...' : 'Code Review'}
                    </button>
                    <button
                      onClick={handleSubmitCode}
                      disabled={isRunning}
                      className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Play className="w-3.5 h-3.5" /> {isRunning ? 'Running...' : 'Run Code'}
                    </button>
                  </div>
                </div>

                <div className="border-b border-slate-800">
                  <CodeMirror
                    value={code}
                    height="400px"
                    theme="dark"
                    extensions={[javascript({ jsx: true, typescript: true })]}
                    onChange={(value) => setCode(value)}
                  />
                </div>

                {/* Sub-process runner logs and tests reports */}
                {runOutput && (
                  <div className="p-5 bg-[#0b1326] border-t border-slate-800 space-y-4">
                    <div className="flex items-center gap-2">
                      {runOutput.status === 'Accepted' ? (
                        <div className="flex items-center gap-1 text-emerald-400 text-sm font-semibold">
                          <CheckCircle className="w-5 h-5" /> Code Accepted! Passed All Assertion Suited.
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-red-400 text-sm font-semibold">
                          <AlertTriangle className="w-5 h-5" /> Solution {runOutput.status}
                        </div>
                      )}
                    </div>
                    {runOutput.runner_output?.stdout && (
                      <div className="space-y-1">
                        <p className="text-xs font-mono uppercase text-slate-500">Runner Standard Output</p>
                        <pre className="p-3 bg-[#131b2e] border border-slate-800 rounded font-mono text-xs text-slate-300 overflow-x-auto max-h-40">{runOutput.runner_output.stdout}</pre>
                      </div>
                    )}
                  </div>
                )}

                {/* AI Review Details Pane */}
                {aiReview && (
                  <div className="p-5 bg-indigo-950/20 border-t border-indigo-900/40 space-y-3">
                    <h3 className="text-sm font-bold text-indigo-400 flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> Ollama Code Evaluation</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="bg-[#0b1326] p-3 border border-slate-800 rounded-lg">
                        <span className="text-[10px] uppercase font-bold text-slate-500">Estimated Complexity</span>
                        <p className="text-xs mt-1 text-slate-300">Time: <code className="text-indigo-400">{aiReview.time_complexity || 'O(N)'}</code></p>
                        <p className="text-xs text-slate-300">Space: <code className="text-indigo-400">{aiReview.space_complexity || 'O(N)'}</code></p>
                      </div>
                      <div className="bg-[#0b1326] p-3 border border-slate-800 rounded-lg">
                        <span className="text-[10px] uppercase font-bold text-slate-500">Code Quality Score</span>
                        <p className="text-lg font-black mt-1 text-indigo-400">{aiReview.code_quality || '9/10'}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 3. INTERACTIVE LCS DP VISUALIZER */}
        {activeTab === 'visualizer' && (
          <div className="space-y-6">
            <div className="bg-[#131b2e] border border-slate-800 p-6 rounded-xl space-y-5">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold">Longest Common Subsequence (LCS) Visualizer</h2>
                  <p className="text-xs text-slate-400">Step-by-step recurrence evaluation matrix with dependency highlights.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 bg-[#0b1326] border border-slate-800 p-1.5 rounded-lg text-xs">
                    <span className="text-slate-500 px-1 font-semibold uppercase">Text 1</span>
                    <input
                      type="text"
                      value={string1}
                      onChange={e => setString1(e.target.value.toUpperCase())}
                      className="bg-transparent focus:outline-none w-20 font-bold uppercase text-slate-200"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-[#0b1326] border border-slate-800 p-1.5 rounded-lg text-xs">
                    <span className="text-slate-500 px-1 font-semibold uppercase">Text 2</span>
                    <input
                      type="text"
                      value={string2}
                      onChange={e => setString2(e.target.value.toUpperCase())}
                      className="bg-transparent focus:outline-none w-20 font-bold uppercase text-slate-200"
                    />
                  </div>
                </div>
              </div>

              {/* Playback action bar */}
              <div className="flex items-center justify-center gap-4 bg-[#0b1326] border border-slate-800 p-4 rounded-xl">
                <button
                  onClick={() => setCurrentStepIndex(prev => Math.max(0, prev - 1))}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white font-medium flex items-center gap-1.5"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />} {isPlaying ? 'Pause' : 'Auto Play'}
                </button>
                <button
                  onClick={() => setCurrentStepIndex(prev => Math.min(dpSteps.length - 1, prev + 1))}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="h-6 w-px bg-slate-800"></div>
                <button
                  onClick={() => { setCurrentStepIndex(0); setIsPlaying(false); }}
                  className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Step info block */}
              {dpSteps[currentStepIndex] && (
                <div className="p-4 bg-indigo-950/20 border border-indigo-900/60 rounded-xl flex items-start gap-3">
                  <Lightbulb className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-indigo-400 font-mono">Step {currentStepIndex + 1} of {dpSteps.length}</span>
                    <p className="text-sm mt-1 leading-relaxed text-slate-200">{dpSteps[currentStepIndex].explanation}</p>
                    {dpSteps[currentStepIndex].dependency.length > 0 && (
                      <p className="text-xs text-indigo-300 mt-2">Dependencies: <code className="bg-[#0b1326] px-1.5 py-0.5 rounded border border-slate-800">{dpSteps[currentStepIndex].dependency.join(', ')}</code></p>
                    )}
                  </div>
                </div>
              )}

              {/* Render computed Bottom-Up DP Grid */}
              <div className="overflow-x-auto border border-slate-800 rounded-xl bg-[#0b1326]">
                <table className="w-full font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#131b2e]/50">
                      <th className="p-3 border-r border-slate-800 text-slate-500">-</th>
                      <th className="p-3 border-r border-slate-800 text-slate-400">Ø</th>
                      {string2.split('').map((char, index) => (
                        <th key={index} className="p-3 border-r border-slate-800 text-indigo-400 font-bold">{char}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/* Empty mapping row first */}
                    <tr className="border-b border-slate-800">
                      <td className="p-3 border-r border-slate-800 font-bold bg-[#131b2e]/30 text-slate-400">Ø</td>
                      {dpSteps[currentStepIndex]?.matrixState?.[0]?.map((val: number, j: number) => (
                        <td key={j} className="p-3 border-r border-slate-800 text-center text-slate-600">{val}</td>
                      ))}
                    </tr>
                    {string1.split('').map((char, i) => (
                      <tr key={i} className="border-b border-slate-800">
                        <td className="p-3 border-r border-slate-800 font-bold bg-[#131b2e]/30 text-indigo-400">{char}</td>
                        {dpSteps[currentStepIndex]?.matrixState?.[i+1]?.map((val: number, j: number) => {
                          const isActive = dpSteps[currentStepIndex].i === i+1 && dpSteps[currentStepIndex].j === j;
                          return (
                            <td
                              key={j}
                              className={`p-3 border-r border-slate-800 text-center transition-all ${isActive ? 'bg-indigo-600 text-white font-extrabold scale-110' : 'text-slate-300'}`}
                            >
                              {val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 4. SYSTEM DESIGN ARENA WITH WHITEBOARD */}
        {activeTab === 'sysdesign' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            {/* Diagram Templates and Topics Sidepanel */}
            <div className="lg:col-span-3 bg-[#131b2e] border border-slate-800 p-5 rounded-xl space-y-6">
              <div className="space-y-1">
                <h2 className="text-lg font-bold">Whiteboard Architect</h2>
                <p className="text-xs text-slate-400">Save and load design topologies directly inside your homelab PostgreSQL.</p>
              </div>

              {/* Template selector */}
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-bold text-slate-500">Seeded layout bounds</span>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => loadSystemDesignTemplate('rate_limiter')} className="p-2 bg-[#0b1326] hover:bg-slate-800 border border-slate-800 rounded text-xs font-semibold transition text-left">
                    Rate Limiter
                  </button>
                  <button onClick={() => loadSystemDesignTemplate('url_shortener')} className="p-2 bg-[#0b1326] hover:bg-slate-800 border border-slate-800 rounded text-xs font-semibold transition text-left">
                    URL Shortener
                  </button>
                  <button onClick={() => loadSystemDesignTemplate('chat')} className="p-2 bg-[#0b1326] hover:bg-slate-800 border border-slate-800 rounded text-xs font-semibold transition text-left">
                    Realtime Chat
                  </button>
                </div>
              </div>

              {/* Persistence form */}
              <div className="space-y-3 pt-4 border-t border-slate-800">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-slate-500">Diagram Name</label>
                  <input
                    type="text"
                    value={diagramName}
                    onChange={e => setDiagramName(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#0b1326] border border-slate-800 rounded text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-200"
                  />
                </div>
                <button
                  onClick={handleSaveDiagram}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 transition text-white rounded text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Save Topology to DB
                </button>
              </div>

              {/* Saved drawings list */}
              <div className="space-y-2 pt-4 border-t border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500">Your Saved drawings</span>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {diagrams.map(d => (
                    <div key={d.id} className="p-2 bg-[#0b1326] border border-slate-800 hover:border-slate-700 transition rounded flex items-center justify-between text-xs">
                      <span className="font-semibold truncate max-w-[120px]">{d.name}</span>
                      <button onClick={() => loadDiagram(d)} className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold">Load</button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Embedded Whiteboard Canvas Pane using Tldraw */}
            <div className="lg:col-span-9 bg-[#131b2e] border border-slate-800 rounded-xl p-3 h-[70vh] flex flex-col relative overflow-hidden">
              <div className="flex-1 w-full h-full rounded-lg overflow-hidden bg-slate-900">
                <Tldraw onMount={editor => setTldrawEditor(editor)} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
