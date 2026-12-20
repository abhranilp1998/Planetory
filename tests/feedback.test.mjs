import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { objects, sourceFileFor } from "../dist/cosmic-objects.js";
import { displayName } from "../dist/object-details.js";
import { feedbackLinks } from "../dist/feedback.js";

const base = "https://github.com/abhranilp1998/Planetory";
test("Feedback opens the relevant source file for every catalog entry", () => {
  const examples = {
    earth: "astronomy.js",
    "trappist-1-e": "astronomy.js",
    "kepler-186-star": "cosmic-objects.js",
    "kepler-32": "measured-systems.js",
    "kepler-32-c": "measured-systems.js",
    "kepler-90": "measured-systems.js",
    "kepler-90-star": "measured-systems.js",
    "kepler-90-c": "measured-systems.js",
    andromeda: "cosmic-catalog.js",
    sun: "stars.js",
    jades: "fields.js",
    pinwheel: "galaxies.js",
  };
  for (const [id, file] of Object.entries(examples)) {
    assert.equal(sourceFileFor(objects.get(id)), file);
  }
  for (const record of objects.values()) {
    const topic = displayName(record);
    const file = sourceFileFor(record);
    const source = readFileSync(
      new URL("../dist/" + file, import.meta.url),
      "utf8",
    );
    assert.ok(
      (file === "measured-systems.js" &&
        source.includes(
          (record.system || objects.get(record.parent).system).name.replace(
            "Kepler-90",
            "KOI-351",
          ),
        )) ||
        source.includes(record.id) ||
        source.includes(record.name) ||
        (record.starType && record.id === record.parent + "-star") ||
        (record.body?.letter && source.includes(record.parent)),
      record.id,
    );
    const links = feedbackLinks({ topic, file });
    assert.equal(links.edit, base + "/edit/main/dist/" + file);
    const issue = new URL(links.issue);
    assert.equal(issue.origin + issue.pathname, base + "/issues/new");
    assert.equal(issue.searchParams.get("body"), "**View** " + topic + "\n\n");
    assert.equal(links.guide, base + "/blob/main/CONTRIBUTING.md");
  }
  assert.ok(statSync(new URL("../CONTRIBUTING.md", import.meta.url)).isFile());
});

test("Feedback links keep special characters inside a single subject or issue body", () => {
  const topic = "Mars & Earth? #1\u2604&cc=test";
  const links = feedbackLinks({ topic, file: "astronomy.js" });
  const mail = new URL(links.email);
  assert.equal(mail.protocol, "mailto:");
  assert.match(mail.pathname, /^[^@\s]+@[^@\s]+\.[A-Za-z]+$/);
  assert.deepEqual(
    [...mail.searchParams],
    [["subject", "Orbital Atlas feedback · " + topic]],
  );
  assert.deepEqual([...new URL(links.issue).searchParams.keys()], ["body"]);
  for (const page of ["index", "cosmos"]) {
    const html = readFileSync(
      new URL("../dist/" + page + ".html", import.meta.url),
      "utf8",
    );
    assert.match(html, /id="feedback"[^>]*aria-haspopup="dialog"/);
    assert.match(html, /href="\.\/feedback\.css/);
  }
});
