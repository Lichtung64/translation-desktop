# Translation Desktop

Desktop translation tool powered by LLM. A beautiful, easy-to-use Electron app for translating text using OpenAI-compatible APIs.

## Features

- **LLM-powered translation** - Translate text using OpenAI, Claude, or any OpenAI-compatible API
- **File support** - Upload `.md` or `.txt` files for translation
- **Segmented translation** - Automatically splits long texts into manageable segments
- **Context preservation** - Maintains context across segments for better translation quality
- **Pause/Resume** - Pause translation anytime and resume later
- **Export to Markdown** - Download translations as Markdown files
- **Persistent settings** - API key and preferences saved locally

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ 
- [pnpm](https://pnpm.io/) (recommended) or npm/yarn

## Installation

```bash
# Install dependencies
pnpm install
# or
npm install
```

## Development

```bash
# Start development server
pnpm dev

# Run Electron in development mode
pnpm electron:dev
```

## Build

```bash
# Build for production
pnpm electron:build
```

This will create the desktop application in the `release` folder:

- Windows: `release/win-unpacked/Translation Desktop.exe`
- macOS: `release/*.dmg`
- Linux: `release/*.AppImage`

## Configuration

On first launch, configure the following settings:

| Setting             | Description                                                  |
| ------------------- | ------------------------------------------------------------ |
| **API Key**         | Your API key (supports OpenAI, Claude, or any OpenAI-compatible API) |
| **API Endpoint**    | API URL (default: `https://api.openai.com/v1/chat/completions`) |
| **Model**           | LLM model to use (e.g., `gpt-4o`, `gpt-4o-mini`, `o1`)       |
| **Source Language** | Source text language (auto-detect supported)                 |
| **Target Language** | Target translation language                                  |

### Advanced Settings

| Setting            | Default | Description                              |
| ------------------ | ------- | ---------------------------------------- |
| Temperature        | 0.3     | Controls randomness (0-2)                |
| Max Tokens         | 4096    | Maximum tokens per response              |
| Top P              | 1       | Nucleus sampling threshold               |
| Context Window     | 3       | Number of segments to include as context |
| Segment Char Limit | 4000    | Max characters per segment               |

## Supported Languages

- English
- Chinese (中文)
- Japanese (日本語)
- Korean (한국어)
- French (Français)
- German (Deutsch)
- Spanish (Español)

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS
- **Desktop**: Electron 34
- **Build**: Vite + electron-builder
- **Database**: Local storage (IndexedDB via Dexie.js)

## License

MIT
