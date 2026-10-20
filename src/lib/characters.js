// The avatar a raver picks for themselves. It is stored on their account by its
// stable id, so the same character follows them to their profile, their crews'
// member lists, the crew chat and the crew map.
//
// Artwork policy: every avatar here is an original RAVEUP illustration made for
// this app. The professions are imagined characters with invented uniforms and
// insignia, never real people or licensed characters.
export const AVATAR_CATEGORIES = [
  { key: "professions", label: "Professions", tint: "from-fuchsia-500/35 to-violet-700/45" },
  { key: "dinosaurs", label: "Dinosaurs", tint: "from-emerald-400/35 to-teal-700/45" },
];

// Original illustration files, served from the app's public storage.
const ART = "https://media.base44.com/images/public/6ac691ff0914150aa0597654/";

export const ARTWORK_NOTICE =
  "Every avatar is an original RAVEUP illustration, drawn for this app.";

export const CHARACTERS = [
  // Professions - original characters, drawn as one consistent series.
  { id: "pro-police-officer", name: "Police Officer", category: "professions", image: `${ART}81eadff83_police_officer.png` },
  { id: "pro-doctor", name: "Doctor", category: "professions", image: `${ART}a1e31363d_doctor.png` },
  { id: "pro-chef", name: "Chef", category: "professions", image: `${ART}0f548cbc6_chef.png` },
  { id: "pro-pilot", name: "Pilot", category: "professions", image: `${ART}e3d423ccb_pilot.png` },
  { id: "pro-prisoner", name: "Prisoner", category: "professions", image: `${ART}cf76e1be7_prisoner.png` },
  { id: "pro-astronaut", name: "Astronaut", category: "professions", image: `${ART}efc97ea76_astronaut.png` },
  { id: "pro-firefighter", name: "Firefighter", category: "professions", image: `${ART}c9aef89cc_firefighter.png` },
  { id: "pro-paramedic", name: "Paramedic", category: "professions", image: `${ART}95a4c3c81_paramedic.png` },
  { id: "pro-dj", name: "DJ", category: "professions", image: `${ART}7ec15e441_dj.png` },
  { id: "pro-photographer", name: "Photographer", category: "professions", image: `${ART}3af65b87e_photographer.png` },
  { id: "pro-mechanic", name: "Mechanic", category: "professions", image: `${ART}b072556ba_mechanic.png` },
  { id: "pro-athlete", name: "Athlete", category: "professions", image: `${ART}0b45427ca_generated_image.png` },
  { id: "pro-scientist", name: "Scientist", category: "professions", image: `${ART}99bbe77ca_generated_image.png` },
  { id: "pro-construction-worker", name: "Construction Worker", category: "professions", image: `${ART}184254434_generated_image.png` },
  { id: "pro-secret-agent", name: "Secret Agent", category: "professions", image: `${ART}4909faf2d_generated_image.png` },
  { id: "pro-rock-star", name: "Rock Star", category: "professions", image: `${ART}e3b44eb9e_generated_image.png` },

  // Dinosaurs - original RAVEUP artwork, plus the new T-Rex illustration.
  { id: "dino-t-rex", name: "T-Rex", category: "dinosaurs", image: `${ART}e83b1ea49_dinosaur_trex.png` },
  { id: "dino-tyrannosaurus-rex", name: "Tyrannosaurus rex", category: "dinosaurs", image: `${ART}016f2cab3_generated_image.png` },
  { id: "dino-triceratops", name: "Triceratops", category: "dinosaurs", image: `${ART}3a09425f8_generated_image.png` },
  { id: "dino-velociraptor", name: "Velociraptor", category: "dinosaurs", image: `${ART}5d95ee22f_generated_image.png` },
  { id: "dino-stegosaurus", name: "Stegosaurus", category: "dinosaurs", image: `${ART}b3cfe4949_generated_image.png` },
  { id: "dino-ankylosaurus", name: "Ankylosaurus", category: "dinosaurs", image: `${ART}24fade6ba_generated_image.png` },
  { id: "dino-spinosaurus", name: "Spinosaurus", category: "dinosaurs", image: `${ART}85931109a_generated_image.png` },
  { id: "dino-brachiosaurus", name: "Brachiosaurus", category: "dinosaurs", image: `${ART}b7c361add_generated_image.png` },
  { id: "dino-pteranodon", name: "Pteranodon", category: "dinosaurs", image: `${ART}6f6b3d97d_generated_image.png` },
];

export function getCharacter(id) {
  if (!id) return null;
  return CHARACTERS.find((c) => c.id === id) || null;
}

export function getCharactersByCategory(categoryKey) {
  return CHARACTERS.filter((c) => c.category === categoryKey);
}

export function getCategory(categoryKey) {
  return AVATAR_CATEGORIES.find((c) => c.key === categoryKey) || null;
}

// A character that ever ships without artwork still works: it shows a monogram
// tile in its collection's colour instead of an empty image box.
export function categoryTint(character) {
  return getCategory(character?.category)?.tint || "from-primary/35 to-primary/10";
}