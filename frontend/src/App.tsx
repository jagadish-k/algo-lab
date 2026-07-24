import React, { useState, useEffect, useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { Tldraw } from 'tldraw';
import 'tldraw/tldraw.css';
import {
  BookOpen,
  Layout,
  Terminal,
  Cpu,
  Brain,
  Layers,
  Settings,
  User,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Sparkles,
  Award,
  ChevronRight,
  Plus,
  Trash2,
  Save,
  Sun,
  Moon,
  Info,
  CheckCircle2,
  XCircle,
  AlertCircle
} from 'lucide-react';

// Seeding standard templates for System Design canvas diagrams
const SYSTEM_DESIGN_TEMPLATES: Record<string, string> = {
  empty: '{"shapes": {}, "bindings": {}, "assets": {}}',
  rate_limiter: '{"shapes": {"shape:rl1": {"id": "shape:rl1", "type": "geo", "x": 100, "y": 100, "props": {"w": 180, "h": 100, "geo": "rectangle", "color": "blue", "text": "Nginx Reverse Proxy / Load Balancer"}}, "shape:rl2": {"id": "shape:rl2", "type": "geo", "x": 350, "y": 100, "props": {"w": 180, "h": 100, "geo": "rectangle", "color": "orange", "text": "Go Rate Limiter Service"}}, "shape:rl3": {"id": "shape:rl3", "type": "geo", "x": 600, "y": 100, "props": {"w": 150, "h": 100, "geo": "cylinder", "color": "red", "text": "Redis Token Cache"}}}, "bindings": {}, "assets": {}}',
  url_shortener: '{"shapes": {"shape:u1": {"id": "shape:u1", "type": "geo", "x": 80, "y": 120, "props": {"w": 150, "h": 80, "geo": "rectangle", "color": "blue", "text": "Client App"}}, "shape:u2": {"id": "shape:u2", "type": "geo", "x": 300, "y": 120, "props": {"w": 180, "h": 80, "geo": "rectangle", "color": "green", "text": "URL Shortener API"}}, "shape:u3": {"id": "shape:u3", "type": "geo", "x": 550, "y": 50, "props": {"w": 150, "h": 80, "geo": "cylinder", "color": "orange", "text": "Redis Hot Cache"}}, "shape:u4": {"id": "shape:u4", "type": "geo", "x": 550, "y": 200, "props": {"w": 150, "h": 80, "geo": "cylinder", "color": "red", "text": "PostgreSQL DB"}}}, "bindings": {}, "assets": {}}',
  chat: '{"shapes": {"shape:c1": {"id": "shape:c1", "type": "geo", "x": 80, "y": 150, "props": {"w": 140, "h": 80, "geo": "rectangle", "color": "blue", "text": "Chat Clients"}}, "shape:c2": {"id": "shape:c2", "type": "geo", "x": 300, "y": 150, "props": {"w": 180, "h": 80, "geo": "rectangle", "color": "violet", "text": "WebSocket Gateway"}}, "shape:c3": {"id": "shape:c3", "type": "geo", "x": 550, "y": 150, "props": {"w": 160, "h": 80, "geo": "rectangle", "color": "yellow", "text": "Kafka Queue Broker"}}}, "bindings": {}, "assets": {}}'
};

const BACKEND_URL = 'http://localhost:8080';

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'playground' | 'visualizer' | 'whiteboard' | 'settings'>('dashboard');
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>({ solve_count: 0, attempt_count: 0, system_design_count: 0, points: 0 });
  const [guestName, setGuestName] = useState('');
  const [questions, setQuestions] = useState<any[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<any>(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [hints, setHints] = useState<string | null>(null);
  const [loadingHints, setLoadingHints] = useState(false);
  const [review, setReview] = useState<any>(null);
  const [loadingReview, setLoadingReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<any>(null);

  // System Design Drawing lists
  const [designQuestions, setDesignQuestions] = useState<any[]>([]);
  const [savedDiagrams, setSavedDiagrams] = useState<any[]>([]);
  const [selectedDesignQuestion, setSelectedQuestionDesign] = useState<any>(null);
  const [diagramName, setDiagramName] = useState('My Custom Architecture');
  const [diagramDescription, setDiagramDescription] = useState('A layout representing my distributed system topology.');
  const [tldrawSnapshot, setTldrawSnapshot] = useState<any>(null);
  const tldrawEditorRef = useRef<any>(null);

  // Admin settings management
  const [settings, setSettings] = useState<any[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  // LCS DP visualizer variables
  const [text1, setText1] = useState('ABCDGH');
  const [text2, setText2] = useState('AEDFHR');
  const [lcsSteps, setLcsSteps] = useState<any[]>([]);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playIntervalRef = useRef<any>(null);

  // Dark and Light Mode Theme toggle state
  const [darkMode, setDarkMode] = useState(true);

  // Fetch initial system information
  useEffect(() => {
    if (token) {
      fetchProfile();
      fetchQuestions();
      fetchSystemDesignQuestions();
      fetchDiagrams();
    }
  }, [token]);

  // Handle visualizer playbacks
  useEffect(() => {
    if (isPlaying) {
      playIntervalRef.current = setInterval(() => {
        setCurrentStepIdx((prev) => {
          if (prev >= lcsSteps.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    }
    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, lcsSteps]);

  // Request handlers
  const fetchProfile = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        setProfile(data.profile);
        setIsAdmin(data.user.is_admin);
        if (data.user.is_admin) {
          fetchAdminSettings();
        }
      }
    } catch (e) {}
  };

  const fetchQuestions = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/questions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setQuestions(data);
        if (data.length > 0 && !selectedQuestion) {
          selectQuestion(data[0]);
        }
      }
    } catch (e) {}
  };

  const fetchAdminSettings = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/settings`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data);
      }
    } catch (e) {}
  };

  const fetchSystemDesignQuestions = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/system-design/questions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setDesignQuestions(data);
        if (data.length > 0) {
          setSelectedQuestionDesign(data[0]);
        }
      }
    } catch (e) {}
  };

  const fetchDiagrams = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/system-design/diagrams`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSavedDiagrams(data);
      }
    } catch (e) {}
  };

  const selectQuestion = (q: any) => {
    setSelectedQuestion(q);
    setHints(null);
    setReview(null);
    setSubmitResult(null);

    // Parse starter code boilerplate
    try {
      const boilerplates = JSON.parse(q.starter_boilerplates);
      setCode(boilerplates[language] || boilerplates['typescript'] || '');
    } catch (e) {
      setCode('// Happy Coding!');
    }
  };

  const handleGuestLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: guestName })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
      }
    } catch (e) {}
  };

  const handleGoogleLoginMock = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: "mock_google_id_token",
          email: "kasijagadish@gmail.com",
          name: "Frontend Master Developer"
        })
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
      }
    } catch (e) {}
  };

  const runCode = async () => {
    if (!selectedQuestion) return;
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/questions/${selectedQuestion.id}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ language, code })
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult(data);
        fetchProfile(); // Refresh points
      }
    } catch (e) {
      setSubmitResult({ status: "Runtime Error", runner_output: { stderr: "Container busy or runner offline." } });
    } finally {
      setSubmitting(false);
    }
  };

  const loadHints = async () => {
    if (!selectedQuestion) return;
    setLoadingHints(true);
    setHints(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/questions/${selectedQuestion.id}/hints`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setHints(data.hints);
      }
    } catch (e) {}
    setLoadingHints(false);
  };

  const loadAIReview = async () => {
    if (!selectedQuestion) return;
    setLoadingReview(true);
    setReview(null);
    try {
      const res = await fetch(`${BACKEND_URL}/api/questions/${selectedQuestion.id}/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ code })
      });
      const data = await res.json();
      if (res.ok) {
        setReview(data);
      }
    } catch (e) {}
    setLoadingReview(false);
  };

  // DP visualizer computation trigger
  const runLCSVisualizer = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/dp/lcs?text1=${text1}&text2=${text2}`);
      const data = await res.json();
      if (res.ok) {
        setLcsSteps(data.steps);
        setCurrentStepIdx(0);
        setIsPlaying(false);
      }
    } catch (e) {}
  };

  // System Design persists
  const handleSaveDiagram = async () => {
    if (!tldrawEditorRef.current) return;
    const store = tldrawEditorRef.current.store;
    const canvasJSON = JSON.stringify(store.getSnapshot());

    try {
      const res = await fetch(`${BACKEND_URL}/api/system-design/diagrams`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: diagramName,
          description: diagramDescription,
          template_key: "custom",
          canvas_json: canvasJSON
        })
      });
      if (res.ok) {
        alert("System Design whiteboard canvas persisted successfully!");
        fetchDiagrams();
        fetchProfile();
      }
    } catch (e) {}
  };

  const loadSavedDiagram = (diag: any) => {
    setDiagramName(diag.name);
    setDiagramDescription(diag.description);
    try {
      const parsed = JSON.parse(diag.canvas_json);
      setTldrawSnapshot(parsed);
      if (tldrawEditorRef.current) {
        tldrawEditorRef.current.store.loadSnapshot(parsed);
      }
    } catch (e) {}
  };

  const deleteDiagram = async (id: number) => {
    if (!confirm("Are you sure you want to delete this architectural diagram?")) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/system-design/diagrams/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchDiagrams();
      }
    } catch (e) {}
  };

  const applyTemplate = (key: string) => {
    const data = SYSTEM_DESIGN_TEMPLATES[key];
    if (data) {
      try {
        const parsed = JSON.parse(data);
        setTldrawSnapshot(parsed);
        if (tldrawEditorRef.current) {
          tldrawEditorRef.current.store.loadSnapshot(parsed);
        }
      } catch (e) {}
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${BACKEND_URL}/api/admin/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        alert("LLM configurations saved successfully!");
        fetchAdminSettings();
      }
    } catch (e) {}
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  if (!token) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${darkMode ? 'bg-[#060e20]' : 'bg-slate-50'}`}>
        <div className={`max-w-md w-full p-8 rounded-xl border shadow-2xl transition-all ${darkMode ? 'bg-[#0f172a] border-[#1e293b] text-slate-100' : 'bg-white border-slate-200 text-slate-800'}`}>
          <div className="flex items-center space-x-3 mb-6 justify-center">
            <div className="p-3 bg-indigo-600 rounded-lg text-white">
              <Cpu className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">DSA Prep Lab</h1>
          </div>
          <p className="text-sm text-center mb-8 text-slate-400">
            Welcome to your self-hosted homelab environment. Learn, execute, and verify Data Structures, Algorithms, and System Design with privacy-first LLM evaluation.
          </p>

          <form onSubmit={handleGuestLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Practice as Guest</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  placeholder="Enter Guest Username"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className={`flex-1 p-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${darkMode ? 'bg-[#0b1326] border-[#1e293b] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                  required
                />
                <button type="submit" className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition-all">
                  Instant Guest Auth
                </button>
              </div>
            </div>
          </form>

          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-700"></div></div>
            <div className="relative flex justify-center text-xs uppercase"><span className={`px-2 px-3 ${darkMode ? 'bg-[#0f172a] text-slate-500' : 'bg-white text-slate-500'}`}>Or Sign In With</span></div>
          </div>

          <button
            onClick={handleGoogleLoginMock}
            className="w-full p-3 rounded-lg border text-sm font-semibold flex items-center justify-center space-x-3 hover:bg-indigo-600 hover:text-white transition-all border-slate-600 text-slate-300"
          >
            <span>Google Client Account</span>
          </button>

          <div className="mt-8 flex justify-center">
            <button onClick={() => setDarkMode(!darkMode)} className="text-xs flex items-center space-x-2 text-slate-400 hover:text-white">
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Light Theme Mode' : 'Late Night Coding Mode'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col ${darkMode ? 'bg-[#060e20] text-slate-100' : 'bg-slate-50 text-slate-800'}`}>
      {/* Navigation Top Header Bar */}
      <header className={`p-4 border-b flex items-center justify-between ${darkMode ? 'bg-[#0b1326] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-indigo-600 rounded-lg text-white">
            <Cpu className="w-6 h-6" />
          </div>
          <span className="font-bold text-lg tracking-wider">AlgoLab Prep</span>
        </div>

        <nav className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2 transition-all ${activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            <Layers className="w-4 h-4" />
            <span>Dashboard</span>
          </button>
          <button
            onClick={() => { setActiveTab('playground'); if (questions.length > 0) selectQuestion(questions[0]); }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2 transition-all ${activeTab === 'playground' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            <Terminal className="w-4 h-4" />
            <span>Sandbox Playground</span>
          </button>
          <button
            onClick={() => { setActiveTab('visualizer'); runLCSVisualizer(); }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2 transition-all ${activeTab === 'visualizer' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            <Brain className="w-4 h-4" />
            <span>DP visualizer</span>
          </button>
          <button
            onClick={() => setActiveTab('whiteboard')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2 transition-all ${activeTab === 'whiteboard' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
          >
            <Layout className="w-4 h-4" />
            <span>System Design whiteboard</span>
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center space-x-2 transition-all ${activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          )}
        </nav>

        <div className="flex items-center space-x-4">
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400">
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <div className="flex items-center space-x-2 text-sm text-slate-300">
            <User className="w-4 h-4 text-indigo-400" />
            <span>{user?.name || 'Guest User'}</span>
          </div>
          <button onClick={logout} className="px-3 py-1.5 border border-red-500 text-red-500 rounded-lg text-xs font-semibold hover:bg-red-500 hover:text-white transition-all">
            Logout
          </button>
        </div>
      </header>

      {/* Main Core Dashboard Layout */}
      <main className="flex-1 flex flex-col p-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-6 max-w-7xl mx-auto w-full">
            {/* User Profile Progress Overview */}
            <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'} flex flex-col md:flex-row md:items-center justify-between gap-6`}>
              <div className="flex items-center space-x-4">
                <div className="p-4 bg-indigo-600 rounded-xl text-white">
                  <Award className="w-10 h-10" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">{user?.name || 'Fellow Developer'}</h2>
                  <p className="text-sm text-slate-400">Preparation Profile Roadmap & Points History</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="text-center p-3 px-6 bg-slate-800/40 rounded-lg">
                  <span className="text-xs text-slate-400 block uppercase">Solved Tasks</span>
                  <span className="text-xl font-bold text-emerald-400">{profile.solve_count}</span>
                </div>
                <div className="text-center p-3 px-6 bg-slate-800/40 rounded-lg">
                  <span className="text-xs text-slate-400 block uppercase">Attempts</span>
                  <span className="text-xl font-bold text-amber-400">{profile.attempt_count}</span>
                </div>
                <div className="text-center p-3 px-6 bg-slate-800/40 rounded-lg">
                  <span className="text-xs text-slate-400 block uppercase">System Design</span>
                  <span className="text-xl font-bold text-violet-400">{profile.system_design_count}</span>
                </div>
                <div className="text-center p-3 px-6 bg-slate-800/40 rounded-lg">
                  <span className="text-xs text-slate-400 block uppercase">Points</span>
                  <span className="text-xl font-bold text-indigo-400">{profile.points} xp</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Question list selection drawer */}
              <div className={`p-6 rounded-xl border lg:col-span-2 ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold">DSA Algorithmic Challenge Repository</h3>
                  <span className="text-xs px-2.5 py-1 bg-indigo-500/10 text-indigo-400 rounded-full font-semibold">Exhaustive Seed Map</span>
                </div>
                <div className="space-y-3">
                  {questions.map((q) => (
                    <div
                      key={q.id}
                      onClick={() => { selectQuestion(q); setActiveTab('playground'); }}
                      className={`p-4 rounded-lg border cursor-pointer hover:border-indigo-500 transition-all flex items-center justify-between ${darkMode ? 'bg-[#060e20] border-slate-800' : 'bg-slate-50 border-slate-200'}`}
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-sm">{q.title}</span>
                          {q.is_frontend && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-300 rounded font-bold uppercase">Frontend Specific</span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400">{q.category}</span>
                      </div>
                      <div className="flex items-center space-x-4">
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                          q.difficulty === 'Easy' ? 'bg-emerald-500/10 text-emerald-400' :
                          q.difficulty === 'Medium' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
                        }`}>{q.difficulty}</span>
                        <ChevronRight className="w-4 h-4 text-slate-500" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Learning path sidebar */}
              <div className="space-y-6">
                <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                  <h3 className="text-lg font-bold mb-3 flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-indigo-400" />
                    <span>DP Learning Roadmap</span>
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Master recursion splittings, subproblem states, and matching grids step-by-step using bottom-up tabulation.
                  </p>
                  <button
                    onClick={() => { setActiveTab('visualizer'); runLCSVisualizer(); }}
                    className="w-full p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Open LCS Interactive Grid
                  </button>
                </div>

                <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                  <h3 className="text-lg font-bold mb-3 flex items-center space-x-2">
                    <Layout className="w-5 h-5 text-indigo-400" />
                    <span>System Design Canvas</span>
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Draw complex system architecture charts using embedded Tldraw whiteboards. Start with seeded templates.
                  </p>
                  <button
                    onClick={() => setActiveTab('whiteboard')}
                    className="w-full p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all"
                  >
                    Open Whiteboard Canvas
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* DSA PLAYGROUND SANDBOX TAB */}
        {activeTab === 'playground' && selectedQuestion && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
            {/* Left Column: Problem Prompt & Hints */}
            <div className={`p-6 rounded-xl border flex flex-col space-y-6 ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 uppercase tracking-widest">{selectedQuestion.category}</span>
                  <h2 className="text-2xl font-bold">{selectedQuestion.title}</h2>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                  selectedQuestion.difficulty === 'Easy' ? 'bg-emerald-500/10 text-emerald-400' :
                  selectedQuestion.difficulty === 'Medium' ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
                }`}>{selectedQuestion.difficulty}</span>
              </div>

              {/* Problem Description rendering */}
              <div className={`p-4 rounded-lg text-sm leading-relaxed overflow-y-auto max-h-96 ${darkMode ? 'bg-[#060e20] text-slate-300' : 'bg-slate-50 text-slate-700'}`}>
                {selectedQuestion.description}
              </div>

              {/* Incremental Hints Panel */}
              <div className="space-y-3">
                <button
                  onClick={loadHints}
                  disabled={loadingHints}
                  className="w-full p-3 bg-slate-800 hover:bg-slate-700 text-indigo-400 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center space-x-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{loadingHints ? 'Asking Model Gateway...' : 'Need Hints? Get 3 Incremental Steps'}</span>
                </button>
                {hints && (
                  <div className={`p-4 rounded-lg text-xs leading-relaxed border border-indigo-500/20 whitespace-pre-wrap ${darkMode ? 'bg-indigo-500/5 text-indigo-300' : 'bg-indigo-50/50 text-indigo-800'}`}>
                    {hints}
                  </div>
                )}
              </div>

              {/* Big-O Metrics and AI Performance Analysis Panel */}
              <div className="space-y-3">
                <button
                  onClick={loadAIReview}
                  disabled={loadingReview}
                  className="w-full p-3 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center space-x-2"
                >
                  <Brain className="w-4 h-4" />
                  <span>{loadingReview ? 'Analyzing solution structures...' : 'AI Solution Critique & Big-O estimates'}</span>
                </button>
                {review && (
                  <div className={`p-4 rounded-lg text-xs space-y-2 border border-emerald-500/20 ${darkMode ? 'bg-emerald-500/5 text-slate-300' : 'bg-emerald-50/50 text-slate-700'}`}>
                    <div className="flex items-center space-x-2 text-emerald-400 font-bold mb-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Heuristic Performance Verdict</span>
                    </div>
                    <p><strong>Time Complexity:</strong> {review.time_complexity}</p>
                    <p><strong>Space Complexity:</strong> {review.space_complexity}</p>
                    <p><strong>Code Quality Score:</strong> {review.code_quality}</p>
                    {review.improvements && (
                      <div>
                        <strong>Recommended optimizations:</strong>
                        <ul className="list-disc pl-4 mt-1 space-y-1">
                          {Array.isArray(review.improvements) ? (
                            review.improvements.map((imp: string, i: number) => <li key={i}>{imp}</li>)
                          ) : (
                            <li>{review.improvements}</li>
                          )}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: CodeMirror Editor & Execution Outputs */}
            <div className="flex flex-col space-y-6">
              <div className={`p-6 rounded-xl border flex flex-col space-y-4 ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <span className="text-sm font-semibold">Language</span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className={`p-2 rounded border text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 ${darkMode ? 'bg-[#0b1326] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="typescript">TypeScript</option>
                      <option value="python">Python 3</option>
                      <option value="elixir">Elixir</option>
                      <option value="clojure">Clojure</option>
                    </select>
                  </div>
                  <button
                    onClick={runCode}
                    disabled={submitting}
                    className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition-all flex items-center space-x-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>{submitting ? 'Running...' : 'Run & Verify'}</span>
                  </button>
                </div>

                {/* CodeMirror 6 Editor Container */}
                <div className="border border-slate-800 rounded-lg overflow-hidden">
                  <CodeMirror
                    value={code}
                    height="350px"
                    extensions={[javascript({ jsx: true })]}
                    onChange={(val) => setCode(val)}
                    theme={darkMode ? 'dark' : 'light'}
                  />
                </div>
              </div>

              {/* Execution status report panel */}
              {submitResult && (
                <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                  <div className="flex items-center space-x-2 mb-4">
                    <span className="text-sm font-bold">Execution Verdict:</span>
                    <span className={`text-xs px-2.5 py-1 rounded font-bold uppercase ${
                      submitResult.status === 'Accepted' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                    }`}>{submitResult.status}</span>
                  </div>

                  {submitResult.runner_output?.stderr ? (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs font-mono whitespace-pre-wrap">
                      {submitResult.runner_output.stderr}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <span className="text-xs text-slate-400 font-semibold uppercase block">Test Cases status logs</span>
                      {submitResult.runner_output?.results?.map((res: any, idx: number) => (
                        <div key={idx} className={`p-3 rounded-lg flex items-center justify-between text-xs ${darkMode ? 'bg-[#0b1326]' : 'bg-slate-50'}`}>
                          <span>{res.name}</span>
                          <span className={`font-bold ${res.status === 'passed' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {res.status === 'passed' ? 'PASSED' : `FAILED (Expected: ${res.expected}, Got: ${res.got})`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* INTERACTIVE DP VISUALIZER TAB */}
        {activeTab === 'visualizer' && (
          <div className="max-w-7xl mx-auto w-full space-y-6">
            <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
              <h2 className="text-xl font-bold mb-2">Longest Common Subsequence (LCS) step-by-step Grid Tabulation</h2>
              <p className="text-sm text-slate-400 mb-6">
                Understand dynamic programming bottom-up cell dependency computations visually. Change input parameters to regenerate grids dynamically.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">String Input 1 (Rows)</label>
                  <input
                    type="text"
                    value={text1}
                    onChange={(e) => setText1(e.target.value.toUpperCase())}
                    className={`w-full p-3 rounded-lg border text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 ${darkMode ? 'bg-[#060e20] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">String Input 2 (Columns)</label>
                  <input
                    type="text"
                    value={text2}
                    onChange={(e) => setText2(e.target.value.toUpperCase())}
                    className={`w-full p-3 rounded-lg border text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 ${darkMode ? 'bg-[#060e20] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-3 mb-6">
                <button onClick={runLCSVisualizer} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all">
                  Initialize / Reset Matrix
                </button>
                <div className="flex items-center space-x-2 border-l border-slate-700 pl-4">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setCurrentStepIdx((prev) => Math.max(0, prev - 1))}
                    disabled={currentStepIdx === 0}
                    className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white disabled:opacity-40"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentStepIdx((prev) => Math.min(lcsSteps.length - 1, prev + 1))}
                    disabled={currentStepIdx === lcsSteps.length - 1}
                    className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white disabled:opacity-40"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentStepIdx(0)}
                    className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-white"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
                <span className="text-xs text-slate-400">Step {currentStepIdx} of {lcsSteps.length - 1}</span>
              </div>

              {/* Render dynamic matrix table representation */}
              {lcsSteps.length > 0 && lcsSteps[currentStepIdx] && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 overflow-x-auto p-4 bg-slate-900/50 rounded-lg border border-slate-800">
                    <table className="min-w-full text-center border-collapse">
                      <thead>
                        <tr>
                          <th className="p-2 border border-slate-800 text-xs font-bold text-slate-400">DP</th>
                          <th className="p-2 border border-slate-800 text-xs font-bold text-slate-400">Ø</th>
                          {text2.split('').map((char, idx) => (
                            <th key={idx} className="p-2 border border-slate-800 text-xs font-bold text-indigo-400">{char}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {/* Render Row for empty init state */}
                        <tr>
                          <td className="p-2 border border-slate-800 text-xs font-bold text-slate-400">Ø</td>
                          {lcsSteps[currentStepIdx].matrixState[0]?.map((val: number, jIdx: number) => (
                            <td key={jIdx} className="p-3 border border-slate-800 text-sm font-semibold text-slate-500">{val}</td>
                          ))}
                        </tr>
                        {text1.split('').map((rowChar, iIdx) => (
                          <tr key={iIdx}>
                            <td className="p-2 border border-slate-800 text-xs font-bold text-indigo-400">{rowChar}</td>
                            {lcsSteps[currentStepIdx].matrixState[iIdx + 1]?.map((val: number, jIdx: number) => {
                              const isCurrentCell = lcsSteps[currentStepIdx].i === iIdx + 1 && lcsSteps[currentStepIdx].j === jIdx;
                              return (
                                <td
                                  key={jIdx}
                                  className={`p-3 border border-slate-800 text-sm font-semibold transition-all ${
                                    isCurrentCell ? 'bg-indigo-600/30 text-white border-indigo-500 scale-105' : 'text-slate-300'
                                  }`}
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

                  {/* Step computation logs and descriptive walkthroughs */}
                  <div className={`p-6 rounded-xl border flex flex-col justify-between ${darkMode ? 'bg-[#060e20] border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <div>
                      <div className="flex items-center space-x-2 text-indigo-400 font-bold mb-3">
                        <Info className="w-5 h-5" />
                        <span className="text-sm">Computation logic explanation</span>
                      </div>
                      <div className="space-y-4 text-xs leading-relaxed">
                        <p><strong>Current Sub-strings evaluated:</strong></p>
                        <div className="flex space-x-4">
                          <span className="p-2 bg-slate-800 rounded font-mono">Row char: {lcsSteps[currentStepIdx].Char1}</span>
                          <span className="p-2 bg-slate-800 rounded font-mono">Col char: {lcsSteps[currentStepIdx].Char2}</span>
                        </div>
                        <p><strong>Verdict matching state:</strong> {lcsSteps[currentStepIdx].Match ? 'MATCH (1 + diagonal)' : 'MISMATCH (Carry over max)'}</p>
                        <p className="p-3 bg-slate-800/40 rounded border border-slate-700/50 italic">
                          {lcsSteps[currentStepIdx].Explanation}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SYSTEM DESIGN WHITEBOARD TAB */}
        {activeTab === 'whiteboard' && (
          <div className="flex-1 flex flex-col space-y-4">
            <div className={`p-4 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'} flex flex-wrap items-center justify-between gap-4`}>
              <div className="flex items-center space-x-4 flex-wrap gap-2">
                <input
                  type="text"
                  value={diagramName}
                  onChange={(e) => setDiagramName(e.target.value)}
                  className={`p-2 px-3 rounded-lg border text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold ${darkMode ? 'bg-[#060e20] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                />
                <button onClick={handleSaveDiagram} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-2">
                  <Save className="w-4 h-4" />
                  <span>Save diagram state</span>
                </button>
              </div>

              <div className="flex items-center space-x-2 flex-wrap gap-2">
                <span className="text-xs text-slate-400 font-semibold">Load Architectural Template:</span>
                <button onClick={() => applyTemplate('empty')} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs">Empty</button>
                <button onClick={() => applyTemplate('rate_limiter')} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs">Rate Limiter</button>
                <button onClick={() => applyTemplate('url_shortener')} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs">URL Shortener</button>
                <button onClick={() => applyTemplate('chat')} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs">Real-Time Chat</button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1">
              {/* Whiteboard canvas workspace pane */}
              <div className="lg:col-span-3 min-h-[500px] border border-slate-800 rounded-xl overflow-hidden relative bg-[#0b1326]">
                <Tldraw
                  onMount={(editor) => {
                    tldrawEditorRef.current = editor;
                    if (tldrawSnapshot) {
                      editor.store.loadSnapshot(tldrawSnapshot);
                    }
                  }}
                />
              </div>

              {/* Sidebar list of saved system architectures */}
              <div className={`p-6 rounded-xl border flex flex-col space-y-4 ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Popular System Design Challenges</h3>
                <div className="space-y-3 flex-1 overflow-y-auto max-h-72">
                  {designQuestions.map((dq) => (
                    <div
                      key={dq.id}
                      onClick={() => {
                        setSelectedQuestionDesign(dq);
                        setDiagramName(dq.title);
                        setDiagramDescription(dq.description);
                      }}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedDesignQuestion?.id === dq.id ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-slate-800 bg-[#060e20]'
                      }`}
                    >
                      <span className="text-xs font-bold block">{dq.title}</span>
                      <span className="text-[10px] text-slate-400 block mt-1 line-clamp-2">{dq.description}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-800 pt-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">My Saved Diagrams</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {savedDiagrams.map((diag) => (
                      <div key={diag.id} className="p-2.5 rounded bg-slate-800/40 flex items-center justify-between text-xs">
                        <span onClick={() => loadSavedDiagram(diag)} className="cursor-pointer hover:underline text-indigo-400 truncate flex-1 mr-2">{diag.name}</span>
                        <button onClick={() => deleteDiagram(diag.id)} className="text-red-400 hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS CONTROL CONFIG TAB */}
        {activeTab === 'settings' && isAdmin && (
          <div className="max-w-2xl mx-auto w-full">
            <div className={`p-6 rounded-xl border ${darkMode ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-slate-200'}`}>
              <h2 className="text-xl font-bold mb-2 flex items-center space-x-2">
                <Settings className="w-5 h-5 text-indigo-400" />
                <span>Model Gateway & Sidecar Settings Panel</span>
              </h2>
              <p className="text-sm text-slate-400 mb-6">Configure execution endpoints, local AI Ollama host URLs, and model settings.</p>

              <form onSubmit={handleUpdateSettings} className="space-y-6">
                {settings.map((s, idx) => (
                  <div key={idx}>
                    <label className="block text-xs font-bold uppercase text-slate-400 tracking-wider mb-2">
                      {s.key.replace(/_/g, ' ')}
                    </label>
                    <input
                      type="text"
                      value={s.value}
                      onChange={(e) => {
                        const updated = [...settings];
                        updated[idx].value = e.target.value;
                        setSettings(updated);
                      }}
                      className={`w-full p-3 rounded-lg border text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 ${darkMode ? 'bg-[#060e20] border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}
                      required
                    />
                  </div>
                ))}

                <button type="submit" className="w-full p-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-all">
                  Save settings
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Persistent Bottom bar */}
      <footer className={`p-4 border-t text-center text-xs ${darkMode ? 'bg-[#0b1326] border-[#1e293b] text-slate-500' : 'bg-white border-slate-200 text-slate-400'}`}>
        <span>DSA Prep Lab - Self-hosted homelab environment. Built using standard React 19, Vite, GORM, & Gin.</span>
      </footer>
    </div>
  );
}
