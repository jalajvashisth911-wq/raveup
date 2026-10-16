// The characters a member can pick to stand in for them on the crew map. Named
// like people, because a crewmate's character is easier to call out ("follow
// Mika") than a description, and they are free to swap to another any time.
export const CHARACTERS = [
  { id: "anime-girl", name: "Mika", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/fd9b4ac51_generated_image.png" },
  { id: "anime-boy", name: "Kenji", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/1067cbb01_generated_image.png" },
  { id: "cat-ears", name: "Yumi", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/3b31a2e9e_generated_image.png" },
  { id: "aiko", name: "Aiko", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/8b9124416_generated_image.png" },
  { id: "rin", name: "Rin", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/12bda79ec_generated_image.png" },
  { id: "taro", name: "Taro", group: "Anime", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/7219efbf5_generated_image.png" },
  { id: "hero-figure", name: "Rex", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/c76735f9d_generated_image.png" },
  { id: "space-ranger", name: "Orion", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/23070e56d_generated_image.png" },
  { id: "chrome-villain", name: "Vex", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/ae92da27c_generated_image.png" },
  { id: "jin", name: "Jin", group: "Action Figures", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/79ee0653e_generated_image.png" },
  { id: "regular-guy", name: "Sam", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/a9875814b_generated_image.png" },
  { id: "regular-girl", name: "Ava", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/96cd4f96a_generated_image.png" },
  { id: "bearded-regular", name: "Marcus", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/47fdf557e_generated_image.png" },
  { id: "devin", name: "Devin", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/82354ce09_generated_image.png" },
  { id: "priya", name: "Priya", group: "Normal Guys", image: "https://media.base44.com/images/public/6ac691ff0914150aa0597654/eee36b136_generated_image.png" },
];

export const CHARACTER_GROUPS = ["Anime", "Action Figures", "Normal Guys"];

export function getCharacter(id) {
  if (!id) return null;
  return CHARACTERS.find((c) => c.id === id) || null;
}