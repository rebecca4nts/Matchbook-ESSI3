/**
 * Script de seed para demonstração do Matchbook.
 *
 * Cadastra 110 usuários (foco principal no Recife, além da RMR e outras cidades)
 * no Firebase Auth + Firestore (`users`, `publicProfiles` e `books`), com livros
 * OFFERED (disponíveis) e WISHED (desejados), enriquecidos com capas reais via
 * Google Books API quando disponível.
 *
 * Uso:
 *   node scripts/seed-demo.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deleteApp, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  where,
} from "firebase/firestore";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, ".env.local"));

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error("Erro: variáveis NEXT_PUBLIC_FIREBASE_* não encontradas em .env.local.");
  process.exit(1);
}

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || "Matchbook@2026";
const GOOGLE_BOOKS_KEY = process.env.NEXT_PUBLIC_GOOGLE_BOOKS_API_KEY?.trim() || "";

/**
 * PRNG determinístico (Mulberry32) para gerar perfis e combinações consistentes.
 */
function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = createRng(20260401);

function pick(list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Bairros do Recife com coordenadas reais (arredondadas a 2 casas decimais,
 * como `getApproximateCoordinates()` do app, para demonstrar múltiplos leitores
 * na mesma região/coordenada e em bairros vizinhos).
 */
const RECIFE_NEIGHBORHOODS = [
  { name: "Boa Viagem", lat: -8.12, lng: -34.90, weight: 10 },
  { name: "Casa Forte", lat: -8.03, lng: -34.92, weight: 7 },
  { name: "Graças", lat: -8.04, lng: -34.90, weight: 7 },
  { name: "Espinheiro", lat: -8.04, lng: -34.89, weight: 6 },
  { name: "Boa Vista", lat: -8.06, lng: -34.89, weight: 7 },
  { name: "Várzea (UFPE)", lat: -8.05, lng: -34.95, weight: 8 },
  { name: "Madalena", lat: -8.05, lng: -34.91, weight: 6 },
  { name: "Torre", lat: -8.04, lng: -34.91, weight: 5 },
  { name: "Recife Antigo", lat: -8.06, lng: -34.87, weight: 5 },
  { name: "Pina", lat: -8.09, lng: -34.88, weight: 4 },
  { name: "Parnamirim", lat: -8.03, lng: -34.91, weight: 4 },
  { name: "Tamarineira", lat: -8.03, lng: -34.90, weight: 4 },
  { name: "Aflitos", lat: -8.04, lng: -34.90, weight: 4 },
  { name: "Casa Amarela", lat: -8.02, lng: -34.92, weight: 4 },
  { name: "Derby", lat: -8.05, lng: -34.90, weight: 4 },
  { name: "Santo Amaro", lat: -8.05, lng: -34.88, weight: 3 },
  { name: "Cordeiro", lat: -8.05, lng: -34.93, weight: 3 },
  { name: "Imbiribeira", lat: -8.11, lng: -34.91, weight: 3 },
  { name: "Poço da Panela", lat: -8.04, lng: -34.93, weight: 3 },
  { name: "Ilha do Leite", lat: -8.06, lng: -34.90, weight: 3 },
];

const RMR_CITIES = [
  { city: "Olinda", state: "PE", lat: -8.01, lng: -34.85 },
  { city: "Olinda", state: "PE", lat: -7.99, lng: -34.84 },
  { city: "Jaboatão dos Guararapes", state: "PE", lat: -8.17, lng: -34.92 },
  { city: "Jaboatão dos Guararapes", state: "PE", lat: -8.11, lng: -35.01 },
  { city: "Paulista", state: "PE", lat: -7.94, lng: -34.87 },
  { city: "Camaragibe", state: "PE", lat: -8.02, lng: -34.98 },
  { city: "Cabo de Santo Agostinho", state: "PE", lat: -8.28, lng: -35.03 },
];

const OTHER_CITIES = [
  { city: "Caruaru", state: "PE", lat: -8.28, lng: -35.97 },
  { city: "Petrolina", state: "PE", lat: -9.39, lng: -40.50 },
  { city: "Garanhuns", state: "PE", lat: -8.89, lng: -36.49 },
  { city: "João Pessoa", state: "PB", lat: -7.12, lng: -34.86 },
  { city: "Maceió", state: "AL", lat: -9.67, lng: -35.74 },
  { city: "Natal", state: "RN", lat: -5.79, lng: -35.21 },
  { city: "Salvador", state: "BA", lat: -12.97, lng: -38.50 },
  { city: "Fortaleza", state: "CE", lat: -3.72, lng: -38.54 },
  { city: "São Paulo", state: "SP", lat: -23.55, lng: -46.63 },
  { city: "Rio de Janeiro", state: "RJ", lat: -22.91, lng: -43.17 },
];

const FIRST_NAMES = [
  "Ana", "Beatriz", "Bruno", "Caio", "Camila", "Carla", "Daniel", "Diego",
  "Eduarda", "Eduardo", "Felipe", "Fernanda", "Gabriel", "Gabriela", "Guilherme",
  "Helena", "Henrique", "Igor", "Isabela", "João", "Júlia", "Juliana", "Larissa",
  "Laura", "Leonardo", "Letícia", "Lucas", "Luísa", "Luiz", "Manuela", "Marcelo",
  "Marcos", "Maria", "Mariana", "Mateus", "Matheus", "Mayara", "Miguel", "Natália",
  "Nicole", "Pedro", "Rafael", "Rafaela", "Raquel", "Renata", "Ricardo", "Rodrigo",
  "Sabrina", "Samuel", "Sofia", "Tainá", "Thiago", "Vanessa", "Victor", "Vinícius",
  "Vitória", "Yasmin", "Alana", "Artur", "Bárbara", "Catarina", "Davi", "Elisa",
  "Flávio", "Giovanna", "Heitor", "Inês", "Jorge", "Kauan", "Lívia", "Mirella",
];

const LAST_NAMES = [
  "Albuquerque", "Almeida", "Alves", "Amorim", "Andrade", "Araújo", "Azevedo",
  "Barbosa", "Barreto", "Barros", "Batista", "Bezerra", "Borges", "Brito",
  "Cavalcanti", "Carvalho", "Castro", "Coelho", "Correia", "Costa", "Cunha",
  "Dias", "Duarte", "Ferreira", "Figueiredo", "Freitas", "Furtado", "Gomes",
  "Gonçalves", "Guedes", "Holanda", "Lacerda", "Leite", "Lima", "Lira", "Lopes",
  "Maciel", "Marques", "Martins", "Medeiros", "Melo", "Mendes", "Menezes",
  "Miranda", "Monteiro", "Moraes", "Moreira", "Moura", "Nascimento", "Nóbrega",
  "Nogueira", "Nunes", "Oliveira", "Paiva", "Pereira", "Pinheiro", "Pinto",
  "Queiroz", "Ramos", "Ribeiro", "Rocha", "Rodrigues", "Sales", "Santana",
  "Santos", "Silva", "Siqueira", "Soares", "Souza", "Tavares", "Teixeira",
  "Torres", "Vasconcelos", "Vieira", "Wanderley",
];

/**
 * Catálogo base de livros.
 * Os primeiros 12 são "populares" (alta frequência de oferta/desejo no Recife)
 * para garantir que buscas na demonstração encontrem múltiplos leitores na mesma região.
 */
const BOOK_CATALOG_SEED = [
  // Populares (alta probabilidade de match múltiplo no Recife)
  { query: "Dom Casmurro Machado de Assis", title: "Dom Casmurro", author: "Machado de Assis", genre: "Literatura Brasileira", popular: true },
  { query: "1984 George Orwell", title: "1984", author: "George Orwell", genre: "Ficção Científica", popular: true },
  { query: "O Pequeno Príncipe Antoine de Saint-Exupéry", title: "O Pequeno Príncipe", author: "Antoine de Saint-Exupéry", genre: "Clássicos", popular: true },
  { query: "Torto Arado Itamar Vieira Junior", title: "Torto Arado", author: "Itamar Vieira Junior", genre: "Literatura Brasileira", popular: true },
  { query: "A Hora da Estrela Clarice Lispector", title: "A Hora da Estrela", author: "Clarice Lispector", genre: "Literatura Brasileira", popular: true },
  { query: "O Auto da Compadecida Ariano Suassuna", title: "O Auto da Compadecida", author: "Ariano Suassuna", genre: "Teatro", popular: true },
  { query: "Vidas Secas Graciliano Ramos", title: "Vidas Secas", author: "Graciliano Ramos", genre: "Literatura Brasileira", popular: true },
  { query: "Cem Anos de Solidão Gabriel García Márquez", title: "Cem Anos de Solidão", author: "Gabriel García Márquez", genre: "Realismo Mágico", popular: true },
  { query: "O Hobbit J. R. R. Tolkien", title: "O Hobbit", author: "J. R. R. Tolkien", genre: "Fantasia", popular: true },
  { query: "Duna Frank Herbert", title: "Duna", author: "Frank Herbert", genre: "Ficção Científica", popular: true },
  { query: "Capitães da Areia Jorge Amado", title: "Capitães da Areia", author: "Jorge Amado", genre: "Literatura Brasileira", popular: true },
  { query: "Sapiens Yuval Noah Harari", title: "Sapiens: Uma breve história da humanidade", author: "Yuval Noah Harari", genre: "História", popular: true },

  // Catálogo variado (literatura brasileira, nordestina, ficção, técnica e não-ficção)
  { query: "Memórias Póstumas de Brás Cubas Machado de Assis", title: "Memórias Póstumas de Brás Cubas", author: "Machado de Assis", genre: "Literatura Brasileira" },
  { query: "Grande Sertão Veredas João Guimarães Rosa", title: "Grande Sertão: Veredas", author: "João Guimarães Rosa", genre: "Literatura Brasileira" },
  { query: "Morte e Vida Severina João Cabral de Melo Neto", title: "Morte e Vida Severina", author: "João Cabral de Melo Neto", genre: "Poesia" },
  { query: "O Alquimista Paulo Coelho", title: "O Alquimista", author: "Paulo Coelho", genre: "Ficção" },
  { query: "A Revolução dos Bichos George Orwell", title: "A Revolução dos Bichos", author: "George Orwell", genre: "Ficção" },
  { query: "Admirável Mundo Novo Aldous Huxley", title: "Admirável Mundo Novo", author: "Aldous Huxley", genre: "Ficção Científica" },
  { query: "Fahrenheit 451 Ray Bradbury", title: "Fahrenheit 451", author: "Ray Bradbury", genre: "Ficção Científica" },
  { query: "O Nome do Vento Patrick Rothfuss", title: "O Nome do Vento", author: "Patrick Rothfuss", genre: "Fantasia" },
  { query: "A Guerra dos Tronos George R. R. Martin", title: "A Guerra dos Tronos", author: "George R. R. Martin", genre: "Fantasia" },
  { query: "Harry Potter e a Pedra Filosofal J.K. Rowling", title: "Harry Potter e a Pedra Filosofal", author: "J.K. Rowling", genre: "Fantasia" },
  { query: "O Senhor dos Anéis A Sociedade do Anel Tolkien", title: "O Senhor dos Anéis: A Sociedade do Anel", author: "J. R. R. Tolkien", genre: "Fantasia" },
  { query: "Crime e Castigo Fiódor Dostoiévski", title: "Crime e Castigo", author: "Fiódor Dostoiévski", genre: "Clássicos" },
  { query: "Orgulho e Preconceito Jane Austen", title: "Orgulho e Preconceito", author: "Jane Austen", genre: "Romance" },
  { query: "O Cortiço Aluísio Azevedo", title: "O Cortiço", author: "Aluísio Azevedo", genre: "Literatura Brasileira" },
  { query: "Quarto de Despejo Carolina Maria de Jesus", title: "Quarto de Despejo", author: "Carolina Maria de Jesus", genre: "Biografia" },
  { query: "Olhos D'água Conceição Evaristo", title: "Olhos D'água", author: "Conceição Evaristo", genre: "Contos" },
  { query: "Tudo é Rio Carla Madeira", title: "Tudo é Rio", author: "Carla Madeira", genre: "Romance" },
  { query: "A Biblioteca da Meia-Noite Matt Haig", title: "A Biblioteca da Meia-Noite", author: "Matt Haig", genre: "Ficção" },
  { query: "Os Sete Maridos de Evelyn Hugo Taylor Jenkins Reid", title: "Os Sete Maridos de Evelyn Hugo", author: "Taylor Jenkins Reid", genre: "Romance" },
  { query: "O Problema dos Três Corpos Cixin Liu", title: "O Problema dos Três Corpos", author: "Cixin Liu", genre: "Ficção Científica" },
  { query: "O Conto da Aia Margaret Atwood", title: "O Conto da Aia", author: "Margaret Atwood", genre: "Distopia" },
  { query: "A Metamorfose Franz Kafka", title: "A Metamorfose", author: "Franz Kafka", genre: "Clássicos" },
  { query: "O Estrangeiro Albert Camus", title: "O Estrangeiro", author: "Albert Camus", genre: "Filosofia" },
  { query: "Hábitos Atômicos James Clear", title: "Hábitos Atômicos", author: "James Clear", genre: "Desenvolvimento Pessoal" },
  { query: "Código Limpo Robert C. Martin", title: "Código Limpo", author: "Robert C. Martin", genre: "Tecnologia" },
  { query: "O Programador Pragmático Andrew Hunt", title: "O Programador Pragmático", author: "Andrew Hunt, David Thomas", genre: "Tecnologia" },
  { query: "Pequeno Manual Antirracista Djamila Ribeiro", title: "Pequeno Manual Antirracista", author: "Djamila Ribeiro", genre: "Ciências Sociais" },
  { query: "Ideias para Adiar o Fim do Mundo Ailton Krenak", title: "Ideias para Adiar o Fim do Mundo", author: "Ailton Krenak", genre: "Ensaios" },
];

async function enrichBookWithGoogleBooks(entry) {
  let url =
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(entry.query)}` +
    `&maxResults=3&printType=books&langRestrict=pt`;
  if (GOOGLE_BOOKS_KEY) {
    url += `&key=${encodeURIComponent(GOOGLE_BOOKS_KEY)}`;
  }

  try {
    const res = await fetch(url);
    if (!res.ok) return { ...entry, coverUrl: "" };
    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];
    const best =
      items.find((it) => it.volumeInfo?.imageLinks?.thumbnail || it.volumeInfo?.imageLinks?.smallThumbnail) ||
      items[0];
    if (!best?.volumeInfo) return { ...entry, coverUrl: "" };

    const info = best.volumeInfo;
    const rawCover = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || "";
    const coverUrl = rawCover ? rawCover.replace(/^http:\/\//i, "https://") : "";

    return {
      ...entry,
      coverUrl,
      googleId: best.id || undefined,
      description: typeof info.description === "string" ? info.description.slice(0, 600) : undefined,
    };
  } catch {
    return { ...entry, coverUrl: "" };
  }
}

async function buildEnrichedCatalog() {
  console.log(`Buscando capas para ${BOOK_CATALOG_SEED.length} livros no Google Books...`);
  const catalog = [];
  const batchSize = 5;
  for (let i = 0; i < BOOK_CATALOG_SEED.length; i += batchSize) {
    const slice = BOOK_CATALOG_SEED.slice(i, i + batchSize);
    const enriched = await Promise.all(slice.map(enrichBookWithGoogleBooks));
    catalog.push(...enriched);
  }
  const withCovers = catalog.filter((b) => b.coverUrl).length;
  console.log(`Catálogo pronto: ${catalog.length} títulos (${withCovers} com capa).`);
  return catalog;
}

function pickRecifeNeighborhood() {
  const totalWeight = RECIFE_NEIGHBORHOODS.reduce((sum, n) => sum + n.weight, 0);
  let r = rng() * totalWeight;
  for (const n of RECIFE_NEIGHBORHOODS) {
    r -= n.weight;
    if (r <= 0) return n;
  }
  return RECIFE_NEIGHBORHOODS[0];
}

function generateUsers(totalUsers = 110) {
  const usedNames = new Set();
  const users = [];

  for (let i = 1; i <= totalUsers; i++) {
    let displayName = "";
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
      if (!usedNames.has(candidate)) {
        displayName = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!displayName) {
      displayName = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)} ${i}`;
    }

    let city;
    let state;
    let latitude;
    let longitude;
    let regionTag;

    if (i <= 85) {
      // 85 usuários no Recife (foco principal)
      const hood = pickRecifeNeighborhood();
      city = "Recife";
      state = "PE";
      // Mantém coordenadas exatas do bairro em ~70% dos casos para testar
      // explicitamente múltiplos leitores/livros na mesma coordenada/região,
      // e varia +/- 0.01 (~1km) nos demais 30%.
      const jitterLat = rng() < 0.7 ? 0 : (rng() < 0.5 ? -0.01 : 0.01);
      const jitterLng = rng() < 0.7 ? 0 : (rng() < 0.5 ? -0.01 : 0.01);
      latitude = Math.round((hood.lat + jitterLat) * 100) / 100;
      longitude = Math.round((hood.lng + jitterLng) * 100) / 100;
      regionTag = `Recife - ${hood.name}`;
    } else if (i <= 100) {
      // 15 usuários na Região Metropolitana do Recife
      const loc = RMR_CITIES[(i - 86) % RMR_CITIES.length];
      city = loc.city;
      state = loc.state;
      latitude = loc.lat;
      longitude = loc.lng;
      regionTag = `RMR - ${loc.city}`;
    } else {
      // 10 usuários em outras cidades de PE e do Brasil
      const loc = OTHER_CITIES[(i - 101) % OTHER_CITIES.length];
      city = loc.city;
      state = loc.state;
      latitude = loc.lat;
      longitude = loc.lng;
      regionTag = `Outra - ${loc.city}/${loc.state}`;
    }

    const padded = String(i).padStart(3, "0");
    users.push({
      index: i,
      email: `demo.leitor.${padded}@matchbook.demo`,
      password: DEMO_PASSWORD,
      displayName,
      city,
      state,
      latitude,
      longitude,
      regionTag,
    });
  }

  return users;
}

