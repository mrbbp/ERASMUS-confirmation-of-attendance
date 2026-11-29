(() => {
  const { t, isFr: IS_FR, fr, en } = window.BipLang;
  const DROP_HINT = t("dropJson");
  const TITRE_EN_DEFAUT = "legal representative";
  const TITRE_FR_DEFAUT = "le responsable légal";

  // Fonctions pures du noyau ; les cinq dernières sont réexportées vers
  // config.js via window.BipEn.
  const {
    DEFAULT_STATE_LOGO,
    DEFAULT_HOST_LOGO,
    asText,
    toIsoDate,
    formatOrdinalShortEn,
    formatShortFr,
    parsePlainDate,
    todayPlain,
    safeLogoPath,
    paysNom,
    titreFrSansArticle,
    titreEnAvecThe,
    voyelleInitiale,
    normalizeConfig,
    versoFrancais,
    isObject,
    isV2,
    codePaysReconnu,
    frEtablissementFrom,
    normalizeEtablissement,
  } = window.BipNoyau;

  function fillTime(node, selector, value, lang) {
    const el = node.querySelector(selector);
    if (!el) {
      return;
    }

    const plain = parsePlainDate(value);
    if (plain) {
      el.dateTime = toIsoDate(plain);
      el.textContent = lang === "fr" ? formatShortFr(plain) : formatOrdinalShortEn(plain);
      return;
    }

    el.removeAttribute("datetime");
    el.textContent = asText(value);
  }

  function fill(node, selector, text) {
    const el = node.querySelector(selector);
    if (el) {
      el.textContent = text;
    }
  }

  function fillAll(node, selector, text) {
    node.querySelectorAll(selector).forEach((el) => {
      el.textContent = text;
    });
  }

  function fillAffiliation(article, personne, lang) {
    const table = lang === "fr" ? fr : en;
    const prefix = table(personne.role === "teacher" ? "teacherOf" : "studentOf");
    const school = personne.sendingInstitution || "";
    const country = paysNom(personne.country, lang);
    const schoolNode = article.querySelector(".etablissement-envoi");
    const countryNode = article.querySelector(".pays-en");

    fill(article, ".role-prefix", prefix);

    if (schoolNode) {
      if (school) {
        // Élision française : « étudiant·e de l’École » devant voyelle.
        // La page anglaise ne s'élide pas.
        schoolNode.textContent = lang === "fr" && voyelleInitiale(school) ? `l’${school}` : school;
      } else {
        schoolNode.remove();
      }
    }

    if (countryNode) {
      if (country) {
        countryNode.textContent = school ? `, ${country}` : country;
      } else {
        countryNode.remove();
      }
    }
  }

  function fillCodes(article, data, lang) {
    const codes = article.querySelector(".codes");
    if (!codes) {
      return;
    }

    const erasmus = asText(data.codeErasmus);
    const oid = asText(data.oid);
    const erasmusLine = codes.querySelector(".code-erasmus-ligne");
    const oidLine = codes.querySelector(".oid-ligne");
    const br = codes.querySelector("br");

    if (erasmus) {
      fill(codes, ".code-erasmus", erasmus);
      fill(codes, ".code-label", (lang === "fr" ? fr : en)("codeErasmusLabel"));
    } else {
      erasmusLine?.remove();
      br?.remove();
    }

    if (oid) {
      fill(codes, ".oid", oid);
    } else {
      oidLine?.remove();
      br?.remove();
    }

    if (!erasmus && !oid) {
      codes.remove();
    }
  }

  function fillSignataire(article, data, lang) {
    const signataire = article.querySelector(".signataire");
    const codes = article.querySelector(".codes");

    if (!IS_FR) {
      signataire?.remove();
      codes?.remove();
      return;
    }

    const nom = asText(data.legalRepresentative);
    const host = asText(data.host);
    const titreEn = asText(data.titreEn) || TITRE_EN_DEFAUT;
    const titreFr = asText(data.titreFr) || TITRE_FR_DEFAUT;

    if (!signataire) {
      return;
    }

    if (data.delegation) {
      signataire.classList.add("delegation");
      signataire.textContent = lang === "fr"
        ? fr("signataireDelegation", { titre: titreFr, nom })
        : en("signataireDelegation", { titre: titreEnAvecThe(titreEn), nom });
    } else if (lang === "fr") {
      // Élision française : « de l’École » devant voyelle, « du Lycée »
      // devant consonne. Le anglais « of » se passe de tout cela.
      const liaison = !host
        ? ""
        : (voyelleInitiale(host) ? `de l’${host}` : `du ${host}`);
      signataire.textContent = fr("signataireSimple", { nom, titre: titreFrSansArticle(titreFr), liaison });
    } else {
      signataire.textContent = en("signataireSimple", { nom, titre: titreEn, host });
    }

    // Les codes KA131 (code Erasmus, OID) relèvent de l'agence française :
    // ils ne s'impriment, sur aucune page, que pour un hôte en France.
    // Un JSON sans hostCountry est un ancien fichier : hôte en France.
    const paysHote = asText(data.hostCountry).toUpperCase();
    if (!paysHote || paysHote === "FR") {
      fillCodes(article, data, lang);
    } else {
      codes?.remove();
    }
  }

  function applyFrancais(article, data) {
    fill(article, "h2", fr("archive"));
    article.querySelector(".cachet")?.remove();
    article.querySelector(".corps")?.setAttribute("aria-label", fr("archive"));
    fill(article, ".intro", fr("weConfirm"));
    // Élision : « à l’École » devant voyelle, « au Lycée » sinon.
    fill(article, ".lieu-avant", voyelleInitiale(data.host) ? "à l’" : fr("atFr"));
    fill(article, ".periode-avant", fr("fromFr"));
    fill(article, ".periode-entre", fr("toFr"));
    fill(article, ".ects-avant", fr("ectsAvant"));
    fill(article, ".ects-entre", fr("ectsEntre"));
    fill(article, ".acheve", fr("acheve"));
    fill(article, ".virtuelle-avant", fr("virtuelleAvant"));
    const city = asText(data.city);
    const pays = paysNom(data.hostCountry || "FR", "fr");
    fill(article, ".lieu-apres", city ? `, ${city}, ${pays}` : `, ${pays}`);
    const etat = article.querySelector(".logo-etat");
    if (etat) {
      etat.alt = fr("frenchRepublic");
    }
    const ue = article.querySelector(".logo-ue");
    if (ue) {
      ue.alt = fr("europeanUnion");
    }
  }

  function renderCertificat(data, personne, lang) {
    const article = window.BipModele.creerArticle();
    const logo = article.querySelector(".logo-lycee");
    const stateLogo = article.querySelector(".logo-etat");
    const ects = article.querySelector(".ects");
    const virtuelle = article.querySelector(".virtuelle");
    const francais = lang === "fr";

    article.lang = francais ? "fr" : "en";
    if (francais) {
      applyFrancais(article, data);
    }

    const hostLogo = safeLogoPath(data.logo, DEFAULT_HOST_LOGO);
    const republic = safeLogoPath(data.stateLogo, DEFAULT_STATE_LOGO);

    if (logo) {
      logo.src = hostLogo;
      logo.alt = data.host || (francais ? fr("hostHei") : en("hostHei"));
    }

    if (stateLogo) {
      stateLogo.src = republic;
      if (!francais) {
        stateLogo.alt = republic === DEFAULT_STATE_LOGO ? en("frenchRepublic") : en("logoAlt");
      } else if (republic !== DEFAULT_STATE_LOGO) {
        stateLogo.alt = fr("logoAlt");
      }
    }

    fillTime(article, ".date-jour", toIsoDate(todayPlain()), lang);
    fill(article, ".prenom", personne.givenName);
    fill(article, ".patronyme", personne.familyName);
    fillAffiliation(article, personne, lang);
    const table = francais ? fr : en;
    fill(article, ".participation", table(data.bip ? "participatedBip" : "participatedWorkshop"));
    fill(article, ".bip", data.title);
    fillAll(article, ".etablissement", data.host);
    if (!francais) {
      const pays = paysNom(data.hostCountry || "FR", lang);
      fill(article, ".ville-date", data.city ? `, ${data.city}` : "");
      fill(article, ".lieu-apres", data.city ? `, ${data.city}, ${pays}` : `, ${pays}`);
    } else {
      fill(article, ".ville-date", data.city ? `, ${data.city}` : "");
    }
    fillTime(article, ".date-debut", data.startDate, lang);
    fillTime(article, ".date-fin", data.endDate, lang);
    fillSignataire(article, data, lang);

    if (personne.role === "student" && data.ects) {
      fill(article, ".ects-valeur", `${data.ects} ECTS`);
    } else {
      ects?.remove();
    }

    if (data.virtualDate) {
      fillTime(article, ".date-virtuelle", data.virtualDate, lang);
    } else {
      virtuelle?.remove();
    }

    const nom = [personne.givenName, personne.familyName].filter(Boolean).join(" ");
    const titre = francais ? fr("archive") : "Confirmation of attendance";
    article.setAttribute("aria-label", `${titre} — ${nom}`);

    return article;
  }

  function alignBaselines(container) {
    const articles = container.querySelectorAll("article");
    if (!articles.length) {
      return;
    }

    articles.forEach((article) => {
      const articleStyle = getComputedStyle(article);
      // Pas de grille mesuré en pixels réels : l'aperçu réduit (zoom CSS) est
      // inclus dans les rects, pas dans les valeurs calculées.
      const sondePas = document.createElement("span");
      sondePas.style.cssText = `display:block;width:0;height:${articleStyle.lineHeight}`;
      article.append(sondePas);
      const step = sondePas.getBoundingClientRect().height;
      sondePas.remove();
      if (!step) {
        return;
      }
      const origin = article.getBoundingClientRect().top + (parseFloat(articleStyle.borderTopWidth) || 0);
      const footer = article.querySelector(":scope > footer");
      const blocks = [...article.querySelectorAll("h2, p")].filter((block) => !footer?.contains(block));

      const nom = article.querySelector(".nom");
      const prenom = nom?.querySelector(".prenom");
      const patronyme = nom?.querySelector(".patronyme");
      if (nom && prenom && patronyme) {
        patronyme.style.display = "";
        patronyme.style.marginTop = "";
        nom.style.marginBottom = "";
        if (patronyme.offsetTop > prenom.offsetTop + 1) {
          // Nom enroulé sur deux lignes : chaque ligne a sa boîte de deux pas,
          // l'espacement naturel suffit. Rien à rendre au flux : la suite garde
          // le même rythme qu'après un nom d'une seule ligne.
          patronyme.style.display = "block";
        }
      }

      const shiftToNextLine = (y) => {
        let remainder = (y - origin) % step;
        if (remainder < 0) {
          remainder += step;
        }
        if (Math.min(remainder, step - remainder) <= 0.75) {
          return 0;
        }
        return step - remainder;
      };

      blocks.forEach((block) => {
        block.style.marginTop = "0px";
      });
      // L'ajustement de l'affiliation (demi-ligne après le nom) se rejoue à
      // chaque passe : son transform est remis à zéro avant la mesure.
      const affRejouee = article.querySelector(".affiliation");
      if (affRejouee) {
        affRejouee.style.transform = "none";
      }

      // Mesure groupée : toutes les sondes d'un article sont posées puis lues en une
      // passe, pour un seul recalcul de mise en page au lieu d'un par bloc.
      const probes = blocks.map((block) => {
        const probe = document.createElement("span");
        probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
        block.append(probe);
        return probe;
      });
      const baselines = probes.map((probe) => probe.getBoundingClientRect().top);
      probes.forEach((probe) => probe.remove());

      // En grille CSS les marges ne fusionnent jamais : le décalage déjà appliqué aux
      // blocs précédents est suivi en mémoire, sans re-mesure intermédiaire.
      // Tout est en pixels réels pour rester juste sous un zoom d'aperçu.
      let offset = 0;
      blocks.forEach((block, index) => {
        const shift = shiftToNextLine(baselines[index] + offset);
        if (shift) {
          block.style.marginTop = `${shift}px`;
          offset += shift;
        }
      });

      const corps = article.querySelector(".corps");
      const intro = corps?.querySelector("p");
      const nudge = (block, steps) => {
        if (!block) {
          return;
        }
        const current = parseFloat(block.style.marginTop) || 0;
        block.style.marginTop = `${current + steps * step}px`;
      };
      nudge(intro, -1);
      nudge(article.querySelector(".nom"), -1);
      nudge(article.querySelector(".participation"), 1);

      // Deux lignes après le nom, l'affiliation reste SUR la grille : le
      // transform la descend de la ligne où l'alignement l'a posée, sans
      // toucher à la mise en page. La ligne « has participated » suit d'un
      // cran (nudge ci-dessus) pour ne pas se retrouver au même niveau.
      const aff = article.querySelector(".affiliation");
      if (nom && prenom && patronyme && aff) {
        const dernierNom = patronyme.offsetTop > prenom.offsetTop + 1 ? patronyme : nom;
        const baseDe = (el) => {
          const probe = document.createElement("span");
          probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
          el.append(probe);
          const y = probe.getBoundingClientRect().top;
          probe.remove();
          return y;
        };
        const ecart = baseDe(aff) - baseDe(dernierNom);
        const cible = step * 2;
        if (Math.abs(ecart - cible) > 0.5) {
          aff.style.transform = `translateY(${cible - ecart}px)`;
        }
      }

      if (!footer) {
        return;
      }
      footer.style.transform = "none";
      const anchor = footer.querySelector("p");
      if (!anchor) {
        return;
      }
      const probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      anchor.append(probe);
      const shift = shiftToNextLine(probe.getBoundingClientRect().top);
      probe.remove();
      if (shift) {
        footer.style.transform = `translateY(${shift}px)`;
      }
    });
  }

  let alignementPlanifie = false;

  // Une seule passe d'alignement planifiée à la fois : rendu, affichage de la vue et
  // retour d'impression passent tous par ici au lieu de doubler les appels.
  // beforeprint garde l'appel synchrone : l'impression ne peut pas attendre une image.
  function planifierAlignBaselines(container) {
    if (alignementPlanifie) {
      return;
    }
    alignementPlanifie = true;
    document.fonts.ready.then(() => {
      requestAnimationFrame(() => {
        alignementPlanifie = false;
        alignBaselines(container);
      });
    });
  }

  const REDIM_DELAY = 120;
  const conteneurApercu = document.querySelector("#certificats");
  let largeurApercu = conteneurApercu ? conteneurApercu.getBoundingClientRect().width : 0;
  let redimMinuteur = 0;

  // Réalignement quand la fenêtre change de taille, seulement si la largeur du
  // conteneur change : les marges d'alignBaselines ne font varier que la hauteur,
  // donc aucun aller-retour en boucle. Chaque passe est débattue par un setTimeout court.
  if (conteneurApercu && typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      window.clearTimeout(redimMinuteur);
      redimMinuteur = window.setTimeout(() => {
        const largeur = conteneurApercu.getBoundingClientRect().width;
        if (!largeur || largeur === largeurApercu) {
          return;
        }
        largeurApercu = largeur;
        planifierAlignBaselines(conteneurApercu);
      }, REDIM_DELAY);
    }).observe(conteneurApercu);
  }

  // La zone de dépôt se cache quand des certificats sont affichés ; la barre
  // « Autre JSON / Imprimer » la ramène. Sur config.html, rien de tout cela
  // n'existe : no-op.
  function afficherDepotJson(visible) {
    const formDepot = document.querySelector("#json-form");
    const outils = document.querySelector("#outils-certificats");
    if (formDepot) {
      formDepot.hidden = !visible;
    }
    if (outils) {
      outils.hidden = visible;
    }
  }

  function renderCertificates(container, data) {
    // Sans js/modele.js (script absent ou en échec), aucun certificat n'est rendu.
    if (!container || !window.BipModele?.creerArticle) {
      return;
    }

    const fragment = document.createDocumentFragment();
    data.participants.forEach((personne) => {
      fragment.append(renderCertificat(data, personne, "en"));
      if (versoFrancais(data, IS_FR)) {
        fragment.append(renderCertificat(data, personne, "fr"));
      }
    });

    container.replaceChildren(fragment);
    container.hidden = false;
    afficherDepotJson(false);
    document.title = data.title
      ? t("certTitleNamed", { title: data.title })
      : t("certTitle");
    planifierAlignBaselines(container);
  }

  window.BipEn = {
    DEFAULT_STATE_LOGO,
    DEFAULT_HOST_LOGO,
    isObject,
    isV2,
    asText,
    safeLogoPath,
    paysNom,
    codePaysReconnu,
    frEtablissementFrom,
    normalizeConfig,
    normalizeEtablissement,
    renderCertificates,
    alignBaselines,
    planifierAlignBaselines,
  };

  const form = document.querySelector("#json-form");
  if (!form) {
    return;
  }

  const jsonFile = document.querySelector("#json-file");
  const dropZone = document.querySelector("#json-drop-zone");
  const dropText = document.querySelector("#json-drop-text");
  const main = document.querySelector("#certificats");
  const grille = document.querySelector("#grille");

  function setDropMessage(message, isError) {
    if (dropText) {
      dropText.textContent = message;
    }
    dropZone?.classList.toggle("is-error", Boolean(isError));
    if (jsonFile) {
      jsonFile.setCustomValidity(isError ? message : "");
      jsonFile.setAttribute("aria-invalid", isError ? "true" : "false");
    }
  }

  function readJsonFile(file) {
    if (!file) {
      return;
    }

    const namedJson = file.type === "application/json" || /\.json$/i.test(file.name);
    if (!namedJson) {
      setDropMessage(t("chooseJson"), true);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const data = normalizeConfig(parsed);
        setDropMessage(DROP_HINT, false);
        renderCertificates(main, data);
      } catch (error) {
        const message = error instanceof Error ? error.message : t("unreadableJson");
        setDropMessage(message, true);
        afficherDepotJson(true);
        main.replaceChildren();
        document.title = t("certTitle");
      }
    });
    reader.addEventListener("error", () => {
      setDropMessage(t("fileUnreadable"), true);
    });
    reader.readAsText(file);
  }

  jsonFile.addEventListener("change", () => {
    readJsonFile(jsonFile.files?.[0]);
  });

  const autreJson = document.querySelector("#autre-json");
  autreJson?.addEventListener("click", () => {
    afficherDepotJson(true);
  });

  document.querySelector("#imprimer")?.addEventListener("click", () => {
    window.print();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    readJsonFile(jsonFile.files?.[0]);
  });

  form.addEventListener("dragover", (event) => {
    event.preventDefault();
    form.classList.add("is-drop");
  });

  form.addEventListener("dragleave", () => {
    form.classList.remove("is-drop");
  });

  form.addEventListener("drop", (event) => {
    event.preventDefault();
    form.classList.remove("is-drop");
    const file = event.dataTransfer?.files?.[0];
    if (!file) {
      return;
    }

    const transfer = new DataTransfer();
    transfer.items.add(file);
    jsonFile.files = transfer.files;
    readJsonFile(file);
  });

  window.addEventListener("beforeprint", () => alignBaselines(main));
  window.addEventListener("afterprint", () => planifierAlignBaselines(main));

  grille?.addEventListener("click", () => {
    const visible = document.body.classList.toggle("is-grille");
    grille.setAttribute("aria-pressed", visible ? "true" : "false");
  });
})();
