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
