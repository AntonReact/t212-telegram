# T212 Telegram Bot

A self-hosted, multi-user Telegram bot for monitoring Trading 212 portfolios. Built with Node.js and PostgreSQL, it brings portfolio monitoring and scheduled updates into Telegram.

## Features

- Multi-user Trading 212 portfolio monitoring
- Scheduled portfolio data collection with configurable UTC time windows
- Market and foreign exchange integrations
- Telegram-based API setup guidance
- Application encryption initialization for sensitive data
- Automatic database migrations on startup
- PostgreSQL persistence and graceful shutdown

## Architecture

```mermaid
flowchart LR
    U[Telegram users] <--> B[Telegram bot]
    B <--> P[Portfolio service]
    S[Scheduler] --> P
    S --> B
    P <--> T[Trading 212 API]
    P <--> F[FX service]
    B <--> M[Markets service]
    M <--> T
    P <--> D[(PostgreSQL)]
```

## Getting started

### Prerequisites

- Node.js (a supported LTS release is recommended) and npm
- Docker with Docker Compose, or an existing PostgreSQL instance
- Telegram bot token from [BotFather](https://t.me/BotFather)
- Trading 212 account and API credentials

### Installation

```bash
git clone https://github.com/AntonReact/t212-telegram.git
cd t212-telegram
npm ci
cp .env.example .env
```

Generate an application encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Save the generated value as `APP_ENCRYPTION_KEY` in `.env`. Set your Telegram bot token and database connection settings. Do not commit this file.

### Configuration

| Variable | Description | Default |
| --- | --- | --- |
| `APP_ENCRYPTION_KEY` | Base64-encoded 32-byte application encryption key | Required |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token | Required |
| `ADMIN_TELEGRAM_ID` | Telegram numeric admin ID | Unset |
| `PGHOST` | PostgreSQL host | `localhost` |
| `PGPORT` | PostgreSQL port | `5432` |
| `PGUSER` | PostgreSQL username | `t212` |
| `PGPASSWORD` | PostgreSQL password | Set securely |
| `PGDATABASE` | PostgreSQL database | `t212` |
| `T212_BASE_URL` | Trading 212 API base URL | `https://live.trading212.com` |
| `FETCH_FREQUENCY_MINUTES` | Portfolio collection interval in minutes | `60` |
| `FETCH_WINDOW_START` | Start of collection window (UTC) | `00:00` |
| `FETCH_WINDOW_END` | End of collection window (UTC) | `21:00` |
| `FX_API_KEY` | Foreign exchange API key | Unset |

### Start the database and bot

**Before deployment:** update `docker-compose.yml` to use your configured PostgreSQL credentials and bind the database port to `127.0.0.1`. The original Compose configuration uses fixed development credentials. For an existing database, update its password separately.

```bash
npm run sql:start
npm start
```

The bot applies database migrations during startup. Once it is running, open your bot in Telegram and follow its available onboarding instructions. Use the minimum Trading 212 API permissions required for portfolio monitoring.

## Available scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the application |
| `npm run dev` | Start with automatic reload using nodemon |
| `npm run migrate` | Run database migrations manually |
| `npm run sql:start` | Start PostgreSQL using Docker Compose |
| `npm run sql:open` | Open the PostgreSQL CLI using the default user and database |
| `npm run sql:down` | Stop the database service |

## Project structure

```text
.
├── assets/             # Project assets
├── doc/                # Documentation
├── lib/                # Application services
├── migrations/         # Database migrations
├── scripts/            # Utility scripts
├── .env.example        # Environment configuration template
├── config.js           # Application configuration
├── docker-compose.yml  # PostgreSQL service
├── index.js            # Application entry point
└── package.json        # Dependencies and npm scripts
```

## Technology stack

Node.js, PostgreSQL 16 (Docker), Telegram Bot API, Axios, node-cron, Luxon, dotenv and tz-lookup.

## Security

- Keep API keys, bot tokens and database passwords out of version control.
- Back up the application encryption key securely; losing it may prevent recovery of encrypted data.
- Use least-privilege Trading 212 API credentials and avoid granting trading permissions for monitoring-only use.
- Restrict database access to trusted hosts and use a strong unique password.
- Review logs and database backups for sensitive data before sharing them.
- Rotate any credentials accidentally exposed in Git history.

## Disclaimer

This is an unofficial, independently developed project. It is not affiliated with or endorsed by Trading 212 or Telegram. Use at your own risk.

## License

The package metadata declares ISC. See `package.json`.
