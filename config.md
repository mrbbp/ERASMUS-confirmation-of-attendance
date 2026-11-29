# Host institution

The host fields are not stored on the server. Each browser keeps them (key `bip-etablissement`). The downloaded JSON carries them. `certificat.html` prints them from that JSON.

The form works over `file://` for these fields. Uploading a logo needs PHP.

## Fields

| Field | Role |
| --- | --- |
| `version` | Always `"v3"` on write, with ISO dates. Any other value, or none, is an older file (v2 wrote English dates): it is read, never rewritten as-is. |
| `host` | Host institution name, printed after “at”. Older files: `lycee`. |
| `city` | City, printed after the host name. Replaces the former hardcoded Rennes. Older files: `ville`. |
| `hostCountry` | Host country, two-letter ISO code, default `FR`. Printed after the city, in place of the former hardcoded France. Stored with the institution and written to the JSON. |
| `logo` | Relative path to the institution logo, from the page. Example: `medias/logo_breq.svg` or `logo.php?f=` followed by the random name. No absolute URL, no `..`. Older files: `logoLycee`. |
| `stateLogo` | Relative path to the state emblem. Default: `medias/logo_republique-francaise.svg`. Missing or invalid: the same file. Alt text is “French Republic” for that file, “Logo” for a replacement. |

## French-only keys

These keys appear in the interface only when the active language is French. English mode does not show them, does not require them, and does not write them. A file that already contains them is still read. In `localStorage` (`bip-etablissement`) they are kept if they were entered in French, so an English rewrite of v2 does not erase them.

| Field | Role |
| --- | --- |
| `legalRepresentative` | Signatory’s name, required in French. Printed on both pages, with or without delegation. Older files: `proviseur`. |
| `titreFr` | Legal representative’s function in French, with the article (`la directrice`, `le directeur`). Required in French. Missing at print: `le responsable légal`. The article carries gender; there is no masculine/feminine menu. |
| `titreEn` | Same function in English, without article (`director`, `headteacher`). Required in French. Empty at print: `legal representative`. |
| `delegation` | `true` prints “For the … and by delegation, [name]” / “Pour … et par délégation, [name]”. The switch adds no extra field. `false` or absent: `[name], [title] of [host]`. |
| `frCertificate` | `true` adds the French page when the host country is not `FR`. Written only when the “French page” switch is checked and the host is outside France; absent otherwise. Ignored in the English interface. |
| `codeErasmus` | Optional, KA131 annex. Printed in italic if filled, only for a host in France. Empty: omitted from the JSON and from the page. |
| `oid` | Same rule as `codeErasmus`, host in France only. |

Neither code is `required`. No validation message asks for them. The host summary shows the signatory’s name, then the code or OID only when filled.

## Other JSON keys

| Field | Role |
| --- | --- |
| `title` | Activity title. Older files: `bip` as a string. |
| `bip` | Boolean. `true` prints “Erasmus+ BIP workshop”. `false` prints “Erasmus+ workshop”. Older files: `mentionBip`. |
| `ects` | Number of credits, or `null` / `0` to omit the line. |
| `startDate` / `endDate` / `virtualDate` | ISO dates on write (`YYYY-MM-DD`). English strings are still read (v2). Older files: `dateDebut` / `dateFin` / `dateVirtuelle`. The French verso prints a short French date (`1er nov. 2026`). |
| `participants` | Array of people. Older files: `personnes`. |
| `familyName` / `givenName` | Name parts. Older files: `nom` / `prenom`. |
| `sendingInstitution` | Sending institution. Older files: `etablissementEnvoi`. |
| `country` | ISO country code. Older files: `pays`. |
| `role` | `student` or `teacher`. Older files: `etudiant` / `enseignant`. |

Empty keys are omitted on write, not stored as empty strings. `ordreLangues` is ignored.

## Browser memory

Typing or closing the host block saves `host`, `city`, `hostCountry`, `logo` and `stateLogo` in this browser, with `"version": "v2"`. In French it also saves the French-only keys (codes only if filled, `frCertificate` only if checked). Another machine that opens the same page does not receive them.

The list, the dates and the BIP/Workshop and ECTS settings are kept under `bip-brouillon` and come back on reload.

On load, if `bip-etablissement` or `bip-nom` is not v2, it is rewritten immediately (new keys, default `stateLogo`). The key `bip-ordre-langues` is deleted, as is `sessionStorage` `bip-certificat-config`.

`config.html?reset` clears this memory, `bip-brouillon` included. The parameter is then removed from the address. `?lang=` is kept.

A dropped JSON reloads the activity (title, dates, people). It does not replace or empty a host field that already has a value in the form. Empty host fields still take the JSON value, then the block is saved in this browser. A JSON that carries `hostCountry` sets that field, filled or not.

## Uploaded logo

The file is encrypted (AES-256-GCM) then stored in `upload/` under a random name. The returned address, `logo.php?f=…&k=…`, contains the key. It is kept in the JSON and in this browser. Without that key, the file on the server is unreadable.

Limits: 2 MiB maximum, empty files refused, PNG / JPEG / GIF / SVG only. The content is verified: image signature for the rasters, `<svg` root for the SVG. The folder refuses direct HTTP access: `Require all denied` on Apache 2.4 (`upload/.htaccess`), an empty `index.html` for other servers. `logo.php` serves the logos with a 24 h private cache. Logos shipped in `medias/` stay public.
