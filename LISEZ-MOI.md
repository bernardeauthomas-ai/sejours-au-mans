# Séjours au Mans : mise en ligne

Le site réunit L'échappée Mancelle, La petite bohème et Le Man'hattan. Il comprend :

- un **calendrier synchronisé** avec Airbnb, dans les deux sens ;
- le **paiement direct par Stripe**, sans commission de plateforme. Seuls les frais Stripe s'appliquent : environ 1,5 % + 0,25 € par carte européenne ;
- une **page d'administration** (`votresite.fr/admin`). Vous y modifiez vous-même les textes, les photos, les tarifs, les polices et les couleurs, sans toucher au code.

Comptez environ 45 minutes pour la mise en ligne, une seule fois.

---

## 1. Les comptes à créer

| Service | Pourquoi | Prix |
|---|---|---|
| **GitHub** (github.com) | Stocke le site. C'est aussi votre identifiant pour la page d'administration. | Gratuit |
| **Netlify** (netlify.com) | Héberge le site. Créez le compte avec « Sign up with GitHub ». | Gratuit à votre échelle |
| **Stripe** (stripe.com) | Encaisse les paiements. Ouvrez-le au nom de la société qui exploite les logements (SIRET, pièce d'identité, IBAN). | Frais par paiement seulement |
| Nom de domaine (facultatif) | Par exemple sejours-au-mans.fr, chez OVH ou Gandi. | Environ 10 € par an |

## 2. Mettre le site en ligne

1. Sur GitHub, créez un dépôt **privé** nommé `sejours-au-mans` (bouton « New repository »).
2. Déposez-y le contenu du dossier du projet : bouton « Add file → Upload files », puis glissez tous les fichiers et dossiers.
3. Sur Netlify, choisissez **Add new project → Import an existing project → GitHub**, puis sélectionnez `sejours-au-mans`. Laissez les réglages proposés (ils sont lus dans `netlify.toml`) et cliquez sur **Deploy**.
4. Pour votre nom de domaine, allez dans **Domain management → Add a domain** et suivez les indications.

À partir de là, chaque modification enregistrée dans GitHub, y compris depuis la page d'administration, remet le site à jour automatiquement en une à deux minutes.

## 3. Activer la page d'administration

La page `/admin` utilise votre compte GitHub pour vous identifier. Seules les personnes ayant accès au dépôt peuvent modifier le site.

1. **Sur GitHub**, allez dans votre photo de profil → **Settings → Developer settings → OAuth Apps → New OAuth App**, et remplissez :
   - *Application name* : `Administration Séjours au Mans`
   - *Homepage URL* : l'adresse de votre site, par exemple `https://sejours-au-mans.fr`
   - *Authorization callback URL* : `https://api.netlify.com/auth/done`

   Validez, copiez le **Client ID**, puis cliquez sur **Generate a new client secret** et copiez-le aussi.
2. **Sur Netlify**, ouvrez votre site → **Project configuration → Access & security → OAuth → Install a provider → GitHub**, et collez le Client ID et le secret.
3. **Dans le projet**, ouvrez `public/admin/config.yml` et remplacez `VOTRE-PSEUDO-GITHUB` par votre pseudo GitHub. Vous pouvez le faire directement sur github.com : ouvrez le fichier, cliquez sur le crayon, puis sur « Commit changes ».
4. Allez sur `https://votresite.fr/admin` et cliquez sur **Se connecter avec GitHub**.

Pour donner l'accès à Charlotte, ouvrez le dépôt sur GitHub, allez dans **Settings → Collaborators → Add people**. Elle aura besoin de son propre compte GitHub.

### Ce que vous pouvez modifier dans l'administration

**Réglages du site → Textes, police et couleurs**
- le nom du site, le grand titre, le texte d'accueil, les chiffres clés, les arguments, l'e-mail de contact ;
- la police des titres et la police du texte (au choix dans une liste) ;
- les couleurs (accent, texte, fond, fond secondaire) avec un sélecteur de couleur ;
- la forme des coins : carrés, légèrement arrondis ou arrondis.

**Logements et tarifs** (pour chaque logement)
- le nom, l'accroche, le quartier, la description, les points forts, les équipements et les distances ;
- les photos : ajout par glisser-déposer, changement d'ordre, suppression. La première photo est la photo principale ;
- le prix par nuit, le prix du week-end, le ménage, la taxe de séjour et le nombre minimum de nuits ;
- l'ajout d'un nouveau logement.

Cliquez sur **Publier** : le site est à jour une à deux minutes plus tard. Le calcul du prix au moment du paiement utilise automatiquement les nouveaux tarifs.

## 4. Renseigner vos tarifs

Dans l'administration, ouvrez **Logements et tarifs** et remplissez pour chaque logement le prix par nuit, le prix du week-end, le ménage et le nombre minimum de nuits.

Tant que le prix par nuit est vide, le site n'encaisse rien pour ce logement : il prépare une demande de réservation par e-mail à la place.

**Taxe de séjour.** Elle est calculée automatiquement à chaque réservation, nuit par nuit, selon la règle de Le Mans Métropole pour les logements non classés :
- prix de la nuit ÷ nombre de voyageurs × 2,5 % ;
- plafonné à 4 € par personne et par nuit ;
- plus 10 % pour le Département de la Sarthe ;
- multiplié par le nombre d'adultes, les mineurs étant exonérés.

Le formulaire de réservation demande donc séparément le nombre d'adultes et d'enfants. Si Le Mans Métropole change ses taux, modifiez-les dans l'administration (Logements et tarifs → Taxe de séjour). Le montant de taxe de chaque réservation figure dans Stripe, dans la description du paiement, ce qui vous sert pour la déclaration trimestrielle à Le Mans Métropole.

## 5. Brancher Stripe

1. Dans Stripe, allez dans **Développeurs → Clés API** et copiez la **clé secrète** (`sk_live_…`). Commencez par la clé de test `sk_test_…` pour faire des essais.
2. Allez dans **Développeurs → Webhooks → Ajouter un endpoint**, puis :
   - indiquez l'URL `https://VOTRE-DOMAINE/api/stripe-webhook` ;
   - choisissez les événements `checkout.session.completed` et `checkout.session.async_payment_succeeded` ;
   - copiez le **secret de signature** (`whsec_…`).
3. Sur Netlify, ouvrez **Project configuration → Environment variables** et ajoutez :
   - `STRIPE_SECRET_KEY` = sk_…
   - `STRIPE_WEBHOOK_SECRET` = whsec_…

## 6. Synchroniser les calendriers avec Airbnb

**Airbnb vers le site**, pour que le site bloque les nuits réservées sur Airbnb. Dans chaque annonce Airbnb, ouvrez **Calendrier → Disponibilités → Synchroniser les calendriers → Exporter le calendrier** et copiez le lien `.ics`. Ajoutez-le sur Netlify comme variable d'environnement :
- `ICAL_ECHAPPEE_MANCELLE` = lien de L'échappée Mancelle
- `ICAL_PETITE_BOHEME` = lien de La petite bohème
- `ICAL_MAN_HATTAN` = lien du Man'hattan

**Site vers Airbnb**, pour qu'Airbnb bloque les nuits payées sur le site. Dans chaque annonce, ouvrez **Synchroniser les calendriers → Importer un calendrier** et collez :
- `https://VOTRE-DOMAINE/calendrier/echappee-mancelle.ics`
- `https://VOTRE-DOMAINE/calendrier/petite-boheme.ics`
- `https://VOTRE-DOMAINE/calendrier/man-hattan.ics`

Après avoir ajouté les variables, relancez un déploiement : **Deploys → Trigger deploy**.

## 7. Tester avant d'ouvrir au public

Avec la clé `sk_test_`, faites une réservation avec la carte `4242 4242 4242 4242`, une date future quelconque et n'importe quel code. Vérifiez trois choses :
- les dates deviennent indisponibles sur le site ;
- elles apparaissent dans `/calendrier/<logement>.ics` ;
- elles finissent par apparaître dans Airbnb.

Passez ensuite aux clés `sk_live_` et au webhook live.

---

## Bon à savoir

- **Délai de synchronisation.** Le site relit Airbnb toutes les 5 minutes environ. Airbnb relit votre calendrier à son propre rythme, souvent toutes les quelques heures, et ce délai ne se règle pas. Pour limiter le risque de double réservation, le site revérifie Airbnb juste avant chaque paiement.
- **Vos réservations directes** sont dans le tableau de bord Stripe, rubrique Paiements : nom, e-mail, téléphone, dates et message du voyageur. Pour recevoir un e-mail à chaque paiement, activez l'option dans **Paramètres → Notifications**.
- **Les photos** s'affichent pour l'instant depuis Airbnb. Pour ne plus en dépendre, ajoutez-les depuis l'administration (Logements → Photos) : elles seront alors stockées avec le site.
- **Annulations et remboursements** : ils se font depuis Stripe, avec le bouton Rembourser. Pensez à ajouter vos conditions d'annulation et vos mentions légales avant l'ouverture.
- **Identifiants techniques** (« Identifiant » et « Variable du calendrier Airbnb » en bas de chaque logement) : ne les modifiez pas pour un logement existant. Ils ne servent qu'à l'ajout d'un nouveau logement.
- **Tests de la logique de réservation** : lancez `npm test`.
 
