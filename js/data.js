/* =========================================================
   Données de l'événement – modifiez ici sans toucher au code
   ========================================================= */
window.EVENT = {
  name: "Concours National Nafar Al Qur'aan",
  edition: "4ème édition",
  organizer: "Al Badri",
  venue: "Stade Léopold Sédar Senghor · Dakar",
  dateLabel: "Jeudi 31 décembre 2026",
  // Heure de début – heure de Dakar (GMT)
  start: "2026-12-31T09:00:00Z",
  capacity: 15000,
  baseReserved: 9240,
  busCapacity: 60,
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=Stade+Leopold+Sedar+Senghor+Dakar",
  // Optionnel : URL d'un webhook (Google Apps Script, Supabase, etc.) pour centraliser les billets
  webhookUrl: "",
};

/* Lignes de bus gratuits (affiche officielle) – modifiez lieu/heure si besoin */
window.BUSES = [
  { id: 1,  locality: "Yoff",               contact: "Ndaye",         phone: "784545278", reserved: 41, departure: "07h00", meetingPoint: "Rond-point Yoff (face BCEAO)" },
  { id: 2,  locality: "Thiès",              contact: "Makhtar",       phone: "769808618", reserved: 52, departure: "06h30", meetingPoint: "Gare routière de Thiès" },
  { id: 3,  locality: "Parcelles",          contact: "Touré",         phone: "781952349", reserved: 37, departure: "07h00", meetingPoint: "Croisement 22 · Parcelles" },
  { id: 4,  locality: "Guédiawaye",         contact: "Boile",         phone: "777815303", reserved: 55, departure: "07h00", meetingPoint: "Arrêt Double Less · Guédiawaye" },
  { id: 5,  locality: "Kaolack",            contact: "Fallou",        phone: "781095969", reserved: 28, departure: "05h30", meetingPoint: "Garage Dakar · Kaolack" },
  { id: 6,  locality: "Louga",              contact: "Souleymane",    phone: "776171475", reserved: 33, departure: "05h30", meetingPoint: "Place Civique · Louga" },
  { id: 7,  locality: "Ndar (Saint-Louis)", contact: "Mansour",       phone: "772151718", reserved: 30, departure: "05h00", meetingPoint: "Gare routière · Saint-Louis" },
  { id: 8,  locality: "Touba",              contact: "Talib",         phone: "781049577", reserved: 58, departure: "05h30", meetingPoint: "Grande Mosquée · Esplanade" },
  { id: 9,  locality: "Keur Massar",        contact: "Ahmed Dame",    phone: "773590330", reserved: 44, departure: "07h15", meetingPoint: "Rond-point Keur Massar" },
  { id: 10, locality: "Mbour",              contact: "Fallou Sylla",  phone: "761608002", reserved: 25, departure: "07h00", meetingPoint: "Garage Mbour · Route de Dakar" },
  { id: 11, locality: "UCAD",               contact: "Ablaye Naar",   phone: "781010610", reserved: 47, departure: "07h15", meetingPoint: "Portail principal UCAD" },
  { id: 12, locality: "Pikine",             contact: "Souhajbou",     phone: "770478054", reserved: 50, departure: "07h00", meetingPoint: "Croisement Pikine" },
  { id: 13, locality: "Ziguinchor",         contact: "Alioune Faye",  phone: "775464886", reserved: 19, departure: "La veille 20h", meetingPoint: "Gare routière · Ziguinchor" },
  { id: 14, locality: "Tambacounda",        contact: "Khadim Seye",   phone: "779445605", reserved: 22, departure: "La veille 22h", meetingPoint: "Gare routière · Tambacounda" },
  { id: 15, locality: "Rufisque",           contact: "Bassirou Diop", phone: "778477195", reserved: 39, departure: "07h30", meetingPoint: "Rond-point Rufisque" },
];

