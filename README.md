# Virtual Acids and Bases Lab

A high-fidelity, interactive virtual laboratory simulation designed to teach the properties of acids and bases using natural and LITMUS PAPER. This application features a realistic physics-based interaction system, allowing students to perform experiments in a safe, digital environment.

## 🧪 Experiment Overview

The lab is divided into three core activities that guide students through the scientific method of observation and classification.

### Activity 1: Natural Indicator (Hibiscus)
- **Extraction**: Prepare a natural indicator by grinding Hibiscus petals using a mortar and pestle.
- **Filtration**: Filter the extract through a funnel and filter paper into a Empty Beaker.
- **Testing**: Use the indicator to test various household solutions and observe the color changes (Red for Acids, Green for Bases).

### Activity 2: LITMUS PAPER (Litmus)
- **Direct Testing**: Use Red and Blue litmus paper to test a wide range of household substances.
- **Observation**: Record the reaction of each sample to determine its nature (Acidic, Basic, or Neutral).
- **Data Management**: Fill out an integrated observation table to track experimental results.

### Activity 3: Classification & Analysis
- **Conclusion**: Analyze the results from previous activities to classify solutions.
- **Sorting**: Categorize the tested household solutions into three distinct groups:
  - Acidic Household Solutions
  - Basic Household Solutions
  - Neither Acidic nor Basic (Neutral)

## 🛠️ Key Features

- **Realistic Apparatus**: Interactive beakers, test tubes, droppers, and more, each with custom SVG visuals and fluid animations.
- **Physics-Based Drag & Drop**: Built with `@dnd-kit`, featuring realistic snapping, tilting during pouring, and collision zones.
- **Simulation Engine**: Custom React hooks manage state for liquid levels, chemical reactions, and agitation levels.
- **Premium UI**: Modern, responsive design using Vanilla CSS, featuring glassmorphism, smooth transitions, and intuitive controls.

## 🎙️ Voice Assistant (hands-free mode)

Learners who cannot use their hands, or cannot use a mouse or touch screen, can run every experiment by voice.

- **Turn it on** with the microphone button in the voice panel at the top right of the workbench (next to the cabinet), the shortcut **Alt+V**, or by opening the lab with `?voice=on` in the address (for example `http://localhost:5173/?voice=on`). Once it is on, it stays on for that browser, so a helper only has to set it up once. The browser asks for microphone permission the first time.
- **Numbered apparatus**: every visible item gets a yellow number (shown even when voice is off; use "Hide numbers" in the panel to remove them). Learners can use the number ("move 3 onto 7") or the name ("put the lemon juice dropper in test tube 2"). If several items match, the assistant reads the choices and waits for a number.
- **Real lab rules**: voice commands drive a virtual hand (a blue circle) that drags the apparatus with the same pointer gestures as a mouse. Pouring, contamination warnings, the sink and the trash all behave exactly as they do with a mouse.
- **Spoken feedback**: it reads the current step, the hints, lab warnings and dialog boxes aloud, and announces when each step is complete.
- **Focused on this experiment**: it answers questions about acids, bases, neutral solutions, pH, litmus and the hibiscus indicator ("what is an indicator", "what does blue litmus do", "why grind the petals"). It never tells learners whether a lab sample is an acid or a base. Instead it explains how to test it. Anything unrelated gets a polite reply steering back to the experiment.
- **Typed commands**: the same commands can be typed into the box in the panel. This helps learners with speech difficulties who use switch access or an on-screen keyboard.

Example commands (say "help" for the full list on screen):

| Goal | Say |
| --- | --- |
| Find things | "what is on the bench", "what is 4", "open the cabinet" |
| Move apparatus | "take out the mortar", "move 6 onto 2", "put 5 away", "throw away 9", "rinse 6" |
| Fine control | "pick up 3", "a little left", "up", "over 7", "drop", "put it back" |
| Actions | "squeeze 4", "tear 2" (litmus booklet), "dip 8", "fold 11", "grind", "stir 6", "shake 6" |
| Results table | "open the table", "record vinegar red litmus red", "record vinegar is acid", "verify vinegar" |
| Guidance | "what next", "hint", "read all steps", "repeat", "speak slower" |
| Ask about the science | "what is an acid", "what is an indicator", "what does red litmus do", "how do I know if it is a base" |
| Lab | "undo", "redo", "reset", "next activity", "activity 3", "okay", "go to sleep", "wake up" |

Speech recognition uses the browser's built-in Web Speech API, so it works in **Google Chrome and Microsoft Edge**. In Chrome the audio is processed by Google's speech service, so it needs an internet connection. In Firefox, the typed-command box and the spoken replies still work.

The code lives in `src/features/voice-assistant`: `commandParser.ts` turns sentences into intents, `labKnowledge.ts` holds the topic answers, `virtualHand.ts` sends the pointer events, `useSpeech.ts` wraps speech recognition and text-to-speech, and `components/VoiceAssistant.tsx` runs the commands and draws the panel and number badges.

## 🏗️ Technical Architecture (2025 Standard)

The project follows a modular, feature-based architecture to ensure scalability and maintainability:

- **`src/app`**: Global layout and application-level configuration.
- **`src/features`**: Functional modules isolated by domain:
  - `apparatus`: Reusable laboratory instruments and tools.
  - `lab-simulation`: Core simulation logic, physics, and canvas rendering.
  - `activities`: Activity-specific UI components and instructions.
- **`src/shared`**: Centralized types, constants, hooks, and utility functions.

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- npm or yarn

### Installation
1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## 📜 Tech Stack
- **Framework**: React 18+ (TypeScript)
- **Build Tool**: Vite
- **Interaction**: @dnd-kit
- **Icons**: Lucide-React
- **UI Components**: Ant Design (for modals and complex inputs)
- **Styling**: Vanilla CSS (Custom tokens)

---
Developed by **CEMASTEA Engineering**
