(() => {
  // Source de vérité unique du certificat : ce script remplace les deux <template
  // id="modele-certificat"> dupliqués dans config.html et certificat.html.
  // Le markup est construit en createElement/append, sans innerHTML comme le
  // reste du projet : rien à charger, tout fonctionne en file://.
  // Les nœuds texte de blanc (« \n… » dans les append) reproduisent le template
  // HTML d'origine, dont l'indentation devenait des nœuds texte au parsing. Ils
  // sont inertes pour le rendu mais garantissent un DOM strictement identique.

  function element(balise, classe) {
    const noeud = document.createElement(balise);
    if (classe) {
      noeud.setAttribute("class", classe);
    }
    return noeud;
  }

  function texte(balise, classe, contenu) {
    const noeud = element(balise, classe);
    noeud.append(contenu);
    return noeud;
  }

  // Attributs dans l'ordre du template d'origine : class, src, [width,] height,
  // alt, decoding.
  function logo(classe, source, alt, largeur, hauteur) {
    const img = element("img", classe);
    img.setAttribute("src", source);
    if (largeur) {
      img.setAttribute("width", largeur);
    }
    img.setAttribute("height", hauteur);
    img.setAttribute("alt", alt);
    img.setAttribute("decoding", "async");
    return img;
  }

  function creerEnTete() {
    const logos = element("ul", "logos");
    logos.setAttribute("role", "list");

    const items = [
      logo("logo-etat", "medias/logo_republique-francaise.svg", "French Republic", "85", "77"),
      logo("logo-lycee", "medias/logo_breq.svg", "", null, "40"),
      logo("logo-ue", "medias/logo_ue.svg", "European Union", "810", "540"),
      logo("logo-erasmus", "medias/logo_erasmus.svg", "Erasmus+", "124", "29"),
    ];
    items.forEach((img) => {
      const item = document.createElement("li");
      item.append("\n              ", img, "\n            ");
      logos.append("\n            ", item);
    });
    logos.append("\n          ");

    const lieuDate = element("p", "lieu-date");
    lieuDate.append(element("time", "date-jour"), element("span", "ville-date"));

    const enTete = element("header");
    enTete.append(
      "\n          ",
      logos,
      "\n          ",
      lieuDate,
      "\n          ",
      texte("h2", null, "Confirmation of attendance"),
      "\n        ",
    );
    return enTete;
  }

  function creerCorps() {
    const nom = element("p", "nom");
    nom.append(element("span", "prenom"), " ", element("span", "patronyme"));

    const affiliation = element("p", "affiliation");
    affiliation.append(
      element("span", "role-prefix"),
      " ",
      element("span", "etablissement-envoi"),
      element("span", "pays-en"),
    );

    const lieuAccueil = element("p", "lieu-accueil");
    lieuAccueil.append(
      texte("span", "lieu-avant", "at "),
      element("span", "etablissement"),
      element("span", "lieu-apres"),
    );

    const periode = element("p", "periode");
    periode.append(
      texte("span", "periode-avant", "from "),
      element("time", "date-debut"),
      texte("span", "periode-entre", " to "),
      element("time", "date-fin"),
    );

    const ects = element("p", "ects");
    ects.append(
      texte("span", "ects-avant", "The number of credits awarded is "),
      texte("strong", "ects-valeur", "3 ECTS"),
      texte("span", "ects-entre", " and the course has been "),
      texte("strong", "acheve", "successfully completed"),
    );

    const virtuelle = element("p", "virtuelle");
    virtuelle.append(
      texte("span", "virtuelle-avant", "The virtual component took place on "),
      element("time", "date-virtuelle"),
    );

    const corps = element("section", "corps");
    corps.setAttribute("aria-label", "Confirmation of attendance");
    corps.append(
      "\n          ",
      texte("p", "intro", "We hereby confirm that"),
      "\n          ",
      nom,
      "\n          ",
      affiliation,
      "\n          ",
      texte("p", "participation", "has participated in the Erasmus+ BIP workshop"),
      "\n          ",
      element("p", "bip"),
      "\n          ",
      lieuAccueil,
      "\n          ",
      periode,
      "\n          ",
      ects,
      "\n          ",
      virtuelle,
      "\n        ",
    );
    return corps;
  }

  function creerPied() {
    const ligneErasmus = element("span", "code-erasmus-ligne");
    ligneErasmus.append(texte("span", "code-label", "Erasmus code "), element("span", "code-erasmus"));

    const ligneOid = element("span", "oid-ligne");
    ligneOid.append(texte("span", "oid-label", "OID "), element("span", "oid"));

    const codes = element("p", "codes");
    codes.append(ligneErasmus, document.createElement("br"), ligneOid);

    const pied = element("footer");
    pied.append(
      "\n          ",
      texte("p", "cachet", "stamp and signature"),
      "\n          ",
      element("p", "signataire"),
      "\n          ",
      codes,
      "\n        ",
    );
    return pied;
  }

  function creerArticle() {
    const article = document.createElement("article");
    article.setAttribute("lang", "en");
    article.append(
      "\n        ",
      creerEnTete(),
      "\n\n        ",
      creerCorps(),
      "\n\n        ",
      creerPied(),
      "\n      ",
    );
    return article;
  }

  window.BipModele = { creerArticle };
})();
