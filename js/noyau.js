// Noyau pur du BIP : parsing de liste, normalisation JSON, dates, pays.
// Aucune dépendance au DOM ni à la page : ce fichier est chargé par les pages
// (window.BipNoyau) et requis par les tests Node (module.exports).
// Les messages d'erreur utilisent la traduction quand BipLang est présent,
// et retombent sur le code sinon (Node) ; error.code porte toujours la clé.

(() => {
  const DEFAULT_STATE_LOGO = "medias/logo_republique-francaise.svg";
  const DEFAULT_HOST_LOGO = "medias/logo_breq.svg";

  const ALIAS_PAYS = { EL: "GR" };
  const LOCALES_PAYS = { fr: "fr-FR", en: "en-GB" };
  const displayNamesCache = new Map();

  const MONTHS_EN = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const MONTHS_EN_SHORT = [
    "Jan.",
    "Feb.",
    "Mar.",
    "Apr.",
    "May",
    "June",
    "July",
    "Aug.",
    "Sept.",
    "Oct.",
    "Nov.",
    "Dec.",
  ];

  const MONTHS_FR_SHORT = [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
  ];

  const MONTH_INDEX = Object.fromEntries(
    MONTHS_EN.flatMap((name, index) => {
      const short = MONTHS_EN_SHORT[index].replace(/\.$/, "").toLowerCase();
      return [
        [name.toLowerCase(), index + 1],
        [short, index + 1],
        [`${short}.`, index + 1],
      ];
    }),
  );

  function erreurNoyau(code) {
    const traduction = typeof window === "undefined" ? null : window.BipLang?.t?.(code);
    const error = new Error(traduction ?? code);
    error.code = code;
    return error;
  }

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function asText(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function asCity(raw) {
    if (!isObject(raw)) {
      return "";
    }
    const city = asText(raw.city) || asText(raw.ville);
    return city === "undefined" ? "" : city;
  }

  function asHostCountry(value) {
    return asText(value).toUpperCase();
  }

  function asDate(value) {
    if (value == null) {
      return null;
    }

    const text = asText(value);
    return text || null;
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function ordinalEn(day) {
    const teen = day % 100;
    if (teen >= 11 && teen <= 13) {
      return `${day}th`;
    }

    switch (day % 10) {
      case 1:
        return `${day}st`;
      case 2:
        return `${day}nd`;
      case 3:
        return `${day}rd`;
      default:
        return `${day}th`;
    }
  }

  function toIsoDate(plain) {
    return `${plain.year}-${pad2(plain.month)}-${pad2(plain.day)}`;
  }

  function formatOrdinalShortEn(plain) {
    return `${ordinalEn(plain.day)} ${MONTHS_EN_SHORT[plain.month - 1]} ${plain.year}`;
  }

  function formatShortFr(plain) {
    const day = plain.day === 1 ? "1er" : String(plain.day);
    return `${day} ${MONTHS_FR_SHORT[plain.month - 1]} ${plain.year}`;
  }

  function fromParts(year, month, day) {
    if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }

    if (globalThis.Temporal?.PlainDate) {
      try {
        return Temporal.PlainDate.from({ year, month, day });
      } catch {
        return null;
      }
    }

    return { year, month, day };
  }

  // Accepte l'ISO (v3) et les chaînes anglaises (v2 et v1) : le rendu est le même.
  function parsePlainDate(value) {
    const text = asDate(value);
    if (!text) {
      return null;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      if (globalThis.Temporal?.PlainDate) {
        try {
          return Temporal.PlainDate.from(text);
        } catch {
          return null;
        }
      }

      const [year, month, day] = text.split("-").map(Number);
      if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
      }

      return { year, month, day };
    }

    const dayFirst = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z.]+)\s+(\d{4})$/);
    if (dayFirst) {
      return fromParts(
        Number(dayFirst[3]),
        MONTH_INDEX[dayFirst[2].toLowerCase()],
        Number(dayFirst[1]),
      );
    }

    const monthFirst = text.match(/^([A-Za-z.]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
    if (monthFirst) {
      return fromParts(
        Number(monthFirst[3]),
        MONTH_INDEX[monthFirst[1].toLowerCase()],
        Number(monthFirst[2]),
      );
    }

    return null;
  }

  function todayPlain() {
    if (globalThis.Temporal?.Now?.plainDateISO) {
      return Temporal.Now.plainDateISO();
    }

    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    };
  }

  function safeLogoPath(path, fallback) {
    const text = asText(path);
    if (!text || text.includes("..") || text.startsWith("/") || /^[a-z]+:/i.test(text)) {
      return fallback;
    }

    return text;
  }

  // Voyelle initiale : sert aux élisions françaises (de l', à l').
  // Un nom qui commence par son article (« l'École ») est une consonne ici :
  // l'article est déjà dans le nom saisi.
  function voyelleInitiale(texte) {
    return /^[aeiouéèêëàâäîïôöûü]/i.test(asText(texte));
  }

  function displayNamesPays(lang) {
    const cle = lang === "fr" ? "fr" : "en";
    if (!displayNamesCache.has(cle)) {
      let instance = null;
      try {
        instance = new Intl.DisplayNames([LOCALES_PAYS[cle]], { type: "region" });
      } catch {
        instance = null;
      }
      displayNamesCache.set(cle, instance);
    }
    return displayNamesCache.get(cle);
  }

  function codePays(code) {
    const text = asText(code).toUpperCase();
    return ALIAS_PAYS[text] || text;
  }

  // Nom du pays selon la langue ; un code non reconnu est rendu tel quel,
  // jamais effacé du certificat.
  function paysNom(code, lang) {
    const brut = asText(code);
    if (!brut) {
      return "";
    }

    const codeRegion = codePays(brut);
    const instance = displayNamesPays(lang);
    if (instance && /^[A-Z]{2}$/.test(codeRegion)) {
      try {
        const nom = instance.of(codeRegion);
        if (nom && nom !== codeRegion) {
          return nom;
        }
      } catch {
        // code inconnu : on garde le code brut
      }
    }

    return brut;
  }

  function codePaysReconnu(code) {
    const brut = asText(code);
    if (!brut) {
      return true;
    }

    const codeRegion = codePays(brut);
    if (!/^[A-Z]{2}$/.test(codeRegion)) {
      return false;
    }

    const instance = displayNamesPays("en");
    if (!instance) {
      return true;
    }

    try {
      const nom = instance.of(codeRegion);
      return Boolean(nom) && nom !== codeRegion;
    } catch {
      return false;
    }
  }

  function titreFrSansArticle(titre) {
    return titre.replace(/^(?:l[ea]|l['’])\s+/i, "").replace(/^l['’]/i, "");
  }

  function titreEnAvecThe(titre) {
    return /^the\s/i.test(titre) ? titre : `the ${titre}`;
  }

  // Le verso « pour conformité » n'existe qu'en interface française. Obligatoire
  // pour un hôte en France, facultatif pour un hôte étranger (frCertificate).
  // Un JSON sans hostCountry est un ancien fichier : hôte en France par défaut.
  function versoFrancais(data, interfaceFr) {
    if (!interfaceFr) {
      return false;
    }

    const pays = asText(data.hostCountry).toUpperCase();
    if (!pays || pays === "FR") {
      return true;
    }

    return data.frCertificate === true;
  }

  function normalizePersonne(raw) {
    if (!isObject(raw)) {
      return null;
    }

    const familyName = asText(raw.familyName) || asText(raw.nom);
    if (!familyName) {
      return null;
    }

    const role = asText(raw.role);
    const teacher = role === "teacher" || role === "enseignant";

    return {
      familyName,
      givenName: asText(raw.givenName) || asText(raw.prenom),
      country: asText(raw.country) || asText(raw.pays) || null,
      sendingInstitution: asText(raw.sendingInstitution) || asText(raw.etablissementEnvoi) || null,
      role: teacher ? "teacher" : "student",
    };
  }

  function asTitle(raw) {
    if (typeof raw.title === "string") {
      return raw.title.trim();
    }
    if (typeof raw.bip === "string") {
      return raw.bip.trim();
    }
    return "";
  }

  function asBipMention(raw) {
    if (typeof raw.bip === "boolean") {
      return raw.bip;
    }
    return raw.mentionBip !== false;
  }

  function frEtablissementFrom(raw) {
    if (!isObject(raw)) {
      return {
        legalRepresentative: "",
        titreFr: "",
        titreEn: "",
        delegation: false,
        frCertificate: false,
        codeErasmus: "",
        oid: "",
      };
    }

    return {
      legalRepresentative: asText(raw.legalRepresentative) || asText(raw.proviseur),
      titreFr: asText(raw.titreFr),
      titreEn: asText(raw.titreEn),
      delegation: raw.delegation === true,
      frCertificate: raw.frCertificate === true,
      codeErasmus: asText(raw.codeErasmus),
      oid: asText(raw.oid),
    };
  }

  // Normalise tout JSON (v1, v2, v3) vers la forme canonique interne.
  function normalizeConfig(raw) {
    if (!isObject(raw)) {
      throw erreurNoyau("invalidJson");
    }

    const source = Array.isArray(raw.participants)
      ? raw.participants
      : Array.isArray(raw.personnes)
        ? raw.personnes
        : null;
    if (!source) {
      throw erreurNoyau("invalidJson");
    }

    const participants = source.map(normalizePersonne).filter(Boolean);
    if (!participants.length) {
      throw erreurNoyau("noParticipants");
    }

    let ects = null;
    if (raw.ects === undefined) {
      ects = 3;
    } else if (Number(raw.ects) > 0) {
      ects = Number(raw.ects);
    }

    return {
      version: "v3",
      title: asTitle(raw),
      ects,
      bip: asBipMention(raw),
      startDate: asDate(raw.startDate) || asDate(raw.dateDebut),
      endDate: asDate(raw.endDate) || asDate(raw.dateFin),
      virtualDate: asDate(raw.virtualDate) || asDate(raw.dateVirtuelle),
      host: asText(raw.host) || asText(raw.lycee),
      city: asCity(raw),
      hostCountry: asHostCountry(raw.hostCountry),
      logo: safeLogoPath(raw.logo || raw.logoLycee, DEFAULT_HOST_LOGO),
      stateLogo: safeLogoPath(raw.stateLogo, DEFAULT_STATE_LOGO),
      ...frEtablissementFrom(raw),
      participants,
    };
  }

  function isV2(raw) {
    return isObject(raw) && raw.version === "v2";
  }

  function normalizeEtablissement(raw) {
    if (!isObject(raw)) {
      return {
        version: "v2",
        host: "",
        city: "",
        hostCountry: "FR",
        logo: "",
        stateLogo: DEFAULT_STATE_LOGO,
        ...frEtablissementFrom(null),
      };
    }

    return {
      version: "v2",
      host: asText(raw.host) || asText(raw.lycee),
      city: asCity(raw),
      hostCountry: asHostCountry(raw.hostCountry),
      logo: asText(raw.logo) || asText(raw.logoLycee),
      stateLogo: safeLogoPath(raw.stateLogo, DEFAULT_STATE_LOGO),
      ...frEtablissementFrom(raw),
    };
  }

  // --- Liste de personnes (champ « liste à coller ») ---

  function motEnCapitales(mot) {
    const lettres = [...mot].filter((caractere) => caractere.toLowerCase() !== caractere.toUpperCase());
    return lettres.length > 0 && lettres.every((caractere) => caractere === caractere.toUpperCase());
  }

  function splitNomPrenom(name) {
    const mots = name.split(/\s+/).filter(Boolean);
    let coupure = 0;
    while (coupure < mots.length && motEnCapitales(mots[coupure])) {
      coupure += 1;
    }
    if (coupure === 0) {
      coupure = 1;
    }
    return {
      familyName: mots.slice(0, coupure).join(" "),
      givenName: mots.slice(coupure).join(" "),
    };
  }

  function parseListe(text) {
    let teacher = false;
    const participants = [];

    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) {
        continue;
      }

      const heading = line.toLowerCase();
      if (!line.includes(",") && /\b(?:teachers?|enseignant(?:e|es|s)?|professeurs?|profs?)\b/i.test(line)) {
        teacher = true;
        continue;
      }
      if (!line.includes(",") && /(?<![a-z0-9])(?:students?|étudiants?|etudiants?)(?![a-z0-9])/i.test(heading)) {
        teacher = false;
        continue;
      }

      const firstComma = line.indexOf(",");
      const name = (firstComma === -1 ? line : line.slice(0, firstComma)).trim();
      const rest = firstComma === -1 ? "" : line.slice(firstComma + 1).trim();
      const lastComma = rest.lastIndexOf(",");
      const sendingInstitution = (lastComma === -1 ? rest : rest.slice(0, lastComma)).trim();
      const country = lastComma === -1 ? "" : rest.slice(lastComma + 1).trim();
      const { familyName, givenName } = splitNomPrenom(name);
      if (!familyName) {
        continue;
      }

      participants.push({
        familyName,
        givenName,
        country,
        sendingInstitution,
        role: teacher ? "teacher" : "student",
      });
    }

    return participants;
  }

  // Tri d'enregistrement : établissement, enseignants puis étudiants, puis nom.
  // Le collateur est fourni par l'appelant (dépend de la langue d'interface).
  function trierPersonnes(participants, collator) {
    return participants.sort((a, b) => {
      const ecoleA = a.sendingInstitution || "";
      const ecoleB = b.sendingInstitution || "";
      if (Boolean(ecoleA) !== Boolean(ecoleB)) {
        return ecoleA ? -1 : 1;
      }
      const parEcole = collator.compare(ecoleA, ecoleB);
      if (parEcole) {
        return parEcole;
      }
      if (a.role !== b.role) {
        return a.role === "teacher" ? -1 : 1;
      }
      const parNom = collator.compare(a.familyName, b.familyName);
      if (parNom) {
        return parNom;
      }
      return collator.compare(a.givenName, b.givenName);
    });
  }

  function omitEmpty(obj) {
    const out = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value === "" || value === undefined) {
        continue;
      }
      out[key] = value;
    }
    return out;
  }

  // Pour le champ date : renvoie l'ISO tel quel (v3) ou convertit une chaîne
  // anglaise (v2, v1) vers l'ISO. Chaîne vide si illisible.
  function isoFromStoredDate(brut) {
    if (!brut) {
      return "";
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(brut)) {
      return brut;
    }
    const parties = String(brut).match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
    const mois = parties ? MONTHS_EN.findIndex((nom) => nom.toLowerCase() === parties[2].toLowerCase()) : -1;
    return mois < 0 ? "" : `${parties[3]}-${pad2(mois + 1)}-${pad2(parties[1])}`;
  }

  function slugBip(name) {
    const slug = name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    return slug || "workshop";
  }

  const Noyau = {
    DEFAULT_STATE_LOGO,
    DEFAULT_HOST_LOGO,
    MONTHS_EN,
    MONTHS_EN_SHORT,
    MONTHS_FR_SHORT,
    erreurNoyau,
    isObject,
    asText,
    asCity,
    asHostCountry,
    asDate,
    pad2,
    ordinalEn,
    toIsoDate,
    formatOrdinalShortEn,
    formatShortFr,
    fromParts,
    parsePlainDate,
    todayPlain,
    safeLogoPath,
    voyelleInitiale,
    paysNom,
    codePaysReconnu,
    titreFrSansArticle,
    titreEnAvecThe,
    versoFrancais,
    normalizePersonne,
    asTitle,
    asBipMention,
    frEtablissementFrom,
    normalizeConfig,
    isV2,
    normalizeEtablissement,
    motEnCapitales,
    splitNomPrenom,
    parseListe,
    trierPersonnes,
    omitEmpty,
    isoFromStoredDate,
    slugBip,
  };

  if (typeof window !== "undefined") {
    window.BipNoyau = Noyau;
  }
  if (typeof module !== "undefined" && typeof module.exports !== "undefined") {
    module.exports = Noyau;
  }
})();
