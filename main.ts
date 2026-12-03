// Entry program for make.fun bounty boost-x-daily-20261203-0800.
//
// The entry is the list of X post addresses in POSTS.json beside this file.
// This program checks that list has the shape the bounty accepts and then
// copies it unchanged into the output directory. It runs twice in the
// sandbox and must emit identical bytes both times, so it reads nothing
// from the clock, from randomness, or from the network.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
const parsed: unknown = JSON.parse(raw);

if (typeof parsed !== "object" || parsed === null || !("posts" in parsed)) {
  throw new Error('POSTS.json must look like {"posts": [...]}');
}
const posts = (parsed as { posts: unknown }).posts;
if (!Array.isArray(posts) || posts.some((p) => typeof p !== "string")) {
  throw new Error("POSTS.json posts must be a list of address strings");
}
if (posts.length > 4) {
  throw new Error(`POSTS.json names ${posts.length} posts; at most 4 are taken`);
}

// Accept only address forms the house reads: x.com or twitter.com (www. or
// mobile. allowed), /<handle>/status/<digits> or /i/web/status/<digits>,
// with any query or fragment ignored. Every post must come from one X
// account and no post id may repeat, so a typo fails here, not at the gate.
const ADDRESS =
  /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:([A-Za-z0-9_]{1,15})\/status|i\/web\/status)\/(\d+)(?:[?#].*)?$/;
const seenIds = new Set<string>();
let handle: string | null = null;
for (const address of posts as string[]) {
  const m = ADDRESS.exec(address.trim());
  if (!m) {
    throw new Error(`not an X post address the house reads: ${address}`);
  }
  const postHandle = m[1] ?? null;
  const postId = m[2];
  if (seenIds.has(postId)) {
    throw new Error(`post ${postId} is named twice`);
  }
  seenIds.add(postId);
  if (postHandle !== null) {
    if (handle === null) {
      handle = postHandle.toLowerCase();
    } else if (handle !== postHandle.toLowerCase()) {
      throw new Error("posts must all come from one X account");
    }
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), raw);
