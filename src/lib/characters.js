// The avatar a raver picks for themselves. It is stored on their account by its
// stable id, so the same character follows them to their profile, their crews'
// member lists, the crew chat and the crew map.
//
// Artwork policy: only artwork we are allowed to publish is attached to an entry.
// The licensed collections (Toy Story, Naruto, Avatar: The Last Airbender) ship as
// clearly marked placeholder tiles until authorised artwork is supplied - drop the
// licensed image URL into an entry's `image` field and it appears everywhere with no
// other change. The dinosaur collection is original artwork drawn for RAVEUP.
export const AVATAR_CATEGORIES = [
  { key: "toy-story", label: "Toy Story", tint: "from-amber-400/35 to-orange-600/45" },
  { key: "naruto", label: "Naruto", tint: "from-orange-500/35 to-rose-600/45" },
  { key: "airbender", label: "Avatar: The Last Airbender", tint: "from-sky-400/35 to-indigo-600/45" },
  { key: "dinosaurs", label: "Dinosaurs", tint: "from-emerald-400/35 to-teal-700/45" },
];

const ART = "https://media.base44.com/images/public/6ac691ff0914150aa0597654/";

export const ARTWORK_NOTICE =
  "Licensed characters show a placeholder tile until authorised artwork is added. The dinosaur avatars are original RAVEUP artwork.";

export const CHARACTERS = [
  // Toy Story - licensed characters, placeholder tiles until authorised art is supplied.
  { id: "toy-story-woody", name: "Woody", category: "toy-story", image: null },
  { id: "toy-story-buzz-lightyear", name: "Buzz Lightyear", category: "toy-story", image: null },
  { id: "toy-story-jessie", name: "Jessie", category: "toy-story", image: null },
  { id: "toy-story-rex", name: "Rex", category: "toy-story", image: null },
  { id: "toy-story-hamm", name: "Hamm", category: "toy-story", image: null },
  { id: "toy-story-bo-peep", name: "Bo Peep", category: "toy-story", image: null },
  { id: "toy-story-slinky-dog", name: "Slinky Dog", category: "toy-story", image: null },
  { id: "toy-story-lotso", name: "Lotso", category: "toy-story", image: null },

  // Naruto - licensed characters, placeholder tiles until authorised art is supplied.
  { id: "naruto-uzumaki", name: "Naruto Uzumaki", category: "naruto", image: null },
  { id: "naruto-sasuke-uchiha", name: "Sasuke Uchiha", category: "naruto", image: null },
  { id: "naruto-sakura-haruno", name: "Sakura Haruno", category: "naruto", image: null },
  { id: "naruto-kakashi-hatake", name: "Kakashi Hatake", category: "naruto", image: null },
  { id: "naruto-itachi-uchiha", name: "Itachi Uchiha", category: "naruto", image: null },
  { id: "naruto-hinata-hyuga", name: "Hinata Hyuga", category: "naruto", image: null },
  { id: "naruto-shikamaru-nara", name: "Shikamaru Nara", category: "naruto", image: null },
  { id: "naruto-gaara", name: "Gaara", category: "naruto", image: null },

  // Avatar: The Last Airbender - licensed characters, placeholder tiles until authorised art is supplied.
  { id: "airbender-aang", name: "Aang", category: "airbender", image: null },
  { id: "airbender-katara", name: "Katara", category: "airbender", image: null },
  { id: "airbender-zuko", name: "Zuko", category: "airbender", image: null },
  { id: "airbender-toph-beifong", name: "Toph Beifong", category: "airbender", image: null },
  { id: "airbender-sokka", name: "Sokka", category: "airbender", image: null },
  { id: "airbender-appa", name: "Appa", category: "airbender", image: null },
  { id: "airbender-iroh", name: "Iroh", category: "airbender", image: null },
  { id: "airbender-azula", name: "Azula", category: "airbender", image: null },

  // Dinosaurs - original RAVEUP artwork, ready to use.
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

// Licensed characters without artwork yet: they still work, they just show a
// monogram tile in their collection's colour.
export function hasArtwork(character) {
  return Boolean(character?.image);
}

export function categoryTint(character) {
  return getCategory(character?.category)?.tint || "from-primary/35 to-primary/10";
}