function selectBooksForUser(userIndex, catalog) {
  const popularBooks = catalog.filter((b) => b.popular);
  const regularBooks = catalog.filter((b) => !b.popular);

  // Quantidade: 2 a 4 OFFERED e 2 a 4 WISHED por usuário
  const offeredCount = 2 + Math.floor(rng() * 3); // 2..4
  const wishedCount = 2 + Math.floor(rng() * 3); // 2..4

  // Garante alta densidade de livros populares nos primeiros usuários do Recife
  // (inclusive vários oferecendo 2+ livros populares juntos para testar múltiplos matches por pessoa)
  const chosenOffered = [];
  const usedTitles = new Set();

  const popularOfferedTarget = userIndex <= 85 ? (rng() < 0.55 ? 2 : 1) : 1;
  for (const book of shuffle(popularBooks)) {
    if (chosenOffered.length >= Math.min(popularOfferedTarget, offeredCount)) break;
    if (!usedTitles.has(book.title)) {
      chosenOffered.push(book);
      usedTitles.add(book.title);
    }
  }

  for (const book of shuffle([...regularBooks, ...popularBooks])) {
    if (chosenOffered.length >= offeredCount) break;
    if (!usedTitles.has(book.title)) {
      chosenOffered.push(book);
      usedTitles.add(book.title);
    }
  }

  const chosenWished = [];
  const popularWishedTarget = rng() < 0.6 ? 2 : 1;
  for (const book of shuffle(popularBooks)) {
    if (chosenWished.length >= Math.min(popularWishedTarget, wishedCount)) break;
    if (!usedTitles.has(book.title)) {
      chosenWished.push(book);
      usedTitles.add(book.title);
    }
  }

  for (const book of shuffle([...regularBooks, ...popularBooks])) {
    if (chosenWished.length >= wishedCount) break;
    if (!usedTitles.has(book.title)) {
      chosenWished.push(book);
      usedTitles.add(book.title);
    }
  }

  return { offered: chosenOffered, wished: chosenWished };
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function seedSingleUser(auth, db, userSpec, catalog) {
  let credential;
  let createdNew = false;

  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      credential = await createUserWithEmailAndPassword(auth, userSpec.email, userSpec.password);
      createdNew = true;
      break;
    } catch (error) {
      const code = error?.code || "";
      if (code === "auth/email-already-in-use") {
        credential = await signInWithEmailAndPassword(auth, userSpec.email, userSpec.password);
        createdNew = false;
        break;
      }
      if (code === "auth/too-many-requests" && attempt < 4) {
        await sleep(1500 * attempt);
        continue;
      }
      throw error;
    }
  }

  const uid = credential.user.uid;
  if (createdNew) {
    await updateProfile(credential.user, { displayName: userSpec.displayName });
  }

  const now = new Date().toISOString();
  const privateProfile = {
    displayName: userSpec.displayName,
    city: userSpec.city,
    state: userSpec.state,
    latitude: userSpec.latitude,
    longitude: userSpec.longitude,
    createdAt: now,
  };
  const publicProfile = {
    displayName: userSpec.displayName,
    city: userSpec.city,
    state: userSpec.state,
    latitude: userSpec.latitude,
    longitude: userSpec.longitude,
  };

  await setDoc(doc(db, "users", uid), privateProfile, { merge: true });
  await setDoc(doc(db, "publicProfiles", uid), publicProfile);

  // Evita duplicar livros caso o script seja reexecutado
  const existingBooksSnap = await getDocs(
    query(collection(db, "books"), where("ownerId", "==", uid))
  );

  let booksAdded = 0;
  let offeredAdded = 0;
  let wishedAdded = 0;

  if (existingBooksSnap.empty) {
    const { offered, wished } = selectBooksForUser(userSpec.index, catalog);
    const writes = [];

    for (const book of offered) {
      writes.push(
        addDoc(collection(db, "books"), {
          userId: uid,
          ownerId: uid,
          title: book.title,
          author: book.author,
          genre: book.genre,
          type: "OFFERED",
          coverUrl: book.coverUrl || "",
          status: "available",
          createdAt: new Date().toISOString(),
          ...(book.googleId ? { googleId: book.googleId } : {}),
          ...(book.description ? { description: book.description } : {}),
        })
      );
      offeredAdded++;
    }

    for (const book of wished) {
      writes.push(
        addDoc(collection(db, "books"), {
          userId: uid,
          ownerId: uid,
          title: book.title,
          author: book.author,
          genre: book.genre,
          type: "WISHED",
          coverUrl: book.coverUrl || "",
          status: "available",
          createdAt: new Date().toISOString(),
          ...(book.googleId ? { googleId: book.googleId } : {}),
          ...(book.description ? { description: book.description } : {}),
        })
      );
      wishedAdded++;
    }

    await Promise.all(writes);
    booksAdded = offeredAdded + wishedAdded;
  }

  await signOut(auth);
  return { uid, createdNew, booksAdded, offeredAdded, wishedAdded };
}

