import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Film, Search, Camera, Sparkles, Bookmark, Heart, Eye, Star,
  LogOut, Clock, Calendar, Globe, Clapperboard, SlidersHorizontal,
  Trash2, ThumbsDown, Shuffle, Scale, ChevronRight, ArrowLeft, X,
  Upload, Image as ImageIcon, AlertCircle, Info, Shield, Users,
  History, Settings, RefreshCw, Award, Compass, Play, Menu,
  CheckCircle2, Download, UserPlus, Share2, Lock, Unlock, Copy, Check,
  ExternalLink, Tv
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  collection,
  addDoc,
  deleteDoc
} from 'firebase/firestore';

// ============================================================================
// CONFIGURAÇÃO DA NUVEM (Firebase via variáveis de ambiente na Vercel)
// ============================================================================
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ""
};

const isCloudConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const firebaseApp = isCloudConfigured ? initializeApp(firebaseConfig) : null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;
const db = firebaseApp ? getFirestore(firebaseApp) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'cinefinder-prod';

// ============================================================================
// CONFIGURAÇÃO DA GEMINI API (variável de ambiente do Vite na Vercel)
// ============================================================================
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

// ============================================================================
// HELPER DE TRAILER E ONDE ASSISTIR
// ============================================================================
function getTrailerUrl(movie) {
  if (!movie) return '#';
  if (movie.trailerUrl && typeof movie.trailerUrl === 'string' && movie.trailerUrl.startsWith('http')) {
    return movie.trailerUrl;
  }
  const query = `${movie.title} ${movie.year || ''} trailer oficial legendado`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

// ============================================================================
// HOOK SEGURO DE LOCALSTORAGE
// ============================================================================
function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return initialValue;
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setValue = useCallback((value) => {
    try {
      setStoredValue(prev => {
        const valueToStore = value instanceof Function ? value(prev) : value;
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, JSON.stringify(valueToStore));
        }
        return valueToStore;
      });
    } catch {
      // Ignora erro de quota ou modo privado
    }
  }, [key]);

  return [storedValue, setValue];
}

// ============================================================================
// DADOS INICIAIS
// ============================================================================
const EXAMPLE_PROMPTS = [
  'Quero um filme de ação com perseguições de carros.',
  'Quero um suspense psicológico com final surpreendente.',
  'Quero um filme de ficção científica parecido com Interestelar.',
  'Quero uma comédia leve para assistir com a família.'
];

