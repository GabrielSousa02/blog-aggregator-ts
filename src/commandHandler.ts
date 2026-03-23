import {readConfig, setUser} from "./config.js";
import {
  createUser,
  deleteAllUsers,
  getAllUsers,
  getUserByName
} from "./lib/db/queries/users";
import {createFeed, getAllFeeds, getFeedByUrl, createFeedFollow, getFeedFollowsForUser, deleteFeedFollow, markFeedFetched, getNextFeedToFetch} from "./lib/db/queries/feeds";
import {createPost, getPostsForUser} from "./lib/db/queries/posts";
import {fetchFeed} from "./rss.js";
import type {Feed, User} from "./lib/db/schema.js";

type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;

type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

type CommandsRegistry = {
  [cmdName: string]: CommandHandler;
};

const middlewareLoggedIn: (handler: UserCommandHandler) => CommandHandler =
  (handler) => async (cmdName, ...args) => {
    const config = readConfig();
    const user = await getUserByName(config.currentUserName);
    if (!user) {
      throw new Error("Current user not found");
    }
    await handler(cmdName, user, ...args);
  };

async function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
): Promise<void> {
  registry[cmdName] = handler;
}

async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`Unknown command: ${cmdName}`);
  }
  await handler(cmdName, ...args);
}

async function handlerLogin(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    process.exit(1)
    // throw new Error("login requires a username argument");
  }
  try {
    const user = await getUserByName(args[0]);
    if (!user) {
      throw new Error("User not found");
    }
    setUser(user.name);
    console.log(`User set to: ${user.name}`);
  } catch (e) {
    console.log(e)
    throw (e)
  }
}

async function handlerRegister(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0 || args.length > 1) {
    process.exit(1)
    // throw new Error("login requires a username argument");
  }
  try {
    const createdUser = await createUser(args[0]);
    setUser(createdUser.name)
    console.log("User created:")
    console.log(createdUser)
    console.log(`User set to: ${createdUser.name}`);
  } catch (e) {
    console.log(e)
    throw (e)
  }
}

async function handlerGetAllUsers(cmdName: string, ...args: string[]): Promise<void> {
  try {
    const users = await getAllUsers();
    const config = readConfig();
    users.forEach(user => {
      if (user.name === config.currentUserName) {
        console.log(`* ${user.name} (current)`);
      } else {
        console.log(`* ${user.name}`);
      }
    })
  } catch (e) {
    console.log(e)
  }
}

async function reset(cmdName: string, ...args: string[]): Promise<void> {
  try {
    await deleteAllUsers();
    process.exit(0);
  } catch (e) {
    console.log(e)
    throw (e)
  }
}

function parseDuration(durationStr: string): number {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if (!match) {
    throw new Error(`Invalid duration: ${durationStr}`);
  }
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case "ms": return value;
    case "s": return value * 1000;
    case "m": return value * 60 * 1000;
    case "h": return value * 60 * 60 * 1000;
    default: throw new Error(`Unknown unit: ${unit}`);
  }
}

async function scrapeFeeds(): Promise<void> {
  const feed = await getNextFeedToFetch();
  if (!feed) {
    console.log("No feeds to fetch.");
    return;
  }
  await markFeedFetched(feed.id);
  console.log(`Fetching feed: ${feed.name} (${feed.url})`);
  const rssFeed = await fetchFeed(feed.url);
  for (const item of rssFeed.items) {
    const publishedAt = item.pubDate ? new Date(item.pubDate) : null;
    try {
      await createPost(
        item.title,
        item.link,
        item.description || null,
        publishedAt,
        feed.id
      );
    } catch (e: any) {
      if (e?.code === "23505") {
        // duplicate URL, skip
        continue;
      }
      console.error(`Error saving post "${item.title}": ${e.message}`);
    }
  }
}

function handleError(err: unknown): void {
  console.error(err instanceof Error ? err.message : err);
}

async function handlerAgg(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length !== 1) {
    console.error("Usage: agg <time_between_reqs>");
    process.exit(1);
  }
  const timeBetweenRequests = parseDuration(args[0]);
  console.log(`Collecting feeds every ${args[0]}`);

  scrapeFeeds().catch(handleError);

  const interval = setInterval(() => {
    scrapeFeeds().catch(handleError);
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

function printFeed(feed: Feed, user: User): void {
  console.log(`* ID:        ${feed.id}`);
  console.log(`* Created:   ${feed.createdAt}`);
  console.log(`* Updated:   ${feed.updatedAt}`);
  console.log(`* Name:      ${feed.name}`);
  console.log(`* URL:       ${feed.url}`);
  console.log(`* User:      ${user.name}`);
}

async function handlerAddFeed(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 2) {
    console.error("Usage: addfeed <name> <url>");
    process.exit(1);
  }
  const [name, url] = args;
  const feed = await createFeed(name, url, user.id);
  printFeed(feed, user);
  const feedFollow = await createFeedFollow(user.id, feed.id);
  console.log(`${feedFollow.userName} is now following ${feedFollow.feedName}`);
}

async function handlerFollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 1) {
    console.error("Usage: follow <url>");
    process.exit(1);
  }
  const [url] = args;
  const feed = await getFeedByUrl(url);
  if (!feed) {
    throw new Error("Feed not found");
  }
  const feedFollow = await createFeedFollow(user.id, feed.id);
  console.log(`${feedFollow.userName} is now following ${feedFollow.feedName}`);
}

async function handlerFollowing(cmdName: string, user: User, ...args: string[]): Promise<void> {
  const follows = await getFeedFollowsForUser(user.id);
  for (const follow of follows) {
    console.log(`* ${follow.feedName}`);
  }
}

async function handlerListFeeds(cmdName: string, ...args: string[]): Promise<void> {
  const feedsList = await getAllFeeds();
  for (const feed of feedsList) {
    console.log(`* Name:      ${feed.feedName}`);
    console.log(`* URL:       ${feed.feedUrl}`);
    console.log(`* User:      ${feed.userName}`);
    console.log();
  }
}

async function handlerUnfollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length !== 1) {
    console.error("Usage: unfollow <url>");
    process.exit(1);
  }
  const [url] = args;
  await deleteFeedFollow(user.id, url);
  console.log(`${user.name} unfollowed ${url}`);
}

async function handlerBrowse(cmdName: string, user: User, ...args: string[]): Promise<void> {
  const limit = args.length > 0 ? parseInt(args[0], 10) : 2;
  if (isNaN(limit) || limit < 1) {
    console.error("Usage: browse [limit]");
    process.exit(1);
  }
  const userPosts = await getPostsForUser(user.id, limit);
  for (const post of userPosts) {
    console.log(`* ${post.title}`);
    console.log(`  ${post.url}`);
    if (post.description) {
      console.log(`  ${post.description}`);
    }
    if (post.publishedAt) {
      console.log(`  Published: ${post.publishedAt}`);
    }
    console.log();
  }
}

export {
  CommandHandler,
  CommandsRegistry,
  registerCommand,
  runCommand,
  middlewareLoggedIn,
  handlerLogin,
  handlerRegister,
  handlerGetAllUsers,
  handlerAgg,
  handlerAddFeed,
  handlerFollow,
  handlerFollowing,
  handlerUnfollow,
  handlerListFeeds,
  handlerBrowse,
  reset,
};
