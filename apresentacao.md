# Roteiro de Demonstração — Matchbook

> Duração estimada: **5 a 8 minutos**  
> Objetivo: demonstrar toda a jornada do usuário — do cadastro de livros e descoberta por proximidade até o check-in presencial e a avaliação de troca concluída.

---

## Preparação antes da apresentação (Checklist)

1. **Publicar as regras do Firestore** (`firestore.rules`) no console do Firebase.
2. **Base de demonstração populada** (`node scripts/seed-demo.mjs`):
   - Mais de **110 usuários cadastrados** (**90 no Recife** distribuídos por 20 bairros, 15 na Região Metropolitana e 10 em outras cidades) e mais de **670 livros** com capas da Google Books API.
   - Todas as contas demo (`demo.leitor.001@matchbook.demo` a `demo.leitor.110@matchbook.demo`) usam a senha **`Matchbook@2026`**.
3. **Abrir duas contas com match mútuo no Recife** (uma no navegador principal e outra em aba anônima para mostrar a dupla confirmação em tempo real):
   - **Leitor A — Mariana Rodrigues** (`demo.leitor.001@matchbook.demo` / `Matchbook@2026`) — Recife, PE (Graças/Aflitos).
     - **Ofertados:** *A Hora da Estrela* (Clarice Lispector), *Hábitos Atômicos* (James Clear).
     - **Desejados:** *1984* (George Orwell), *Vidas Secas* (Graciliano Ramos), *Olhos D'água* (Conceição Evaristo).
   - **Leitor B — Caio Marques** (`demo.leitor.006@matchbook.demo` / `Matchbook@2026`) — Recife, PE (Tamarineira, ~1 km de Mariana).
     - **Ofertados:** *1984* (George Orwell), *O Auto da Compadecida* (Ariano Suassuna), *Hábitos Atômicos* (James Clear), *Código Limpo* (Robert C. Martin).
     - **Desejados:** *A Hora da Estrela* (Clarice Lispector), *Duna* (Frank Herbert), *O Programador Pragmático*, *Memórias Póstumas de Brás Cubas*.
4. **Servidor rodando** (`npm run dev`) e tela inicial aberta em `/login`.

---

## Roteiro da Demonstração

### 1. Introdução e Autenticação (~45s)
- **Tela:** `/login`
- **O que falar:**
  > “O Matchbook é uma plataforma de economia circular literária que conecta leitores próximos para troca gratuita de livros físicos. Começamos com autenticação via Firebase Auth — por e-mail/senha ou Google — com localização via cidades do IBGE.”
- **Ação:** Fazer login com a conta da **Mariana Rodrigues** (`demo.leitor.001@matchbook.demo`).

---

### 2. Mural do Leitor e Cadastro de Acervo (~1 min)
- **Tela:** `/dashboard`
- **O que falar:**
  > “No Mural, o leitor gerencia seu acervo dividido entre livros que **oferece** (‘Tenho’) e títulos que **procura** (‘Estou buscando’), além de editar sua localização aproximada.”
- **Ação:**
  1. Mostrar os filtros (`Tudo`, `Tenho`, `Estou buscando`) e o resumo do acervo na lateral.
  2. Clicar em **Publicar livro** e digitar um título (ex.: *Dom Casmurro*) para demonstrar o **autocomplete da API do Google Books** preenchendo capa, autor e gênero automaticamente.
  3. Publicar o livro e mostrar o card aparecer no mural.

---

### 3. Descoberta, Proximidade e Múltiplos Livros na Mesma Região (~1 min 15s)
- **Tela:** `/discover`
- **O que falar:**
  > “Na tela Descobrir, nosso algoritmo cruza os livros desejados pela Mariana com mais de 670 títulos cadastrados na comunidade — com foco no Recife — ordenando primeiro os leitores mais próximos. Quando há **mais de um livro na mesma região**, cada pessoa aparece em sequência na fila ordenada por distância (`a menos de 1 km` primeiro), e quando uma **mesma pessoa** oferece mais de um título da sua lista, o sistema agrupa tudo no mesmo card com o selo de livros em comum.”
- **Ação:**
  1. Clicar em **Descobrir** no menu superior (Mariana verá cerca de **28 sugestões**, começando por **3 leitores na mesma região a menos de 1 km**).
  2. Mostrar o contador (`1 de N sugestões`) e, se aparecer um leitor com **2+ livros em comum**, destacar o agrupamento no mesmo card.
  3. Clicar em **Passar** nos primeiros cards para demonstrar a navegação entre leitores da mesma região (explicando que o **Passar** apenas oculta na sessão atual) até chegar ao card do **Caio Marques** (~1 km, oferecendo *1984*).
  4. Clicar em **Ver perfil**.

