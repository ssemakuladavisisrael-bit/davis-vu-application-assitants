// Conservative UACE qualification detection. Prefer a safe follow-up over
// inventing principal passes or assuming that combination subjects were passed.
export function isSubsidiaryOnlyUace(text = "") {
  const value = String(text).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9\s'-]/g, " ");
  const subsidiaryOnly =
    /subsidiary\s+pass(?:es)?\s+only/.test(value) ||
    /only\s+subsidiary\s+pass(?:es)?\b/.test(value) ||
    /subsidiary\s+pas(?:e|es?)\s+only/.test(value) ||
    /only\s+subsidiary\s+pas(?:e|es?)\b/.test(value);
  const noPrincipal =
    /no\s+principal\s+pass(?:es)?\b/.test(value) ||
    /without\s+(?:any\s+)?principal\s+pass(?:es)?\b/.test(value);
  return subsidiaryOnly || noPrincipal;
}

// Do not infer Biology/Chemistry subsidiary grades from a combination label
// such as BCM. Only return true when the student explicitly identifies both.
export function hasBiologyAndChemistrySubsidiaries(text = "") {
  const value = String(text).toLowerCase();
  const biology = "(?:biology|bio)";
  const chemistry = "(?:chemistry|chem)";
  const joint =
    new RegExp(biology + "\\s*(?:and|&)\\s*" + chemistry + "\\s*(?:were\\s+)?(?:my\\s+)?subsidiar(?:y|ies)(?:\\s+pass(?:es)?)?").test(value) ||
    new RegExp("subsidiar(?:y|ies)\\s+(?:in\\s+)?" + biology + "\\s*(?:and|&)\\s*" + chemistry).test(value);
  const separateBio = new RegExp(biology + "\\s*(?:was\\s+)?subsidiar(?:y|ies)").test(value);
  const separateChem = new RegExp(chemistry + "\\s*(?:was\\s+)?subsidiar(?:y|ies)").test(value);
  return joint || (separateBio && separateChem);
}

export function subsidiaryOnlyGuidance({ includeHeb = false } = {}) {
  const lines = [
    "Thanks for clarifying. If you obtained **subsidiary passes only and no principal pass** in UACE, I need to be clear about your entry options.",
    "",
    "**What you can explore at VU**",
    "1. **Higher Education Certificate (HEC)-General** — VU publishes this as a one-year foundation programme. Its programme page states UACE with at least two subsidiary passes and at least five UCE credits as the direct-entry requirement. It can prepare students for further study, including progression to the Humanities and Social Sciences or Business and Management faculties, subject to the university's progression rules.",
    "   Official page: https://vu.ac.ug/programme/higher-education-certificate-hec-general-heg"
  ];
  if (includeHeb) {
    lines.push(
      "",
      "2. **Higher Education Certificate in Biological Sciences (HEB)** — this may be another route if you have at least two UACE subsidiary passes in Biology and Chemistry, plus UCE credits in English, Mathematics, Biology and Chemistry in the same sitting.",
      "   Official page: https://vu.ac.ug/programme/higher-education-certificate-in-biological-sciences-heb"
    );
  }
  lines.push(
    "",
    "**What you cannot assume you qualify for**",
    "- A bachelor's degree normally requires at least two UACE principal passes, so subsidiary passes alone do not meet the normal direct-entry requirement.",
    "- VU diploma programme pages generally require at least one principal pass, so I cannot tell you that you qualify for direct diploma entry with no principal passes.",
    "",
    "**Duration and fees**",
    "HEC-General is listed as one year. I cannot confirm the current tuition total from this reply; use the fee-structure link on the programme page or confirm the current amount with VU Admissions.",
    "",
    "**One question so I can guide you correctly:** Do you have at least five credit passes at UCE/O-Level?"
  );
  return lines.join("\\n");
}
