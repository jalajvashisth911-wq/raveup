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

const ART = "https://media.base44.com/images/public/6ac691ff0914150aa0597654/";

export const ARTWORK_NOTICE =
  "Every avatar is an original RAVEUP illustration, drawn for this app.";

export const CHARACTERS = [
  // Professions - original characters, drawn as one consistent series.
  { id: "pro-police-officer", name: "Police Officer", category: "professions", image: `${ART}aae5e4282_generated_image.png` },
  { id: "pro-doctor", name: "Doctor", category: "professions", image: `${ART}381b163af_generated_image.png` },
  { id: "pro-chef", name: "Chef", category: "professions", image: `${ART}b5913add6_generated_image.png` },
  { id: "pro-pilot", name: "Pilot", category: "professions", image: `${ART}ca92cab7b_generated_image.png` },
  { id: "pro-prisoner", name: "Prisoner", category: "professions", image: `${ART}a7d2482f6_generated_image.png` },
  { id: "pro-astronaut", name: "Astronaut", category: "professions", image: `${ART}1ceca9099_generated_image.png` },
  { id: "pro-firefighter", name: "Firefighter", category: "professions", image: `${ART}1896473b9_generated_image.png` },
  { id: "pro-paramedic", name: "Paramedic", category: "professions", image: `${ART}831e8e1dd_generated_image.png` },
  { id: "pro-dj", name: "DJ", category: "professions", image: `${ART}53b493143_generated_image.png` },
  { id: "pro-photographer", name: "Photographer", category: "professions", image: `${ART}8ca47a1ab_generated_image.png` },
  { id: "pro-mechanic", name: "Mechanic", category: "professions", image: `${ART}051d619b6_generated_image.png` },
  { id: "pro-athlete", name: "Athlete", category: "professions", image: `${ART}0b45427ca_generated_image.png` },
  { id: "pro-scientist", name: "Scientist", category: "professions", image: `${ART}99bbe77ca_generated_image.png` },
  { id: "pro-construction-worker", name: "Construction Worker", category: "professions", image: `${ART}184254434_generated_image.png` },
  { id: "pro-secret-agent", name: "Secret Agent", category: "professions", image: `${ART}4909faf2d_generated_image.png` },
  { id: "pro-rock-star", name: "Rock Star", category: "professions", image: `${ART}e3b44eb9e_generated_image.png` },

  // Dinosaurs - original RAVEUP artwork, kept exactly as they were.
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