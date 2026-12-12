# StudyMate AI — Firebase Edition

This version uses Firebase Authentication + Cloud Firestore for student accounts and saved study data. Gemini AI remains in the FastAPI backend.

## 1. Configure Firebase in the root `.env`

Create a file named `.env` beside `package.json` (or update the existing one). Copy the matching values from Firebase Console → Project settings → General → Your apps → Web app → SDK setup and configuration.

```env
VITE_FIREBASE_API_KEY=YOUR_WEB_APP_API_KEY
VITE_FIREBASE_AUTH_DOMAIN=studymate-ai-c2925.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=studymate-ai-c2925
VITE_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID=YOUR_SENDER_ID
VITE_FIREBASE_APP_ID=YOUR_WEB_APP_APP_ID
VITE_API_URL=http://127.0.0.1:8000
```

Use the exact values displayed for your Firebase web app. These Firebase web configuration values are intended for client-side app configuration; never use or share a Firebase service-account private key in the frontend.

Keep `backend/.env` separately:
```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.8-flash
```

Do not upload either `.env` file publicly or paste secret keys into chat.

## 2. Enable Firebase Authentication

Firebase Console → Authentication → Sign-in method → Email/Password → Enable → Save.

## 3. Publish Firestore security rules

Firebase Console → Firestore Database → Rules. Replace the editor contents with the complete contents of `firestore.rules` in this project, then click **Publish**.

These rules let each signed-in student read and write only their own documents under `users/{their-user-id}/...`. Do not use public test rules.

## 4. Install frontend dependencies

Open a terminal in the folder containing `package.json`:
```bash
npm install
npm run dev
```
Open `http://localhost:5153`.

If Vite is already running, stop it with Ctrl+C before restarting after changing `.env`.

## 5. Start the AI backend

Open a second terminal:
```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Keep this terminal running. Check `http://127.0.0.1:8000/`; it should return a status message.

## Features

- Email/password registration and sign-in with Firebase Authentication
- Private per-user Firestore storage for Smart Notes, Study Planner tasks, and saved Flashcard sets
- AI Study Chat, quiz generation, and flashcard generation through FastAPI + Gemini
- Dashboard, search, progress counts, and dark/light theme

## Important

- This app does not use Supabase. You do not need the old Supabase project for this version.
- New accounts are created in Firebase Authentication. Old Supabase accounts do not automatically transfer; create a new StudyMate account.
- Firestore data is stored in `users/{uid}/notes`, `users/{uid}/tasks`, and `users/{uid}/flashcards`.
- The Gemini API key stays in `backend/.env`; it is not exposed to the browser.
- The backend currently runs locally. Public deployment requires hosting the backend and setting `VITE_API_URL` to its HTTPS URL.
