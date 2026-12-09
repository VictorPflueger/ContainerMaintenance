// Every short form Reefer Watch shows, with its long form and where it comes from. Each step writes a short
// form out where it first appears on that step; history/run-checks.mjs holds every screen to that and to
// this list. NAMES lists words that only look like short forms.
(function (root) {
  "use strict";
  const GLOSSARY = [
    { term: "BAPLIE", long: "bay plan message", source: "SMDG BAPLIE user manual, version 2.2 (UN/EDIFACT D.95B)" },
    { term: "SMDG", long: "Ship Message Design Group", source: "smdg.org, the group that keeps the BAPLIE standard" },
    { term: "API", long: "application programming interface", source: "the commercial schedule service the parts AI asks" }
  ];
  const NAMES = [];
  const api = { GLOSSARY, NAMES };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Glossary = api;
})(typeof window !== "undefined" ? window : globalThis);
