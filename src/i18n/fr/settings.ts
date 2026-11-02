import type { Strings } from '../en';
import { FRENCH_FORMATS } from '../format';
import { oneOrOther } from '../languages';

/** A number the French way, as many decimals as it has: `7,5`. */
const count = (value: number) => FRENCH_FORMATS.count(value);
/** Hours to one decimal, the way the budget bar writes them: `7,0`. */
const hours1 = (value: number) => FRENCH_FORMATS.count(value, 1);

/** See `en/settings.ts`. */
export const settings: Strings['settings'] = {
  general: {
    title: 'Général',
    appearance: 'Apparence',
    language: 'Langue',
    languages: { en: 'English', fr: 'Français', system: 'Système' },
    theme: 'Thème',
    themes: { dark: 'Sombre', light: 'Clair', system: 'Système' },
    weeksAndGraphs: 'Semaines et graphiques',
    weekStartsOn: 'Début de semaine',
    weekdays: { sunday: 'Dimanche', monday: 'Lundi' },
    defaultGraphView: 'Vue des graphiques',
    reminders: 'Rappels',
    dailyReminder: 'Rappel quotidien',
    reminderOn: (time) => `Chaque jour vers ${time}`,
    reminderOff: "Un rappel pour noter votre journée, à l'heure de votre choix.",
    time: 'Heure',
    reminderTime: "l'heure du rappel",
    note:
      'Le début de semaine compte dans tous les totaux des graphiques : le changer regroupe votre historique autrement, sans le modifier. '
      + "La vue des graphiques est la période sur laquelle s'ouvre chaque section. "
      + "Le rappel vient du téléphone lui-même : rien n'est envoyé nulle part pour le délivrer.",
    reminderFailed: "Le rappel n'a pas pu être programmé",
    expoGoTitle: 'Indisponible dans Expo Go',
    expoGoBody:
      "Expo Go ne peut pas programmer de notifications. Le rappel fonctionne dans l'application installée.",
    blockedTitle: 'Les notifications sont désactivées pour GreyFox',
    blockedBody:
      'Le téléphone ne demandera plus. Autorisez les notifications de GreyFox dans ses réglages, puis réactivez ce rappel.',
  },
  hub: {
    subtitle: 'Préférences',
    version: 'Version',
    streak: "Jours d'affilée",
    streakDays: (days) => `${days} ${oneOrOther('fr', days, 'jour', 'jours')}`,
    lastBackup: 'Dernière sauvegarde',
    neverExported: "Rien n'a encore été exporté",
    onlyOnPhone: "Ce qui a été noté depuis n'existe que sur ce téléphone",
    app: 'Application',
    generalSub: 'Langue, thème, début de semaine, rappels',
    backup: 'Sauvegarde et restauration',
    backupSub: 'Tout exporter ou tout importer',
    about: 'À propos et crédits',
    aboutSub: "D'où viennent les exercices, les aliments et les cartes, et les licences",
    privacy: 'Politique de confidentialité',
    privacySub: 'Ce qui reste sur votre téléphone, et ce qui passe en ligne',
    domains: 'Rubriques',
    hours: 'Heures',
    hoursSub: 'Les catégories, leurs couleurs et objectifs du jour',
    nutrition: 'Nutrition',
    nutritionSub: 'Les valeurs suivies, leurs couleurs et objectifs',
    foodsMeals: 'Aliments et repas',
    foodsMealsSub: 'Les ingrédients pour 100 g, et les recettes faites avec',
    graphs: 'Graphiques',
    graphsSub: 'Ce que tracent les graphiques, toutes rubriques confondues',
    gym: 'Muscu',
    gymSub: 'Programmes, minuteur de repos, groupes musculaires',
    cardio: 'Cardio',
    cardioSub: 'Activités et objectifs de la semaine',
  },
  backup: {
    csv: {
      section: 'Tableur',
      intro:
        "Chaque rubrique en fichier CSV pour Excel, Numbers ou Google Sheets. C'est une copie à lire : "
        + "pour restaurer l'application, utilisez la sauvegarde ci-dessus.",
      hours: 'Heures',
      nutrition: 'Nutrition',
      workouts: 'Séances de muscu',
      cardio: 'Cardio',
      body: 'Poids',
      rows: (count) => `${count} ${oneOrOther('fr', count, 'ligne', 'lignes')}`,
      nothingYet: "Rien de noté pour l'instant",
      shareTitle: 'Partager le tableur',
      failed: "Le tableur n'a pas pu être écrit",
    },
    onlyCopy: 'Ce téléphone est la seule copie',
    onlyCopyBody:
      "Rien n'est envoyé nulle part. Désinstaller l'application supprime chaque saisie, chaque exercice "
      + "et chaque parcours enregistré. Seule une exportation permet d'en garder quelque chose.",
    exportSection: 'Exportation',
    exportRow: 'Exporter une sauvegarde',
    exportSub: 'Tout, photos et vidéos comprises, en un seul fichier à partager',
    lastExport: 'Dernière exportation',
    restoreSection: 'Restauration',
    importRow: 'Importer une sauvegarde',
    importSub: 'Remplace tout ce qui se trouve sur cet appareil',
    working: 'En cours…',
    exportNow: 'Exporter maintenant',
    note:
      'Un seul fichier contient tout : chaque saisie, chaque parcours enregistré, les photos de vos '
      + "aliments, et les photos et vidéos de chaque exercice. Gardez-le ailleurs que sur ce téléphone.",
    deleteSection: 'Suppression',
    deleteAll: 'Supprimer toutes les données',
    deleteAllSub: 'Efface tout sur ce téléphone et repart de zéro',

    noShareSheet: 'Partage indisponible',
    noShareSheetBody: 'Cet appareil ne peut pas partager de fichiers.',
    exportFailed: "Échec de l'exportation",
    holds: {
      hours: (n) => `${n} ${oneOrOther('fr', n, 'heure notée', 'heures notées')}`,
      meals: (n) => `${n} repas`,
      workouts: (n) => `${n} ${oneOrOther('fr', n, 'séance', 'séances')}`,
      cardio: (n) => `${n} ${oneOrOther('fr', n, 'séance', 'séances')} de cardio`,
      media: (n) => `${n} ${oneOrOther('fr', n, 'photo ou vidéo', 'photos et vidéos')}`,
    },
    replaceTitle: 'Remplacer tout ce qui se trouve sur cet appareil ?',
    replaceBody: (holds) =>
      `Cette sauvegarde contient ${holds.slice(0, -1).join(', ')} et ${holds[holds.length - 1]}.\n\n`
      + "Tout ce que contient l'application est supprimé et remplacé. Cette action est irréversible.",
    replace: 'Remplacer',
    restoreFailed: 'Échec de la restauration',
    restoredTitle: "Restauration faite : fermez et rouvrez l'application",
    restoredBody:
      'La base de données a été remplacée. Fermez complètement GreyFox puis rouvrez '
      + "l'application pour qu'elle puisse la lire ; d'ici là, les écrans montrent "
      + "encore l'ancienne.",
    unreadable: "Ce fichier n'a pas pu être lu",

    recordingTitle: "Une séance de cardio est en cours d'enregistrement",
    recordingBody: "Terminez-la ou abandonnez-la d'abord, puis supprimez.",
    neverExported: "Vous n'avez jamais exporté de sauvegarde.",
    lastExportWas: (age) => `Dernière exportation : ${age}.`,
    eraseTitle: 'Supprimer toutes les données ?',
    eraseBody: (lastExport) =>
      'Toutes vos heures, tous vos repas, séances et parcours de cardio, toutes vos photos et '
      + 'vidéos et tous vos réglages sont effacés de ce téléphone. GreyFox repart ensuite comme '
      + `au premier jour, juste après l'installation. Cette action est irréversible.\n\n${lastExport}`,
    exportFirst: "Exporter d'abord",
    deleteEverything: 'Tout supprimer',
    deleteFailed: 'Échec de la suppression',
    erasedTitle: "Données supprimées : fermez et rouvrez l'application",
    erasedBody:
      "Tout a été supprimé. Fermez complètement GreyFox puis rouvrez l'application pour repartir de zéro.",
  },
  about: {
    title: 'À propos',
    version: (version) => `Version ${version}`,
    madeBy: 'Créé par',
    credits: 'Crédits',
    // Exactly as RepDB's licence requires, in every language — see `en/settings.ts`.
    repdb: 'Exercise data by RepDB (repdb.co)',
    repdbSub:
      "Données d'exercices de RepDB : les 643 exercices de la bibliothèque de départ, leurs étapes, leurs muscles et leurs images",
    usda: 'Valeurs des aliments : USDA FoodData Central',
    usdaSub: "184 des 200 aliments de départ ; les autres viennent de recettes maison ou d'une étiquette",
    maps: 'Cartes © contributeurs OpenStreetMap',
    mapsSub: 'Tuiles OpenFreeMap, style de carte © OpenMapTiles',
    medicalNote:
      'Les informations sur les exercices sont données à titre indicatif et ne constituent pas '
      + "un avis médical. Consultez un médecin avant de commencer un nouveau programme d'entraînement.",
    legal: 'Mentions légales',
    privacySub: 'Ce qui reste sur votre téléphone, et les deux choses qui passent en ligne',
    licences: 'Licences open source',
    licencesSub: (count) => `Les ${count} paquets sur lesquels repose GreyFox`,
  },
  licences: {
    intro: (count) =>
      `GreyFox repose sur ces ${count} paquets open source, chacun sous sa propre licence. `
      + 'Leur partie Android comprend aussi des bibliothèques de Google (AndroidX, Firebase), '
      + 'Square (OkHttp), Bumptech (Glide), Meta (Fresco, Hermes) et MapLibre, sous licences '
      + 'Apache 2.0, MIT et BSD.',
    originalLanguage:
      "Les textes des licences sont affichés dans leur langue d'origine, la seule version qui fait foi juridiquement.",
  },
  rows: {
    edit: (name) => `Modifier ${name}`,
    archive: (name) => `Archiver ${name}`,
    restore: (name) => `Restaurer ${name}`,
  },
  controlsHeading: 'À quoi servent les boutons',
  hours: {
    categories: 'Catégories',
    budgetOver: (free, over) => `${hours1(free)} h libres — ${hours1(over)} h de trop`,
    budgetFree: (free, day) => `${hours1(free)} h sur ${day} encore libres`,
    targetSub: (hours) => `Objectif ${count(hours)} h/jour`,
    noTarget: 'Aucun objectif quotidien',
    name: 'Nom',
    namePlaceholder: 'Lecture',
    nameLabel: 'Nom de la catégorie',
    target: 'Objectif',
    targetLabel: (name) => `Objectif quotidien pour ${name}, en heures`,
    tooMuch: (max) => `Trop élevé : celui-ci peut aller jusqu'à ${count(max)} h.`,
    appliesFrom: (free) =>
      "S'applique à partir d'aujourd'hui ; les jours passés gardent leur objectif. Laissez vide "
      + `pour n'en fixer aucun. Il reste ${hours1(free)} h de la journée sans objectif.`,
    noCategories: "Aucune catégorie pour l'instant",
    noCategoriesSub: "Ajoutez-en une et elle apparaîtra sur Aujourd'hui",
    addCategory: 'Ajouter une catégorie',
    archiveSection: 'Archives',
    nothingArchived: 'Aucune archive',
    nothingArchivedHint:
      "Les catégories que vous archivez arrivent ici, avec toutes leurs heures. C'est votre "
      + "retour en arrière : rien de ce que vous archivez n'est vraiment perdu.",
    archivedSub: "Masquée d'Aujourd'hui, toujours dans votre historique",
    restoreAll: (n) => `Tout restaurer (${n})`,
    restoreAllLabel: (n) => `Restaurer les ${n} ${oneOrOther('fr', n, 'catégorie archivée', 'catégories archivées')}`,
    nameRequired: 'Nom requis',
    nameRequiredBody: 'Une catégorie doit avoir un nom.',
    doesNotFit: 'Cela ne tient pas dans une journée',
    doesNotFitBody: (day, max) =>
      `Les objectifs de toutes les catégories ne peuvent pas dépasser ${day} heures au total. `
      + `Celui-ci peut aller jusqu'à ${count(max)} h.`,
    editLegend:
      "Renommez la catégorie et choisissez sa couleur. C'est la couleur qui l'identifie partout : "
      + "le point sur Aujourd'hui, sa bande sur le graphique, sa part de la barre.",
    archiveLegend:
      "La masque d'Aujourd'hui et des listes de choix sans toucher à une seule heure notée. "
      + "Les graphiques passés la gardent, et vous pouvez la restaurer plus bas. Ce n'est pas une "
      + "suppression, et il n'y en a pas.",
  },
  nutrition: {
    subtitle: (settings, n) =>
      `${settings} · ${n} ${oneOrOther('fr', n, 'valeur suivie', 'valeurs suivies')}`,
    valuesTracked: 'Valeurs suivies',
    editLegend:
      "Renommez la valeur, choisissez son unité, fixez un objectif quotidien et choisissez sa couleur. "
      + "C'est la couleur qui l'identifie partout : le point sur Aujourd'hui, sa part de la barre, "
      + 'sa courbe sur le graphique.',
    archiveLegend:
      "La masque d'Aujourd'hui et des aliments sans toucher à un seul repas noté. Les graphiques "
      + "passés la gardent, et vous pouvez la restaurer plus haut. Ce n'est pas une suppression, "
      + "et il n'y en a pas.",
    note:
      'Les aliments et les repas enregistrés se trouvent dans Réglages → Aliments et repas. '
      + 'Un aliment est une ligne de chiffres sous ces valeurs : elles viennent donc en premier.',
  },
  graphs: {
    subtitle: (settings) => `${settings} · ce que tracent les graphiques`,
    everythingAtOnce: 'Tout à la fois',
    showHoursChart: 'Afficher le graphique des heures',
    everyCategoryDrawn: 'Toutes les catégories sont tracées',
    someCategoriesHidden: 'Certaines catégories sont masquées',
    showEveryTarget: "Afficher toutes les lignes d'objectif",
    everyGoalDrawn: 'Tous les objectifs sont tracés',
    someGoalsHidden: 'Certains objectifs sont masqués',
    goalsDrawn: 'Les objectifs tracés',
    claimed: (claimed, day, unclaimed) =>
      `${hours1(claimed)} h sur ${day} attribuées · ${hours1(unclaimed)} h libres`,
    noCategoriesHint: 'Ajoutez-en une dans Réglages → Heures et elle apparaîtra ici.',
    hourTarget: (hours) => `${count(hours)} h/jour`,
    noTarget: 'Aucun objectif',
    showNutritionCharts: 'Afficher les graphiques de nutrition',
    everyValueDrawn: 'Toutes les valeurs sont tracées',
    someValuesHidden: 'Certaines valeurs sont masquées',
    noValues: "Aucune valeur pour l'instant",
    noValuesHint: 'Ajoutez-en une dans Réglages → Nutrition et elle apparaîtra ici.',
    fieldTarget: (amount, unit) => `${amount} ${unit}/jour`,
    noTargetUnit: (unit) => `Aucun objectif · ${unit}`,
    line: 'Courbe',
    targetLine: "Ligne d'objectif",
    editLegend:
      'Renommez-la et choisissez sa couleur. Une seule couleur sert aux deux tracés — la courbe '
      + 'et son objectif en pointillés — car ils disent la même chose deux fois.',
    lineLegend:
      'Si elle est tracée ou non. La masquer ne change rien aux données : elle reste active sur '
      + "Aujourd'hui et dans chaque total. Elle cesse simplement de prendre de la place sur un "
      + "graphique qui ne reste lisible qu'avec peu de courbes.",
    targetLineLegend:
      "Si son objectif est tracé en pointillés sur le graphique. Grisé quand il n'y a pas "
      + "d'objectif : fixez-en un d'abord dans Heures ou Nutrition. Masquer la courbe masque "
      + "aussi son objectif : un objectif au-dessus d'une courbe invisible ne veut rien dire.",
    everythingLegend:
      'Les deux interrupteurs en haut de chaque section agissent sur toutes les lignes à la fois. '
      + 'Ils ne sont activés que si toutes les lignes le sont : une seule ligne désactivée '
      + "désactive aussi l'interrupteur général.",
    note:
      "Rien ici ne change ce qui est enregistré. Cela décide seulement de ce que trace l'onglet "
      + 'Graphiques : les chiffres restent les mêmes.',
    drawLine: (name) => `Tracer ${name} sur le graphique`,
    drawTarget: (name) => `Tracer la ligne d'objectif de ${name}`,
  },
  gym: {
    subtitle: (settings, templates, exercises) =>
      `${settings} · ${templates} ${oneOrOther('fr', templates, 'programme', 'programmes')} · `
      + `${exercises} ${oneOrOther('fr', exercises, 'exercice', 'exercices')}`,
    templates: "Programmes d'entraînement",
    noTemplates: "Aucun programme pour l'instant",
    noTemplatesHint:
      'Un programme est une séance que vous répétez : les exercices, leur ordre et la durée du repos.',
    seeAllTemplates: (n) => `Voir les ${n} programmes`,
    addTemplate: 'Ajouter un programme',
    restTimer: 'Minuteur de repos',
    muscleGroups: 'Groupes musculaires',
    groupsCaption:
      "Touchez-en un pour voir ses exercices. Les flèches règlent l'ordre dans lequel l'onglet Muscu les affiche.",
    note:
      'Ces groupes sont un point de départ, pas une liste figée. En supprimer un retire aussi ses '
      + 'exercices de la bibliothèque ; les séries déjà notées restent dans votre historique.',
    allTemplates: 'Tous les programmes',
    searchTemplates: 'Rechercher un programme ou un exercice',
    newGroup: 'Nouveau groupe musculaire',
    groupPlaceholder: 'Mollets',
    thisGroup: 'ce groupe',
    removed: (name) => `Retiré : ${name}`,
  },
  foodsMeals: {
    subtitle: (settings, foods, meals) =>
      `${settings} · ${foods} ${oneOrOther('fr', foods, 'aliment', 'aliments')} · ${meals} repas`,
    foods: 'Aliments',
    noFoods: "Aucun aliment pour l'instant",
    noFoodsHint:
      "Enregistrez ce que vous mangez souvent, avec ses valeurs pour 100 g, et il suffira d'en noter le poids.",
    seeAllFoods: (n) => `Voir les ${n} aliments`,
    addFood: 'Ajouter un aliment',
    savedMeals: 'Repas enregistrés',
    addFoodsFirst: "Ajoutez d'abord des aliments",
    addFoodsFirstHint:
      'Un repas, ce sont des aliments et leurs poids : la bibliothèque doit donc en contenir.',
    noMeals: "Aucun repas enregistré pour l'instant",
    noMealsHint: "Enregistrez ce que vous mangez régulièrement, et le noter ne prendra qu'un geste.",
    seeAllMeals: (n) => `Voir les ${n} repas`,
    addMeal: 'Ajouter un repas',
    allFoods: 'Tous les aliments',
    foodCount: (written, n) => `${written} ${oneOrOther('fr', n, 'aliment', 'aliments')}`,
    searchFoods: (n) => `Rechercher parmi ${n} aliments`,
    allMeals: 'Tous les repas',
    searchMeals: 'Rechercher un repas ou un ingrédient',
    deleted: (name) => `Supprimé : ${name}`,
    morePortions: (n) => `  ·  +${n} ${oneOrOther('fr', n, 'autre', 'autres')}`,
    details: (name) => `Détails de ${name}`,
  },
};

export const reminder: Strings['reminder'] = {
  channelName: 'Rappel quotidien',
  channelDescription: "Un rappel pour noter la journée, une fois par jour à l'heure choisie.",
  title: "C'est l'heure de noter votre journée",
  body: "Heures, repas, entraînement : tout ce qu'a contenu votre journée.",
};
