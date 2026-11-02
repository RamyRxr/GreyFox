import type { Strings } from '../en';
import { oneOrOther, pluralCategory } from '../languages';

/** See `en/gym.ts`. French counts 0 and 1 as singular: `0 exercice`. */
const exercises = (n: number) => oneOrOther('fr', n, 'exercice', 'exercices');
const sessions = (n: number) => oneOrOther('fr', n, 'séance', 'séances');
const sets = (n: number) => oneOrOther('fr', n, 'série', 'séries');
/** A playback speed or any short decimal, with the French comma. */
const decimal = (value: number) => String(value).replace('.', ',');

export const gym: Strings['gym'] = {
  exerciseUnit: exercises,
  exerciseCount: (n) => `${n} ${exercises(n)}`,
  categoryCount: (n) => `${n} ${oneOrOther('fr', n, 'catégorie', 'catégories')}`,
  sessionUnit: sessions,
  sessionCount: (n) => `${n} ${sessions(n)}`,
  setUnit: sets,
  setCount: (n) => `${n} ${sets(n)}`,
  // The short form, as the glossary allows where space is tight.
  repCount: (n) => `${n} rép.`,
  // "12 séances": how many sessions it was part of.
  timesDone: sessions,

  exercise: 'Exercice',
  exercises: 'Exercices',
  workout: 'Séance',
  workoutLog: 'Journal des séances',
  templatesTitle: "Programmes d'entraînement",
  searchExercises: 'Rechercher un exercice',
  newExercise: 'Nouvel exercice',
  newTemplate: 'Nouveau programme',
  addExercise: 'Ajouter un exercice',
  name: 'Nom',
  saveChanges: 'Enregistrer',
  nothingMatches: 'Aucun résultat.',
  nothingLogged: "Rien d'enregistré pour l'instant",
  noSessionsYet: "Aucune séance pour l'instant",
  neverLogged: 'Jamais noté',
  noEquipment: 'Sans matériel',
  details: 'Détails',
  doneEditing: 'Terminer les modifications',
  removedExercise: 'Exercice supprimé',
  bodyweight: 'poids du corps',
  rest: 'repos',
  time: 'durée',
  volume: 'volume',
  restLine: (rest) => `${rest} de repos`,
  detailsOf: (name) => `Détails de ${name}`,
  seeDetailsFor: (name) => `Voir les détails de ${name}`,
  openName: (name) => `Ouvrir ${name}`,
  editName: (name) => `Modifier ${name}`,
  pinName: (name) => `Épingler ${name}`,
  unpinName: (name) => `Désépingler ${name}`,
  archiveName: (name) => `Archiver ${name}`,
  thisGroup: 'ce groupe',
  deleteGroup: (name) => (name === undefined ? 'Supprimer ce groupe' : `Supprimer ${name}`),

  home: {
    categories: 'Catégories',
    categorySettings: 'Réglages des catégories',
    browse: 'Parcourir',
    templatesEmpty: 'Créez une séance à refaire',
    logSummary: (count, when) => `${count} ${sessions(count)} · dernière : ${when}`,
    recent: 'Récents',
    noSetsYet: "Aucune série pour l'instant",
    libraryEmpty:
      'Votre bibliothèque est vide. Ajoutez un exercice avec le bouton à côté de la recherche.',
    newCategory: 'Nouvelle catégorie',
    categoryPlaceholder: 'Mollets',
  },

  group: {
    title: 'Groupe musculaire',
    editThis: 'Modifier ce groupe',
    groupName: 'Nom du groupe',
    namePlaceholder: 'Pectoraux',
    meta: (n) => `${n} ${exercises(n)} dans ce groupe`,
    library: 'Bibliothèque',
    librarySub: 'Modifiez pour épingler, renommer ou archiver',
    emptyTitle: "Rien ici pour l'instant",
    emptyHint: 'Ajoutez les exercices que vous faites pour ce groupe, ils apparaîtront ici.',
    pinned: 'Épinglés',
    allExercises: 'Tous les exercices',
    pinnedEmpty:
      "Rien d'épinglé pour l'instant. Touchez le crayon ci-dessus, puis l'épingle d'un exercice, pour le garder ici.",
    restEmpty: 'Tous les exercices de ce groupe sont épinglés.',
    discard: 'Abandonner',
    note:
      "L'archivage retire un exercice de la bibliothèque et des programmes. "
      + 'Chaque série déjà notée reste dans votre historique. Seul le nom '
      + "attend Enregistrer : épingles et archives s'appliquent aussitôt.",
    windowEmpty: 'Aucun exercice de ce groupe ne correspond.',
    windowNew: 'Ajouter un exercice à ce groupe',
  },

  deleteGroupNotice: {
    title: 'Supprimer ce groupe ?',
    message: (name) =>
      `Si vous supprimez ${name}, tous ses exercices partent aussi : ils quittent `
      + 'la bibliothèque et tous les programmes. Les séries déjà notées restent '
      + 'dans votre historique.',
    keep: 'Le garder',
    confirm: 'Supprimer le groupe',
  },

  grid: {
    addGroupLabel: 'Ajouter un groupe musculaire',
    addGroup: 'Ajouter un groupe',
    tileLabel: (name, count, position) =>
      `${name}, ${count} ${exercises(count)}, position ${position}`,
    moveUp: (name) => `Monter ${name}`,
    moveDown: (name) => `Descendre ${name}`,
  },

  history: {
    emptyHint: "Terminez une séance depuis l'onglet Aujourd'hui, elle arrivera ici.",
    allTime: 'Depuis le début',
    timeTrained: 'durée totale',
    setsLogged: (n) => oneOrOther('fr', n, 'série notée', 'séries notées'),
    sessions: 'Séances',
    exercises: 'exercices',
    sets: 'séries',
  },

  session: {
    title: 'Séance',
    notFound: 'Séance introuvable',
    notFoundHint: "Elle a peut-être été effacée au redémarrage de l'application.",
    savedName: (date) => `Séance du ${date}`,
    savedDescription: (date) => `Enregistré à partir de la séance du ${date}.`,
    alreadySaved: (name) => `Déjà enregistrée comme programme « ${name} »`,
    saveAsTemplate: 'Enregistrer cette séance comme programme',
    older: 'Séance précédente',
    newer: 'Séance suivante',
    position: (n, total) => `Séance ${n} sur ${total}`,
    topSet: 'Meilleure série',
    stepHint: 'Utilisez les flèches ci-dessus pour parcourir vos séances précédentes.',
    bankFailedTitle: "Une séance précédente n'a pas pu être enregistrée",
    bankFailedBody: (detail) => `Elle est toujours ouverte dans la séance du jour. ${detail}`.trim(),
    edit: 'Modifier',
    editSets: (exercise) => `Modifier les séries de ${exercise}`,
    editTitle: 'Modifier les séries',
    noteLabel: 'Note',
    noSetsLeft: 'Plus aucune série : enregistrer retire cet exercice de la séance.',
    removeExercise: 'Retirer de cette séance',
    removeTitle: (exercise) => `Retirer ${exercise} ?`,
    removeBody: 'Ses séries sont retirées de cette séance, de vos records et des graphiques.',
    deleteSession: 'Supprimer cette séance',
    deleteTitle: 'Supprimer cette séance ?',
    deleteBody: 'Chaque exercice et chaque série sont retirés de votre historique, de vos records et des graphiques.',
    deleted: (date) => `Séance du ${date} supprimée`,
  },

  detail: {
    groupTitle: (group) => `Groupe ${group}`,
    noEquipmentSet: 'Matériel non indiqué',
    atAGlance: 'En bref',
    repsBest: 'rép. max',
    kgBest: 'kg max',
    avgReps: 'rép. moy.',
    everySet: 'Toutes les séries',
    chartEmptyHint:
      "Notez cet exercice depuis l'onglet Aujourd'hui et chaque série apparaîtra ici.",
    musclesWorked: 'Muscles sollicités',
    photosVideos: 'Photos et vidéos',
    links: 'Liens',
    linksEmptyHint:
      'Ajoutez une vidéo de démonstration ou de technique en modifiant cet exercice.',
    howTo: 'Comment le faire',
    noCues:
      "Aucune consigne pour l'instant. Touchez le crayon ci-dessus et notez ce que "
      + "vous oubliez d'une séance à l'autre : où se place la barre, jusqu'où "
      + 'descendre, ce que doit faire ressentir la dernière répétition.',
    history: 'Historique',
    historyEmptyHint: 'Chaque jour où vous notez cet exercice ajoute une ligne ici.',
    note:
      'Touchez un jour pour voir la séance série par série. La flamme marque la '
      + 'charge la plus lourde jamais soulevée sur cet exercice.',
    best: 'Record',
  },

  links: {
    none: "Aucun lien pour l'instant",
    couldNotOpen: "Impossible d'ouvrir ce lien",
  },
  libraryCard: {
    max: 'Max',
  },

  form: {
    newSubtitle: 'Ajoutez-le à votre bibliothèque',
    editTitle: "Modifier l'exercice",
    nameRequired: 'Nom requis',
    nameRequiredBody: "Donnez un nom à l'exercice avant de l'enregistrer.",
    identity: 'Identité',
    identityTitle: "Comment s'appelle-t-il ?",
    namePlaceholder: 'Dips lestés',
    equipment: 'Matériel',
    equipmentPlaceholder: 'Poids du corps + ceinture',
    equipmentHint:
      "Le matériel s'affiche sous le nom partout où l'exercice apparaît : "
      + 'écrivez ce que vous utilisez vraiment, barre EZ, poulie à mi-hauteur, '
      + 'presse à cuisses près de la fenêtre.',
    group: 'Groupe',
    groupTitle: 'Quel groupe musculaire ?',
    newGroup: '+ Nouveau groupe',
    groupName: 'Nom du groupe',
    groupPlaceholder: 'Mollets',
    addGroup: 'Ajouter le groupe',
    measurement: 'Mesure',
    measurementTitle: 'Comment une série se mesure-t-elle ?',
    yours: 'perso',
    measureNamePlaceholder: 'Poids du corps + kg',
    explanation: 'Explication',
    explanationPlaceholder: 'Dips ou tractions lestés',
    basisQuestion: 'QUAND VOUS NOTEZ UNE SÉRIE, QUE REPRÉSENTE LE NOMBRE ?',
    bases: {
      weight_reps: {
        label: 'Le poids saisi est toute la charge',
        hint: 'Barre, haltères, machine à plaques. Saisissez 80 : 80 kg soulevés.',
      },
      bodyweight: {
        label: "Il n'y a aucun poids à saisir",
        hint: "Pompes, tractions, abdos. Vous notez les répétitions, et la charge, c'est vous.",
      },
      bodyweight_plus: {
        label: "Le poids s'ajoute au vôtre",
        hint: 'Dips lestés, ceinture aux tractions. Saisissez 20 : vous plus 20 kg.',
      },
    },
    basisNote:
      "C'est le calcul, pas le libellé. Le volume, ce sont les répétitions fois "
      + "la charge : l'application doit donc savoir si la charge est ce que vous "
      + 'saisissez, ce que vous pesez, ou les deux additionnés. Une erreur ici '
      + 'fausse le chiffre pendant des mois sans rien pour la signaler. Les deux '
      + 'réponses au poids du corps utilisent le poids que vous notez sur '
      + "l'écran Aujourd'hui.",
    addIt: 'Ajouter',
    addYourOwn: 'Ajouter la vôtre',
    technique: 'Technique',
    techniqueTitle: 'Comment le faire ?',
    description: 'Description',
    descriptionPlaceholder: 'Penché en avant, coudes à ~45°, amplitude complète.',
    descriptionHint:
      "Les consignes de technique s'oublient d'une séance à l'autre. Elles "
      + "s'affichent sur la page de l'exercice et à côté de vous pendant que vous "
      + 'notez une série.',
    links: 'Liens',
    linksTitle: 'Où le voir',
    removeLink: (link) => `Retirer ${link}`,
    linkPlaceholder: 'youtube.com/watch?v=…',
    newLink: 'Nouveau lien',
    addLink: 'Ajouter le lien',
    linksHint:
      'Une vidéo de démonstration, un contrôle de technique, un article : autant '
      + "que vous voulez. En toucher un sur la page de l'exercice l'ouvre dans "
      + 'votre navigateur.',
    media: 'Médias',
    photosVideos: 'Photos et vidéos',
    mediaHint: "Ils seront joints dès l'enregistrement de l'exercice.",
  },

  picker: {
    title: 'Ajouter des exercices',
    subtitle: "Touchez un nom pour le consulter d'abord",
    selectSome: 'Sélectionnez des exercices',
    addN: (n) => `Ajouter ${n} ${exercises(n)}`,
    select: (name) => `Sélectionner ${name}`,
    noMatch: 'Aucun résultat',
    noMatchHint: 'Essayez une autre recherche.',
    nothingLeft: 'Plus rien à ajouter',
    nothingLeftHint: 'Tous les exercices de votre bibliothèque sont déjà là.',
  },

  media: {
    pickReason: 'pour les joindre à un exercice',
    attachFailed: (n) => (pluralCategory('fr', n) === 'one'
      ? `${n} fichier n'a pas pu être joint`
      : `${n} fichiers n'ont pas pu être joints`),
    attachFailedBody: (reason) =>
      "Le téléchargement depuis le cloud n'est peut-être pas terminé, ou le "
      + `téléphone manque d'espace.\n\n${reason}`,
    open: (kind) => (kind === 'video' ? 'Ouvrir cette vidéo' : 'Ouvrir cette image'),
    remove: (kind) => (kind === 'video' ? 'Retirer cette vidéo' : 'Retirer cette image'),
    photo: 'Photo',
    video: 'Vidéo',
    more: 'Plus',
    addPhoto: 'Ajouter une photo',
    addVideo: 'Ajouter une vidéo',
    addMore: 'Ajouter des photos ou des vidéos',
    tapFullScreen: "Touchez l'image pour passer en plein écran",
    unavailableTitle: 'La vidéo demande une nouvelle version',
    unavailableBody:
      "La lecture passe par un module natif : elle n'apparaît que dans une "
      + 'version de développement construite après son ajout. Lancez '
      + '`npx expo run:android` une fois et les vidéos se liront ici. Les photos '
      + 'ne sont pas concernées.',
    speed: 'VITESSE',
    rate: (rate) => `${decimal(rate)}×`,
    playAt: (rate) => `Lire à la vitesse ${decimal(rate)}×`,
  },

  muscles: {
    main: 'Principaux',
    helps: 'Secondaires',
    describe: (main, helpers) => {
      const parts = [
        main.length > 0 ? `Principaux : ${main.join(', ')}` : '',
        helpers.length > 0 ? `Secondaires : ${helpers.join(', ')}` : '',
      ];
      return `Muscles sollicités. ${parts.filter(Boolean).join('. ')}`;
    },
  },

  restSetting: {
    label: 'Repos entre les séries :',
    stepper: 'le repos',
  },

  templates: {
    search: 'Rechercher un programme',
    empty:
      "Aucun programme pour l'instant. Créez-en un avec le bouton à côté de la "
      + "recherche : il deviendra une séance à lancer d'un seul geste.",
    more: (n) => `+${n} ${oneOrOther('fr', n, 'autre', 'autres')}`,
    noExercises: "Aucun exercice pour l'instant — touchez pour en ajouter",
    deleted: (name) => `${name} supprimé`,
    removedFrom: (exercise, template) => `${exercise ?? 'Exercice'} retiré de ${template}`,
    planned: 'prévu',
    restCustom: 'repos · perso',
    whatFor: 'À quoi il sert',
    editDetailsLabel: 'Modifier le nom, le repos et la durée prévue',
    editDetails: 'Nom, repos et durée',
    overriding: (rest) => `Remplace le repos général par ${rest}`,
    following: (rest) => `Suit le repos général de ${rest}`,
    emptyTitle: "Rien dans ce programme pour l'instant",
    emptyEditing: 'Ajoutez des exercices de votre bibliothèque ci-dessous.',
    emptyReading: 'Touchez le crayon ci-dessus pour ajouter des exercices de votre bibliothèque.',
    removeVerb: 'Retirer de ce programme,',
    missing: (n) => (pluralCategory('fr', n) === 'one'
      ? `${n} exercice de ce programme n'est plus dans votre bibliothèque.`
      : `${n} exercices de ce programme ne sont plus dans votre bibliothèque.`),
  },

  templateForm: {
    editTitle: 'Modifier le programme',
    newSubtitle: 'Une séance à refaire',
    addTemplate: 'Ajouter le programme',
    theDay: 'La séance',
    whatCalled: 'Son nom',
    namePlaceholder: 'Séance push',
    descriptionPlaceholder: 'Pecs lourds, triceps légers',
    descriptionHint:
      "La description s'affiche sous le nom, sur la page de la séance. Une ligne "
      + 'sur son objectif suffit en général.',
    pacing: 'Rythme',
    pacingLabel: 'Le rythme de la séance',
    restCaps: 'REPOS',
    durationCaps: 'DURÉE',
    restStepper: 'le repos',
    durationStepper: 'la durée de la séance',
    durationHint:
      'La durée est un plan, jamais une mesure. Une fois la séance réellement '
      + 'faite, sa page affiche la moyenne réelle et ce chiffre ne sert plus que '
      + "de repli. Laissez zéro pour ne rien prévoir.",
    whatsIn: 'Contenu',
    emptyHint:
      "Rien pour l'instant. Une séance doit contenir au moins un exercice pour "
      + 'pouvoir commencer.',
    removeChosen: (name) => (name === undefined ? "Retirer l'exercice" : `Retirer ${name}`),
    choose: 'Choisir des exercices',
    change: 'Modifier le contenu',
    libraryEmpty:
      'Votre bibliothèque est vide. Créez un exercice avec le bouton à côté de la '
      + 'recherche, il pourra rejoindre cette séance.',
    noMatch:
      'Aucun résultat. Essayez une autre recherche, ou créez-le avec le bouton à '
      + 'côté de la recherche.',
  },
};
