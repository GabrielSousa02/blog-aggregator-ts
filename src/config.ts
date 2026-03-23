import fs from "fs";
import os from "os";
import path from "path";


type Config = {
  dbUrl: string,
  currentUserName: string,
}

function getConfigFilePath(): string {
  const homePath = os.homedir();

  return path.join(...[homePath, ".gatorconfig.json"]);
}

function writeConfig(cfg: Config): void {
  const filePath = getConfigFilePath();

  const parsed_cfg = {
    current_user_name: cfg.currentUserName,
    db_url: cfg.dbUrl,
  }

  fs.writeFileSync(filePath, JSON.stringify(parsed_cfg));
}

function validateConfig(rawConfig: any): Config {
  const raw = JSON.parse(rawConfig);

  if (raw === null) {
    throw new Error("Invalid config: can't read null");
  }

  if (typeof raw.db_url !== "string") {
    throw new Error("Invalid config: db_url is required and must be a string");
  }

  const config = {
    dbUrl: raw.db_url,
  } as Config;

  if (raw.current_user_name) {
    config.currentUserName = raw.current_user_name;
  }

  return config;
}

export function readConfig() {
  const filePath = getConfigFilePath();

  const rawConfig = fs.readFileSync(filePath, { encoding: "utf-8" })
  const cfg = validateConfig(rawConfig);

  return cfg;
}

export function setUser(currentUserName: string) {
  const cfg = readConfig()

  cfg.currentUserName = currentUserName;

  writeConfig(cfg);
}


