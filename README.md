# Smart Task and Assignment Deadline Manager

**Smart Task and Assignment Deadline Manager** is a college-level, production-grade Generative AI student productivity and SaaS platform. It streamlines task and coursework tracking, automates deadline reminders, dynamically prioritizes backlogs, formulates personalized AI study timetables, breaks down complex assignments into actionable milestones, and provides a conversational AI study advisor grounded in live database context.

---

## 1. Key Features

### Generative AI Features (Google Gemini)
- **Natural-Language Task Creation**: Type or dictate tasks in everyday English (e.g., *"I have to complete my DBMS assignment containing 10 SQL questions. It must be submitted by 30 November. It will take approximately 3 hours."*). Gemini parses title, subject, description, deadline, estimated duration, and priority. Extracted fields are displayed in an editable confirmation modal prior to saving.
- **Smart Priority Recommendation**: Combines deterministic deadline proximity and workload heuristics with Gemini intelligence to recommend priority level, explain the urgency rationale, and propose immediate concrete next actions.
- **AI Study Planner**: Students input available daily study hours, preferred focus window (Morning, Afternoon, Evening, Night), timeline, and exam notes. Gemini balances active database assignments and tasks into a conflict-free study schedule with checkable study blocks.
- **Assignment Breakdown**: Decomposes large or daunting coursework into 5–8 concrete milestones that can be directly added as subtasks and tracked to 100% completion.
- **Aura AI Productivity Assistant**: Conversational assistant grounded in actual database records (tasks, assignments, deadlines, completion metrics). Provides factual answers without inventing fake tasks or executing arbitrary SQL.
- **Daily AI Productivity Suggestion**: High-impact morning guidance and motivational briefings computed from active tasks and overdue alerts.

### SaaS Productivity & Task Management
- **Task Management**: Full CRUD, priority badges (Critical, High, Medium, Low), status tracking (Pending, In Progress, Completed), deadlines, duration estimates, subtasks, search, filtering (All, Today, Upcoming, Overdue, Completed), and list/card views.
- **Coursework & Assignments**: Track submission dates, difficulty levels, completion percentages, urgency badges (*Due Today*, *Due in 3 Days*, *Due in 7 Days*, *Overdue*), and subtask progress.
- **Interactive Calendar**: Monthly agenda view with color-coded deadline badges and an inspection panel.
- **In-App Notification Engine**: Automatic detection of approaching deadlines and overdue submissions with unread badges and one-click mark-as-read.
- **Analytics & Velocity Charts**: Recharts visualizations for 7-day completion activity, 4-week created vs. completed trends, subject workload breakdown, and priority distributions.
- **Light & Dark Theme**: Modern UI inspired by Linear, Notion, and Todoist with instant theme switching.
- **Data Isolation & Security**: PBKDF2/scrypt password hashing, JWT authentication tokens, and strict user-level database isolation.

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18 with Vite
- **Styling**: Tailwind CSS (with full dark mode support)
- **Routing**: React Router v6
- **HTTP Client**: Axios with automated bearer token interception
- **Icons**: Lucide React
- **Charts**: Recharts
- **Toast Notifications**: React Hot Toast

### Backend
- **Language**: Python 3.10+
- **Framework**: Flask, Flask-CORS
- **Database & ORM**: SQLite (development) / PostgreSQL-ready SQLAlchemy ORM
- **Authentication**: PyJWT + Werkzeug Security
- **Configuration**: Python-dotenv
- **Testing**: Pytest, Pytest-Mock

### Generative AI
- **SDK**: Official modern `google-genai` Python SDK
- **Model**: Configurable via environment variables (default: `gemini-2.5-flash`)
- **Architecture**: Modular provider abstraction (`AIProvider` ABC) allowing seamless switching or extension to other LLM providers.

---

## 3. Application Architecture

```
┌────────────────────────────────────────────────────────┐
│                   React + Vite SPA                     │
│  (Tailwind CSS, Lucide Icons, Recharts, Theme Engine)   │
└───────────────────────────┬────────────────────────────┘
                            │ REST / JSON (JWT Auth)
┌───────────────────────────▼────────────────────────────┐
│                    Flask API Server                    │
│ ┌────────────────────────────────────────────────────┐ │
│ │ Auth, Tasks, Assignments, Calendar, Notifications  │ │
│ └────────────────────────────────────────────────────┘ │
│ ┌────────────────────────────────────────────────────┐ │
│ │            AI Provider Layer (Gemini)              │ │
│ │  - NL Task Extraction   - Priority Recommendation  │ │
│ │  - Study Plan Generator - Assignment Breakdown     │ │
│ │  - Grounded Chatbot     - Daily Summary            │ │
│ └────────────────────────────────────────────────────┘ │
└─────────────┬────────────────────────────┬─────────────┘
              │                            │
┌─────────────▼──────────────┐ ┌───────────▼─────────────┐
│  SQLAlchemy ORM + SQLite3   │ │    Google Gemini API    │
│  (User Data Isolation)     │ │    (gemini-2.5-flash)   │
└────────────────────────────┘ └─────────────────────────┘
```

---

## 4. Project Folder Structure

