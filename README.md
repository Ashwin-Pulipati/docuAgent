<div align="center">
  <a href="https://github.com/Ashwin-Pulipati/docuAgent">
    <img src="client/public/logo.png" alt="Logo" width="70" height="80">
  </a>

  <h3 align="center">DocuAgent</h3>

  <p align="center">
    An intelligent, Agentic RAG-powered document assistant for seamless querying, summarization, and extraction from PDFs and their visual content (images, charts, diagrams).
    <br />
    <a href="https://docuagent.vercel.app"><strong>View Demo »</strong></a>
  </p>
</div>

## 📝 About The Project

DocuAgent is a powerful, full-stack Agentic AI RAG application designed to transform how users interact with their documents. Leveraging advanced Agentic RAG (Retrieval-Augmented Generation), it allows users to upload PDF documents or entire folders and chat with them naturally. Whether you need specific details, broad summaries, or data extraction from text and visuals, DocuAgent's intelligent agents work to provide accurate, citation-backed answers. It seamlessly processes both text and complex visual content (like charts and diagrams), ensuring no data point is left behind. With a modern, intuitive UI and robust document management features, it's the ultimate tool for researchers, professionals, and anyone dealing with information overload.

## ⚙️ Built With

This project is built with a cutting-edge tech stack ensuring performance, reliability, and a superior user experience.

