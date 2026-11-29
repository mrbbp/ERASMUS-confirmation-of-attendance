const test = require("node:test");
const assert = require("node:assert/strict");
const noyau = require("../js/noyau.js");

// --- Liste à coller ---

test("parseListe : une ligne égale une personne", () => {
  const personnes = noyau.parseListe("MOREAU Camille, École de Reims, FR\n\nBERGSTRÖM Linnea, Konstfack, SE");
  assert.equal(personnes.length, 2);
  assert.deepEqual(personnes[0], {
    familyName: "MOREAU",
    givenName: "Camille",
    country: "FR",
    sendingInstitution: "École de Reims",
    role: "student",
  });
});

test("parseListe : les capitales forment le nom de famille", () => {
  const personnes = noyau.parseListe("DE LA FONTAINE Jules");
  assert.equal(personnes[0].familyName, "DE LA FONTAINE");
  assert.equal(personnes[0].givenName, "Jules");
});

test("parseListe : sans capitales, le premier mot est le nom", () => {
  const personnes = noyau.parseListe("martin camille");
  assert.equal(personnes[0].familyName, "martin");
  assert.equal(personnes[0].givenName, "camille");
});

test("parseListe : institution facultative, virgule interne préservée", () => {
  const personnes = noyau.parseListe("ALVES Duarte, Faculdade de Belas-Artes, Universidade de Lisboa, PT");
  assert.equal(personnes[0].sendingInstitution, "Faculdade de Belas-Artes, Universidade de Lisboa");
  assert.equal(personnes[0].country, "PT");
});

test("parseListe : Enseignants puis Étudiants basculent les rôles", () => {
  const personnes = noyau.parseListe(
    "Enseignants\nLOUANGPHIXAY Silia, Lycée Bréquigny, FR\nÉtudiants\nKUČERA Tomáš, UMPRUM, CZ",
  );
  assert.equal(personnes[0].role, "teacher");
  assert.equal(personnes[1].role, "student");
});

test("parseListe : Students, Student et Étudiants réinitialisent tous le rôle", () => {
  for (const titre of ["Students", "STUDENT", "Étudiants", "etudiants"]) {
    const personnes = noyau.parseListe(`Enseignants\nA Un\n${titre}\nB Deux`);
    assert.equal(personnes[0].role, "teacher", titre);
    assert.equal(personnes[1].role, "student", titre);
  }
});

test("parseListe : une ligne de données contenant Students reste une personne", () => {
  const personnes = noyau.parseListe("ROSSI Giulia, Erasmus Students Network, IT");
  assert.equal(personnes.length, 1);
  assert.equal(personnes[0].role, "student");
  assert.equal(personnes[0].sendingInstitution, "Erasmus Students Network");
});

test("parseListe : restudents et students2 ne sont pas des titres", () => {
  const personnes = noyau.parseListe("restudents\nstudents2");
  assert.equal(personnes.length, 2);
});

// --- Tri d'enregistrement ---

test("trierPersonnes : établissement, puis enseignants, puis nom", () => {
  const collator = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });
  const personnes = [
    { familyName: "ZOE", givenName: "a", sendingInstitution: "Lycée B", role: "student" },
    { familyName: "ALPHA", givenName: "b", sendingInstitution: "Lycée A", role: "teacher" },
    { familyName: "CESAR", givenName: "c", sendingInstitution: "Lycée A", role: "student" },
    { familyName: "BRAVO", givenName: "d", sendingInstitution: "", role: "student" },
  ];
  const noms = noyau.trierPersonnes(personnes, collator).map((p) => p.familyName);
  assert.deepEqual(noms, ["ALPHA", "CESAR", "ZOE", "BRAVO"]);
});

// --- Divers ---

test("omitEmpty supprime les chaînes vides, garde null et zéro", () => {
  assert.deepEqual(noyau.omitEmpty({ a: "", b: null, c: 0, d: "x", e: undefined }), { b: null, c: 0, d: "x" });
});

test("isoFromStoredDate : ISO tel quel, chaîne anglaise convertie, illisible vide", () => {
  assert.equal(noyau.isoFromStoredDate("2026-11-03"), "2026-11-03");
  assert.equal(noyau.isoFromStoredDate("29 November 2026"), "2026-11-29");
  assert.equal(noyau.isoFromStoredDate("3 nov. 2026"), "");
  assert.equal(noyau.isoFromStoredDate(""), "");
});

