// The characters a member can pick to stand in for them on the crew map.
// Everyone shares the same roster, so a crewmate's character is recognisable at
// a glance while you are scanning a busy venue.
export const CHARACTERS = [
  { id: "anime-girl", name: "Rave Girl", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/fd9b4ac51_generated_image.png" },
  { id: "anime-boy", name: "Rave Boy", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/1067cbb01_generated_image.png" },
  { id: "cat-ears", name: "Cat Ears", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/3b31a2e9e_generated_image.png" },
  { id: "hero-figure", name: "Hero", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/c76735f9d_generated_image.png" },
  { id: "space-ranger", name: "Space Ranger", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/23070e56d_generated_image.png" },
  { id: "chrome-villain", name: "Chrome Villain", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/ae92da27c_generated_image.png" },
  { id: "regular-guy", name: "Regular Guy", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/a9875814b_generated_image.png" },
  { id: "regular-girl", name: "Regular Girl", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/96cd4f96a_generated_image.png" },
  { id: "bearded-regular", name: "Beard Guy", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/47fdf557e_generated_image.png" },
];

export const CHARACTER_GROUPS = ["Anime", "Action Figures", "Normal Guys"];

export function getCharacter(id) {
  if (!id) return null;
  return CHARACTERS.find((c) => c.id === id) || null;
}