import test from "node:test";
import assert from "node:assert/strict";
import { categoryFor } from "../source-sync.js";

test("programme pages stay programmes even when they include tuition and fee sections", () => {
  assert.equal(
    categoryFor(
      "https://vu.ac.ug/programme/bachelor-of-nursing-science",
      "Bachelor of Nursing Science",
      "Admission requirements. Tuition & Fees. Download fee structure."
    ),
    "programme"
  );
});

test("fee and admissions landing pages retain their own categories", () => {
  assert.equal(categoryFor("https://vu.ac.ug/fees", "Tuition and Fees", "Programme details"), "fees");
  assert.equal(categoryFor("https://vu.ac.ug/admissions", "Admissions", "Available programmes"), "admission");
});

test("news and scholarship pages are not swallowed by generic page content", () => {
  assert.equal(categoryFor("https://vu.ac.ug/news-blog/all-news", "All News", "Tuition fees are available"), "news");
  assert.equal(categoryFor("https://vu.ac.ug/scholarships", "Scholarships", "Programme information"), "scholarship");
});