---

### 4. Perfil Público e Agendamento da Troca (~1 min)
- **Tela:** `/profile/[uid]`
- **O que falar:**
  > “No perfil público do Caio, vemos o acervo completo dele — inclusive que ele deseja *A Hora da Estrela*, que a Mariana oferece — e sua reputação na comunidade. Daqui já podemos combinar o encontro presencial.”
- **Ação:**
  1. Apontar a área de reputação e avaliações no perfil do Caio (já exibe **4,7 estrelas · 3 avaliações** com comentários de trocas anteriores no Recife).
  2. Clicar em **Propor troca**.
  3. No modal, confirmar o livro desejado (*1984*), escolher a contrapartida (*A Hora da Estrela*), informar um ponto de encontro (ex.: *Biblioteca Pública do Estado — Recife, PE*) e o horário.
  4. Clicar em **Confirmar troca** — o app direciona automaticamente para a tela de **Check-in da troca**.

---

### 5. Check-in Presencial e Conclusão da Troca (~1 min 30s)
- **Tela:** `/trades/[id]/check-in` (e `/trades`)
- **O que falar:**
  > “Para trazer segurança à entrega presencial, cada troca gera um **código único de confirmação** (`MB-XXXX`) e um fluxo de **dupla confirmação**.”
- **Ação (escolha uma das duas opções):**
  - **Opção A — Dupla confirmação ao vivo (mais impactante):**
    1. Na aba da **Mariana**, copiar o código, escrever uma observação rápida (ex.: *“Cheguei perto da entrada”*), marcar a confirmação de presença e clicar em **Confirmar check-in**. Mostrar o status mudar para **Check-in em andamento (1/2)**.
    2. Trocar para a aba anônima logada como **Caio** (`demo.leitor.006@matchbook.demo`), abrir **Trocas** (`/trades`), clicar em **Fazer check-in** e confirmar.
    3. Mostrar que, com ambos os check-ins feitos, a troca é marcada como **Concluída automaticamente** e libera o botão **Avaliar troca concluída**.
  - **Opção B — Demonstração em uma única tela (mais rápida):**
    1. Na aba da **Mariana**, marcar também a opção *“A troca já foi concluída em mãos agora”* e clicar em **Confirmar check-in** para concluir imediatamente.

---

### 6. Avaliação da Troca Concluída e Reputação (~1 min 30s)
- **Tela:** `/trades/[id]/review` → `/profile/[uid]`
- **O que falar:**
  > “Com a troca concluída, cada participante pode avaliar o outro uma única vez — o sistema impede avaliações antes da conclusão ou duplicadas.”
- **Ação:**
  1. Clicar em **Avaliar troca concluída**.
  2. Selecionar **5 estrelas** (destacar o rótulo dinâmico *“5 de 5 — Excelente”*).
  3. Escolher o estado do livro (*Melhor que o esperado* ou *Conforme descrito*).
  4. Selecionar tags rápidas (*Pontualidade*, *Livro bem conservado*, *Boa comunicação*) e escrever um breve comentário.
  5. Clicar em **Enviar avaliação** e mostrar a tela de confirmação.
  6. Clicar em **Ver perfil de Caio Marques** para fechar o ciclo mostrando a **nota média atualizada** (sobe de **4,7** para **4,8** com **4 avaliações**) e a nova avaliação publicada no perfil dele.

---

### 7. Encerramento — Pontos Técnicos de Destaque (~30s)
- **Stack:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS + Firebase (Auth & Firestore).
- **Integrações externas:** Google Books API (com cache e fallback) e API de localidades do IBGE.
- **Segurança:** Regras de acesso granulares no Firestore (`firestore.rules`) restringindo leitura/edição de trocas apenas aos participantes e notas entre 1 e 5.
- **Qualidade e Demo:** 59 testes unitários automatizados com Vitest cobrindo matching, livros, check-in e avaliação (`npm test`) e seed reproduzível com 110+ usuários no Recife (`scripts/seed-demo.mjs`).

---

## Dicas rápidas para a apresentação
- **Plano B se a internet oscilar:** deixe a página `/trades` aberta com uma troca agendada e uma concluída para não depender do carregamento de múltiplas etapas.
- **Ritmo:** evite digitar textos longos ao vivo; use títulos curtos (*1984*, *Dom Casmurro*, *Duna*) e observações breves.
- **Se quiser pular direto para o perfil do Caio:** caso queira economizar tempo no `/discover` (que tem 28 sugestões para Mariana), mostre 2 ou 3 cards da mesma região e depois abra diretamente o perfil do Caio ou avance até ele.
