import test from "node:test";
import assert from "node:assert/strict";
import { isSubsidiaryOnlyUace, hasBiologyAndChemistrySubsidiaries, subsidiaryOnlyGuidance } from "../qualification-guidance.js";

test("recognises the exact student wording with a common spelling mistake", () => {
  const text = "I did BCM ICT wat can i do on campus i got only subsidiary pases";
  assert.equal(isSubsidiaryOnlyUace(text), true);
});

test("recognises standard subsidiary-only wording and no-principal wording", () => {
  assert.equal(isSubsidiaryOnlyUace("I have subsidiary passes only"), true);
  assert.equal(isSubsidiaryOnlyUace("I got no principal passes"), true);
  assert.equal(isSubsidiaryOnlyUace("I passed two principal subjects"), false);
});

test("does not infer Biology and Chemistry subsidiary grades from BCM", () => {
  assert.equal(hasBiologyAndChemistrySubsidiaries("I did BCM ICT and got subsidiary passes only"), false);
});

test("recognises explicit Biology and Chemistry subsidiary grades", () => {
  assert.equal(hasBiologyAndChemistrySubsidiaries("Biology and Chemistry were my subsidiary passes"), true);
  assert.equal(hasBiologyAndChemistrySubsidiaries("I got subsidiary in Biology and Chemistry"), true);
  assert.equal(hasBiologyAndChemistrySubsidiaries("Biology was subsidiary and Chemistry was subsidiary"), true);
});

test("subsidiary-only response recommends HEC and never implies direct degree or diploma entry", () => {
  const reply = subsidiaryOnlyGuidance();
  assert.match(reply, /Higher Education Certificate \(HEC\)-General/);
  assert.match(reply, /at least five UCE credits/);
  assert.match(reply, /do NOT meet|do not meet|do not meet the normal direct-entry requirement/i);
  assert.match(reply, /cannot tell you that you qualify for direct diploma entry/i);
  assert.doesNotMatch(reply, /Bachelor of Science in Information Technology|Bachelor of Business Administration/);
});

test("HEB is omitted unless Biology and Chemistry subsidiary grades are explicit", () => {
  const ordinary = subsidiaryOnlyGuidance();
  const science = subsidiaryOnlyGuidance({ includeHeb: true });
  assert.doesNotMatch(ordinary, /Higher Education Certificate in Biological Sciences/);
  assert.match(science, /Higher Education Certificate in Biological Sciences/);
  assert.match(science, /UACE subsidiary passes in Biology and Chemistry/);
});
