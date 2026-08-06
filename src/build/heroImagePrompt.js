// Builds the text prompt for the "One" page's weekly hero image (see
// src/generateHeroImage.js) from real per-week data only - the spotlighted
// player's real name/position, the real opponent, real home/away, and the
// real game result, nothing invented.
//
// Style: fine-art sports illustration, painted in bold oil-painting
// brushstrokes - the featured player rendered in full vivid color and sharp
// painterly detail, the opposing defender and background dissolving into a
// dramatic monochrome smoky haze (grounded against a real reference image
// the user supplied in this style). Real team names are named directly
// (not just described by color) so the model draws each team's actual
// uniform, helmet, logos, and home stadium from its own real-world
// knowledge - earlier revisions avoided this because Flux/SDXL have no
// real-world grounding and just produced garbled fake wordmarks, but nano
// banana (Gemini's image model) actually knows real college football
// teams, so asking for the real thing now works rather than backfiring.
//
// Colors are still described by name AND hex (e.g. "black (hex #231f20)")
// alongside the real team name - a fallback grounding cue for less
// well-known teams the model might not recognize by name alone.

// Nano banana renders legible numerals reliably (unlike Flux/SDXL), so the
// real jersey number is now asked for directly in the prompt rather than
// left unspecified - the CSS badge overlay (HeroImage.tsx) stays as a
// guaranteed-correct fallback regardless of what the model actually draws.
//
// The action described here is always the real in-play moment (the actual
// stat behind the spotlight, e.g. a broken-tackle run) - a win/loss result
// only adjusts the *expression*, never replaces the play with a static
// celebration pose. A player can't be mid-run and have both fists in the
// air at once, and a generic "cheering" shot doesn't show what the
// spotlighted player actually did that week.
const POSITION_ACTION = {
  QB: 'mid-throw, arm cocked back, releasing a pass under pressure',
  HB: 'breaking through a tackle attempt while carrying the football, a defender grasping at him mid-run',
  FB: 'lowering a shoulder to lead-block downfield while carrying the football',
  WR: 'leaping high to make a catch, ball in outstretched hands, a defender draped on him',
  TE: 'catching a pass over the middle and fighting through a hit from a defender',
  LT: 'driving a pass-block against a charging defender',
  LG: 'driving a run-block off the line of scrimmage',
  C: 'snapping the ball, exploding out of a three-point stance',
  RG: 'driving a run-block off the line of scrimmage',
  RT: 'driving a pass-block against a charging defender',
  LE: 'bursting off the edge toward the quarterback for a sack',
  RE: 'bursting off the edge toward the quarterback for a sack',
  DT: 'bull-rushing through an offensive lineman to make a tackle',
  LOLB: 'closing in fast to wrap up a ball carrier for a tackle',
  MLB: 'closing in fast to wrap up a ball carrier for a tackle, reading the backfield',
  ROLB: 'closing in fast to wrap up a ball carrier for a tackle',
  CB: 'breaking on a pass in mid-air, arm extended to knock it away from the receiver',
  FS: 'closing at full speed to make a diving tackle downfield',
  SS: 'closing at full speed to make a hard tackle near the line of scrimmage',
  K: 'mid-kick, leg fully extended through the follow-through, ball just off his foot',
  P: 'mid-punt, leg fully extended through the follow-through, ball just off his foot',
};

const DEFAULT_ACTION = 'in an intense, dynamic in-play football action moment';

