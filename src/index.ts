import {
  registerCommand,
  runCommand,
  handlerLogin,
  handlerRegister, reset, handlerGetAllUsers, handlerAgg, handlerAddFeed, handlerFollow, handlerFollowing, handlerUnfollow, handlerListFeeds, handlerBrowse, middlewareLoggedIn
} from "./commandHandler.js";
import type { CommandsRegistry } from "./commandHandler.js";

async function main() {
  const registry: CommandsRegistry = {};
  await registerCommand(registry, "login", handlerLogin);
  await registerCommand(registry, "register", handlerRegister);
  await registerCommand(registry, "users", handlerGetAllUsers);
  await registerCommand(registry,"reset", reset);
  await registerCommand(registry, "agg", handlerAgg);
  await registerCommand(registry, "addfeed", middlewareLoggedIn(handlerAddFeed));
  await registerCommand(registry, "follow", middlewareLoggedIn(handlerFollow));
  await registerCommand(registry, "following", middlewareLoggedIn(handlerFollowing));
  await registerCommand(registry, "unfollow", middlewareLoggedIn(handlerUnfollow));
  await registerCommand(registry, "feeds", handlerListFeeds);
  await registerCommand(registry, "browse", middlewareLoggedIn(handlerBrowse));

  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error("Usage: gator <command> [args...]");
    process.exit(1);
  }

  const [cmdName, ...cmdArgs] = args;
  try {
    await runCommand(registry, cmdName, ...cmdArgs);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }

  process.exit(0);
}

await main();