test("slugBip : minuscules, accents retirés, repli workshop", () => {
  assert.equal(noyau.slugBip("Disclose Invisible"), "disclose-invisible");
  assert.equal(noyau.slugBip("Éàç"), "eac");
  assert.equal(noyau.slugBip(""), "workshop");
});

test("asHostCountry : majuscules, jamais de défaut injecté", () => {
  assert.equal(noyau.asHostCountry("pl"), "PL");
  assert.equal(noyau.asHostCountry(""), "");
  assert.equal(noyau.asHostCountry(42), "");
});

// --- Dates : v2 anglaise et v3 ISO, même rendu ---

test("parsePlainDate : v2 anglaise et v3 ISO donnent le même affichage", () => {
  assert.equal(
    noyau.formatOrdinalShortEn(noyau.parsePlainDate("3 November 2026")),
    noyau.formatOrdinalShortEn(noyau.parsePlainDate("2026-11-03")),
  );
  assert.equal(
    noyau.formatShortFr(noyau.parsePlainDate("3 November 2026")),
    noyau.formatShortFr(noyau.parsePlainDate("2026-11-03")),
  );
});

test("dates : formats courts anglais et français", () => {
  assert.equal(noyau.formatOrdinalShortEn(noyau.parsePlainDate("2026-11-03")), "3rd Nov. 2026");
  assert.equal(noyau.formatShortFr(noyau.parsePlainDate("2026-11-03")), "3 nov. 2026");
  assert.equal(noyau.formatShortFr(noyau.parsePlainDate("2027-01-01")), "1er janv. 2027");
});

test("parsePlainDate : refus des valeurs invalides", () => {
  assert.equal(noyau.parsePlainDate("2026-13-40"), null);
  assert.equal(noyau.parsePlainDate("n'importe quoi"), null);
  assert.equal(noyau.parsePlainDate(""), null);
  assert.equal(noyau.parsePlainDate(null), null);
});

// --- Pays ---

test("paysNom : tous les codes ISO, alias EL, repli sur le code brut", () => {
  assert.equal(noyau.paysNom("GB", "en"), "United Kingdom");
  assert.equal(noyau.paysNom("CH", "fr"), "Suisse");
  assert.equal(noyau.paysNom("UA", "en"), "Ukraine");
  assert.equal(noyau.paysNom("pl", "fr"), "Pologne");
  assert.equal(noyau.paysNom("EL", "en"), "Greece");
  assert.equal(noyau.paysNom("XX", "fr"), "XX");
  assert.equal(noyau.paysNom("", "en"), "");
});

test("codePaysReconnu : vide accepté, code inconnu refusé", () => {
  assert.equal(noyau.codePaysReconnu("GB"), true);
  assert.equal(noyau.codePaysReconnu("pl"), true);
  assert.equal(noyau.codePaysReconnu("XX"), false);
  assert.equal(noyau.codePaysReconnu(""), true);
});

// --- Chemins de logo ---

test("voyelleInitiale : accents, casse, article déjà dans le nom", () => {
  assert.equal(noyau.voyelleInitiale("École"), true);
  assert.equal(noyau.voyelleInitiale("école"), true);
  assert.equal(noyau.voyelleInitiale("Académie"), true);
  assert.equal(noyau.voyelleInitiale("Université"), true);
  assert.equal(noyau.voyelleInitiale("Lycée"), false);
  assert.equal(noyau.voyelleInitiale("Haute École"), false);
  assert.equal(noyau.voyelleInitiale("l'École"), false);
  assert.equal(noyau.voyelleInitiale(""), false);
  assert.equal(noyau.voyelleInitiale(null), false);
});

test("safeLogoPath : relatifs acceptés, échappements refusés", () => {
  assert.equal(noyau.safeLogoPath("medias/logo_breq.svg", "f"), "medias/logo_breq.svg");
  assert.equal(noyau.safeLogoPath("logo.php?f=a&k=b", "f"), "logo.php?f=a&k=b");
  assert.equal(noyau.safeLogoPath("../secret.svg", "f"), "f");
  assert.equal(noyau.safeLogoPath("/absolu.svg", "f"), "f");
  assert.equal(noyau.safeLogoPath("https://mal.in/x.svg", "f"), "f");
  assert.equal(noyau.safeLogoPath("", "f"), "f");
});

// --- Verso « pour conformité » ---

