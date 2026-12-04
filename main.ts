import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Locate the manifest that lists the quote posts for this bounty entry.
const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const manifestPath: string = join(botDir, "POSTS.json");
const rawText: string = readFileSync(manifestPath, "utf8");

// The file must be valid JSON describing an object with a posts list.
let parsed: unknown;
try {
  parsed = JSON.parse(rawText);
} catch {
  throw new Error("POSTS.json does not contain valid JSON");
}

if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
  throw new Error("POSTS.json must contain a JSON object");
}

const postsValue: unknown = (parsed as Record<string, unknown>).posts;
if (!Array.isArray(postsValue)) {
  throw new Error("POSTS.json must provide a posts array");
}

for (const item of postsValue) {
  if (typeof item !== "string") {
    throw new Error("Every entry in posts must be a string");
  }
}
const posts: string[] = postsValue as string[];

// The bounty accepts one to four quote posts per entry: an empty
// manifest is not an entry, and five posts is over the cap.
if (posts.length < 1 || posts.length > 4) {
  throw new Error("Between one and four posts must be listed");
}

// Each address must point at an X post under an explicit handle.
// The author-less /i/web/status/ form is refused: without a
// handle the one-author rule below cannot be checked at all.
const addressPattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)(?:[?#].*)?$/i;

let sharedHandle: string | null = null;
const seenIds = new Set<string>();

for (const address of posts) {
  // Reject empty entries outright instead of letting them fail the pattern vaguely.
  const trimmed: string = address.trim();
  if (trimmed.length === 0) {
    throw new Error("Post addresses must not be blank or whitespace only");
  }
  const match = addressPattern.exec(trimmed);
  if (match === null) {
    throw new Error(`Unsupported post address: ${trimmed}`);
  }
  const handle: string = match[1] as string;
  const postId: string = match[2] as string;

  // X status IDs are canonical decimals with no leading zeros; a
  // padded ID like "00111" would otherwise dodge the duplicate
  // check below while naming the same post as "111".
  if (postId === "0" || (postId.length > 1 && postId.startsWith("0"))) {
    throw new Error(`Non-canonical post id: ${postId}`);
  }

  // A single author must own every address in the list.
  const lowered = handle.toLowerCase();
  if (sharedHandle === null) {
    sharedHandle = lowered;
  } else if (sharedHandle !== lowered) {
    throw new Error("All post addresses must share one handle");
  }

  // The same post may not be submitted twice.
  if (seenIds.has(postId)) {
    throw new Error(`Duplicate post id: ${postId}`);
  }
  seenIds.add(postId);
}

// Validation passed, so hand the untouched manifest to the output folder.
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "POSTS.json"), rawText, "utf8");
