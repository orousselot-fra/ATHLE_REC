# Piste & Podium – déploiement

Le même code fonctionne sur **Cloudflare** et sur **Netlify**. Choisissez l'un des deux.

```
public/                      l'application (fichiers statiques)
worker.js, wrangler.toml     version Cloudflare (Worker + Durable Object SQLite)
.github/workflows/           déploiement automatique Cloudflare via GitHub Actions
netlify/, netlify.toml       version Netlify (fonction + Netlify Blobs)
exemples/                    fichiers CSV / texte d'exemple pour les imports
```

> **Important – Cloudflare : choisir « Workers », pas « Pages ».**
> L'application utilise un Durable Object (stockage du club), ce que Cloudflare Pages ne sait pas déployer.
> Si vous créez un projet **Pages**, le site s'affiche mais la synchronisation du club est absente (ou le build échoue sur `wrangler.toml`).

## Option A1 – Cloudflare, depuis GitHub (tableau de bord)

1. Mettez **tous les fichiers de ce dossier à la racine** d'un dépôt GitHub (`wrangler.toml` doit être à la racine, pas dans un sous-dossier).
2. Cloudflare → **Workers & Pages** → **Create application** → onglet **Workers** (et non Pages) → **Import a repository** → choisissez le dépôt.
3. Renseignez :
   - **Project name / Worker name** : `piste-podium` (doit être identique à `name` dans `wrangler.toml`).
   - **Build command** : laisser vide.
   - **Deploy command** : `npx wrangler deploy`.
   - **Root directory** : `/` (ou le sous-dossier si les fichiers n'étaient pas à la racine).
   - **Production branch** : `main` (ou `master`, selon votre dépôt).
4. **Save and Deploy**. L'adresse `https://piste-podium.<sous-domaine>.workers.dev` s'affiche à la fin.

Les builds des autres branches (non production) ne peuvent pas créer le Durable Object : déployez depuis la branche de production.

## Option A2 – Cloudflare, depuis GitHub Actions (alternative fiable)

Cette méthode ne dépend pas de l'interface Git de Cloudflare.

1. Dans Cloudflare : **My Profile → API Tokens → Create Token** → modèle **Edit Cloudflare Workers** → créez le jeton et copiez-le.
2. Notez votre **Account ID** (page *Workers & Pages*, colonne de droite).
3. Dans GitHub : dépôt → **Settings → Secrets and variables → Actions → New repository secret**. Créez :
   - `CLOUDFLARE_API_TOKEN` : le jeton ;
   - `CLOUDFLARE_ACCOUNT_ID` : l'identifiant du compte.
4. Le fichier `.github/workflows/deploy-cloudflare.yml` (inclus) déploie à chaque envoi sur `main`/`master`. Lancement manuel : onglet **Actions → Déployer sur Cloudflare → Run workflow**.

Si vous envoyez les fichiers par l'interface web de GitHub, les dossiers cachés (commençant par un point) sont parfois ignorés : créez alors le fichier avec **Add file → Create new file** et le nom `.github/workflows/deploy-cloudflare.yml`.

## Option A3 – Cloudflare, depuis votre ordinateur

1. `npx wrangler login` (une seule fois).
2. `npx wrangler deploy`
3. Essai en local avant déploiement : `npx wrangler dev`.

## Erreurs fréquentes avec Cloudflare

| Message ou symptôme | Cause | Solution |
|---|---|---|
| « A wrangler.toml file was found but it does not appear to be valid… `pages_build_output_dir` » | Projet créé dans **Pages** | Supprimez-le et recréez-le dans **Workers** (option A1) |
| Le site s'affiche mais l'onglet Club indique « serveur API injoignable ou non déployé » | Projet Pages (fichiers seuls, sans Worker) | Idem : déploiement **Workers** |
| « The name … in your Wrangler configuration does not match the name of your Worker » | Nom du Worker dans Cloudflare ≠ `name` dans `wrangler.toml` | Renommez le Worker dans Cloudflare, ou changez `name` dans `wrangler.toml` |
| « Missing entry-point » / `worker.js` introuvable | Fichiers dans un sous-dossier du dépôt | Mettez-les à la racine, ou renseignez **Root directory** |
| Échec sur une branche autre que la principale (migrations, Durable Object) | Build « version upload » d'une branche non production | Déployez depuis la branche de production |
| « Authentication error [code: 10000] » (GitHub Actions) | Jeton sans les bons droits | Recréez le jeton avec le modèle **Edit Cloudflare Workers** |
| « You need to register a workers.dev subdomain » | Premier déploiement du compte | Ouvrez *Workers & Pages* dans Cloudflare pour créer le sous-domaine, ou lancez `npx wrangler deploy` en local et acceptez |
| Page blanche ou ancienne version après mise à jour | Ancienne version en cache sur le téléphone | Fermez complètement l'application puis rouvrez-la |

Les données des clubs sont conservées dans un Durable Object SQLite par club (créé automatiquement, aucune base à configurer). Le forfait gratuit suffit.

## Mise à jour : toujours redéployer tous les fichiers

Les fichiers du dossier `public/` fonctionnent ensemble (`index.html`, `epreuves.js`, `features.js`, `records.js`…). Mélanger des fichiers de versions différentes provoque des défauts d'affichage. L'onglet **Club → Version** indique si tous les fichiers sont à jour, et lequel est en retard le cas échéant. Après un déploiement, fermez complètement l'application puis rouvrez-la.

## Option B – Netlify

1. Mettez le dossier dans un dépôt GitHub, puis Netlify → *Add new site* → *Import from Git* (aucun réglage), **ou** `npx netlify-cli deploy --prod` dans ce dossier.
2. Le glisser-déposer (Netlify Drop) ne gère pas la fonction serveur : ne l'utilisez pas.

## Passer d'un hébergeur à l'autre

Les données d'un club sont propres à chaque adresse. En changeant d'adresse :

1. Sur l'ancienne adresse : onglet **Club → Sauvegarde → Exporter**.
2. Sur la nouvelle adresse : **Club → Sauvegarde → Importer**, puis **Créer le club**.
3. Invitez les autres membres avec les nouveaux codes (les anciens codes ne fonctionnent pas sur la nouvelle adresse).

## Fichiers d'exemple (dossier `exemples/`)

- `exemple-athletes.csv` : liste d'athlètes (Club → Importer → Athlètes).
- `exemple-competitions.csv` : compétitions, y compris des épreuves combinées (Club → Importer → Compétitions).
- `exemple-engagements.csv` et `exemple-engagements.txt` : engagements de 20 athlètes (compétition → Préparation → Importer des engagements).
- `records_lcr78_depuis_pdf.json` : fichier de records du club tel que fourni (extraction du site). À charger dans **Records → Club → Charger un fichier**.
- `records-club-lcr78-converti.json` : le même contenu déjà converti au format de l'application (411 records, dont 65 signalés « à vérifier », épreuves combinées rattachées à leurs épreuves). Même chargement.
