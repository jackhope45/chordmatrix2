/* ========== MODULE: Pad Preset Banks ========== */
const PAD_BANKS = {
  'neo-soul': [
    { root: 0, type: 'Maj9' }, { root: 5, type: 'Min9' }, { root: 10, type: '13' }, { root: 3, type: 'Maj7#11' },
    { root: 8, type: 'Min11' }, { root: 1, type: '9' }, { root: 6, type: 'Maj7' }, { root: 11, type: 'Min7' },
    { root: 4, type: 'Add9' }, { root: 9, type: '7#9' }, { root: 2, type: 'm7b5' }, { root: 7, type: '7sus4' },
    { root: 0, type: 'Maj69' }, { root: 5, type: 'Maj7' }, { root: 10, type: 'Min9' }, { root: 3, type: '9' }
  ],
  'deep-house': [
    { root: 0, type: 'Min7' }, { root: 5, type: 'Min9' }, { root: 7, type: 'Maj7' }, { root: 10, type: 'Min7' },
    { root: 2, type: 'Min11' }, { root: 7, type: '7sus4' }, { root: 9, type: 'Min7' }, { root: 4, type: 'Maj9' },
    { root: 0, type: 'Sus2' }, { root: 5, type: 'Add9' }, { root: 7, type: '6' }, { root: 3, type: 'Maj7' },
    { root: 0, type: 'Min11' }, { root: 5, type: '9' }, { root: 8, type: 'Maj7' }, { root: 2, type: '7' }
  ],
  'cinematic': [
    { root: 0, type: 'Min' }, { root: 8, type: 'Maj' }, { root: 5, type: 'Min9' }, { root: 3, type: 'Maj7' },
    { root: 10, type: 'Min7' }, { root: 7, type: 'Sus4' }, { root: 2, type: 'm7b5' }, { root: 9, type: 'Aug' },
    { root: 0, type: 'MinMaj7' }, { root: 5, type: 'Maj7#11' }, { root: 8, type: 'Add9' }, { root: 3, type: '13' },
    { root: 7, type: 'Maj' }, { root: 2, type: 'Dim7' }, { root: 10, type: 'Maj9' }, { root: 1, type: 'Min' }
  ],
  'pop-anthem': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 0, type: 'Maj7' }, { root: 7, type: 'Add9' }, { root: 9, type: 'Min7' }, { root: 5, type: '6' },
    { root: 2, type: 'Min' }, { root: 9, type: 'Maj' }, { root: 4, type: 'Min' }, { root: 0, type: 'Sus4' },
    { root: 5, type: 'Maj9' }, { root: 2, type: 'Min9' }, { root: 7, type: 'Maj7' }, { root: 4, type: 'Min7' }
  ],
  'lofi': [
    { root: 5, type: 'Maj9' }, { root: 4, type: 'Min9' }, { root: 2, type: 'Min9' }, { root: 0, type: 'Maj9' },
    { root: 9, type: 'Min9' }, { root: 2, type: 'Min9' }, { root: 7, type: '13' }, { root: 0, type: 'Maj9' },
    { root: 5, type: 'Maj7' }, { root: 4, type: 'Min7' }, { root: 9, type: 'Min7' }, { root: 2, type: 'Min7' },
    { root: 10, type: 'Maj7' }, { root: 7, type: '7b9' }, { root: 0, type: 'Maj7' }, { kill: true }
  ],
  'classic-rock': [
    { root: 4, type: 'Maj' }, { root: 9, type: 'Maj' }, { root: 11, type: 'Min' }, { root: 7, type: 'Maj' },
    { root: 4, type: '7' }, { root: 9, type: '7' }, { root: 11, type: '7' }, { root: 4, type: 'Sus4' },
    { root: 2, type: 'Maj' }, { root: 7, type: 'Sus4' }, { root: 4, type: 'Min' }, { root: 0, type: 'Maj' },
    { root: 6, type: 'Min' }, { root: 2, type: '7' }, { root: 9, type: 'Sus4' }, { root: 11, type: 'Maj' }
  ],
  'rock-ballad': [
    { root: 8, type: 'Maj' }, { root: 5, type: 'Min' }, { root: 1, type: 'Maj' }, { root: 3, type: 'Maj' },
    { root: 8, type: 'Maj' }, { root: 5, type: 'Min' }, { root: 1, type: 'Maj' }, { root: 3, type: '7' },
    { root: 10, type: 'Min' }, { root: 3, type: 'Maj' }, { root: 8, type: 'Maj' }, { root: 1, type: 'Maj' },
    { root: 8, type: 'Add9' }, { root: 5, type: 'Min7' }, { root: 1, type: 'Add9' }, { root: 3, type: 'Maj' }
  ],
  'indie-pop': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 0, type: 'Add9' }, { root: 7, type: 'Sus4' }, { root: 9, type: 'Min7' }, { root: 5, type: 'Add9' },
    { root: 2, type: 'Maj' }, { root: 9, type: 'Maj' }, { root: 11, type: 'Min' }, { root: 7, type: 'Add9' },
    { root: 4, type: 'Min' }, { root: 0, type: 'Sus2' }, { root: 5, type: 'Sus2' }, { root: 2, type: 'Sus4' }
  ],
  'power-ballad': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 0, type: 'Add9' }, { root: 4, type: 'Min' }, { root: 5, type: 'Add9' }, { root: 7, type: 'Sus4' },
    { root: 2, type: 'Maj' }, { root: 11, type: 'Min' }, { root: 7, type: 'Add9' }, { root: 9, type: 'Maj' },
    { root: 4, type: 'Min7' }, { root: 0, type: 'Maj7' }, { root: 2, type: 'Add9' }, { root: 5, type: 'Maj9' }
  ],
  'brit-pop': [
    { root: 7, type: 'Maj' }, { root: 2, type: 'Maj' }, { root: 4, type: 'Min' }, { root: 0, type: 'Maj' },
    { root: 7, type: 'Sus4' }, { root: 2, type: 'Sus4' }, { root: 0, type: 'Add9' }, { root: 5, type: 'Maj' },
    { root: 9, type: 'Min' }, { root: 7, type: 'Add9' }, { root: 4, type: 'Min7' }, { root: 2, type: 'Add9' },
    { root: 0, type: 'Sus4' }, { root: 5, type: 'Add9' }, { root: 9, type: 'Min7' }, { root: 4, type: 'Maj' }
  ],
  'rnb-soul': [
    { root: 0, type: 'Maj7' }, { root: 5, type: 'Min7' }, { root: 7, type: '9' }, { root: 0, type: '6' },
    { root: 2, type: 'Min7' }, { root: 7, type: '7#9' }, { root: 9, type: 'Min7' }, { root: 5, type: 'Maj7' },
    { root: 10, type: '13' }, { root: 3, type: 'Maj9' }, { root: 8, type: 'Min9' }, { root: 1, type: '7b9' },
    { root: 4, type: 'Min6' }, { root: 9, type: '7sus4' }, { root: 2, type: 'Min9' }, { root: 7, type: 'Maj7' }
  ],
  'gospel': [
    { root: 0, type: 'Add9' }, { root: 5, type: '6' }, { root: 9, type: 'Min9' }, { root: 2, type: 'Min9' },
    { root: 7, type: '13' }, { root: 5, type: 'Maj9' }, { root: 4, type: 'Min7' }, { root: 9, type: 'Min7' },
    { root: 2, type: 'Min11' }, { root: 7, type: '7sus4' }, { root: 0, type: 'Maj9' }, { root: 5, type: 'Min6' },
    { root: 3, type: 'Maj7' }, { root: 8, type: 'Maj7' }, { root: 7, type: '7#5' }, { kill: true }
  ],
  'blues': [
    { root: 0, type: '7' }, { root: 5, type: '7' }, { root: 7, type: '7' }, { root: 0, type: '9' },
    { root: 5, type: '9' }, { root: 7, type: '9' }, { root: 0, type: '13' }, { root: 5, type: '13' },
    { root: 0, type: 'Min7' }, { root: 5, type: 'Min7' }, { root: 7, type: '7#9' }, { root: 0, type: '7#9' },
    { root: 7, type: '7b9' }, { root: 0, type: '7sus4' }, { root: 7, type: '13' }, { kill: true }
  ],
  'funk': [
    { root: 9, type: 'Min7' }, { root: 2, type: '9' }, { root: 7, type: 'Maj7' }, { root: 0, type: 'Maj7' },
    { root: 4, type: 'Min7' }, { root: 9, type: '7' }, { root: 2, type: 'Min7' }, { root: 7, type: '9' },
    { root: 0, type: 'Min7' }, { root: 5, type: '9' }, { root: 10, type: 'Maj7' }, { root: 3, type: 'Maj7' },
    { root: 9, type: 'm7b5' }, { root: 2, type: '7#9' }, { root: 7, type: 'Min7' }, { kill: true }
  ],
  'reggae': [
    { root: 9, type: 'Maj' }, { root: 4, type: 'Maj' }, { root: 6, type: 'Min' }, { root: 2, type: 'Maj' },
    { root: 9, type: 'Maj7' }, { root: 4, type: '7' }, { root: 6, type: 'Min7' }, { root: 2, type: '6' },
    { root: 7, type: 'Maj' }, { root: 2, type: 'Min' }, { root: 4, type: 'Min' }, { root: 11, type: 'Maj' },
    { root: 9, type: 'Sus2' }, { root: 4, type: 'Sus4' }, { root: 2, type: 'Add9' }, { root: 7, type: 'Min7' }
  ],
  'latin-bossa': [
    { root: 2, type: 'Min7' }, { root: 7, type: '7' }, { root: 0, type: 'Maj7' }, { root: 5, type: 'Maj7' },
    { root: 9, type: 'Min7' }, { root: 2, type: '7' }, { root: 5, type: 'Maj9' }, { root: 0, type: '6' },
    { root: 4, type: 'Min7' }, { root: 9, type: '7' }, { root: 2, type: 'Maj7' }, { root: 7, type: 'Maj7' },
    { root: 11, type: 'Min7' }, { root: 4, type: '7' }, { root: 9, type: 'Maj7' }, { root: 2, type: 'm7b5' }
  ],
  'ambient': [
    { root: 0, type: 'Add9' }, { root: 7, type: 'Add9' }, { root: 9, type: 'Min9' }, { root: 5, type: 'Maj9' },
    { root: 0, type: 'Sus2' }, { root: 7, type: 'Sus2' }, { root: 9, type: 'Sus2' }, { root: 5, type: 'Sus2' },
    { root: 2, type: 'Sus2' }, { root: 9, type: 'Sus4' }, { root: 4, type: 'Sus4' }, { root: 2, type: 'MinAdd9' },
    { root: 0, type: 'Maj7#11' }, { root: 5, type: 'Maj7#11' }, { root: 4, type: 'Min9' }, { kill: true }
  ],
  'dark-metal': [
    { root: 4, type: 'Min' }, { root: 11, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 7, type: 'Maj' },
    { root: 4, type: 'Min7' }, { root: 2, type: 'Dim' }, { root: 11, type: 'Min' }, { root: 6, type: 'Dim7' },
    { root: 0, type: 'Min' }, { root: 8, type: 'Maj' }, { root: 5, type: 'Min' }, { root: 3, type: 'Aug' },
    { root: 9, type: 'Min7' }, { root: 4, type: 'Sus4' }, { root: 7, type: 'Min' }, { root: 2, type: 'Min' }
  ],
  'user1': [
    { root: 0, type: 'Maj7' }, { root: 9, type: 'Min7' }, { root: 5, type: 'Maj9' }, { root: 7, type: '7sus4' },
    { root: 2, type: 'Min7' }, { root: 7, type: '9' }, { root: 0, type: 'Maj9' }, { root: 4, type: 'Min7' },
    { root: 5, type: 'Add9' }, { root: 9, type: 'Min9' }, { root: 2, type: 'Min11' }, { root: 7, type: 'Maj' },
    { root: 0, type: 'Sus2' }, { root: 5, type: 'Maj7' }, { root: 9, type: 'Min' }, { root: 7, type: 'Add9' }
  ],
  'user2': [
    { root: 9, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' },
    { root: 9, type: 'Min7' }, { root: 5, type: 'Maj7' }, { root: 0, type: 'Add9' }, { root: 7, type: 'Sus4' },
    { root: 2, type: 'Min7' }, { root: 9, type: 'Min9' }, { root: 5, type: 'Maj9' }, { root: 4, type: 'Min7' },
    { root: 9, type: 'Min' }, { root: 0, type: 'Maj7' }, { root: 7, type: 'Add9' }, { root: 5, type: 'Sus2' }
  ],
  'user3': [
    { root: 9, type: 'Min7' }, { root: 7, type: 'Maj' }, { root: 5, type: 'Maj7' }, { root: 4, type: 'Min7' },
    { root: 9, type: 'Min9' }, { root: 2, type: 'Min7' }, { root: 7, type: '7sus4' }, { root: 0, type: 'Maj7' },
    { root: 5, type: 'Maj9' }, { root: 9, type: 'Min11' }, { root: 7, type: 'Add9' }, { root: 4, type: 'Min9' },
    { root: 9, type: 'Sus2' }, { root: 5, type: 'Add9' }, { root: 7, type: 'Maj7' }, { root: 2, type: 'Min9' }
  ],
  'major1': [
    { root: 0, type: 'Maj' }, { root: 2, type: 'Min' }, { root: 4, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 0, type: 'Sus4' }, { root: 0, type: 'Add9' },
    { root: 0, type: '6' }, { root: 0, type: 'Maj7' }, { root: 7, type: 'Maj' }, { root: 0, type: 'Maj', octave: 1 },
    { root: 0, type: '5' }, { root: 0, type: 'Maj7/3' }, { root: 0, type: 'Maj', trebleOct: 1 }, { kill: true }
  ],
  'major2': [
    { root: 0, type: 'Maj7' }, { root: 2, type: 'Min7' }, { root: 4, type: 'Min7' }, { root: 5, type: 'Maj7' },
    { root: 7, type: '7' }, { root: 9, type: 'Min7' }, { root: 0, type: 'Maj7/5' }, { root: 0, type: 'Maj9' },
    { root: 0, type: 'Maj7sus4' }, { root: 0, type: 'Maj69' }, { root: 7, type: '7' }, { root: 0, type: 'Maj7', octave: 1 },
    { root: 0, type: 'Maj13' }, { root: 0, type: '9' }, { root: 0, type: 'Maj7', trebleOct: 1 }, { kill: true }
  ],
  'major3': [
    { root: 0, type: 'Maj9' }, { root: 2, type: 'Min9' }, { root: 4, type: 'Min7b9' }, { root: 5, type: 'Maj9' },
    { root: 7, type: '9' }, { root: 9, type: 'Min9' }, { root: 0, type: 'Maj9/5' }, { root: 0, type: 'Maj11' },
    { root: 0, type: 'Maj9#11' }, { root: 0, type: '13' }, { root: 7, type: '9' }, { root: 0, type: 'Maj9', octave: 1 },
    { root: 0, type: 'Maj9/3' }, { root: 0, type: '13#11' }, { root: 0, type: 'Maj9', trebleOct: 1 }, { kill: true }
  ],
  'major4': [
    { root: 0, type: '6' }, { root: 2, type: 'Min6' }, { root: 4, type: 'Min7' }, { root: 5, type: '6' },
    { root: 7, type: '6' }, { root: 9, type: 'Min7' }, { root: 0, type: '6/5' }, { root: 0, type: 'Maj69' },
    { root: 0, type: 'Add9' }, { root: 0, type: 'Maj7' }, { root: 7, type: '6' }, { root: 0, type: '6', octave: 1 },
    { root: 0, type: '6/3' }, { root: 2, type: 'Min6/3' }, { root: 0, type: '6', trebleOct: 1 }, { kill: true }
  ],
  'major5': [
    { root: 0, type: 'Sus2' }, { root: 2, type: 'Sus4' }, { root: 4, type: 'Sus4' }, { root: 5, type: 'Sus2' },
    { root: 7, type: 'Sus4' }, { root: 9, type: 'Sus2' }, { root: 0, type: 'Sus4' }, { root: 0, type: 'Sus24' },
    { root: 7, type: 'Sus4' }, { root: 5, type: 'Sus2' }, { root: 7, type: 'Sus2' }, { root: 0, type: 'Sus2', octave: 1 },
    { root: 0, type: 'Sus2/5' }, { root: 5, type: 'Sus4' }, { root: 0, type: 'Sus2', trebleOct: 1 }, { kill: true }
  ],
  'major6': [
    { root: 0, type: 'Aug' }, { root: 2, type: 'Aug' }, { root: 4, type: 'Aug' }, { root: 5, type: 'Aug' },
    { root: 7, type: 'Aug' }, { root: 9, type: 'Aug' }, { root: 0, type: '7#5' }, { root: 0, type: 'Aug9' },
    { root: 0, type: 'AugAdd9' }, { root: 0, type: 'Maj7#5' }, { root: 7, type: 'Aug' }, { root: 0, type: 'Aug', octave: 1 },
    { root: 0, type: 'Aug/3' }, { root: 5, type: 'Aug' }, { root: 0, type: 'Aug', trebleOct: 1 }, { kill: true }
  ],
  'major7': [
    { root: 0, type: 'Add9' }, { root: 2, type: 'Add9' }, { root: 4, type: 'MinAdd9' }, { root: 5, type: 'Add9' },
    { root: 7, type: 'Add9' }, { root: 9, type: 'MinAdd9' }, { root: 0, type: 'Add9/5' }, { root: 0, type: 'Add9' },
    { root: 0, type: 'Add9/3' }, { root: 0, type: 'Maj69' }, { root: 7, type: 'Add9' }, { root: 0, type: 'Add9', octave: 1 },
    { root: 0, type: 'Add9' }, { root: 5, type: 'Add9/3' }, { root: 0, type: 'Add9', trebleOct: 1 }, { kill: true }
  ],
  'minor1': [
    { root: 9, type: 'Min' }, { root: 11, type: 'Dim' }, { root: 0, type: 'Maj' }, { root: 2, type: 'Min' },
    { root: 4, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 9, type: 'Sus2' }, { root: 9, type: 'Min7' },
    { root: 9, type: 'Min6' }, { root: 9, type: 'MinAdd9' }, { root: 4, type: 'Min' }, { root: 9, type: 'Min', octave: 1 },
    { root: 9, type: '5' }, { root: 9, type: 'Min/3' }, { root: 9, type: 'Min', trebleOct: 1 }, { kill: true }
  ],
  'minor2': [
    { root: 9, type: 'Min7' }, { root: 11, type: 'm7b5' }, { root: 0, type: 'Maj7' }, { root: 2, type: 'Min7' },
    { root: 4, type: 'Min7' }, { root: 5, type: 'Maj7' }, { root: 9, type: 'Min7/5' }, { root: 9, type: 'Min9' },
    { root: 9, type: '7sus4' }, { root: 9, type: 'Min6' }, { root: 4, type: 'Min7' }, { root: 9, type: 'Min7', octave: 1 },
    { root: 9, type: 'Min11' }, { root: 2, type: 'Min7/3' }, { root: 9, type: 'Min7', trebleOct: 1 }, { kill: true }
  ],
  'minor3': [
    { root: 9, type: 'Min9' }, { root: 11, type: 'm7b5' }, { root: 0, type: 'Maj9' }, { root: 2, type: 'Min9' },
    { root: 4, type: 'Min7b9' }, { root: 5, type: 'Maj9' }, { root: 9, type: 'Min9/5' }, { root: 9, type: 'Min11' },
    { root: 9, type: 'Min9#11' }, { root: 9, type: 'Min13' }, { root: 4, type: 'Min9' }, { root: 9, type: 'Min9', octave: 1 },
    { root: 9, type: 'Min9/3' }, { root: 2, type: 'Min9/3' }, { root: 9, type: 'Min9', trebleOct: 1 }, { kill: true }
  ],
  'minor4': [
    { root: 9, type: 'Min6' }, { root: 11, type: 'm7b5' }, { root: 0, type: '6' }, { root: 2, type: 'Min6' },
    { root: 4, type: 'Min7' }, { root: 5, type: '6' }, { root: 9, type: 'Min6' }, { root: 9, type: 'Min6/9' },
    { root: 9, type: 'MinAdd9' }, { root: 9, type: 'Min7' }, { root: 4, type: 'Min6' }, { root: 9, type: 'Min6', octave: 1 },
    { root: 9, type: 'Min6/3' }, { root: 2, type: 'Min6/3' }, { root: 9, type: 'Min6', trebleOct: 1 }, { kill: true }
  ],
  'minor5': [
    { root: 9, type: 'Sus2' }, { root: 11, type: 'Dim' }, { root: 0, type: 'Sus2' }, { root: 2, type: 'Sus4' },
    { root: 4, type: 'Sus4' }, { root: 5, type: 'Sus2' }, { root: 9, type: 'Sus4' }, { root: 9, type: 'Sus24' },
    { root: 4, type: 'Sus4' }, { root: 2, type: 'Sus2' }, { root: 4, type: 'Sus2' }, { root: 9, type: 'Sus2', octave: 1 },
    { root: 9, type: 'Sus2/5' }, { root: 2, type: 'Sus4' }, { root: 9, type: 'Sus2', trebleOct: 1 }, { kill: true }
  ],
  'minor6': [
    { root: 9, type: 'Aug' }, { root: 11, type: 'Dim' }, { root: 0, type: 'Aug' }, { root: 2, type: 'Aug' },
    { root: 4, type: 'Aug' }, { root: 5, type: 'Aug' }, { root: 9, type: '7#5' }, { root: 9, type: 'Aug9' },
    { root: 9, type: 'AugAdd9' }, { root: 9, type: 'MinMaj7' }, { root: 4, type: 'Aug' }, { root: 9, type: 'Aug', octave: 1 },
    { root: 9, type: 'Aug' }, { root: 2, type: 'Aug' }, { root: 9, type: 'Aug', trebleOct: 1 }, { kill: true }
  ],
  'minor7': [
    { root: 9, type: 'MinAdd9' }, { root: 11, type: 'm7b5' }, { root: 0, type: 'Add9' }, { root: 2, type: 'Add9' },
    { root: 4, type: 'MinAdd9' }, { root: 5, type: 'Add9' }, { root: 9, type: 'MinAdd9' }, { root: 9, type: 'MinAdd9' },
    { root: 9, type: 'MinAdd9' }, { root: 9, type: 'Min6/9' }, { root: 4, type: 'MinAdd9' }, { root: 9, type: 'MinAdd9', octave: 1 },
    { root: 9, type: 'MinAdd9' }, { root: 2, type: 'Add9' }, { root: 9, type: 'MinAdd9', trebleOct: 1 }, { kill: true }
  ],
  'pop': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 0, type: 'Maj7' }, { root: 7, type: '7' }, { root: 9, type: 'Min7' }, { root: 5, type: 'Maj7' },
    { root: 2, type: 'Min7' }, { root: 4, type: 'Min7' }, { root: 5, type: 'Maj' }, { root: 7, type: 'Sus4' },
    { root: 0, type: 'Add9' }, { root: 9, type: 'Min9' }, { root: 5, type: 'Add9' }, { kill: true }
  ],
  'jazz': [
    { root: 0, type: 'Maj9' }, { root: 9, type: '7b9' }, { root: 2, type: 'Min9' }, { root: 7, type: '13' },
    { root: 4, type: 'm7b5' }, { root: 9, type: '7#9' }, { root: 2, type: 'Min11' }, { root: 7, type: '7b9' },
    { root: 5, type: 'Maj7#11' }, { root: 4, type: 'Min7' }, { root: 2, type: 'Min7' }, { root: 0, type: 'Maj7' },
    { root: 6, type: 'm7b5' }, { root: 11, type: '7b9' }, { root: 4, type: 'Min9' }, { kill: true }
  ],
  'minor-basic': [
    { root: 9, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' },
    { root: 9, type: 'Min7' }, { root: 5, type: 'Maj7' }, { root: 2, type: 'Min7' }, { root: 4, type: '7' },
    { root: 5, type: 'Maj' }, { root: 4, type: 'Min7' }, { root: 9, type: 'Min9' }, { root: 4, type: '7#9' },
    { root: 2, type: 'MinAdd9' }, { root: 5, type: 'Min' }, { root: 0, type: 'Maj' }, { kill: true }
  ],
  'house': [
    { root: 0, type: 'Min7' }, { root: 5, type: 'Min7' }, { root: 10, type: 'Min7' }, { root: 3, type: 'Maj7' },
    { root: 8, type: 'Maj7' }, { root: 2, type: 'm7b5' }, { root: 7, type: '7b9' }, { root: 0, type: 'Min9' },
    { root: 0, type: '11' }, { root: 5, type: 'Min9' }, { root: 10, type: '9' }, { root: 3, type: 'Maj9' },
    { root: 8, type: 'Maj9' }, { root: 7, type: '7#5' }, { root: 0, type: 'Min11' }, { kill: true }
  ],
  'rock': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' },
    { root: 2, type: 'Maj' }, { root: 9, type: 'Maj' }, { root: 4, type: 'Maj' }, { root: 4, type: 'Min' },
    { root: 0, type: 'Sus4' }, { root: 7, type: 'Sus4' }, { root: 2, type: 'Sus2' }, { root: 9, type: 'Sus2' },
    { root: 11, type: '7' }, { root: 5, type: 'Add9' }, { root: 0, type: 'Add9' }, { kill: true }
  ],
  'canon': [
    { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 4, type: 'Min' },
    { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' }, { root: 5, type: 'Maj' }, { root: 7, type: 'Maj' },
    { root: 0, type: 'Maj7' }, { root: 7, type: '6' }, { root: 9, type: 'Min7' }, { root: 4, type: 'Min7' },
    { root: 5, type: 'Maj7' }, { root: 0, type: 'Maj7' }, { root: 7, type: '7sus4' }, { kill: true }
  ],
  'bossa': [
    { root: 2, type: 'Min7' }, { root: 7, type: '7' }, { root: 0, type: 'Maj7' }, { root: 9, type: '7b9' },
    { root: 2, type: 'Min9' }, { root: 7, type: '13' }, { root: 0, type: 'Maj9' }, { root: 9, type: 'Min7' },
    { root: 4, type: 'm7b5' }, { root: 9, type: '7#9' }, { root: 2, type: 'Min7' }, { root: 7, type: '7b9' },
    { root: 5, type: 'Maj7' }, { root: 10, type: '7' }, { root: 0, type: 'Maj7' }, { kill: true }
  ],
  'fifties': [
    { root: 0, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 7, type: 'Maj' },
    { root: 0, type: 'Maj' }, { root: 9, type: 'Min' }, { root: 2, type: 'Min' }, { root: 7, type: '7' },
    { root: 7, type: 'Maj' }, { root: 4, type: 'Min' }, { root: 0, type: 'Maj' }, { root: 2, type: 'Maj' },
    { root: 0, type: '6' }, { root: 9, type: '7' }, { root: 2, type: '7' }, { kill: true }
  ],
  'cinema': [
    { root: 9, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' }, { root: 7, type: 'Maj' },
    { root: 9, type: 'Min' }, { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' }, { root: 4, type: 'Maj' },
    { root: 2, type: 'Min' }, { root: 10, type: 'Maj' }, { root: 5, type: 'Maj' }, { root: 0, type: 'Maj' },
    { root: 5, type: 'Maj7' }, { root: 9, type: 'Min7' }, { root: 4, type: 'Sus4' }, { kill: true }
  ],
};
