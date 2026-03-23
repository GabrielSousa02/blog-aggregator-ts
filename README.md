# Gator - Blog Aggregator CLI

A command-line RSS feed aggregator built with TypeScript. Gator lets you register users, subscribe to RSS feeds, automatically fetch and store posts, and browse them from your terminal.

## Prerequisites

- Node.js 22+
- PostgreSQL

## Setup

1. Install dependencies:

```sh
npm install
```

1. Create a PostgreSQL database:

```sh
createdb gator
```

1. Create a config file at `~/.gatorconfig.json`:

```json
{
  "db_url": "postgres://localhost:5432/gator"
}
```

1. Run database migrations:

```sh
npx drizzle-kit push
```

## Usage

```sh
npm start -- <command> [args...]
```

## Commands

### User Management

| Command | Description |
|---------|-------------|
| `register <name>` | Create a new user and set them as the current user |
| `login <name>` | Switch to an existing user |
| `users` | List all users (marks the current user) |
| `reset` | Delete all users (and all associated data via cascade) |

### Feed Management

| Command | Description |
|---------|-------------|
| `addfeed <name> <url>` | Add a new RSS feed and automatically follow it (requires login) |
| `feeds` | List all feeds in the database |

### Following

| Command | Description |
|---------|-------------|
| `follow <url>` | Follow an existing feed by URL (requires login) |
| `unfollow <url>` | Unfollow a feed by URL (requires login) |
| `following` | List all feeds the current user is following (requires login) |

### Aggregation & Browsing

| Command | Description |
|---------|-------------|
| `agg <interval>` | Start a long-running loop that fetches feeds at the given interval (e.g. `1m`, `30s`, `1h`). Stop with Ctrl+C |
| `browse [limit]` | Show the latest posts from followed feeds. Defaults to 2 posts (requires login) |

## Examples

```sh
# Register and become the current user
npm start -- register alice

# Add a feed
npm start -- addfeed "Boot.dev Blog" "https://www.wagslane.dev/index.xml"

# Start fetching posts every 2 minutes (leave running in a separate terminal)
npm start -- agg 2m

# Browse the latest 5 posts
npm start -- browse 5

# Follow/unfollow feeds
npm start -- follow "https://www.wagslane.dev/index.xml"
npm start -- unfollow "https://www.wagslane.dev/index.xml"
npm start -- following
```