/* Candidats officiels (modifiez ou enrichissez l'historique ici) */
window.CANDIDATES = [
  {
    id: 1,
    name: "Samay Gueye",
    region: "Sokhna",
    age: "26 ans",
    photo: "assets/candidats/c1.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Finaliste de la 4ème édition représentant Sokhna. Reconnue pour la précision de son tajwid et la sérénité de sa récitation.",
    milestones: [
      "Mémorisation complète du Saint Coran (Hifz)",
      "Sélectionnée parmi les 12 finalistes nationaux 2026",
      "Représentante de la localité de Sokhna au Stade L. S. Senghor"
    ]
  },
  {
    id: 2,
    name: "Bassirou Diaw",
    region: "Dakar",
    age: "30 ans",
    photo: "assets/candidats/c2.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Finaliste représentant la région de Dakar. Engagé dans l'enseignement et la transmission des sciences coraniques.",
    milestones: [
      "Hafiz al-Qur'aan issu des daaras de Dakar",
      "Finaliste national du Concours Nafar Al Qur'aan 2026",
      "Participant aux phases qualificatives de Dakar"
    ]
  },
  {
    id: 3,
    name: "Belly Deme",
    region: "Fouta",
    age: "27 ans",
    photo: "assets/candidats/c3.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Porte-étendard du Fouta pour cette 4ème édition, distingué par la maîtrise des règles de psalmodie et la clarté vocale.",
    milestones: [
      "Formation coranique traditionnelle au Fouta",
      "Qualifié pour la grande finale nationale 2026",
      "Ambassadeur de la région du Fouta à Dakar"
    ]
  },
  {
    id: 4,
    name: "Mountakha Ndiaye",
    region: "Kédougou",
    age: "28 ans",
    photo: "assets/candidats/c4.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Représentant de Kédougou, salué pour sa constance et son parcours remarquable lors des sélections régionales.",
    milestones: [
      "Lauréat des présélections régionales du Sud-Est",
      "Mémorisation intégrale du Saint Coran",
      "Finaliste officiel au Stade Léopold Sédar Senghor 2026"
    ]
  },
  {
    id: 5,
    name: "Maoda Sylla",
    region: "Saloum",
    age: "27 ans",
    photo: "assets/candidats/c5.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Représentant du Saloum, formé dans la pure tradition des foyers religieux du centre du Sénégal.",
    milestones: [
      "Hafiz al-Qur'aan formé dans le Saloum",
      "Qualifié parmi l'élite des 12 récitants nationaux",
      "En lice pour le podium de la 4ème édition"
    ]
  },
  {
    id: 6,
    name: "El Hadji Sankhe",
    region: "Dakar",
    age: "35 ans",
    photo: "assets/candidats/c6.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Récitant expérimenté représentant Dakar, apprécié pour la profondeur et la maîtrise rythmique de sa lecture.",
    milestones: [
      "Plus de 10 ans de pratique et d'encadrement coranique",
      "Finaliste de la région de Dakar",
      "Sélectionné pour la finale du 31 décembre 2026"
    ]
  },
  {
    id: 7,
    name: "Mustahiin Cissé",
    region: "Baol",
    age: "24 ans",
    photo: "assets/candidats/c7.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Jeune prodige représentant le Baol, alliant rigueur de mémorisation et aisance face au grand public.",
    milestones: [
      "Benjamin de la sélection 2026 à 24 ans",
      "Issu de l'école coranique du Baol",
      "Qualifié pour la grande finale au Stade Léopold Sédar Senghor"
    ]
  },
  {
    id: 8,
    name: "M. Fadilou Ndiaye",
    region: "Ndar",
    age: "39 ans",
    photo: "assets/candidats/c8.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Doyen de la finale représentant Ndar (Saint-Louis), reconnu pour son expérience et sa maîtrise du tajwid.",
    milestones: [
      "Maître et récitant confirmé de la région de Saint-Louis",
      "Représentant officiel de Ndar",
      "Finaliste du Concours National Nafar Al Qur'aan"
    ]
  },
  {
    id: 9,
    name: "Fallou Sylla",
    region: "Thiès",
    age: "28 ans",
    photo: "assets/candidats/c9.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Finaliste représentant la région de Thiès, porté par une forte ferveur locale et une récitation appliquée.",
    milestones: [
      "Qualifié des phases régionales de Thiès",
      "Mémorisation complète et maîtrise des lectures",
      "Finaliste de la 4ème édition Al Badri"
    ]
  },
  {
    id: 10,
    name: "Fallou Ba",
    region: "Baol",
    age: "30 ans",
    photo: "assets/candidats/c10.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Second représentant du Baol en finale, réputé pour la justesse de sa prononciation et son calme sur scène.",
    milestones: [
      "Formé dans les grands daaras du Baol",
      "Sélectionné parmi les 12 finalistes nationaux",
      "Présent au Stade Léopold Sédar Senghor le 31 décembre 2026"
    ]
  },
  {
    id: 11,
    name: "Moustapha Sall",
    region: "Ndiambour",
    age: "29 ans",
    photo: "assets/candidats/c11.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Représentant du Ndiambour (Louga), distingué lors des sélections par la régularité de son niveau.",
    milestones: [
      "Ambassadeur de la zone du Ndiambour",
      "Hafiz al-Qur'aan confirmé",
      "Finaliste de la 4ème édition"
    ]
  },
  {
    id: 12,
    name: "Serigne Seye",
    region: "Tamba",
    age: "37 ans",
    photo: "assets/candidats/c12.jpg",
    riwaya: "Warch 'an Nafi'",
    bio: "Représentant de Tambacounda, fort d'une longue expérience dans l'enseignement et la récitation du Saint Coran.",
    milestones: [
      "Récitant et formateur à Tambacounda",
      "Qualifié pour représenter l'Est du Sénégal",
      "Finaliste national au Stade Léopold Sédar Senghor 2026"
    ]
  }
];

/* Affiches officielles avec titres pour le partage */
window.POSTERS = [
  { id: "candidats", src: "assets/candidats.jpg", title: "Les 12 Candidats · Concours Nafar Al Qur'aan 2026" },
  { id: "prix",      src: "assets/prix.jpg",      title: "Les Prix Gagnants · 15 Millions FCFA à gagner" },
  { id: "bus",       src: "assets/bus.jpg",       title: "Bus Gratuits Aller-Retour · Stade L. S. Senghor 2026" },
  { id: "podium",    src: "assets/podium.jpg",    title: "Podium Officiel · 4ème Édition Al Badri" }
];