*   **Frontend:** [Next.js](https://nextjs.org/) ([React.js](https://react.dev/))
*   **Backend:** [FastAPI](https://fastapi.tiangolo.com/) ([Python](https://www.python.org/))
*   **Database:** [PostgreSQL](https://www.postgresql.org/) with [SQLModel](https://sqlmodel.tiangolo.com/)
*   **Vector Store:** [Qdrant](https://qdrant.tech/)
*   **AI Orchestration:** [Inngest](https://www.inngest.com/)
*   **LLM Integration:** [OpenAI](https://platform.openai.com/) / [LlamaIndex](https://www.llamaindex.ai/)
*   **UI:** [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) & [Motion](https://motion.dev/)
*   **Data Fetching:** [TanStack Query](https://tanstack.com/query) with [Zod](https://zod.dev/)-validated responses
*   **Deployment:** [Vercel](https://vercel.com/) (Frontend) & [Render](https://render.com/) (Backend)

## ✅ Key Features

- **🤖 Agentic RAG Logic:** A planning step works out the intent (**QA, Summarize, Extract, Clarify**) and turns follow-ups into complete questions before searching.
- **🔎 Hybrid Search & Reranking:** Combines semantic search with BM25 keyword matching, so names, codes and invoice numbers are found, then reranks the candidates by usefulness.
- **🧠 Conversation Memory:** Follow-ups such as "what about the second one?" work, and a branch remembers what was said before it split off.
- **📚 Whole-Document Summaries:** Long documents are read section by section and combined, instead of summarizing only the best-matching passages. Very large sources are sampled evenly, and the answer says so.
- **📂 Library Workspace:** A full-page library with search, folders, bulk move and delete, drag-and-drop upload, and dedicated pages for every folder and document.
- **🎯 Scoped Conversations:** Ask one document, a folder, or your entire library. Answers only use the source you pick.
- **🛡️ Durable Workflows:** Powered by **Inngest**, ensuring 100% reliability for background tasks like PDF ingestion, chunking, and multi-step agentic reasoning.
- **🔁 One-Click Retry:** Documents and questions that fail show a **Retry** button, so nothing has to be uploaded or typed again.
- **🔒 Secure Uploads:** Optional **ClamAV** scanning checks every upload before it is stored. When scanning is enabled and the scanner is unreachable, uploads are rejected rather than let through.
- **👁️ Vision-Augmented Ingestion:** Integrated **Multimodal AI** to "see" and interpret images, charts, and diagrams within your PDFs, extracting text and insights from visual elements.
- **🌿 Branched Chat History:** Create multiple conversations per source, star and rename them, edit earlier questions, and branch to explore side topics. Branches stay grouped under the original conversation.
- **🔍 Verified Citations:** Every quote is checked word for word against the passages behind the answer. Citations show the quote, page and source file, and any quote that can't be verified is flagged.
- **🌡️ System Monitoring:** Real-time sensors for network status (offline/online detection) and device battery health to ensure uninterrupted workflows.
- **✨ AI Reactions:** The agent can react to your messages with emojis (👍, 🤔, 🎉) based on the conversation context.
- **🎨 Accessible, Modern UI:** A **Next.js 16** and **React 19** frontend with a pastel glassmorphic design in light and dark themes, full keyboard support, WCAG AA contrast, and reduced-motion support.

## 🏗️ System Architecture
<div align="center">
    <img src="https://github.com/user-attachments/assets/8d2eebc5-2ebc-48b5-93d7-30e9ccddc545" alt="DocuAgent System Architecture Diagram" width="900">
</div>
<br/>

DocuAgent is engineered as a high-performance Agentic RAG (Retrieval-Augmented Generation) platform. The architecture is purposefully decoupled into a high-concurrency API layer and a durable, event-driven background orchestration layer to handle complex document intelligence tasks.

### 1. Presentation & Interaction Layer
**Frontend (Next.js 16):** Leverages the latest React 19 patterns for a stream-first user experience. Every library, folder, document and conversation has its own URL. TanStack Query handles caching, optimistic updates and polling during long-running agentic reasoning.

**Backend (FastAPI):** A high-performance Python gateway that acts as the system's "traffic controller". Thin routers delegate to service classes, which use SQLModel repositories for type-safe relational mapping.

**Malware Protection (ClamAV):** Scans incoming files before they are stored, controlled by `ENABLE_MALWARE_SCANNING`. If any file in a batch is infected, the whole batch is rejected.

### 2. Durable Orchestration (Inngest Workflows)
**Asynchronous Ingestion Pipeline:** Document processing is offloaded to Inngest to ensure 100% reliability. This workflow manages PDF parsing, multimodal image analysis (extracting insights from figures), recursive character chunking, and parallel embedding generation, shielding the main thread from heavy computational loads.

**Agentic Reasoning Loop:** Each query runs as durable steps: recall the conversation, plan the intent and a standalone question, retrieve with hybrid search, rerank, generate a grounded answer, verify its quotes, and save it. Summaries read the whole source in parallel sections instead of retrieving. The pipeline in `server/app/rag` is independent of Inngest, so the quality suite runs exactly the same code.

### 3. Intelligence & Persistence Layer
**Vector Memory (Qdrant):** A high-performance vector database used for semantic and full-text retrieval. It stores high-dimensional embeddings and supports complex metadata filtering to ensure that citations point back to exact document coordinates.

**Relational Persistence (Postgres):** Manages structured data, including user workspaces, document metadata, and historical chat threads.

**AI Engine (OpenAI GPT-4o):** Powers the core reasoning engine, visual data extraction, embedding generation, and final synthesis of retrieved context into human-readable answers.


## ▶️ Getting Started

To get a local copy up and running, follow these simple steps.

### Prerequisites

Make sure you have the following installed:
*   Node.js (v20.9+)
*   Python (v3.12+)
*   [uv](https://docs.astral.sh/uv/)
*   Docker & Docker Compose (for the database, vector store and malware scanner)

### Installation

1.  **Clone the repository:**
    ```sh
    git clone https://github.com/Ashwin-Pulipati/DocuAgent.git
    cd DocuAgent
    ```

2.  **Start Infrastructure:**
    Use Docker Compose to start PostgreSQL, Qdrant, and ClamAV.
    ```sh
    cd server
    docker compose up -d
    ```

3.  **Backend Setup (Server):**
    ```sh
    # From the /server directory
    cp .env.example .env # then add your OpenAI API key

    uv sync
    uv run alembic upgrade head
    uv run uvicorn app.main:app --reload
    ```

    In a second terminal, start the Inngest dev server that runs the background workflows:
    ```sh
    npx inngest-cli@latest dev -u http://127.0.0.1:8000/api/inngest
    ```

4.  **Frontend Setup (Client):**
    ```sh
    # Open a new terminal and navigate to /client
    cd ../client

    # Install dependencies
    npm install

    # Start the Development Server
    npm run dev
    ```

5.  **Environment Variables:**
    `server/.env.example` lists every backend setting. The client reads one variable from `client/.env`:
    ```sh
    NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
    ```
    In production, set `CORS_ORIGINS` to your frontend's URL. To run without ClamAV, set `ENABLE_MALWARE_SCANNING=false`.

6.  Open [http://localhost:3000](http://localhost:3000) in your browser to start using DocuAgent.

## 🚀 Usage

1.  **Upload:** Drop PDFs anywhere on the Library page, or use the **Upload** button for files or a whole folder.
2.  **Organize:** Create folders, then drag documents onto them or use **Move to folder**. Select several items to move or delete them together.
3.  **Ask:** Start a conversation from a document or folder page, or choose **New conversation** in the sidebar to pick any source.
4.  **Verify:** Select a citation to read the quote, page and source file behind an answer. Quotes that couldn't be verified are marked.
5.  **Refine:** Edit a question to replace it, star conversations you return to, or branch off in a new direction.

## ✔️ Quality Checks

```sh
# client
npm run lint && npm run typecheck && npm run build

# server
uv run pytest && uv run ruff check . && uv run pyright
```

To measure answer quality, run the quality suite. It asks questions with known answers about a small set of sample documents and reports retrieval accuracy, correct answers and verified quotes. It uses your OpenAI key, so each run has a small cost, and an in-memory vector store, so your data isn't touched.

```sh
# from /server
uv run python -m evals
```

## 🤝 Contributing

Contributions are what make the open source community such an amazing place to learn, inspire, and create. Any contributions you make are **greatly appreciated**.

If you have a suggestion that would make this better, please fork the repo and create a pull request. You can also simply open an issue with the tag "enhancement".
Don't forget to give the project a star! Thanks again!

1.  Fork the Project
2.  Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3.  Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4.  Push to the Branch (`git push origin feature/AmazingFeature`)
5.  Open a Pull Request

## 📄 License

Distributed under the MIT License. See the [LICENSE](LICENSE) file for more information.

## 📧 Contact

Ashwin Pulipati - [LinkedIn](https://www.linkedin.com/in/ashwinpulipati/) - ashwinpulipati@gmail.com

Project Link: [https://github.com/Ashwin-Pulipati/DocuAgent](https://github.com/Ashwin-Pulipati/DocuAgent)