```
smart-task-manager/
├── frontend/
│   ├── src/
│   │   ├── components/      # Navbar, Sidebar, TaskModal, AssignmentModal, AI Modals
│   │   ├── pages/           # Dashboard, Tasks, Assignments, StudyPlanner, AIAssistant,
│   │   │                    # CalendarPage, Analytics, SettingsPage, Login, Register
│   │   ├── layouts/         # AppLayout
│   │   ├── context/         # AuthContext, ThemeContext
│   │   ├── services/        # Axios API client
│   │   ├── App.jsx          # Route configuration
│   │   ├── main.jsx         # Application entry
│   │   └── index.css        # Tailwind directives
│   ├── index.html
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── models/          # User, Task, Assignment, Subtask, StudyPlan, Notification...
│   │   ├── routes/          # auth, tasks, assignments, dashboard, ai, chat, calendar...
│   │   ├── ai/              # AIProvider base, GeminiProvider, prompts, factory
│   │   ├── utils/           # JWT auth decorators, validation, response wrappers
│   │   └── __init__.py      # Flask app factory
│   ├── tests/               # 21 automated pytest test cases
│   ├── config.py            # Environment configuration
│   ├── requirements.txt
│   └── run.py               # Backend startup script
│
├── .gitignore
├── .env.example
├── README.md
└── AGENTS.md
```

---

## 5. Setup & Installation (macOS Instructions)

### Prerequisites
- macOS terminal (zsh / bash)
- Python 3.10+ (`python3 --version`)
- Node.js 18+ and npm (`node -v && npm -v`)

---

### Step 1: Clone or Navigate to Repository

```bash
cd "/Users/anmolsrivastav/Documents/gen ai project cia"
```

---

### Step 2: Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create and activate a Python virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Install required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure environment variables:
   Copy `.env.example` to `backend/.env` (or configure in the root directory):
   ```bash
   cp ../.env.example .env
   ```

5. Set your Google Gemini API key inside `backend/.env`:
   ```bash
   GEMINI_API_KEY=AIzaSy...your_actual_key...
   GEMINI_MODEL=gemini-2.5-flash
   AI_PROVIDER=gemini
   PORT=5001
   SECRET_KEY=generate_a_secure_random_key_here
   ```

6. Initialize the database and start the Flask backend:
   ```bash
   python run.py
   ```
   *The backend will start at `http://localhost:5001` and automatically initialize the SQLite database `smart_task_manager.db`.*

---

### Step 3: Frontend Setup

1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd "/Users/anmolsrivastav/Documents/gen ai project cia/frontend"
   ```

2. Install frontend dependencies:
   ```bash
   npm install
   ```

3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The web application will be accessible at `http://localhost:5173`.*

---

## 6. Running Automated Tests

Run the complete backend test suite covering authentication, password hashing, task CRUD, assignment tracking, user data isolation, and AI schema validation:

```bash
cd "/Users/anmolsrivastav/Documents/gen ai project cia/backend"
source venv/bin/activate
pytest tests/ -v
```

All 21 test cases execute in in-memory SQLite and verify:
- User registration, duplicate checks, login, and JWT validation.
- Task creation, updating, deletion, status toggling, and subtask management.
- Assignment progress calculation and deadline urgency classification.
- User data isolation (ensuring users cannot access another user's records).
- Deterministic urgency calculations and AI response validation.

---

## 7. Google Gemini API Configuration

1. Visit [Google AI Studio](https://aistudio.google.com/) and generate an API key.
2. In `backend/.env`, set:
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. If no key is set or quota is exceeded, the application gracefully falls back to deterministic urgency calculations and alerts the user without crashing.

---

## 8. Application Walkthrough & Usage

1. **Register an Account**: Visit `http://localhost:5173/register` and create your student account.
2. **Dashboard**: View high-level statistics, approaching deadlines, today's focus items, and the AI daily productivity suggestion.
3. **Natural-Language Task Creation**: Click **"Add Task with AI"** in the top navigation bar. Paste a sentence such as *"Finish Chemistry lab report by Friday 5 PM, high priority, should take 2 hours."* Review the extracted fields in the modal and confirm to save.
4. **Task & Priority Analysis**: In **My Tasks**, click **"AI Priority"** next to any item to see Gemini explain why that task deserves its priority and what immediate next step you should take.
5. **Coursework & AI Breakdown**: In **Assignments**, create an assignment (e.g. *"Build Distributed File System"*). Click **"Break Down with AI"** to decompose it into 5–8 milestones and add them directly to your assignment checklist.
6. **AI Study Planner**: Go to **AI Study Planner**, select your available hours and preferred study block, then click **"Generate AI Study Plan"**. An interactive weekly timetable is formulated and saved to the database.
7. **Conversational Assistant**: Chat with **Aura** on the **AI Assistant** page to ask questions like *"What should I work on today?"* or *"Which assignment is most urgent?"* All responses are grounded in your actual database records.
8. **Calendar & Analytics**: Track upcoming due dates on the interactive calendar and examine completion velocity trends in Analytics.

---

## 9. Future Improvements
- Browser push notifications & optional email alerts for approaching deadlines.
- Integration with Google Classroom, Canvas, or Moodle LMS APIs.
- Voice-to-text input for hands-free natural-language task creation on mobile devices.
- Multi-student study group collaboration and shared assignment milestone tracking.