// A palette of common college-football color words, matched to a hex value
// by nearest RGB distance - image models understand "navy and gold" better
// than "#12284b." Kept fairly granular (several shades per hue family) so
// the nearest match reads as accurate rather than a generic bucket.
const COLOR_PALETTE = {
  black: [17, 17, 17],
  charcoal: [54, 57, 61],
  white: [245, 245, 245],
  gray: [128, 128, 128],
  silver: [192, 192, 192],
  navy: [0, 0, 80],
  'royal blue': [30, 80, 200],
  blue: [40, 100, 190],
  'columbia blue': [155, 200, 230],
  'sky blue': [110, 170, 230],
  teal: [30, 130, 130],
  red: [200, 30, 40],
  scarlet: [220, 20, 30],
  crimson: [160, 20, 45],
  cardinal: [150, 20, 40],
  maroon: [110, 20, 40],
  burgundy: [90, 20, 40],
  orange: [230, 110, 30],
  'burnt orange': [190, 80, 30],
  gold: [200, 160, 40],
  'vegas gold': [180, 150, 90],
  yellow: [220, 200, 60],
  green: [30, 120, 60],
  'forest green': [20, 80, 45],
  'pine green': [10, 60, 45],
  olive: [90, 95, 45],
  purple: [100, 50, 140],
  brown: [110, 70, 40],
  tan: [200, 175, 140],
  cream: [235, 225, 195],
};

function hexToRgb(hex) {
  const clean = (hex ?? '').replace('#', '');
  if (clean.length !== 6) return null;
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

function nearestColorName(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const [name, paletteRgb] of Object.entries(COLOR_PALETTE)) {
    const distance = rgb.reduce((sum, v, i) => sum + (v - paletteRgb[i]) ** 2, 0);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  }
  return best;
}

function colorDescriptor(hex) {
  const name = nearestColorName(hex);
  if (!name) return null;
  return `${name} (hex ${hex})`;
}

function teamColorPhrase(colors) {
  const descriptors = [colorDescriptor(colors?.primary), colorDescriptor(colors?.secondary)].filter(Boolean);
  if (descriptors.length === 0) return null;
  return [...new Set(descriptors)].join(' and ');
}

// Only consumed by providers with a real negative_prompt input (e.g.
// Stable Diffusion XL) - nano banana and Flux Schnell both ignore this, so
// the "painted, not a photograph" instruction is also stated positively in
// the prompt itself as a fallback.
export const HERO_IMAGE_NEGATIVE_PROMPT =
  'photograph, photorealistic, 3d render, cgi, video game screenshot, flat vector illustration, comic book, halftone pattern, anime, low quality, blurry, distorted, deformed, disfigured, bad anatomy, extra limbs, extra fingers, fused fingers, mutated hands, garbled text, misspelled text, gibberish, illegible text, watermark, signature, jpeg artifacts, dull colors on the featured player, washed out';

function uniformDescription(fullTeamName, colorPhrase) {
  if (fullTeamName && colorPhrase) return `their real, authentic ${fullTeamName} uniform, helmet, and team logos (team colors: ${colorPhrase})`;
  if (fullTeamName) return `their real, authentic ${fullTeamName} uniform, helmet, and team logos`;
  if (colorPhrase) return `a uniform and helmet in ${colorPhrase} with real, authentic team branding`;
  return `their real, authentic team uniform, helmet, and logos`;
}

// No colors here on purpose - the opposing player renders as a monochrome
// silhouette (see opposingAction), so only the real uniform/helmet shape
// matters for recognizability, not the color callout.
function uniformSilhouetteDescription(fullTeamName) {
  return fullTeamName ? `their real, authentic ${fullTeamName} uniform and helmet silhouette` : `their real, authentic team uniform and helmet silhouette`;
}