test("versoFrancais : obligatoire en France, facultatif à l'étranger, jamais en anglais", () => {
  assert.equal(noyau.versoFrancais({ hostCountry: "FR" }, true), true);
  assert.equal(noyau.versoFrancais({}, true), true);
  assert.equal(noyau.versoFrancais({ hostCountry: "PL" }, true), false);
  assert.equal(noyau.versoFrancais({ hostCountry: "PL", frCertificate: true }, true), true);
  assert.equal(noyau.versoFrancais({ hostCountry: "FR" }, false), false);
  assert.equal(noyau.versoFrancais({ hostCountry: "PL", frCertificate: true }, false), false);
});

// --- Normalisation JSON v1 / v2 / v3 ---

test("normalizeConfig : fichier v1 (lycee, personnes, proviseur)", () => {
  const data = noyau.normalizeConfig({
    personnes: [{ nom: "MOREAU", prenom: "Camille", pays: "FR", etablissementEnvoi: "École X" }],
    lycee: "Lycée Bréquigny",
    ville: "Rennes",
    bip: "Ancien titre",
    proviseur: "Mme la directrice",
    oid: "E1234",
    mentionBip: true,
    dateDebut: "1 October 2026",
    dateFin: "5 October 2026",
  });
  assert.equal(data.title, "Ancien titre");
  assert.equal(data.host, "Lycée Bréquigny");
  assert.equal(data.city, "Rennes");
  assert.equal(data.legalRepresentative, "Mme la directrice");
  assert.equal(data.oid, "E1234");
  assert.equal(data.bip, true);
  assert.equal(data.startDate, "1 October 2026");
  assert.equal(data.participants[0].familyName, "MOREAU");
  assert.equal(data.participants[0].role, "student");
  assert.equal(data.participants[0].country, "FR");
});

test("normalizeConfig : fichier v3 (hostCountry, frCertificate, dates ISO)", () => {
  const data = noyau.normalizeConfig({
    version: "v3",
    title: "BIP Test",
    startDate: "2026-11-03",
    endDate: "2026-11-07",
    host: "Politechnika",
    hostCountry: "PL",
    frCertificate: true,
    participants: [{ familyName: "KOT", givenName: "Jakub", country: "PL", role: "student" }],
  });
  assert.equal(data.hostCountry, "PL");
  assert.equal(data.frCertificate, true);
  assert.equal(data.startDate, "2026-11-03");
  assert.equal(data.ects, 3);
});

test("normalizeConfig : role enseignant, v1 et v2", () => {
  assert.equal(noyau.normalizePersonne({ nom: "X", role: "enseignant" }).role, "teacher");
  assert.equal(noyau.normalizePersonne({ familyName: "X", role: "teacher" }).role, "teacher");
  assert.equal(noyau.normalizePersonne({ familyName: "X", role: "étudiant" }).role, "student");
  assert.equal(noyau.normalizePersonne(null), null);
  assert.equal(noyau.normalizePersonne({ givenName: "sans nom" }), null);
});

test("normalizeConfig : ects absent, nul ou texte", () => {
  const base = { participants: [{ familyName: "X" }] };
  assert.equal(noyau.normalizeConfig(base).ects, 3);
  assert.equal(noyau.normalizeConfig({ ...base, ects: 0 }).ects, null);
  assert.equal(noyau.normalizeConfig({ ...base, ects: "2" }).ects, 2);
});

test("normalizeConfig : erreurs avec code", () => {
  assert.throws(() => noyau.normalizeConfig({}), (error) => error.code === "invalidJson");
  assert.throws(() => noyau.normalizeConfig("chaîne"), (error) => error.code === "invalidJson");
  assert.throws(() => noyau.normalizeConfig({ participants: [] }), (error) => error.code === "noParticipants");
  assert.throws(() => noyau.normalizeConfig({ personnes: [] }), (error) => error.code === "noParticipants");
});

test("normalizeEtablissement : défauts du stockage navigateur", () => {
  const vide = noyau.normalizeEtablissement(null);
  assert.equal(vide.host, "");
  assert.equal(vide.hostCountry, "FR");
  assert.equal(vide.stateLogo, noyau.DEFAULT_STATE_LOGO);
  const plein = noyau.normalizeEtablissement({ host: "Lycée B", hostCountry: "pl", delegation: true });
  assert.equal(plein.hostCountry, "PL");
  assert.equal(plein.delegation, true);
});