const INITIAL_MOVIES = [
  {
    id: 'toy-story-5',
    title: 'Toy Story 5',
    originalTitle: 'Toy Story 5',
    year: 2026,
    runtime: 105,
    ratingAge: 'L',
    genres: ['Animação', 'Aventura', 'Comédia'],
    director: 'Andrew Stanton',
    writers: ['Andrew Stanton'],
    cast: ['Tom Hanks', 'Tim Allen', 'Joan Cusack', 'Ernie Hudson'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Woody, Buzz, Jessie e toda a turma enfrentam o maior desafio de suas vidas: competir pela atenção das crianças com a tecnologia moderna, tablets e eletrônicos.',
    trending: true,
    topRated: false,
    posterGradient: 'from-sky-900 via-blue-950 to-amber-950',
    accentColor: '#38BDF8',
    whereToWatch: ['Cinemas', 'Disney+ (em breve)'],
    ratings: { imdb: 'Não disponível', rottenTomatoes: 'Não disponível', tmdb: 'Não disponível', metacritic: 'Não disponível' }
  },
  {
    id: 'interstellar',
    title: 'Interestelar',
    originalTitle: 'Interstellar',
    year: 2014,
    runtime: 169,
    ratingAge: '10',
    genres: ['Ficção Científica', 'Drama', 'Aventura'],
    director: 'Christopher Nolan',
    writers: ['Jonathan Nolan', 'Christopher Nolan'],
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain', 'Michael Caine'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'As reservas naturais da Terra estão chegando ao fim e um grupo de astronautas recebe a missão de atravessar um buraco de minhoca no espaço.',
    trending: true,
    topRated: true,
    posterGradient: 'from-blue-950 via-slate-900 to-indigo-950',
    accentColor: '#3B82F6',
    whereToWatch: ['Max', 'Prime Video', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.7', rottenTomatoes: '73%', tmdb: '8.4', metacritic: '74' }
  },
  {
    id: 'inception',
    title: 'A Origem',
    originalTitle: 'Inception',
    year: 2010,
    runtime: 148,
    ratingAge: '14',
    genres: ['Ficção Científica', 'Ação', 'Suspense'],
    director: 'Christopher Nolan',
    writers: ['Christopher Nolan'],
    cast: ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page', 'Tom Hardy'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Dom Cobb invade sonhos para roubar segredos, mas recebe uma missão inversa: plantar uma ideia na mente de um herdeiro.',
    trending: true,
    topRated: true,
    posterGradient: 'from-indigo-950 via-slate-900 to-purple-950',
    accentColor: '#8B5CF6',
    whereToWatch: ['Max', 'Prime Video (Aluguel)', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.8', rottenTomatoes: '87%', tmdb: '8.4', metacritic: '74' }
  },
  {
    id: 'ford-v-ferrari',
    title: 'Ford vs Ferrari',
    originalTitle: 'Ford v Ferrari',
    year: 2019,
    runtime: 152,
    ratingAge: '12',
    genres: ['Drama', 'Ação', 'Biografia'],
    director: 'James Mangold',
    writers: ['Jez Butterworth', 'John-Henry Butterworth', 'Jason Keller'],
    cast: ['Matt Damon', 'Christian Bale', 'Jon Bernthal', 'Caitríona Balfe'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Carroll Shelby e Ken Miles enfrentam pressões corporativas e leis da física para construir um carro capaz de vencer a Ferrari em Le Mans.',
    trending: true,
    topRated: false,
    posterGradient: 'from-red-950 via-slate-900 to-blue-950',
    accentColor: '#EF4444',
    whereToWatch: ['Disney+', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.1', rottenTomatoes: '92%', tmdb: '8.0', metacritic: '81' }
  }
];

// ============================================================================
// CHAMADA À GEMINI API COM CABEÇALHO x-goog-api-key E FALLBACK
// ============================================================================
async function callGeminiAPI(payload, retries = 2) {
  if (!GEMINI_API_KEY) {
    throw new Error('Chave VITE_GEMINI_API_KEY não configurada na Vercel.');
  }

  const endpoints = [
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent'
  ];
  let lastError = null;

  for (const baseUrl of endpoints) {
    const url = `${baseUrl}?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    let delay = 800;

    for (let i = 0; i < retries; i++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': GEMINI_API_KEY
          },
          body: JSON.stringify(payload)
        });

        if (!response.ok) {
          if ((response.status === 429 || response.status >= 500) && i < retries - 1) {
            await new Promise(res => setTimeout(res, delay));
            delay *= 2;
            continue;
          }
          throw new Error(`Erro na API (${response.status})`);
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Resposta vazia do modelo de IA.');
        return text;
      } catch (err) {
        lastError = err;
        if (i === retries - 1) break;
        await new Promise(res => setTimeout(res, delay));
        delay *= 2;
      }
    }
  }
  throw lastError || new Error('Não foi possível conectar ao serviço de IA.');
}

function safeParseJSON(rawText) {
  try {
    return JSON.parse(rawText);
  } catch {
    const match = rawText?.match?.(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Não foi possível interpretar o JSON retornado pela IA.');
  }
}

// ============================================================================
// ERROR BOUNDARY
// ============================================================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060812] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#13192B] border border-[#222A42] rounded-2xl p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">Ops! Algo deu errado.</h1>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================
function CineFinderApp() {
  const [route, setRoute] = useState('home');
  const [moviesCatalog] = useLocalStorage('cf_movies_catalog', INITIAL_MOVIES);
  const [favorites, setFavorites] = useLocalStorage('cf_favorites', []);
  const [watchlist, setWatchlist] = useLocalStorage('cf_watchlist', []);
  const [watched, setWatched] = useLocalStorage('cf_watched', []);
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState(null);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [imageMime, setImageMime] = useState('image/jpeg');
  const [identifying, setIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState('');
  const [identifyResults, setIdentifyResults] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [discoverPrompt, setDiscoverPrompt] = useState('');
  const [selectedMovie, setSelectedMovie] = useState(null);
  const fileInputRef = useRef(null);

  // Escuta o login real na nuvem
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setUser({
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário',
          email: fbUser.email
        });
      } else {
        setUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincroniza listas do usuário logado na nuvem
  useEffect(() => {
    if (!db || !user?.id) return;
    const userDocRef = doc(db, 'artifacts', appId, 'users', user.id, 'profile', 'lists');
    const unsubscribe = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.favorites)) setFavorites(data.favorites);
          if (Array.isArray(data.watchlist)) setWatchlist(data.watchlist);
          if (Array.isArray(data.watched)) setWatched(data.watched);
        }
      },
      (err) => {
        console.error('Erro ao sincronizar listas na nuvem:', err);
      }
    );
    return () => unsubscribe();
  }, [user?.id, setFavorites, setWatchlist, setWatched]);

  const syncListsToCloud = useCallback(async (nextFavorites, nextWatchlist, nextWatched) => {
    if (!db || !user?.id) return;
    try {
      const userDocRef = doc(db, 'artifacts', appId, 'users', user.id, 'profile', 'lists');
      await setDoc(
        userDocRef,
        {
          favorites: nextFavorites,
          watchlist: nextWatchlist,
          watched: nextWatched,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Erro ao salvar listas na nuvem:', err);
    }
  }, [user?.id]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!auth) {
      setAuthError('Configure as variáveis VITE_FIREBASE_* na Vercel para ativar o login na nuvem.');
      return;
    }
    const email = authForm.email.trim().toLowerCase();
    try {
      if (authModal === 'forgot') {
        await sendPasswordResetEmail(auth, email);
        setAuthModal(null);
        return;
      }
      if (authModal === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email, authForm.password);
        if (authForm.name.trim()) {
          await updateProfile(cred.user, { displayName: authForm.name.trim() });
        }
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'profiles', cred.user.uid), {
          id: cred.user.uid,
          name: authForm.name.trim() || email.split('@')[0],
          email,
          isPublic: true,
          createdAt: new Date().toISOString()
        }, { merge: true });
      } else if (authModal === 'login') {
        await signInWithEmailAndPassword(auth, email, authForm.password);
      }
      setAuthModal(null);
      setAuthForm({ name: '', email: '', password: '' });
    } catch (err) {
      setAuthError(err?.message || 'Erro ao autenticar.');
    }
  };

  const handleLogout = async () => {
    if (auth) await signOut(auth);
    setUser(null);
  };

  const safeCatalog = useMemo(() => (Array.isArray(moviesCatalog) && moviesCatalog.length ? moviesCatalog : INITIAL_MOVIES), [moviesCatalog]);

  const handleFileSelected = (file) => {
    setIdentifyError('');
    setIdentifyResults(null);
    if (!file) return;
    setImageMime(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e?.target?.result;
      if (typeof dataUrl === 'string') {
        setImagePreview(dataUrl);
        setImageBase64(dataUrl.split(',')[1]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleIdentifyImage = async () => {
    if (!imageBase64) {
      setIdentifyError('Selecione uma imagem primeiro.');
      return;
    }
    setIdentifying(true);
    setIdentifyError('');
    try {
      const raw = await callGeminiAPI({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Identifique de qual filme é esta cena. Retorne JSON puro: {"analysis":"resumo","matches":[{"id":"slug","title":"Título","year":2024,"genres":["Ação"],"synopsis":"Sinopse","whereToWatch":["Streaming"],"confidence":85,"reasoning":"Motivo"}]}'
              },
              { inlineData: { mimeType: imageMime, data: imageBase64 } }
            ]
          }
        ],
        generationConfig: { responseMimeType: 'application/json' }
      });
      const parsed = safeParseJSON(raw);
      setIdentifyResults({
        analysis: parsed?.analysis || '',
        matches: Array.isArray(parsed?.matches) ? parsed.matches : []
      });
    } catch (err) {
      setIdentifyError(err?.message || 'Não foi possível analisar a imagem no momento.');
    } finally {
      setIdentifying(false);
    }
  };

  const toggleFavorite = (movie) => {
    setFavorites(prev => {
      const next = prev.includes(movie.id) ? prev.filter(id => id !== movie.id) : [movie.id, ...prev];
      syncListsToCloud(next, watchlist, watched);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#060812] text-slate-100">
      <header className="sticky top-0 z-30 bg-[#060812]/90 backdrop-blur border-b border-[#222A42]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <button onClick={() => setRoute('home')} className="flex items-center gap-2 font-extrabold text-lg text-white">
            <Clapperboard className="w-5 h-5 text-blue-400" /> CineFinder
          </button>
          <div className="flex gap-2">
            <button onClick={() => setRoute('home')} className="px-3 py-1.5 rounded-lg text-sm hover:bg-[#13192B]">Início</button>
            <button onClick={() => setRoute('identify')} className="px-3 py-1.5 rounded-lg text-sm bg-purple-600/20 border border-purple-500/30 text-purple-200">Identificar</button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-10 space-y-10">
        {route === 'home' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Camera className="w-5 h-5 text-purple-400" /> Por imagem</h2>
              <p className="text-sm text-slate-400">Envie um frame e descubra o filme.</p>
              <button onClick={() => setRoute('identify')} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-semibold">
                Abrir Identificador
              </button>
            </div>
            <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Search className="w-5 h-5 text-blue-400" /> Pesquisar</h2>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ex: Interestelar"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1021] border border-[#222A42] text-sm text-white"
              />
            </div>
            <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Sparkles className="w-5 h-5 text-indigo-400" /> Descobrir</h2>
              <input
                value={discoverPrompt}
                onChange={(e) => setDiscoverPrompt(e.target.value)}
                placeholder="Ex: Suspense com plot twist"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1021] border border-[#222A42] text-sm text-white"
              />
            </div>
          </div>
        )}

        {route === 'identify' && (
          <div className="max-w-3xl mx-auto bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-5">
            <h1 className="text-2xl font-extrabold text-white">Identificar Filme por Imagem</h1>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="block w-full text-sm text-slate-300"
            />
            {imagePreview && <img src={imagePreview} alt="Prévia" className="max-h-72 rounded-xl mx-auto" />}
            {identifyError && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-sm">
                {identifyError}
              </div>
            )}
            <button
              onClick={handleIdentifyImage}
              disabled={identifying}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold"
            >
              {identifying ? 'Analisando...' : 'Identificar filme'}
            </button>
            {identifyResults && (
              <div className="space-y-3 pt-2">
                {identifyResults.analysis && <p className="text-sm text-blue-200">{identifyResults.analysis}</p>}
                {identifyResults.matches.map((m, i) => (
                  <div key={m.id || i} className="p-4 rounded-xl bg-[#0B1021] border border-[#222A42]">
                    <p className="font-bold text-white">{m.title} ({m.year})</p>
                    <p className="text-xs text-slate-300 mt-1">{m.synopsis}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {safeCatalog.map(movie => (
            <div key={movie.id} className="bg-[#13192B] border border-[#222A42] rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-400">{movie.year}</span>
                  <button onClick={() => toggleFavorite(movie)} className="text-rose-400">
                    <Heart className={`w-4 h-4 ${favorites.includes(movie.id) ? 'fill-rose-400' : ''}`} />
                  </button>
                </div>
                <h3 className="font-bold text-white">{movie.title}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-3">{movie.synopsis}</p>
              </div>
              <button onClick={() => setSelectedMovie(movie)} className="mt-4 text-xs font-semibold text-blue-400 text-left">
                Ver detalhes
              </button>
            </div>
          ))}
        </section>

        {selectedMovie && (
          <div className="bg-[#13192B] border border-blue-500/40 rounded-2xl p-6 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-white">{selectedMovie.title}</h2>
              <button onClick={() => setSelectedMovie(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-sm text-slate-300">{selectedMovie.synopsis}</p>
            <div className="flex gap-3 pt-2">
              <a href={getTrailerUrl(selectedMovie)} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold">
                Ver Trailer
              </a>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CineFinderApp />
    </ErrorBoundary>
  );
}