export function buildHeroImagePrompt({ playerSpotlight, teamSpotlight }) {
  const player = playerSpotlight?.spotlight;
  if (!player) return null;

  const game = teamSpotlight?.game;
  const team = teamSpotlight?.team;
  const opponent = game?.opponent;
  const action = POSITION_ACTION[player.position] ?? DEFAULT_ACTION;
  const teamColorPhraseValue = teamColorPhrase(team?.colors);
  const opponentColorPhraseValue = teamColorPhrase(opponent?.colors);

  const teamFullName = team?.name?.nickname ? `${team.name.display} ${team.name.nickname}` : team?.name?.display;
  const opponentFullName = opponent?.name ?? null;

  const isHome = game?.isHome ?? true;
  const teamWon = game?.result === 'W';

  // The real play (action) is always what's shown - a win only adds an
  // expression note, it never swaps the play out for a static celebration
  // pose (a player can't be mid-run and pumping a fist at the same time,
  // and a generic "cheering" shot doesn't show what this player's spotlight
  // stats actually were that week).
  const featuredAction = teamWon
    ? `${action}, with a fierce, triumphant expression`
    : `${action}, with real, intense focus and effort`;

  const opposingAction = `defending against the play, reaching to make the tackle or contest the ball, rendered as a ghosted monochrome silhouette dissolving into the smoky background - not in color, unlike the featured player`;

  const homeTeamName = isHome ? teamFullName : opponentFullName;

  // No real kickoff-time field exists in the source data (checked against
  // the raw save - there isn't one). DayOfWeek is the one real signal that
  // legitimately narrows it: real college football's non-Saturday games are
  // essentially always night games, while Saturday spans every time slot
  // and genuinely can't be narrowed further - so only the non-Saturday case
  // asserts a specific time, and Saturday stays deliberately open rather
  // than guessing.
  const dayOfWeek = game?.date?.dayOfWeek ?? null;
  const lightingNote =
    dayOfWeek && dayOfWeek !== 'Saturday'
      ? `This was a ${dayOfWeek} game, so paint it as a night scene - dramatic stadium floodlights cutting through the smoky haze.`
      : `Lighting can be painted as daytime sun, golden-hour glow, or stadium floodlights after dark, whichever reads as the most dynamic, dramatic moment.`;

  // Real teams' home/away jersey convention varies enough (some always
  // wear white at home, most wear color) that guessing a blanket rule would
  // often be wrong - instead, name which team is home/away and trust nano
  // banana's real-world knowledge of that specific team's actual home and
  // road uniform.
  const uniformContextNote = teamFullName
    ? `${teamFullName} is the ${isHome ? 'home' : 'away'} team and should wear their real, authentic ${isHome ? 'home' : 'road'}-game uniform; ${opponentFullName ?? 'the opponent'} is the ${isHome ? 'away' : 'home'} team and should wear their real, authentic ${isHome ? 'road' : 'home'}-game uniform.`
    : null;

  const lines = [
    `Fine-art sports illustration, painted in bold, expressive oil-painting brushstrokes with visible canvas texture and dramatic, high-contrast chiaroscuro lighting. ${lightingNote}`,
    `The featured player is from ${teamFullName ?? 'the featured team'}, wearing ${uniformDescription(teamFullName, teamColorPhraseValue)}${player.jerseyNumber != null ? ` with the number ${player.jerseyNumber} clearly visible` : ''}, ${featuredAction}. He is rendered in full, vivid, saturated color with sharp painterly detail - the clear focal point of the piece.`,
    `Behind him, a second player from ${opponentFullName ?? 'the opposing team'}, wearing ${uniformSilhouetteDescription(opponentFullName)}, ${opposingAction}.`,
    `The background dissolves into a dramatic monochrome, smoky haze - only the featured player is in color, everything else fades to grayscale to convey speed and motion, matching a fine-art sports-poster illustration style.`,
    uniformContextNote,
    homeTeamName
      ? `The game is played at ${homeTeamName}'s real home stadium - its authentic architecture can inform the background shapes even as they fade into the monochrome haze.`
      : `The game is played at the home team's real home stadium - its authentic architecture can inform the background shapes even as they fade into the monochrome haze.`,
    // Some models otherwise improvise their own headline copy ("VICTORY
    // CHARGE!", "HOMECOMING HEROICS") - invented text with no basis in real
    // data, unlike every other piece of content in this app.
    `Do not add any headline text, graphic overlays, slogans, or invented event names anywhere in the image - just the painted players and stadium, no text overlays.`,
  ].filter(Boolean);

  return lines.join(' ');
}
