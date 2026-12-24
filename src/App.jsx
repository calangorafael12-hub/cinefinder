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
  onSnapshot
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
    id: 'hunger-games-sunrise',
    title: 'Jogos Vorazes: Amanhecer na Colheita',
    originalTitle: 'The Hunger Games: Sunrise on the Reaping',
    year: 2026,
    runtime: 138,
    ratingAge: '14',
    genres: ['Ação', 'Ficção Científica', 'Aventura'],
    director: 'Francis Lawrence',
    writers: ['Billy Ray', 'Suzanne Collins'],
    cast: ['Joseph Zada', 'Whitney Peak', 'Mckenna Grace', 'Jesse Plemons'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Ambientado 24 anos antes da saga de Katniss Everdeen, o filme acompanha o jovem Haymitch Abernathy durante o brutal 50º Jogos Vorazes — o Segundo Massacre Quaternário.',
    trending: true,
    topRated: false,
    posterGradient: 'from-purple-950 via-indigo-950 to-amber-950',
    accentColor: '#A855F7',
    whereToWatch: ['Cinemas', 'Prime Video (em breve)'],
    ratings: { imdb: 'Não disponível', rottenTomatoes: 'Não disponível', tmdb: 'Não disponível', metacritic: 'Não disponível' }
  },
  {
    id: 'avengers-doomsday',
    title: 'Vingadores: Doomsday',
    originalTitle: 'Avengers: Doomsday',
    year: 2026,
    runtime: 155,
    ratingAge: '12',
    genres: ['Ação', 'Ficção Científica', 'Aventura'],
    director: 'Anthony Russo, Joe Russo',
    writers: ['Stephen McFeely'],
    cast: ['Robert Downey Jr.', 'Pedro Pascal', 'Vanessa Kirby', 'Anthony Mackie'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Os heróis mais poderosos da Terra se reúnem diante de uma ameaça multiversal sem precedentes liderada pelo implacável Doutor Destino.',
    trending: true,
    topRated: false,
    posterGradient: 'from-emerald-950 via-slate-900 to-indigo-950',
    accentColor: '#10B981',
    whereToWatch: ['Cinemas', 'Disney+ (em breve)'],
    ratings: { imdb: 'Não disponível', rottenTomatoes: 'Não disponível', tmdb: 'Não disponível', metacritic: 'Não disponível' }
  },
  {
    id: 'superman-2025',
    title: 'Superman',
    originalTitle: 'Superman',
    year: 2025,
    runtime: 129,
    ratingAge: '12',
    genres: ['Ação', 'Aventura', 'Ficção Científica'],
    director: 'James Gunn',
    writers: ['James Gunn'],
    cast: ['David Corenswet', 'Rachel Brosnahan', 'Nicholas Hoult'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Clark Kent busca reconciliar sua herança kryptoniana com sua criação humana em Smallville, guiado pela bondade em um mundo que enxerga esse valor como ultrapassado.',
    trending: true,
    topRated: false,
    posterGradient: 'from-blue-900 via-red-950 to-slate-950',
    accentColor: '#3B82F6',
    whereToWatch: ['Max', 'Prime Video (Aluguel)'],
    ratings: { imdb: 'Não disponível', rottenTomatoes: 'Não disponível', tmdb: 'Não disponível', metacritic: 'Não disponível' }
  },
  {
    id: 'fantastic-four-2025',
    title: 'Quarteto Fantástico: Primeiros Passos',
    originalTitle: 'The Fantastic Four: First Steps',
    year: 2025,
    runtime: 130,
    ratingAge: '12',
    genres: ['Ação', 'Aventura', 'Ficção Científica'],
    director: 'Matt Shakman',
    writers: ['Jeff Kaplan', 'Ian Springer', 'Josh Friedman'],
    cast: ['Pedro Pascal', 'Vanessa Kirby', 'Joseph Quinn', 'Ebon Moss-Bachrach'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Em um universo retrofuturista inspirado nos anos 1960, a Primeira Família da Marvel precisa equilibrar seus laços familiares com a missão de defender a Terra de Galactus.',
    trending: false,
    topRated: false,
    posterGradient: 'from-cyan-900 via-blue-950 to-slate-950',
    accentColor: '#06B6D4',
    whereToWatch: ['Disney+', 'Apple TV (Aluguel)'],
    ratings: { imdb: 'Não disponível', rottenTomatoes: 'Não disponível', tmdb: 'Não disponível', metacritic: 'Não disponível' }
  },
  {
    id: 'avatar-fire-ash',
    title: 'Avatar: Fogo e Cinzas',
    originalTitle: 'Avatar: Fire and Ash',
    year: 2025,
    runtime: 185,
    ratingAge: '12',
    genres: ['Ficção Científica', 'Aventura', 'Ação'],
    director: 'James Cameron',
    writers: ['James Cameron', 'Rick Jaffa', 'Amanda Silver'],
    cast: ['Sam Worthington', 'Zoe Saldaña', 'Sigourney Weaver', 'Stephen Lang'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Jake Sully, Neytiri e sua família exploram novas regiões de Pandora e encontram o Povo das Cinzas, uma tribo Na’vi ligada ao fogo.',
    trending: false,
    topRated: false,
    posterGradient: 'from-orange-950 via-red-950 to-slate-950',
    accentColor: '#F97316',
    whereToWatch: ['Disney+', 'Cinemas'],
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
    synopsis: 'As reservas naturais da Terra estão chegando ao fim e um grupo de astronautas recebe a missão de verificar possíveis planetas para receberem a população mundial, atravessando um buraco de minhoca no espaço.',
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
    synopsis: 'Dom Cobb é um ladrão habilidoso na arte da extração: roubar segredos valiosos do inconsciente durante o estado de sonho. Agora ele recebe a missão inversa: plantar uma ideia na mente de um herdeiro.',
    trending: true,
    topRated: true,
    posterGradient: 'from-indigo-950 via-slate-900 to-purple-950',
    accentColor: '#8B5CF6',
    whereToWatch: ['Max', 'Prime Video (Aluguel)', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.8', rottenTomatoes: '87%', tmdb: '8.4', metacritic: '74' }
  },
  {
    id: 'dune-part-two',
    title: 'Duna: Parte Dois',
    originalTitle: 'Dune: Part Two',
    year: 2024,
    runtime: 166,
    ratingAge: '14',
    genres: ['Ficção Científica', 'Aventura', 'Drama'],
    director: 'Denis Villeneuve',
    writers: ['Denis Villeneuve', 'Jon Spaihts'],
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson', 'Austin Butler'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Paul Atreides se une a Chani e aos Fremen em uma jornada espiritual e de vingança contra os conspiradores que destruíram sua família, enquanto enfrenta uma escolha entre o amor e o destino do universo.',
    trending: true,
    topRated: true,
    posterGradient: 'from-amber-950 via-slate-900 to-indigo-950',
    accentColor: '#F59E0B',
    whereToWatch: ['Max', 'Prime Video (Aluguel)'],
    ratings: { imdb: '8.5', rottenTomatoes: '92%', tmdb: '8.2', metacritic: '79' }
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
    synopsis: 'O designer automotivo Carroll Shelby e o destemido piloto Ken Miles lutam contra a interferência corporativa e as leis da física para construir um carro revolucionário para a Ford enfrentar a Ferrari em Le Mans.',
    trending: true,
    topRated: false,
    posterGradient: 'from-red-950 via-slate-900 to-blue-950',
    accentColor: '#EF4444',
    whereToWatch: ['Disney+', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.1', rottenTomatoes: '92%', tmdb: '8.0', metacritic: '81' }
  },
  {
    id: 'parasite',
    title: 'Parasita',
    originalTitle: 'Gisaengchung',
    year: 2019,
    runtime: 132,
    ratingAge: '16',
    genres: ['Suspense', 'Drama', 'Comédia'],
    director: 'Bong Joon-ho',
    writers: ['Bong Joon-ho', 'Han Jin-won'],
    cast: ['Song Kang-ho', 'Lee Sun-kyun', 'Cho Yeo-jeong', 'Choi Woo-shik'],
    country: 'Coreia do Sul',
    language: 'Coreano',
    synopsis: 'Toda a família de Ki-taek está desempregada, vivendo em um porão sujo. Uma obra do acaso faz com que o filho comece a dar aulas na casa dos ricos Park, iniciando uma relação simbiótica e imprevisível.',
    trending: false,
    topRated: true,
    posterGradient: 'from-emerald-950 via-slate-900 to-purple-950',
    accentColor: '#10B981',
    whereToWatch: ['Telecine', 'Globoplay', 'Prime Video (Aluguel)'],
    ratings: { imdb: '8.5', rottenTomatoes: '99%', tmdb: '8.5', metacritic: '96' }
  },
  {
    id: 'oppenheimer',
    title: 'Oppenheimer',
    originalTitle: 'Oppenheimer',
    year: 2023,
    runtime: 180,
    ratingAge: '16',
    genres: ['Drama', 'História', 'Suspense'],
    director: 'Christopher Nolan',
    writers: ['Christopher Nolan'],
    cast: ['Cillian Murphy', 'Emily Blunt', 'Matt Damon', 'Robert Downey Jr.'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'A história do físico americano J. Robert Oppenheimer e seu papel crucial no desenvolvimento da bomba atômica durante a Segunda Guerra Mundial.',
    trending: false,
    topRated: false,
    posterGradient: 'from-orange-950 via-slate-900 to-zinc-950',
    accentColor: '#F97316',
    whereToWatch: ['Prime Video', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.3', rottenTomatoes: '93%', tmdb: '8.1', metacritic: '90' }
  },
  {
    id: 'cars',
    title: 'Carros',
    originalTitle: 'Cars',
    year: 2006,
    runtime: 117,
    ratingAge: 'L',
    genres: ['Animação', 'Aventura', 'Comédia'],
    director: 'John Lasseter',
    writers: ['Dan Fogelman', 'John Lasseter'],
    cast: ['Owen Wilson', 'Paul Newman', 'Bonnie Hunt', 'Larry the Cable Guy'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Ao viajar para a Califórnia para a grande final da Copa Pistão, o carro de corrida novato Relâmpago McQueen acaba se perdendo na pequena Radiator Springs, onde aprende o verdadeiro significado da amizade.',
    trending: false,
    topRated: false,
    posterGradient: 'from-rose-950 via-slate-900 to-amber-950',
    accentColor: '#E11D48',
    whereToWatch: ['Disney+', 'Apple TV (Aluguel)'],
    ratings: { imdb: '7.2', rottenTomatoes: '75%', tmdb: '7.0', metacritic: '73' }
  },
  {
    id: 'cars-2',
    title: 'Carros 2',
    originalTitle: 'Cars 2',
    year: 2011,
    runtime: 106,
    ratingAge: 'L',
    genres: ['Animação', 'Aventura', 'Comédia'],
    director: 'John Lasseter',
    writers: ['Ben Queen'],
    cast: ['Owen Wilson', 'Larry the Cable Guy', 'Michael Caine'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Relâmpago McQueen e seu melhor amigo Mate viajam pelo mundo para disputar o Grand Prix Mundial, mas Mate acaba se envolvendo em uma trama de espionagem internacional.',
    trending: false,
    topRated: false,
    posterGradient: 'from-red-900 via-slate-900 to-sky-950',
    accentColor: '#EF4444',
    whereToWatch: ['Disney+'],
    ratings: { imdb: '6.2', rottenTomatoes: '40%', tmdb: '6.1', metacritic: '57' }
  },
  {
    id: 'cars-3',
    title: 'Carros 3',
    originalTitle: 'Cars 3',
    year: 2017,
    runtime: 102,
    ratingAge: 'L',
    genres: ['Animação', 'Aventura', 'Comédia'],
    director: 'Brian Fee',
    writers: ['Kiel Murray', 'Bob Peterson', 'Mike Rich'],
    cast: ['Owen Wilson', 'Cristela Alonzo', 'Chris Cooper'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Surpreendido por uma nova geração de corredores ultrarrápidos, o lendário Relâmpago McQueen conta com a ajuda da jovem treinadora Cruz Ramirez para voltar às pistas.',
    trending: false,
    topRated: false,
    posterGradient: 'from-amber-900 via-slate-900 to-rose-950',
    accentColor: '#F59E0B',
    whereToWatch: ['Disney+'],
    ratings: { imdb: '6.7', rottenTomatoes: '69%', tmdb: '6.9', metacritic: '59' }
  },
  {
    id: 'blade-runner-2049',
    title: 'Blade Runner 2049',
    originalTitle: 'Blade Runner 2049',
    year: 2017,
    runtime: 164,
    ratingAge: '14',
    genres: ['Ficção Científica', 'Drama', 'Mistério'],
    director: 'Denis Villeneuve',
    writers: ['Hampton Fancher', 'Michael Green'],
    cast: ['Ryan Gosling', 'Harrison Ford', 'Ana de Armas', 'Jared Leto'],
    country: 'Estados Unidos',
    language: 'Inglês',
    synopsis: 'Um novo blade runner, o policial K, desenterra um segredo enterrado há muito tempo que tem o potencial de mergulhar o que resta da sociedade no caos e o leva a buscar Rick Deckard.',
    trending: false,
    topRated: false,
    posterGradient: 'from-cyan-950 via-slate-900 to-orange-950',
    accentColor: '#06B6D4',
    whereToWatch: ['Netflix', 'Prime Video (Aluguel)', 'Apple TV (Aluguel)'],
    ratings: { imdb: '8.0', rottenTomatoes: '88%', tmdb: '7.6', metacritic: '81' }
  }
];

// ============================================================================
// CHAMADA À GEMINI API COM BACKOFF E FALLBACK SEGURO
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

// ============================================================================
// CACHE E BUSCA DE PÔSTERES REAIS (iTunes Search API)
// ============================================================================
const posterMemoryCache = new Map();
const POSTER_CACHE_KEY = 'cf_poster_cache_v1';

function getPosterCache() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(POSTER_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePosterCache(cacheKey, url) {
  posterMemoryCache.set(cacheKey, url);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const cache = getPosterCache();
    cache[cacheKey] = url;
    window.localStorage.setItem(POSTER_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignora erro de quota
  }
}

async function fetchMoviePoster(movie) {
  if (!movie) return null;
  if (movie.posterUrl) return movie.posterUrl;

  const baseTitle = movie.originalTitle || movie.original_title || movie.title || '';
  const cacheKey = `${baseTitle.toLowerCase().trim()}_${movie.year || ''}`;
  if (posterMemoryCache.has(cacheKey)) return posterMemoryCache.get(cacheKey);

  const localCache = getPosterCache();
  if (localCache[cacheKey] !== undefined) {
    posterMemoryCache.set(cacheKey, localCache[cacheKey]);
    return localCache[cacheKey] || null;
  }

  const queries = [
    baseTitle ? `${baseTitle} ${movie.year || ''}`.trim() : null,
    `${movie.title || ''} ${movie.year || ''}`.trim(),
    movie.title || null
  ].filter(Boolean);

  for (const term of queries) {
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=movie&entity=movie&limit=8&country=br`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const results = data?.results || [];
      if (results.length === 0) continue;

      const targetYear = Number(movie.year);
      const best = results.find(r => {
        const rYear = r?.releaseDate ? new Date(r.releaseDate).getFullYear() : null;
        return targetYear && rYear === targetYear;
      }) || results[0];

      if (best?.artworkUrl100) {
        const hiRes = best.artworkUrl100.replace('100x100bb', '600x900bb').replace('100x100', '600x900');
        savePosterCache(cacheKey, hiRes);
        return hiRes;
      }
    } catch {
      // Tenta próxima query
    }
  }

  savePosterCache(cacheKey, '');
  return null;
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
// BUSCA FLEXÍVEL (normaliza acentos/maiúsculas + tolerância a erros de digitação)
// ============================================================================
function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a, b) {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matrix = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function getFuzzyMatchScore(movie, rawQuery) {
  const q = normalizeText(rawQuery);
  if (!q) return 0;

  const titleFields = [movie?.title, movie?.originalTitle].filter(Boolean).map(normalizeText);
  const secondaryFields = [movie?.director, ...(movie?.genres || [])].filter(Boolean).map(normalizeText);

  let bestScore = 0;

  for (const field of titleFields) {
    if (!field) continue;
    if (field === q) return 100;
    if (field.includes(q)) bestScore = Math.max(bestScore, 90);

    const distFull = levenshteinDistance(q, field);
    const maxLen = Math.max(q.length, field.length);
    const simFull = maxLen > 0 ? 1 - distFull / maxLen : 0;
    if (simFull >= 0.72) bestScore = Math.max(bestScore, Math.round(simFull * 88));

    const qWords = q.split(' ').filter(w => w.length >= 2);
    const fWords = field.split(' ').filter(Boolean);
    if (qWords.length > 0) {
      let matchedWords = 0;
      for (const qw of qWords) {
        const wordOk = fWords.some(fw => {
          if (fw === qw) return true;
          if (qw.length >= 4 && (fw.includes(qw) || qw.includes(fw))) return true;
          const allowedDist = qw.length <= 4 ? 1 : qw.length <= 8 ? 2 : 2;
          return Math.abs(fw.length - qw.length) <= 2 && levenshteinDistance(qw, fw) <= allowedDist;
        });
        if (wordOk) matchedWords++;
      }
      if (matchedWords === qWords.length) {
        bestScore = Math.max(bestScore, 80);
      } else if (qWords.length >= 3 && matchedWords >= qWords.length - 1) {
        bestScore = Math.max(bestScore, 68);
      }
    }
  }

  if (bestScore < 65) {
    for (const field of secondaryFields) {
      if (!field) continue;
      if (field === q || (q.length >= 5 && field.includes(q))) {
        bestScore = Math.max(bestScore, 65);
      }
    }
  }

  return bestScore >= 65 ? bestScore : 0;
}

// ============================================================================
// REACT ERROR BOUNDARY
// ============================================================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Erro inesperado de renderização.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060812] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#13192B] border border-[#222A42] rounded-2xl p-8 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold">Ops! Algo deu errado.</h1>
            <p className="text-sm text-slate-400">
              O CineFinder encontrou um problema ao carregar a tela. Clique abaixo para recarregar com segurança.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-semibold"
            >
              Recarregar CineFinder
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// COMPONENTE DE PÔSTER CINEMATOGRÁFICO
// ============================================================================
function MoviePoster({ movie, className = 'aspect-[2/3]', showOverlay = true }) {
  const [posterUrl, setPosterUrl] = useState(movie?.posterUrl || null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    setImgError(false);
    if (!movie) return;
    if (movie.posterUrl) {
      setPosterUrl(movie.posterUrl);
      return;
    }
    fetchMoviePoster(movie).then(url => {
      if (active && url) setPosterUrl(url);
    }).catch(() => {});
    return () => { active = false; };
  }, [movie?.id, movie?.title, movie?.originalTitle, movie?.original_title, movie?.year, movie?.posterUrl]);

  if (!movie) return null;
  const gradient = movie.posterGradient || 'from-indigo-950 via-slate-900 to-purple-950';
  const showRealImage = Boolean(posterUrl) && !imgError;

  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${gradient} border border-[#222A42] flex flex-col justify-between p-4 select-none ${className}`}>
      {showRealImage && (
        <img
          src={posterUrl}
          alt={`Cartaz de ${movie.title}`}
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
      )}

      {showRealImage ? (
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45 pointer-events-none" />
      ) : (
        <>
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.4),transparent_50%)]" />
          <div className="absolute -bottom-8 -right-8 w-32 h-32 rounded-full blur-2xl opacity-30" style={{ backgroundColor: movie.accentColor || '#3B82F6' }} />
        </>
      )}

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm text-slate-200 border border-white/10">
          {movie.year || '—'}
        </span>
        {movie.ratings?.imdb && movie.ratings.imdb !== 'Não disponível' && (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-black/55 backdrop-blur-sm text-amber-300 border border-amber-500/30">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {movie.ratings.imdb}
          </span>
        )}
      </div>

      {showOverlay && !showRealImage && (
        <div className="relative z-10 mt-auto">
          <p className="text-[10px] uppercase tracking-[0.2em] text-slate-300/80 mb-1 truncate">
            {movie.director || 'Cinema'}
          </p>
          <h4 className="text-lg font-extrabold leading-tight text-white drop-shadow-md line-clamp-2">
            {movie.title}
          </h4>
          {movie.genres && movie.genres.length > 0 && (
            <p className="text-[11px] text-slate-300/75 mt-1.5 truncate">
              {movie.genres.slice(0, 2).join(' • ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// CARD DE FILME
// ============================================================================
function MovieCard({ movie, onSelect, isFavorite, onToggleFavorite, badge, reason, onDislike }) {
  if (!movie) return null;
  return (
    <div className="group bg-[#13192B] border border-[#222A42] rounded-2xl overflow-hidden hover:border-blue-500/50 transition-all duration-300 flex flex-col hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-950/30">
      <div className="relative cursor-pointer" onClick={() => onSelect(movie)}>
        <MoviePoster movie={movie} className="aspect-[2/3] rounded-none border-0 border-b border-[#222A42]" />
        {badge && (
          <div className="absolute top-3 left-3 z-20 px-2.5 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg">
            {badge}
          </div>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(movie); }}
          title={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          className={`absolute bottom-3 right-3 z-20 p-2 rounded-full backdrop-blur-md border transition ${
            isFavorite
              ? 'bg-rose-500/20 border-rose-500 text-rose-400'
              : 'bg-black/50 border-white/20 text-white hover:bg-blue-600/80'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3
            onClick={() => onSelect(movie)}
            className="font-bold text-white group-hover:text-blue-400 transition cursor-pointer line-clamp-1"
          >
            {movie.title}
          </h3>
          <span className="text-xs text-slate-400 shrink-0">{movie.year}</span>
        </div>

        <p className="text-xs text-slate-400 mb-2 line-clamp-1">
          {movie.genres?.join(', ') || 'Gênero não informado'}
        </p>

        <p className="text-xs text-slate-300/85 line-clamp-2 mb-3 flex-1">
          {movie.synopsis}
        </p>

        {reason && (
          <div className="mb-3 p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[11px] text-purple-200 leading-relaxed">
            <Sparkles className="w-3 h-3 inline mr-1 text-purple-400" />
            {reason}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-[#222A42] gap-2">
          <button
            onClick={() => onSelect(movie)}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            Ver detalhes <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {onDislike && (
            <button
              onClick={() => onDislike(movie)}
              title="Não gostei dessa recomendação"
              className="text-[11px] text-slate-400 hover:text-rose-400 flex items-center gap-1 transition"
            >
              <ThumbsDown className="w-3.5 h-3.5" /> Não gostei
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SKELETON LOADING
// ============================================================================
function MovieSkeletonGrid({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-[#13192B] border border-[#222A42] rounded-2xl overflow-hidden animate-pulse">
          <div className="aspect-[2/3] bg-[#0B1021]" />
          <div className="p-4 space-y-2.5">
            <div className="h-4 bg-[#222A42] rounded w-3/4" />
            <div className="h-3 bg-[#222A42] rounded w-1/2" />
            <div className="h-3 bg-[#222A42] rounded w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL: CineFinderApp
// ============================================================================
function CineFinderApp() {
  const [route, setRoute] = useState('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // Catálogo e listas pessoais
  const [moviesCatalog, setMoviesCatalog] = useLocalStorage('cf_movies_catalog', INITIAL_MOVIES);
  const [favorites, setFavorites] = useLocalStorage('cf_favorites', []);
  const [watchlist, setWatchlist] = useLocalStorage('cf_watchlist', []);
  const [watched, setWatched] = useLocalStorage('cf_watched', []);
  const [userRatings, setUserRatings] = useLocalStorage('cf_user_ratings', {});
  const [dislikedIds, setDislikedIds] = useLocalStorage('cf_disliked', []);
  const [searchHistory, setSearchHistory] = useLocalStorage('cf_search_history', []);
  const [imageHistory, setImageHistory] = useLocalStorage('cf_image_history', []);

  // Autenticação (Firebase na nuvem)
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState(null);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [authError, setAuthError] = useState('');

  // Escuta login real no Firebase
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário',
          email: fbUser.email,
          createdAt: new Date(fbUser.metadata?.creationTime || Date.now()).toLocaleDateString('pt-BR')
        });
      } else {
        setUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincroniza listas do usuário logado com o Firestore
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

  // Limite de uso gratuito para visitantes
  const [guestImageUses, setGuestImageUses] = useLocalStorage('cf_guest_image_uses', 0);
  const [showGateModal, setShowGateModal] = useState(false);

  // Busca
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [aiSearchError, setAiSearchError] = useState('');
  const [searchResults, setSearchResults] = useState(INITIAL_MOVIES);

  // Identificação por Imagem
  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [imageMime, setImageMime] = useState('image/jpeg');
  const [isDragging, setIsDragging] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [identifyError, setIdentifyError] = useState('');
  const [identifyResults, setIdentifyResults] = useState(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Modal de câmera
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const stopCameraStream = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  }, [cameraStream]);

  const openWebcamModal = async () => {
    setCameraError('');
    setCameraModalOpen(true);
    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Câmera não suportada neste navegador.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      setCameraStream(stream);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 100);
    } catch {
      setCameraError('Não foi possível acessar a câmera. Você pode usar o botão de selecionar imagem ou a câmera nativa do celular.');
    }
  };

  const closeWebcamModal = () => {
    stopCameraStream();
    setCameraModalOpen(false);
  };

  const captureWebcamPhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setImageMime('image/jpeg');
    setImagePreview(dataUrl);
    setImageBase64(dataUrl.split(',')[1]);
    setIdentifyResults(null);
    setIdentifyError('');
    closeWebcamModal();
    showToast('Foto capturada! Clique em "Identificar filme".');
  };

  // Descoberta com IA
  const [discoverPrompt, setDiscoverPrompt] = useState('');
  const [discovering, setDiscovering] = useState(false);
  const [discoverError, setDiscoverError] = useState('');
  const [discoverResults, setDiscoverResults] = useState([]);
  const [discoverSort, setDiscoverSort] = useState('relevance');
  const [discoverGenreFilter, setDiscoverGenreFilter] = useState('Todos');

  // Comparação
  const [compareA, setCompareA] = useState('interstellar');
  const [compareB, setCompareB] = useState('inception');

  const safeCatalog = useMemo(() => (Array.isArray(moviesCatalog) && moviesCatalog.length > 0 ? moviesCatalog : INITIAL_MOVIES), [moviesCatalog]);

  const ensureInCatalog = useCallback((movie) => {
    if (!movie?.id || !movie?.title) return;
    setMoviesCatalog(prev => {
      const list = Array.isArray(prev) ? prev : INITIAL_MOVIES;
      if (list.some(m => m.id === movie.id || m.title?.toLowerCase() === movie.title?.toLowerCase())) {
        return list;
      }
      return [movie, ...list];
    });
  }, [setMoviesCatalog]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const searchSuggestions = useMemo(() => {
    if (!debouncedQuery) return [];
    return safeCatalog
      .map(m => ({ movie: m, score: getFuzzyMatchScore(m, debouncedQuery) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(item => item.movie);
  }, [debouncedQuery, safeCatalog]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(safeCatalog);
      return;
    }
    const filtered = safeCatalog
      .map(m => ({ movie: m, score: getFuzzyMatchScore(m, debouncedQuery) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(item => item.movie);
    setSearchResults(filtered);
  }, [debouncedQuery, safeCatalog]);

  const openMovieDetails = (movie) => {
    if (!movie) return;
    ensureInCatalog(movie);
    setSelectedMovie(movie);
    setRoute('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFavorite = (movie) => {
    if (!movie) return;
    ensureInCatalog(movie);
    setFavorites(prev => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.includes(movie.id);
      const next = exists ? list.filter(id => id !== movie.id) : [movie.id, ...list];
      syncListsToCloud(next, watchlist, watched);
      showToast(exists ? `"${movie.title}" removido dos favoritos.` : `"${movie.title}" adicionado aos favoritos!`, exists ? 'info' : 'success');
      return next;
    });
  };

  const toggleWatchlist = (movie) => {
    if (!movie) return;
    ensureInCatalog(movie);
    setWatchlist(prev => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.includes(movie.id);
      const next = exists ? list.filter(id => id !== movie.id) : [movie.id, ...list];
      syncListsToCloud(favorites, next, watched);
      showToast(exists ? `"${movie.title}" removido de Quero Assistir.` : `"${movie.title}" salvo em Quero Assistir!`);
      return next;
    });
  };

  const toggleWatched = (movie) => {
    if (!movie) return;
    ensureInCatalog(movie);
    setWatched(prev => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.includes(movie.id);
      const next = exists ? list.filter(id => id !== movie.id) : [movie.id, ...list];
      syncListsToCloud(favorites, watchlist, next);
      showToast(exists ? `"${movie.title}" removido de Já Assisti.` : `"${movie.title}" marcado como assistido!`);
      return next;
    });
  };

  const userPreferenceGenres = useMemo(() => {
    const counts = {};
    const likedIds = [...favorites, ...watched, ...Object.keys(userRatings).filter(id => userRatings[id] >= 7)];
    likedIds.forEach(id => {
      const movie = safeCatalog.find(m => m.id === id);
      movie?.genres?.forEach(g => {
        counts[g] = (counts[g] || 0) + 2;
      });
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([g]) => g);
  }, [favorites, watched, userRatings, safeCatalog]);

  const personalizedMovies = useMemo(() => {
    const candidates = safeCatalog.filter(m => !dislikedIds.includes(m.id));
    if (userPreferenceGenres.length === 0) return candidates.slice(0, 4);
    return [...candidates]
      .sort((a, b) => {
        const scoreA = (a.genres || []).filter(g => userPreferenceGenres.includes(g)).length;
        const scoreB = (b.genres || []).filter(g => userPreferenceGenres.includes(g)).length;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.year || 0) - (a.year || 0);
      })
      .slice(0, 4);
  }, [safeCatalog, userPreferenceGenres, dislikedIds]);

  const trendingMovies = useMemo(() => {
    return [...safeCatalog].sort((a, b) => (b.year || 0) - (a.year || 0)).slice(0, 4);
  }, [safeCatalog]);

  const topRatedMovies = useMemo(() => {
    const getScore = (m) => {
      const imdb = parseFloat(m?.ratings?.imdb);
      if (!isNaN(imdb)) return imdb;
      const tmdb = parseFloat(m?.ratings?.tmdb);
      if (!isNaN(tmdb)) return tmdb;
      return -1;
    };
    return [...safeCatalog].filter(m => getScore(m) > 0).sort((a, b) => getScore(b) - getScore(a)).slice(0, 4);
  }, [safeCatalog]);

  const handleSurpriseMe = () => {
    const pool = safeCatalog.filter(m => !watched.includes(m.id) && !dislikedIds.includes(m.id));
    const finalPool = pool.length > 0 ? pool : safeCatalog;
    const random = finalPool[Math.floor(Math.random() * finalPool.length)];
    if (random) {
      showToast(`Surpresa cinematográfica selecionada: ${random.title}!`);
      openMovieDetails(random);
    }
  };

  const executeSearch = async (queryText = searchQuery, forceAI = false) => {
    const q = (queryText || '').trim();
    if (!q) return;
    setSearchQuery(q);
    setRoute('search');
    setAiSearchError('');

    setSearchHistory(prev => [
      { id: Date.now().toString(), type: 'text', query: q, date: new Date().toISOString() },
      ...(Array.isArray(prev) ? prev.slice(0, 29) : [])
    ]);

    const localMatches = safeCatalog
      .map(m => ({ movie: m, score: getFuzzyMatchScore(m, q) }))
      .filter(item => item.score >= 65)
      .sort((a, b) => b.score - a.score)
      .map(item => item.movie);

    if (!forceAI && localMatches.length > 0) {
      setSearchResults(localMatches);
      return;
    }

    setSearchLoading(true);
    try {
      const prompt = `Você é um banco de dados cinematográfico atualizado. O ANO ATUAL É 2026.
O usuário pesquisou pelo filme: "${q}".
Retorne um array JSON com até 4 filmes REAIS correspondentes, com onde assistir no Brasil.
Formato obrigatório (JSON puro):
[
  {
    "id": "slug-unico",
    "title": "Título em português",
    "originalTitle": "Título original",
    "year": 2010,
    "runtime": 120,
    "ratingAge": "14",
    "genres": ["Gênero 1", "Gênero 2"],
    "director": "Nome do Diretor",
    "writers": ["Roteirista"],
    "cast": ["Ator 1", "Ator 2", "Ator 3"],
    "country": "País",
    "language": "Idioma",
    "synopsis": "Sinopse completa em português.",
    "whereToWatch": ["Streaming 1", "Streaming 2"],
    "ratings": {
      "imdb": "7.8 ou Não disponível",
      "rottenTomatoes": "85% ou Não disponível",
      "tmdb": "7.6 ou Não disponível",
      "metacritic": "72 ou Não disponível"
    }
  }
]`;
      const raw = await callGeminiAPI({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      });
      const parsed = safeParseJSON(raw);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const enriched = list.map((m, idx) => ({
        ...m,
        id: m.id || `ai-${Date.now()}-${idx}`,
        posterGradient: 'from-blue-950 via-slate-900 to-purple-950',
        accentColor: '#3B82F6'
      }));
      const withPosters = await Promise.all(
        enriched.map(async (m) => ({ ...m, posterUrl: await fetchMoviePoster(m) }))
      );
      withPosters.forEach(ensureInCatalog);
      setSearchResults(withPosters);
    } catch {
      setAiSearchError('Não foi possível consultar a base estendida no momento.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleFileSelected = (file) => {
    setIdentifyError('');
    setIdentifyResults(null);
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setIdentifyError('Formato inválido. Envie apenas imagens JPG, JPEG, PNG ou WEBP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setIdentifyError('A imagem excede o limite de 8 MB.');
      return;
    }
    setImageMime(file.type);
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
      setIdentifyError('Selecione uma imagem ou tire uma foto primeiro.');
      return;
    }
    if (!user && guestImageUses >= 1) {
      setShowGateModal(true);
      return;
    }
    setIdentifying(true);
    setIdentifyError('');
    setIdentifyResults(null);
    setRoute('identify');

    try {
      const prompt = `Você é um especialista mundial em reconhecimento visual de cinema e séries. O ANO ATUAL É 2026.
Analise esta imagem e retorne até 3 correspondências prováveis em JSON puro:
{
  "analysis": "Explicação objetiva dos elementos visuais observados.",
  "matches": [
    {
      "id": "slug-do-filme",
      "title": "Título em português",
      "original_title": "Título original",
      "year": 2026,
      "runtime": 135,
      "ratingAge": "14",
      "genres": ["Gênero 1", "Gênero 2"],
      "director": "Diretor",
      "writers": ["Roteirista"],
      "cast": ["Ator 1", "Ator 2"],
      "country": "País",
      "language": "Idioma",
      "synopsis": "Sinopse resumida em português.",
      "whereToWatch": ["Streaming 1", "Streaming 2"],
      "confidence": 82,
      "reasoning": "Explicação visual detalhada.",
      "ratings": {
        "imdb": "valor ou Não disponível",
        "rottenTomatoes": "valor% ou Não disponível",
        "tmdb": "valor ou Não disponível",
        "metacritic": "valor ou Não disponível"
      }
    }
  ]
}`;
      const raw = await callGeminiAPI({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              { inlineData: { mimeType: imageMime, data: imageBase64 } }
            ]
          }
        ],
        generationConfig: { responseMimeType: 'application/json' }
      });
      const parsed = safeParseJSON(raw);
      const rawMatches = (parsed?.matches || []).map((m, idx) => ({
        ...m,
        originalTitle: m.originalTitle || m.original_title || m.title,
        matchReason: m.reasoning || m.matchReason || '',
        id: m.id || `img-${Date.now()}-${idx}`,
        posterGradient: 'from-purple-950 via-indigo-950 to-slate-950',
        accentColor: '#8B5CF6'
      }));
      const matches = await Promise.all(
        rawMatches.map(async (m) => ({ ...m, posterUrl: await fetchMoviePoster(m) }))
      );
      matches.forEach(ensureInCatalog);
      setIdentifyResults({ analysis: parsed?.analysis || '', matches });

      setImageHistory(prev => [
        {
          id: Date.now().toString(),
          topMatch: matches[0]?.title || 'Sem correspondência clara',
          confidence: matches[0]?.confidence ?? null,
          date: new Date().toISOString()
        },
        ...(Array.isArray(prev) ? prev.slice(0, 19) : [])
      ]);
      if (!user) setGuestImageUses(prev => prev + 1);
      showToast('Análise visual concluída!');
    } catch {
      setIdentifyError('Não foi possível analisar a imagem no momento. Verifique a chave da IA na Vercel ou tente novamente.');
    } finally {
      setIdentifying(false);
    }
  };

  const handleDiscoverMovies = async (promptOverride) => {
    const query = (promptOverride !== undefined ? promptOverride : discoverPrompt).trim();
    if (!query) {
      showToast('Descreva o tipo de filme que você deseja assistir.', 'info');
      return;
    }
    setDiscoverPrompt(query);
    setRoute('discover');
    setDiscovering(true);
    setDiscoverError('');
    setDiscoverGenreFilter('Todos');

    try {
      const prompt = `Você é o motor de recomendações cinematográficas do CineFinder. O ANO ATUAL É 2026.
Pedido do usuário: "${query}"
Retorne uma seleção de 8 filmes REAIS em JSON puro:
[
  {
    "id": "slug-do-filme",
    "title": "Título em português",
    "originalTitle": "Título original",
    "year": 2019,
    "runtime": 125,
    "ratingAge": "14",
    "genres": ["Ação", "Suspense"],
    "director": "Diretor",
    "writers": ["Roteirista"],
    "cast": ["Ator 1", "Ator 2"],
    "country": "País",
    "language": "Idioma",
    "synopsis": "Sinopse resumida.",
    "whereToWatch": ["Streaming 1", "Streaming 2"],
    "reason": "Recomendamos este filme porque...",
    "ratings": {
      "imdb": "8.1 ou Não disponível",
      "rottenTomatoes": "92% ou Não disponível",
      "tmdb": "7.9 ou Não disponível",
      "metacritic": "80 ou Não disponível"
    }
  }
]`;
      const raw = await callGeminiAPI({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' }
      });
      const parsed = safeParseJSON(raw);
      const list = (Array.isArray(parsed) ? parsed : []).map((m, i) => ({
        ...m,
        id: m.id || `disc-${Date.now()}-${i}`,
        posterGradient: i % 2 === 0
          ? 'from-blue-950 via-indigo-950 to-slate-950'
          : 'from-purple-950 via-slate-900 to-blue-950',
        accentColor: i % 2 === 0 ? '#3B82F6' : '#8B5CF6'
      }));
      list.forEach(ensureInCatalog);
      setDiscoverResults(list);
      showToast(`${list.length} recomendações encontradas!`);
    } catch {
      setDiscoverError('Ocorreu um erro ao gerar recomendações. Tente novamente.');
    } finally {
      setDiscovering(false);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!auth) {
      setAuthError('Configure as variáveis VITE_FIREBASE_* na Vercel para ativar o login na nuvem.');
      return;
    }
    const normalizedEmail = authForm.email.trim().toLowerCase();
    try {
      if (authModal === 'forgot') {
        await sendPasswordResetEmail(auth, normalizedEmail);
        showToast('E-mail de recuperação enviado!');
        setAuthModal(null);
        return;
      }
      if (authModal === 'login') {
        await signInWithEmailAndPassword(auth, normalizedEmail, authForm.password);
        showToast('Login realizado com sucesso!');
      } else if (authModal === 'register') {
        if (!authForm.name.trim()) {
          setAuthError('Informe seu nome completo.');
          return;
        }
        if (authForm.password.length < 6) {
          setAuthError('A senha deve ter pelo menos 6 caracteres.');
          return;
        }
        if (authForm.password !== authForm.confirmPassword) {
          setAuthError('As senhas não coincidem.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, authForm.password);
        await updateProfile(cred.user, { displayName: authForm.name.trim() });
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'profiles', cred.user.uid), {
          id: cred.user.uid,
          name: authForm.name.trim(),
          email: normalizedEmail,
          isPublic: true,
          createdAt: new Date().toISOString()
        }, { merge: true });
        showToast('Conta criada com sucesso na nuvem!');
      }
      setAuthModal(null);
      setAuthForm({ name: '', email: '', password: '', confirmPassword: '' });
    } catch (err) {
      setAuthError(err?.message || 'Erro ao autenticar.');
    }
  };

  const handleLogout = async () => {
    if (auth) await signOut(auth);
    setUser(null);
    setRoute('home');
    showToast('Você saiu da sua conta.');
  };

  const navItems = [
    { id: 'home', label: 'Início', icon: Film },
    { id: 'search', label: 'Buscar', icon: Search },
    { id: 'identify', label: 'Identificar', icon: Camera },
    { id: 'discover', label: 'Descobrir', icon: Sparkles },
    { id: 'mylist', label: 'Minha Lista', icon: Bookmark },
    { id: 'compare', label: 'Comparar', icon: Scale }
  ];

  return (
    <div className="min-h-screen bg-[#060812] text-slate-100 font-sans selection:bg-blue-500/30 selection:text-white flex flex-col">
      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#13192B] border border-[#222A42] shadow-2xl text-sm font-medium">
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400" />
          ) : toast.type === 'info' ? (
            <Info className="w-4 h-4 text-blue-400" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}
          <span className="text-white">{toast.message}</span>
        </div>
      )}

      {/* CABEÇALHO SUPERIOR */}
      <header className="sticky top-0 z-40 bg-[#060812]/90 backdrop-blur-xl border-b border-[#222A42]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => { setRoute('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-2.5 group shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-900/40 group-hover:scale-105 transition">
              <Clapperboard className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <span className="text-lg font-extrabold tracking-tight text-white block leading-none">
                Cine<span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">Finder</span>
              </span>
              <span className="text-[9px] text-slate-400 tracking-wider hidden sm:block">
                Um frame. Um filme. Uma descoberta.
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => { setRoute(item.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-gradient-to-r from-blue-600/20 to-purple-600/20 text-white border border-blue-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-[#13192B]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRoute('profile')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl border bg-[#13192B] border-[#222A42] text-slate-200 hover:border-blue-500/40"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white">
                    {user.name?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-sm font-medium hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={() => setAuthModal('login')}
                  className="px-3.5 py-1.5 rounded-lg text-sm font-medium text-slate-200 hover:text-white hover:bg-[#13192B] transition"
                >
                  Entrar
                </button>
                <button
                  onClick={() => setAuthModal('register')}
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 shadow-lg shadow-blue-900/30 transition"
                >
                  Criar conta
                </button>
              </div>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg bg-[#13192B] border border-[#222A42] text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileSelected(e.target.files?.[0])}
      />

      {/* CONTEÚDO PRINCIPAL */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {route === 'home' && (
          <div className="space-y-16">
            <section className="relative text-center pt-6 pb-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-300 text-xs font-semibold mb-5">
                <Sparkles className="w-3.5 h-3.5" />
                Um frame. Um filme. Uma descoberta.
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-tight">
                Qual filme você está{' '}
                <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  procurando?
                </span>
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-400 max-w-2xl mx-auto">
                Descubra filmes através de imagens, pesquisas ou simplesmente descrevendo aquilo que deseja assistir.
              </p>
            </section>

            {/* TRÊS CARDS PRINCIPAIS */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* CARD 1 */}
              <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 flex flex-col hover:border-purple-500/40 transition shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4">
                  <Camera className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1.5">Encontrar filme por imagem</h2>
                <p className="text-sm text-slate-400 mb-5">
                  Envie uma imagem ou captura de tela e descubra de qual filme ela faz parte.
                </p>

                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFileSelected(e.dataTransfer.files?.[0]); }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex-1 min-h-[160px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-4 text-center cursor-pointer transition mb-4 ${
                    isDragging ? 'border-purple-400 bg-purple-500/10' : 'border-[#2E3858] hover:border-purple-500/60 bg-[#0B1021]'
                  }`}
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Prévia" className="max-h-36 rounded-lg object-contain" />
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-slate-400 mb-2" />
                      <p className="text-xs font-medium text-slate-300">Arraste uma cena aqui ou clique</p>
                      <p className="text-[11px] text-slate-500 mt-1">JPG, JPEG, PNG ou WEBP</p>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                </div>

                <div className="flex gap-2 mb-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#0B1021] border border-[#2E3858] hover:border-purple-500/50 text-slate-200 text-xs font-medium transition flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" /> Selecionar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '')) {
                        cameraInputRef.current?.click();
                      } else {
                        openWebcamModal();
                      }
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#0B1021] border border-[#2E3858] hover:border-blue-500/50 text-blue-300 text-xs font-medium transition flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" /> Câmera
                  </button>
                </div>

                <button
                  onClick={() => imageBase64 ? handleIdentifyImage() : setRoute('identify')}
                  disabled={identifying}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {identifying ? <><RefreshCw className="w-4 h-4 animate-spin" /> Identificando...</> : <><Sparkles className="w-4 h-4" /> Identificar filme</>}
                </button>
              </div>

              {/* CARD 2 */}
              <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 flex flex-col hover:border-blue-500/40 transition shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-4">
                  <Search className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1.5">Pesquisar um filme</h2>
                <p className="text-sm text-slate-400 mb-5">
                  Digite o nome de um filme e descubra suas informações, avaliações e curiosidades.
                </p>

                <div className="relative mb-3">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && executeSearch()}
                    placeholder="Ex: Interestelar, Parasita..."
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#0B1021] border border-[#2E3858] focus:border-blue-500 focus:outline-none text-sm text-white placeholder-slate-500"
                  />
                </div>

                <div className="flex-1 space-y-1.5 mb-4">
                  {searchSuggestions.length > 0 ? (
                    searchSuggestions.map(s => (
                      <button
                        key={s.id}
                        onClick={() => openMovieDetails(s)}
                        className="w-full px-3 py-2 rounded-lg bg-[#0B1021] hover:bg-blue-600/15 border border-[#222A42] flex items-center justify-between text-left transition"
                      >
                        <span className="text-xs font-medium text-white truncate">{s.title}</span>
                        <span className="text-[11px] text-slate-400">{s.year}</span>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 rounded-xl bg-[#0B1021] border border-[#222A42] text-xs text-slate-400">
                      Sugestões populares:
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {['Interestelar', 'Carros', 'Ford vs Ferrari', 'Duna: Parte Dois'].map(t => (
                          <button
                            key={t}
                            onClick={() => executeSearch(t)}
                            className="px-2.5 py-1 rounded-md bg-[#13192B] hover:bg-blue-600/20 text-slate-300 text-[11px] transition"
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => executeSearch()}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition flex items-center justify-center gap-2"
                >
                  <Search className="w-4 h-4" /> Pesquisar filme
                </button>
              </div>

              {/* CARD 3 */}
              <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 flex flex-col hover:border-indigo-500/40 transition shadow-xl">
                <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1.5">O que você quer assistir?</h2>
                <p className="text-sm text-slate-400 mb-5">
                  Descreva o filme que está procurando e receba recomendações inteligentes.
                </p>

                <textarea
                  value={discoverPrompt}
                  onChange={(e) => setDiscoverPrompt(e.target.value)}
                  placeholder="Ex: Quero um suspense psicológico com final surpreendente..."
                  rows={4}
                  className="w-full p-3 rounded-xl bg-[#0B1021] border border-[#2E3858] focus:border-indigo-500 focus:outline-none text-sm text-white placeholder-slate-500 resize-none mb-3"
                />

                <div className="flex flex-wrap gap-1.5 mb-4 flex-1 content-start">
                  {EXAMPLE_PROMPTS.slice(0, 3).map(ex => (
                    <button
                      key={ex}
                      onClick={() => handleDiscoverMovies(ex)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-[#0B1021] border border-[#222A42] hover:border-indigo-500/50 text-slate-300 transition line-clamp-1"
                    >
                      "{ex}"
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => handleDiscoverMovies()}
                  disabled={discovering}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {discovering ? <><RefreshCw className="w-4 h-4 animate-spin" /> Pensando...</> : <><Sparkles className="w-4 h-4" /> Encontrar filmes</>}
                </button>
              </div>
            </section>

            {/* SURPREENDA-ME */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-950 via-[#13192B] to-purple-950 border border-[#222A42] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Shuffle className="w-5 h-5 text-blue-400" />
                  Surpresa Cinematográfica
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  Não sabe o que ver hoje? Deixe o CineFinder escolher um filme de acordo com suas preferências.
                </p>
              </div>
              <button
                onClick={handleSurpriseMe}
                className="px-6 py-3 rounded-xl bg-white text-[#060812] hover:bg-blue-50 font-bold text-sm transition shrink-0 shadow-lg"
              >
                Surpreenda-me
              </button>
            </section>

            {/* FILMES EM ALTA */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Play className="w-5 h-5 text-blue-400" /> Filmes em Alta
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">Lançamentos mais recentes em destaque (2025–2026)</p>
                </div>
                <button onClick={() => setRoute('search')} className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1">
                  Ver todos <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {trendingMovies.map(movie => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={openMovieDetails}
                    isFavorite={favorites.includes(movie.id)}
                    onToggleFavorite={toggleFavorite}
                    badge="Lançamento"
                  />
                ))}
              </div>
            </section>

            {/* DESCOBERTAS PARA VOCÊ */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <Compass className="w-5 h-5 text-purple-400" /> Descobertas para Você
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {personalizedMovies.map(movie => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={openMovieDetails}
                    isFavorite={favorites.includes(movie.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            </section>

            {/* MAIS BEM AVALIADOS */}
            <section>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" /> Mais Bem Avaliados
                </h2>
                <p className="text-xs text-slate-400 mt-1">Maiores notas oficiais registradas no catálogo (IMDb / TMDb)</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {topRatedMovies.map(movie => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={openMovieDetails}
                    isFavorite={favorites.includes(movie.id)}
                    onToggleFavorite={toggleFavorite}
                    badge={movie.ratings?.imdb && movie.ratings.imdb !== 'Não disponível' ? `IMDb ${movie.ratings.imdb}` : undefined}
                  />
                ))}
              </div>
            </section>
          </div>
        )}

        {route === 'identify' && (
          <div className="max-w-4xl mx-auto space-y-8">
            <div className="text-center">
              <h1 className="text-3xl font-extrabold text-white mb-2">Identificar Filme por Imagem</h1>
              <p className="text-slate-400">
                Envie um frame, captura de tela ou tire uma foto da TV com a câmera do celular ou computador.
              </p>
            </div>

            <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 sm:p-8">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#2E3858] hover:border-purple-500/60 bg-[#0B1021] rounded-2xl p-8 text-center cursor-pointer transition"
              >
                {imagePreview ? (
                  <img src={imagePreview} alt="Cena enviada" className="max-h-72 mx-auto rounded-xl shadow-2xl border border-[#222A42]" />
                ) : (
                  <div className="py-8">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 mb-4">
                      <ImageIcon className="w-8 h-8" />
                    </div>
                    <p className="text-base font-semibold text-white">Clique para selecionar uma imagem</p>
                  </div>
                )}
              </div>

              {identifyError && (
                <div className="mt-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
                  {identifyError}
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3 justify-center">
                <button
                  onClick={handleIdentifyImage}
                  disabled={!imageBase64 || identifying}
                  className="px-8 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-semibold transition flex items-center gap-2 disabled:opacity-50"
                >
                  {identifying ? <><RefreshCw className="w-4 h-4 animate-spin" /> Analisando frame...</> : <><Sparkles className="w-4 h-4" /> Identificar filme</>}
                </button>
              </div>
            </div>

            {identifying && <MovieSkeletonGrid count={3} />}

            {identifyResults && (
              <div className="space-y-6">
                {identifyResults.analysis && (
                  <div className="p-5 rounded-2xl bg-blue-500/10 border border-blue-500/25 text-sm text-blue-100">
                    <strong className="block text-blue-300 mb-1">Análise visual da cena:</strong>
                    {identifyResults.analysis}
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {identifyResults.matches.map(match => (
                    <MovieCard
                      key={match.id}
                      movie={match}
                      onSelect={openMovieDetails}
                      isFavorite={favorites.includes(match.id)}
                      onToggleFavorite={toggleFavorite}
                      badge={match.confidence ? `${match.confidence}% confiança` : 'Possível match'}
                      reason={match.matchReason}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {route === 'search' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && executeSearch(searchQuery, true)}
                  placeholder="Pesquise pelo nome do filme, diretor ou gênero..."
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#13192B] border border-[#222A42] focus:border-blue-500 focus:outline-none text-white placeholder-slate-500"
                />
              </div>
              <button
                onClick={() => executeSearch(searchQuery, true)}
                disabled={searchLoading}
                className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold transition flex items-center justify-center gap-2 shrink-0"
              >
                {searchLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Buscar com IA
              </button>
            </div>
            {searchLoading ? (
              <MovieSkeletonGrid count={4} />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {searchResults.map(movie => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={openMovieDetails}
                    isFavorite={favorites.includes(movie.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {route === 'discover' && (
          <div className="space-y-8">
            <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-4">
              <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-indigo-400" /> Descobrir filmes com IA
              </h1>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  value={discoverPrompt}
                  onChange={(e) => setDiscoverPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleDiscoverMovies()}
                  placeholder="Ex: Quero um suspense psicológico com final surpreendente..."
                  className="flex-1 px-4 py-3 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                />
                <button
                  onClick={() => handleDiscoverMovies()}
                  disabled={discovering}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-sm font-semibold"
                >
                  {discovering ? 'Buscando...' : 'Recomendar'}
                </button>
              </div>
            </div>
            {discoverError && <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">{discoverError}</div>}
            {discovering ? <MovieSkeletonGrid count={4} /> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {discoverResults.map(movie => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    onSelect={openMovieDetails}
                    isFavorite={favorites.includes(movie.id)}
                    onToggleFavorite={toggleFavorite}
                    reason={movie.reason}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {route === 'details' && selectedMovie && (
          <div className="space-y-8">
            <button onClick={() => setRoute('home')} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition">
              <ArrowLeft className="w-4 h-4" /> Voltar
            </button>

            <div className="bg-[#13192B] border border-[#222A42] rounded-3xl overflow-hidden shadow-2xl">
              <div className={`relative p-6 sm:p-10 bg-gradient-to-br ${selectedMovie.posterGradient || 'from-blue-950 via-slate-900 to-purple-950'}`}>
                <div className="absolute inset-0 bg-[#060812]/65 backdrop-blur-sm" />
                <div className="relative z-10 flex flex-col md:flex-row gap-8">
                  <div className="w-full max-w-[260px] mx-auto md:mx-0 shrink-0">
                    <MoviePoster movie={selectedMovie} className="aspect-[2/3] shadow-2xl" />
                  </div>
                  <div className="flex-1 space-y-5">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-white">{selectedMovie.title}</h1>
                    <p className="text-slate-200 leading-relaxed text-sm sm:text-base">{selectedMovie.synopsis}</p>
                    <div className="flex flex-wrap gap-3 pt-3">
                      <a
                        href={getTrailerUrl(selectedMovie)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white"
                      >
                        <Play className="w-4 h-4 fill-white" /> Ver Trailer
                      </a>
                      <button
                        onClick={() => toggleFavorite(selectedMovie)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 border bg-[#0B1021] border-[#222A42] text-white"
                      >
                        <Heart className={`w-4 h-4 ${favorites.includes(selectedMovie.id) ? 'fill-rose-400 text-rose-400' : ''}`} />
                        {favorites.includes(selectedMovie.id) ? 'Favoritado' : 'Favoritar'}
                      </button>
                      <button
                        onClick={() => toggleWatchlist(selectedMovie)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 border bg-[#0B1021] border-[#222A42] text-white"
                      >
                        <Bookmark className="w-4 h-4" /> Quero assistir
                      </button>
                      <button
                        onClick={() => toggleWatched(selectedMovie)}
                        className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 border bg-[#0B1021] border-[#222A42] text-white"
                      >
                        <Eye className="w-4 h-4" /> Já assisti
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {route === 'mylist' && (
          <div className="space-y-10">
            <h1 className="text-3xl font-extrabold text-white">Minha Lista</h1>
            {[
              { title: 'Meus Favoritos', ids: favorites, icon: Heart, color: 'text-rose-400' },
              { title: 'Quero Assistir', ids: watchlist, icon: Bookmark, color: 'text-blue-400' },
              { title: 'Já Assisti', ids: watched, icon: Eye, color: 'text-emerald-400' }
            ].map(section => {
              const Icon = section.icon;
              const listMovies = (Array.isArray(section.ids) ? section.ids : []).map(id => safeCatalog.find(m => m.id === id)).filter(Boolean);
              return (
                <section key={section.title} className="space-y-4">
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Icon className={`w-5 h-5 ${section.color}`} /> {section.title} ({listMovies.length})
                  </h2>
                  {listMovies.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[#13192B] border border-[#222A42] text-sm text-slate-400">
                      Nenhum filme nesta lista ainda.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                      {listMovies.map(movie => (
                        <MovieCard
                          key={movie.id}
                          movie={movie}
                          onSelect={openMovieDetails}
                          isFavorite={favorites.includes(movie.id)}
                          onToggleFavorite={toggleFavorite}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {route === 'compare' && (() => {
          const movieA = safeCatalog.find(m => m.id === compareA) || safeCatalog[0];
          const movieB = safeCatalog.find(m => m.id === compareB) || safeCatalog[1] || safeCatalog[0];
          return (
            <div className="space-y-8">
              <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
                <Scale className="w-7 h-7 text-blue-400" /> Comparação de Filmes
              </h1>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { value: compareA, setter: setCompareA, movie: movieA, label: 'Filme A' },
                  { value: compareB, setter: setCompareB, movie: movieB, label: 'Filme B' }
                ].map((slot, idx) => (
                  <div key={idx} className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 space-y-5">
                    <select
                      value={slot.value}
                      onChange={(e) => slot.setter(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                    >
                      {safeCatalog.map(m => (
                        <option key={m.id} value={m.id}>{m.title} ({m.year})</option>
                      ))}
                    </select>
                    <div className="max-w-[200px] mx-auto">
                      <MoviePoster movie={slot.movie} className="aspect-[2/3]" />
                    </div>
                    <p className="text-slate-300 text-xs">{slot.movie?.synopsis}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {route === 'profile' && (
          <div className="bg-[#13192B] border border-[#222A42] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <h1 className="text-2xl font-extrabold text-white">{user ? user.name : 'Visitante CineFinder'}</h1>
              <p className="text-sm text-slate-400">{user ? user.email : 'Entre para sincronizar suas listas na nuvem'}</p>
            </div>
            {user && (
              <button onClick={handleLogout} className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-400 flex items-center gap-1.5">
                <LogOut className="w-4 h-4" /> Sair
              </button>
            )}
          </div>
        )}
      </main>

      {/* MODAL DE AUTENTICAÇÃO */}
      {authModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#13192B] border border-[#222A42] rounded-2xl p-6 shadow-2xl relative">
            <button onClick={() => { setAuthModal(null); setAuthError(''); }} className="absolute top-4 right-4 text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-2xl font-extrabold text-white mb-4">
              {authModal === 'login' ? 'Entrar no CineFinder' : authModal === 'register' ? 'Criar sua conta' : 'Recuperar senha'}
            </h2>
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                {authError}
              </div>
            )}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authModal === 'register' && (
                <input
                  type="text"
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                  placeholder="Seu nome completo"
                />
              )}
              <input
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                placeholder="voce@exemplo.com"
              />
              {authModal !== 'forgot' && (
                <input
                  type="password"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                  placeholder="Senha"
                />
              )}
              {authModal === 'register' && (
                <input
                  type="password"
                  value={authForm.confirmPassword}
                  onChange={(e) => setAuthForm({ ...authForm, confirmPassword: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#0B1021] border border-[#2E3858] text-white text-sm"
                  placeholder="Confirmar senha"
                />
              )}
              <button type="submit" className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold text-sm">
                {authModal === 'login' ? 'Entrar' : authModal === 'register' ? 'Criar conta' : 'Enviar link'}
              </button>
            </form>
          </div>
        </div>
      )}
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