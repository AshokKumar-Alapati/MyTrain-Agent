# MyTrain-Agent

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Run the app

Use Node.js 20.19+ or 22.12+. Run the commands below from the project root.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` in the project root and set your API keys:

   ```env
   ANTHROPIC_API_KEY=your_anthropic_api_key
   IRCTC_API_KEY=your_irctc_api_key
   ANTHROPIC_MODEL=claude-sonnet-5-6
   ```

   Keep real keys in `.env` only; do not commit them.

3. In the first terminal, start the backend:

   ```sh
   npm run start-server
   ```

   The API server listens on [http://localhost:3001](http://localhost:3001).

4. In a second terminal, start the frontend:

   ```sh
    npm run dev
   ```

   Vite serves the frontend at [http://localhost:5173](http://localhost:5173).

5. Open [http://localhost:5173](http://localhost:5173) and use the chat panel.

The microphone button inserts recognized speech into the question field; it is not sent until you press **Send**. Voice input requires a browser with Web Speech API support and microphone permission.

## Project structure

- `frontend/src/`: React app, styles, API client, and reusable UI components in `frontend/src/components/`
- `frontend/public/`: static images and icons
- `backend/server.js`: Express API routes and agent orchestration
- `backend/tools.js`: railway tool schemas and execution handlers

## Train queries

MyTrain-Agent handles supported train and station questions by selecting the relevant tool for the request. Alternative-train search is used only when you ask for alternatives or say you may miss a train.
Relative time filters distinguish past windows (for example, "last hour") from future windows ("next hour"). Route and timetable results show scheduled departure times and do not confirm that a train actually departed.

- Live train running status: `/api/v1/live/:trainNo`
- Trains between stations: `/api/v1/trains/search` (uses the current date when no journey date is specified)
- Trains filtered by their running days: filters the route-search results using each train's `runningDays`
- Station timetable: `/api/v1/trains/stations/:code/timetable/:date` (uses the current date when no date is specified)
- Seat availability: `/api/v1/trains/:trainNo/availability`
- Fare lookup: `/api/v1/trains/:trainNo/fare`
- Cancelled trains: `/api/v1/trains/cancelled`
- Vacant seats after chart preparation: `/api/v1/trains/:trainNo/chart-vacant`
- PNR status: `/api/v1/pnr/:pnr`

Availability questions need origin, destination, class, and quota; the API date format is `DD-MM-YYYY`. Fare questions need origin and destination; class and quota default to all classes and general quota when omitted. Chart-vacancy questions need a boarding station and journey date in `YYYY-MM-DD` format.
Station timetable questions need a station code; dates use `YYYY-MM-DD` and default to the current India Standard Time date.

## Image credit

The header uses “LGD WAP7 30306” by Pramath S.B. from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:LGD_WAP7_30306.jpg), licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); it is cropped with a contrast overlay. The Response background uses “02423 Dibrugarh Rajdhani (COVID-19 AC Special) departing Katihar” by Raj495314 (current version by Bjankuloski06), from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:02423_Dibrugarh_Rajdhani_(COVID-19_AC_Special)_departing_Katihar.jpg), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); it is cropped and lightened for readability.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
