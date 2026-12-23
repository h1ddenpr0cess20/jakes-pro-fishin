/**
 * Jake: everything about how he looks, in one place. Change anything here, or in the game under "Jake".
 * (A cartoon. See the README about who he is not.)
 */
export const JAKE = Object.freeze({
  look: { uniform: 'angler', hairstyle: 'cropped', hair: '#3a2418', brows: '#2a1810', skin: '#f3c9ab', iris: '#7d8a80', gi: '#27355f', belt: '#222e55', midnight: '#3c4a78', capStripes: '#d8352c', pants: '#5a606b', boots: '#4b3a2e', gold: '#d9b04a', soles: '#d8d0c0', eyes: 'calm' },
  gear: { cap: true, glasses: true, whistle: true },
  wear: { cheekLines: false },
  shape: { shoulders: 0.95, chest: 0.94, waist: 0.93, arms: 0.88, legs: 0.93, neck: 1.12 },
  face: { shape: 'oval', nose: 'straight', jaw: 0.2, chinWidth: 0.3, eyeSize: -0.45, browHeight: -0.2 },
});

/** What he can be put in: whole outfits, over the one above. */
export const OUTFITS = Object.freeze({
  'Bass Navy': { gi: '#27355f', belt: '#222e55', midnight: '#3c4a78', pants: '#5a606b', cap: '#2b3c78', capStripes: '#d8352c', vest: '#b89a66' },
  'Terracotta': { gi: '#c9694a', belt: '#a9513a', midnight: '#e3a183', pants: '#4a4038', cap: '#c9694a', capStripes: '#f3e3cf', vest: '#6b5a44' },
  'Hunter Orange': { gi: '#e8722a', belt: '#c95a1c', midnight: '#f39a52', pants: '#5d5a3e', cap: '#e8722a', capStripes: '#23262e', vest: '#4f5a36' },
  'Swamp': { gi: '#4f6238', belt: '#3f4f2c', midnight: '#6d8250', pants: '#6b5b43', cap: '#3f5230', capStripes: '#c7b24a', vest: '#8a7a50' },
  'Witness Protection': { gi: '#8d8f94', belt: '#76787d', midnight: '#a5a7ab', pants: '#6f7176', cap: '#85878c', capStripes: '#b5b7bb', vest: '#9b9da1' },
  'Bubblegum': { gi: '#ec86b2', belt: '#d96a9b', midnight: '#f7b8d2', pants: '#6fa7c0', cap: '#ec86b2', capStripes: '#6fc7e0', vest: '#f3e3ea' },
});

/** What he says. All made up. */
export const SAYS = Object.freeze({
  whistle: ["I'm not a whistleblower. I just own a whistle.", 'This is a sporting good.', 'It came with the hat.', 'It is for safety. Mostly mine.', 'No further questions.'],
  cooldown: ['Let me get my breath.', "It's a whistle, not a fire alarm."],
  bigfish: ['Now THAT is material and nonpublic.', 'Somebody should be told about this.', 'I would like to report a fish.', 'That one goes in the disclosure.', 'Independently verified!'],
  fish: ['There he is.', 'Hello, sir.', 'You are free to go. No paperwork.', 'Fish on the record.', "Off the record? He's a dink.", 'A responsible release.'],
  lost: ['He declined to comment.', 'That one got redacted.', 'Gone. Like it never happened.', 'He was THIS big. Allegedly.'],
  snap: ['The line was under some pressure.', 'Snapped. So did I, a little.'],
  troll: ['Low and slow.', 'I am not avoiding anyone. I am trolling.', 'Best conversation I have had all week.', 'Two miles an hour. Finally, a reasonable pace.'],
  missed: ['Too slow.', 'He read it and moved on.', 'Left on read.'],
  quiet: ['Nice day for minding my own business.', 'I moved out here for the quiet.', "Nobody's asked me anything in hours. It's great.", 'You hear that? Nothing. Beautiful.', 'I keep all my secrets in the livewell.', 'Everything I know about this lake is on the sign.'],
});
