// Native adapter for the shared Website/PWA/Android Rahu-Ketu Rasi model.
import {classifyNodeRasiDignity} from './offline/node-rasi-dignity.mjs';

export function classifyNativeNodeRelationship(planetName, longitude) {
  return classifyNodeRasiDignity(planetName, longitude)?.relationship ?? null;
}

export function applyNativeNodeRelationships(chart) {
  if (!chart || !Array.isArray(chart.planets)) return chart;

  for (const planet of chart.planets) {
    if (!planet || typeof planet !== 'object') continue;
    const state = classifyNodeRasiDignity(planet.name, planet.longitude);
    if (!state) continue;

    const previousStrength = planet.strength && typeof planet.strength === 'object'
      ? planet.strength
      : {};
    planet.strength = {
      ...previousStrength,
      scheme: state.scheme,
      dignity: state.dignity,
      relationship: state.relationship,
      primaryStatus: state.primaryStatus,
      additionalStatuses: state.additionalStatuses,
      exalted: state.exalted,
      debilitated: state.debilitated,
      ownSign: state.ownSign,
      moolatrikona: state.moolatrikona,
      signLord: state.signLord
    };
  }
  return chart;
}
