# Minizai

Minizai is a minimalist desktop pet application built with Electron. It features a customizable companion that lives on your screen with realistic physics, stats management, and interactive behaviors.

## Features

- Physics-based movement and interaction.
- Customizable appearance including size, color tint, and custom sprite assets.
- Interactive stats system (Hunger, Happiness, Energy).
- Minimalist UI with keyboard shortcuts for quick access.
- System tray integration for background operation.
- Auto-start on boot support.
- Fully configurable hitboxes and collision settings.

## Getting Started

### Prerequisites

- Node.js (version 16 or higher recommended)
- npm or yarn

### Installation

1. Clone the repository or download the source code.
2. Navigate to the project directory in your terminal.
3. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

To start Minizai in development mode:
```bash
npm start
```

### Building for Production

To create a standalone executable for your operating system:
```bash
npm run build
```

## Configuration

The application settings can be accessed through the Control Center. You can open it via the system tray menu or by using the global shortcut.

### Keyboard Shortcuts

- Control + Shift + P: Toggle pet visibility.
- Control + Shift + D: Open Settings / Control Center.
- Control + Shift + K: Toggle Stats panel.
- Control + Shift + L: Toggle Quick Controls.
- Control + Shift + Q: Quit application.

## Customization

You can replace the default pet sprites by placing your own PNG files in the assets directory and updating the "Default Image Path" in the settings menu. The application supports transparent backgrounds for a seamless desktop experience.

## Technical Details

Minizai uses Electron for the desktop environment and a custom physics engine implemented in vanilla JavaScript. Settings are persisted locally in a JSON file within the user data directory.

## License

This project is open-source and available under the MIT License.
