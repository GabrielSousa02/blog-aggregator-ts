import { XMLParser } from "fast-xml-parser";

interface RSSItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

interface RSSFeed {
  title: string;
  link: string;
  description: string;
  items: RSSItem[];
}

async function fetchFeed(url: string): Promise<RSSFeed> {
  const response = await fetch(url, {
    headers: { "User-Agent": "gator" },
  });
  const text = await response.text();

  const parser = new XMLParser();
  const parsed = parser.parse(text);

  const channel = parsed?.rss?.channel;
  if (!channel) {
    throw new Error("Missing channel in RSS feed");
  }

  const { title, link, description } = channel;
  if (!title || !link || !description) {
    throw new Error("Missing required fields (title, link, description) in RSS channel");
  }

  let rawItems: unknown[] = [];
  if (Array.isArray(channel.item)) {
    rawItems = channel.item;
  } else if (channel.item) {
    rawItems = [channel.item];
  }

  const items: RSSItem[] = rawItems.filter((item: any) =>
    item.title && item.link && item.description && item.pubDate
  ) as RSSItem[];

  return { title, link, description, items };
}

export { RSSFeed, RSSItem, fetchFeed };