async function main() {
  const TOTAL_USERS = 110;
  const WORKER_COUNT = 3;

  console.log(`Projeto Firebase: ${firebaseConfig.projectId}`);
  const catalog = await buildEnrichedCatalog();
  const users = generateUsers(TOTAL_USERS);

  const workers = Array.from({ length: WORKER_COUNT }, (_, idx) => {
    const app = initializeApp(firebaseConfig, `seed-worker-${idx}`);
    return { app, auth: getAuth(app), db: getFirestore(app) };
  });

  let cursor = 0;
  let createdUsers = 0;
  let existingUsers = 0;
  let totalBooksAdded = 0;
  let totalOffered = 0;
  let totalWished = 0;
  let failed = 0;
  const startedAt = Date.now();

  async function runWorker(worker) {
    while (true) {
      const idx = cursor++;
      if (idx >= users.length) break;
      const spec = users[idx];
      try {
        const result = await seedSingleUser(worker.auth, worker.db, spec, catalog);
        if (result.createdNew) createdUsers++;
        else existingUsers++;
        totalBooksAdded += result.booksAdded;
        totalOffered += result.offeredAdded;
        totalWished += result.wishedAdded;

        const done = createdUsers + existingUsers + failed;
        if (done % 10 === 0 || done === users.length) {
          console.log(
            `[${done}/${users.length}] novos=${createdUsers} já_existentes=${existingUsers} livros_adicionados=${totalBooksAdded} erros=${failed}`
          );
        }
      } catch (err) {
        failed++;
        console.error(`Falha em ${spec.email}:`, err?.code || err?.message || err);
      }
    }
  }

  try {
    await Promise.all(workers.map(runWorker));
  } finally {
    await Promise.all(workers.map((w) => deleteApp(w.app)));
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log("\n=== Resumo do Seed ===");
  console.log(`Tempo total: ${elapsedSec}s`);
  console.log(`Usuários criados: ${createdUsers}`);
  console.log(`Usuários já existentes (atualizados): ${existingUsers}`);
  console.log(`Falhas: ${failed}`);
  console.log(`Livros adicionados: ${totalBooksAdded} (${totalOffered} OFFERED, ${totalWished} WISHED)`);
  console.log(`Recife: 85 | RMR: 15 | Outras cidades: 10`);
  console.log(`Login demo: demo.leitor.001@matchbook.demo .. demo.leitor.110@matchbook.demo`);
  console.log(`Senha padrão: ${DEMO_PASSWORD}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Erro fatal no seed:", err);
  process.exit(1);
});
