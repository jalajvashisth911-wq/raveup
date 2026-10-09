export const COUNTRY = "Canada";

export const PROVINCES = [
  { value: "AB", label: "Alberta", cities: ["Calgary", "Edmonton"] },
  { value: "BC", label: "British Columbia", cities: ["Vancouver", "Victoria", "Kelowna", "Merritt", "Pritchard", "Salmo"] },
  { value: "MB", label: "Manitoba", cities: ["Winnipeg"] },
  { value: "NB", label: "New Brunswick", cities: ["Moncton", "Saint John"] },
  { value: "NL", label: "Newfoundland and Labrador", cities: ["St. John's"] },
  { value: "NS", label: "Nova Scotia", cities: ["Halifax"] },
  { value: "ON", label: "Ontario", cities: ["Toronto", "Ottawa", "Hamilton", "London", "Kitchener"] },
  { value: "PE", label: "Prince Edward Island", cities: ["Charlottetown"] },
  { value: "QC", label: "Quebec", cities: ["Montréal", "Québec City", "Laval", "Gatineau"] },
  { value: "SK", label: "Saskatchewan", cities: ["Saskatoon", "Regina"] },
];

export const ALL_CITIES = PROVINCES.flatMap((p) => p.cities);

export function getCities(provinceCode) {
  if (!provinceCode) return ALL_CITIES;
  return PROVINCES.find((p) => p.value === provinceCode)?.cities || ALL_CITIES;
}

export function getProvinceForCity(city) {
  if (!city) return "";
  const match = PROVINCES.find((p) => p.cities.includes(city));
  return match?.value || "";
}

export function getProvinceLabel(provinceCode) {
  return PROVINCES.find((p) => p.value === provinceCode)?.label || "";
}