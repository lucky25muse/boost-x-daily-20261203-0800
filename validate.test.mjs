// Regression tests for the POSTS.json preflight in main.ts.
// Each case runs the real entrypoint in a temp dir and checks
// its exit code and, on success, that the manifest is copied
// byte for byte. Run: node validate.test.mjs
import assert from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const entry = new URL(".", import.meta.url).pathname;
const post = (handle, id) => `https://x.com/${handle}/status/${id}`;

function run(manifest) {
  const dir = mkdtempSync(join(tmpdir(), "boost-validate-"));
  const bot = join(dir, "bot");
  const out = join(dir, "out");
  execFileSync("mkdir", ["-p", bot]);
  writeFileSync(join(bot, "POSTS.json"), typeof manifest === "string" ? manifest : JSON.stringify(manifest));
  try {
    execFileSync("node", [join(entry, "main.ts")], {
      env: { ...process.env, MAKEFUN_BOT_DIR: bot, MAKEFUN_OUTPUT_DIR: out },
      stdio: "pipe",
    });
    return { ok: true, copied: readFileSync(join(out, "POSTS.json"), "utf8") };
  } catch (err) {
    return { ok: false, stderr: String(err.stderr || err.message) };
  }
}

const good3 = { posts: [post("lucky25muse", 111), post("lucky25muse", 222), post("lucky25muse", 333)] };
const r1 = run(good3);
assert.ok(r1.ok, "three handled posts pass");
assert.strictEqual(r1.copied, JSON.stringify(good3), "manifest copied byte for byte");
console.log("PASS valid three-post manifest");

const good4 = { posts: [...good3.posts, post("lucky25muse", 444)] };
assert.ok(run(good4).ok, "four posts pass (the cap)");
console.log("PASS four-post cap boundary");

assert.ok(!run({ posts: [] }).ok, "empty manifest is refused: the contract wants 1-4 posts");
console.log("PASS empty manifest refused");

assert.ok(!run({ posts: [...good4.posts, post("lucky25muse", 555)] }).ok, "five posts refused");
console.log("PASS five posts refused");

assert.ok(!run({ posts: ["https://x.com/i/web/status/111"] }).ok, "author-less /i/web/status/ URL refused");
assert.ok(!run({ posts: [post("lucky25muse", 111), "https://x.com/i/web/status/222"] }).ok, "mixed handled + author-less refused");
console.log("PASS author-less URLs refused");

assert.ok(!run({ posts: [post("lucky25muse", 111), post("someoneelse", 222)] }).ok, "mixed authors refused");
assert.ok(!run({ posts: [post("lucky25muse", 111), post("lucky25muse", 111)] }).ok, "duplicate post id refused");
assert.ok(!run({ posts: ["  "] }).ok, "blank address refused");
assert.ok(!run("{not json").ok, "malformed JSON refused");
console.log("PASS mixed authors, duplicates, blanks, malformed JSON refused");

assert.ok(!run({ posts: [post("lucky25muse", "0111")] }).ok, "zero-padded post id refused");
assert.ok(!run({ posts: [post("lucky25muse", 111), post("lucky25muse", "0111")] }).ok, "padded duplicate cannot dodge the duplicate check");
assert.ok(!run({ posts: [post("lucky25muse", 0)] }).ok, "zero post id refused");
console.log("PASS non-canonical post ids refused");

console.log("ALL VALIDATE TESTS PASS");
