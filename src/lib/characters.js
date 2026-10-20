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
  { key: "rockstars", label: "Rockstar Dinosaurs", tint: "from-amber-400/35 to-fuchsia-700/45" },
];

// Original illustration files, served from the app's public storage.
const ART = "https://media.base44.com/images/public/6ac691ff0914150aa0597654/";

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

  // Dinosaurs - funky cyberpunk neon series.
  { id: "dino-t-rex", name: "T-Rex", category: "dinosaurs", image: `${ART}620a91f44_generated_image.png` },
  { id: "dino-tyrannosaurus-rex", name: "Tyrannosaurus rex", category: "dinosaurs", image: `${ART}5b607ff9a_generated_image.png` },
  { id: "dino-triceratops", name: "Triceratops", category: "dinosaurs", image: `${ART}631bf4aa6_generated_image.png` },
  { id: "dino-velociraptor", name: "Velociraptor", category: "dinosaurs", image: `${ART}f8e6fbdc1_generated_image.png` },
  { id: "dino-stegosaurus", name: "Stegosaurus", category: "dinosaurs", image: `${ART}2d215a4b2_generated_image.png` },
  { id: "dino-ankylosaurus", name: "Ankylosaurus", category: "dinosaurs", image: `${ART}17e383e79_generated_image.png` },
  { id: "dino-spinosaurus", name: "Spinosaurus", category: "dinosaurs", image: `${ART}6a7a8a352_generated_image.png` },
  { id: "dino-brachiosaurus", name: "Brachiosaurus", category: "dinosaurs", image: `${ART}1ca56ec61_generated_image.png` },
  { id: "dino-pteranodon", name: "Pteranodon", category: "dinosaurs", image: `${ART}0bb614060_generated_image.png` },

  // Rockstar Dinosaurs - the supplied 20-image rock band series, one file each.
  { id: "rock-t-rex", name: "T-Rex Rockstar", category: "rockstars", image: `${ART}bdfcacb5e_t_rex_rockstar.png` },
  { id: "rock-velociraptor", name: "Velociraptor Rockstar", category: "rockstars", image: `${ART}1e0ea52c0_velociraptor_rockstar.png` },
  { id: "rock-triceratops", name: "Triceratops Rockstar", category: "rockstars", image: `${ART}eadb3b803_triceratops_rockstar.png` },
  { id: "rock-stegosaurus", name: "Stegosaurus Rockstar", category: "rockstars", image: `${ART}468dcc8ae_stegosaurus_rockstar.png` },
  { id: "rock-ankylosaurus", name: "Ankylosaurus Rockstar", category: "rockstars", image: `${ART}73d25fad5_ankylosaurus_rockstar.png` },
  { id: "rock-pterodactyl", name: "Pterodactyl Rockstar", category: "rockstars", image: `${ART}f4c693a1e_pterodactyl_rockstar.png` },
  { id: "rock-brachiosaurus", name: "Brachiosaurus Rockstar", category: "rockstars", image: `${ART}88c3a41d7_brachiosaurus_rockstar.png` },
  { id: "rock-spinosaurus", name: "Spinosaurus Rockstar", category: "rockstars", image: `${ART}73ed5800b_spinosaurus_rockstar.png` },
  { id: "rock-raptor", name: "Raptor Rockstar", category: "rockstars", image: `${ART}f86a46a41_raptor_rockstar.png` },
  { id: "rock-parasaurolophus", name: "Parasaurolophus Rockstar", category: "rockstars", image: `${ART}06a151a4b_parasaurolophus_rockstar.png` },
  { id: "rock-dilophosaurus", name: "Dilophosaurus Rockstar", category: "rockstars", image: `${ART}840cb7b19_dilophosaurus_rockstar.png` },
  { id: "rock-allosaurus", name: "Allosaurus Rockstar", category: "rockstars", image: `${ART}767f712e8_allosaurus_rockstar.png` },
  { id: "rock-carnotaurus", name: "Carnotaurus Rockstar", category: "rockstars", image: `${ART}2831203d6_carnotaurus_rockstar.png` },
  { id: "rock-utahraptor", name: "Utahraptor Rockstar", category: "rockstars", image: `${ART}0dd5093f9_utahraptor_rockstar.png` },
  { id: "rock-mosasaurus", name: "Mosasaurus Rockstar", category: "rockstars", image: `${ART}5f65c6514_mosasaurus_rockstar.png` },
  { id: "rock-ceratosaurus", name: "Ceratosaurus Rockstar", category: "rockstars", image: `${ART}d048b9817_ceratosaurus_rockstar.png` },
  { id: "rock-iguanodon", name: "Iguanodon Rockstar", category: "rockstars", image: `${ART}f22342366_iguanodon_rockstar.png` },
  { id: "rock-ankylosaurus-punk", name: "Ankylosaurus Punk", category: "rockstars", image: `${ART}47f329dab_ankylosaurus_punk.png` },
  { id: "rock-raptor-blue", name: "Blue Raptor Rockstar", category: "rockstars", image: `${ART}224d9d05f_raptor_blue_rockstar.png` },
  { id: "rock-pink-t-rex", name: "Pink T-Rex Rockstar", category: "rockstars", image: `${ART}17823e3b8_pink_trex_rockstar.png` },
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