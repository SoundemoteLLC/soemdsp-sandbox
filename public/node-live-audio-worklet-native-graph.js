// MVEP GraphEngine host (PR-E4): setPlan → native compile; process → one
// soemdsp_graph_process_block per quantum. Efficient path: write Control
// targets (+ smooth times) only — native SmootherManager chases. Live ƒ / CV
// ports map into the native graph; scope taps from node_port_ptr.
// Node id hashing: FNV-1a 32-bit (offset 2166136261, prime 16777619).

NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS = Object.freeze({
  polyBlep: 1,
  ladderFilter: 2,
  softClipper: 3,
  reverbEffect: 4,
  sabrinaReverbOriginal: 215,
  pingPongDelay: 5,
  output: 6,
  attenuverter: 7,
  attenumax: 187,
  rectifier: 261,
  range: 8,
  inv: 9,
  divide: 202,
  u2b: 10,
  b2u: 11,
  bias: 12,
  gain: 13,
  noiseGenerator: 14,
  robinSinusoid: 15,
  robinOscillator: 74,
  robinSupersaw: 16,
  hyperpluck: 200,
  filterMorphOscillator: 201,
  softpopOscillator: 207,
  softpopFilter: 214,
  softpop2: 219,
  script: 220,
  slewLimiter: 17,
  comparator: 18,
  logic: 233,
  noiseGate: 234,
  sampleDelay: 19,
  earlyReflections: 203,
  sampleHold: 20,
  minMax: 21,
  mix4: 22,
  mix2: 47,
  mix: 22, // legacy → Mix4
  gainBiasMix: 22, // legacy → Mix4
  mixStereo4: 23,
  mixStereo2: 23, // same DSP; unused pairs stay silent
  mixStereo: 23, // legacy → MixStereo4
  midSideEncode: 25,
  vectorscopeTransform: 26,
  rotate3dTo2d: 27,
  clock: 28,
  blitTrigger: 260,
  clockDivider: 29, // trigger_divider kernel; timingMode=1 selects the clock path
  delayedTrigger: 30,
  randomClock: 31,
  triggerCounter: 32,
  metallicRatio: 33,
  harmonicSeries: 128,
  phoneTone: 129,
  purr: 245,
  // Chromeless portal lane family (all suffixes share one process).
  portalOutlet: 130,
  portalOutletMono: 130,
  portalOutletLeft: 130,
  portalOutletRight: 130,
  portalOutletLeftRight: 130,
  portalInlet: 131,
  portalInletMono: 131,
  portalInletLeft: 131,
  portalInletRight: 131,
  portalInletLeftRight: 131,
  namedPortalIn: 182,
  namedPortalOut: 184,
  // Singleton live Input (mic/line) — host capture bus TBD; native silence stub for plan.
  audioInput: 132,
  papoulisFilter: 133,
  speakerProtection: 134,
  speakerProtector2: 135,
  attackDecay: 136,
  bandpass: 137,
  allpass: 138,
  lowpass: 176,
  highpass: 177,
  phaser: 178,
  flanger: 179,
  chorus: 188,
  ensemble: 189,
  xyPad: 190,
  helmholtzPitch: 191,
  edgeDetector: 240,
  tiltFilter: 241,
  midiCc: 242,
  midiLag: 242, // load-time alias of midiCc
  basicShape: 139,
  chordPad: 140,
  noteGlide: 141,
  noteTranspose: 142,
  degreeTuring: 143,
  degreePhrase: 144,
  gravityWalker: 145,
  smoothGraph: 146,
  stepGraph: 147,
  phaseDisperse: 148,
  quadrature: 149,
  arp: 150,
  hilbert: 151,
  binaryClock: 152,
  sturmianGrid: 262,
  euclideanSequencer: 284,
  dividerSequencer: 285,
  lutCell: 34,
  lookaheadLimiter: 35,
  limiter: 109, // Pump Limiter
  sidechain: 216, // Sidechain (Pump Limiter detector + Hold, moves a Dry/Wet crossfade)
  audioPlayer: 110, // Music Player (PCM upload)
  samplePlayer: 174, // Gate-driven sample player (PCM upload)
  spectralOsc: 180, // Spectral Oscillator (exact band-limited shapes)
  additiveGenerator: 111, // Yellow Graph
  additiveBubble: 112,
  additiveOut: 113,
  additiveLinearFilter: 114,
  additiveAnalogFilter: 115,
  additiveLadderFilter: 116,
  additiveFrequencySkew: 117,
  additiveSync: 213,
  additiveQuantizeFreq: 118,
  additiveQuantizePhase: 119,
  additivePan: 120,
  additiveNoisyFreq: 121,
  additiveNoisyPhase: 122,
  additiveNoisyPan: 123,
  additiveNoisyAmp: 124,
  additivePhaseEntry: 125,
  additiveBlaster: 126,
  additiveDiffusor: 127,

  transport: 37,
  hostBpm: 192,
  sineWarp: 193,
  theremin: 194,
  ringMod: 195,
  crossfade2: 196,
  crossfade3: 196,
  crossfade4: 196, // shared family; stages = lastIndex
  tubeSaturation: 197,
  aliasSine: 38,
  blit: 39,
  sineWavetable: 40,
  sinCos: 153,
  vibratoGenerator: 154,
  wowAndFlutter: 155,
  vactrol: 156,
  ampCurve: 157,
  antisaw: 41,
  archimedes: 42,
  additiveOsc: 43,
  surgeOscillator: 44,
  softwaveOsc: 45,
  dsfOscillator: 46,
  dsfMorphingOsc: 232,
  formantFilter: 244,
  hypersaw2: 158,
  fm: 169,
  pitchHz: 170,
  pitchManager: 185,
  ampDb: 264, // own id: it shared 180 with wavetable2d, so Amp<->dB ran the wavetable code
  wavetableAdsr: 168,
  rasterRgb: 160,
  chaosfly: 161,
  linearAttackRelease: 164,
  pingEnvelope: 165,
  resonantEnvelope: 221,
  resonantFollower: 229,
  resonantCompressor: 230,
  powerDecay: 204,
  exponentialSkew: 208,
  hyperbolicDecay: 209,
  exponentialMix: 210,
  ellipsoidDecay: 212,
  robinSinepulse: 205,
  robinSinepulseAllpass: 206,
  electroSnare: 222,
  electroHat: 223,
  electroTom: 224,
  electroKick: 225,
  electroClap: 226,
  rmsMeter: 227,
  modalSnare: 228,
  curveAttackRelease: 166,
  pluckEnvelope: 198,
  acidSequencer: 199,
  t: 159,
  t2: 159,
  t3: 159,
  t4: 159,
  t5: 159,
  t6: 159,
  t7: 159,
  t8: 159,
  t9: 159,
  t10: 159,
  t11: 159,
  "2t": 175,
  "3t": 175,
  "4t": 175,
  "5t": 175,
  "6t": 175,
  "7t": 175,
  "8t": 175,
  "9t": 175,
  "10t": 175,
  "11t": 175,
  sinc: 48,
  bradley2a: 49,
  ellipsoid: 50,
  ellipsoidOsc: 186,
  snowflake: 51,
  butterworth: 52,
  linkwitzRiley: 53,
  bessel: 54,
  chebyshev: 55,
  elliptic: 56,
  eqFilter: 57,
  graphicEq: 171,
  cookbookFilter: 173,
  activeFilter: 58,
  passiveFilter: 59,
  tb303Filter: 60,
  flowerChildFilter: 61,
  flowerChildFilterRev3: 235,
  fluvNoise: 236,
  pumpCurve: 237,
  robinLeakyEnvelope: 238,
  stepRegister: 239,
  yellowjacketFilter: 62,
  superloveFilter: 63,
  superloveRev2: 172,
  vcvrackSuperloveFilter: 183,
  humanFilter: 64,
  resonatorFilter: 65,
  combResonator: 66,
  modeResonator: 67,
  combPluck: 266, // Comb Pluck (graph 359)
  chaoticPhaseLockingFilter: 68,
  inertialFilter: 69,
  expAdsr: 70,
  // Mod twin aliases → same native opcodes; strips harvested from Mono.
  curveEnvelopeMod: 70,
  linearEnvelope: 71,
  flowerChildEnvelopeFollower: 73,
  // 74 tombstoned (old vactrol)
  delayEffect: 75,
  // wallDelay skipped — native placeholder only
  soemReverb: 76,
  pll: 77,
  lorenzAttractor: 78,
  logisticMap: 79,
  henonMap: 80,
  strangeAttractor: 81,
  rayBouncer: 82,
  chordMemory: 83,
  chordSequencer: 84,
  pitchQuantizer: 85,
  fretQuantizer: 287,
  turingMachine: 86,
  fractalBrownianNoise: 87,
  fbmField: 211,
  piNoise: 88,
  timeQuantizer: 218, // In changes land on the project-tempo grid
  randomWalk: 89,
  cheapWalk: 108,
  pulseExplosion: 90,
  pulseTrain: 231,
  spiral: 91,
  fractalSpiral: 92,
  logSpiral: 93,
  blubb: 94,
  boing: 95,
  keplerBouwkamp: 96,
  mushroom: 97,
  nyquistShannon: 98,
  radar: 99,
  torus: 100,
  wirdoSpiral: 101,
  phosphillator: 102,
  crossover2: 103,
  crossover3: 104,
  crossover4: 105,
  crossover5: 106,
  crossover6: 107,
  velvetNoise: 263,
  velvetReverb: 265,
  noiseConvReverb: 267,
  spectralResonator: 268,
  vocoder: 269,
  spectralBlur: 272,
  spectralWarble: 281,
  spectralSmear: 282,
  spectralFreeze: 273,
  earlyReflectionConvolution: 274,
  spectralDelay: 275,
  materialResonator: 276,
  dispersion: 277,
  spectralCrossSynthesis: 278,
  spectralWarp: 279,
  spectralPrism: 283,
  pitchMutator: 280,
  gradient: 286,
  spectralContrast: 270,
  spectralGate: 271,
  spectralNotcher: 297,
  spectralReverb: 298,
  spectralHarmonicExciter: 299,
});

// Param IDs — keep in sync with graph_engine.cpp kParam*.
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_VOLUME_DB = 0;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PAN = 1;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY = 10;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GRAPHIC_EQ_BAND0 = 300;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ACID_STEP0 = 420;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STEP_REG_STEP0 = 460;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STURMIAN_PATTERN = 420;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STURMIAN_RESET = 421;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_SOURCE = 422;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_RANGE = 423;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WAVEFORM = 11;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_AMPLITUDE = 12;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE = 13;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PHASE = 14;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RESONANCE = 20;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE = 21;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES = 22;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER = 30;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH = 31;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OVERSAMPLE = 32;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MIX = 40;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE = 41;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT = 42;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_DELAY_SIZE = 43;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RECYCLE = 44;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE = 45;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED = 46;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_VARIATION = 47;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SEED = 48;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FEEDBACK = 50;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LEVEL = 51;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_NUMERATOR = 52;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR = 53;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIMING_MODE = 54;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OFFSET_MS = 55;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_STYLE = 56;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_RATE = 57;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SATURATE = 58;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LPF_FREQUENCY = 59;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_HPF_FREQUENCY = 60;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TEMPO_BPM = 61;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TAP_OFFSET_MS = 62;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_AMPLITUDE = 70;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET = 71;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PORTAL_BUS = 201;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_LOW = 80;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_HIGH = 81;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OUT_LOW = 82;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OUT_HIGH = 83;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GAIN_DB = 90;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GAIN_LEFT_DB = 91;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GAIN_RIGHT_DB = 92;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GAIN_MONO_SUM = 93;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_VOL1 = 100;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_VOL2 = 101;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_VOL3 = 102;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_VOL4 = 103;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_BIAS1 = 104;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_BIAS2 = 105;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_BIAS3 = 106;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LANE_BIAS4 = 107;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_BLEED2 = 108;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_BLEED3 = 109;
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_BLEED4 = 110;

// Ports: 0 Mono/Out, 1 Left/Mix L, 2 Right/Mix R, 3 Saw/Dry L, 4 Ramp/Dry R, 5–7 taps.
// 8–11: crossover5/6 extra band taps. Live SIGNAL IN: 16 ƒ, 17 0.1V/Oct, 18 Inc,
// 19 Reset, 24 Phase CV (cycles unit-band add — sample-accurate PM).
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO = 0;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT = 1;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT = 2;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW = 3;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP = 4;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE = 5;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI = 6;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE = 7;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRISAW = 8;
NodeLiveAudioProcessor.NATIVE_GRAPH_HOST_CHANNEL_COUNT = 8;
NodeLiveAudioProcessor.nativeGraphHostChannelPortId = function nativeGraphHostChannelPortId(ch) {
  const c = Math.max(0, Math.min(7, ch | 0));
  if (c === 0) return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  if (c === 1) return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  return c + 1;
};
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_CENTER_SQUARE = 9;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01 = 10; // Face playhead 0…1 (BasicShape __Phase; Smooth/Step __GraphPhase)
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE = 11; // envelopes / reverb / delay isIdle
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_L = 3;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_R = 4;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_F = 16;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV = 17;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_INCREMENT = 18;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET = 19;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER = 20;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MIX_STEREO_R4 = 21;
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH = 22; // block-rate ZOH (turquoise)
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_GRAPH = 23; // Yellow Graph data-plane (not sample audio)
NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE_CV = 24; // phase offset CV (cycles)

/** Param key → native Control id (for sample-accurate ParamModEdge). */
NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_KEY_IDS = Object.freeze({
  volumeDb: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_VOLUME_DB,
  pan: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PAN,
  frequency: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY,
  freq: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY,
  waveform: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WAVEFORM,
  model: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WAVEFORM,
  amplitude: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_AMPLITUDE,
  amp: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_AMPLITUDE,
  level: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LEVEL,
  shape: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  softenAttack: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR,
  dampen: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  tail: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,

  divide: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  synthVsAcoustic: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FEEDBACK,
  phaseAlgorithm: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  phaseMultiply: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  upShape: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  downShape: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  phase: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PHASE,
  phaseOffset: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PHASE,
  resonance: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RESONANCE,
  mode: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  freqUpdate: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  pingPong: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  upTime: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_NUMERATOR,
  downTime: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR,
  bias: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  drive: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_GAIN_DB,
  load: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  stages: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  delays: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  drift: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE,
  randomOffset: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  center: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  sweep: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  threshold: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  knee: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  width: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  pulseWidth: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  oversample: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OVERSAMPLE,
  mix: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MIX,
  symmetry: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MIX,
  slice: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  feedback: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FEEDBACK,
  seed: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SEED,
  offset: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  mean: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  pitch: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  lowpass: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LPF_FREQUENCY,
  highpass: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_HPF_FREQUENCY,
  lpfFrequency: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LPF_FREQUENCY,
  hpfFrequency: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_HPF_FREQUENCY,
  masterFm: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  osc1Detune: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  osc2Detune: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  sequenceOffset: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_LOW,
  patternOffset: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_LOW,
  fm1: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_LOW,
  fm2: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_IN_HIGH,
  taps: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  hpPosition: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OVERSAMPLE,
  outputMode: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  // Softwave / polyBlep / DSF / … Morph Control is SHAPE. Hypersaw/Spiral override
  // in mapNativeGraphParamId — never MIX (that was Softwave Morph→dead audio).
  morph: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  warp: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RESONANCE,
  size: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  speed: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY,
  rate: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY,
  // Hypersaw2 (and any module using these Control slots under local names).
  // Missing keys made ParamModEdge compile skip MOD (envelope → jitterDistance).
  jitterDistance: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  jitterSpeed: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_RATE,
  jitterDistanceTiltSource: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_OVERSAMPLE,
  jitterSteps: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  jitterFilter: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  vibratoDistanceTiltSource: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_STYLE,
  phaseCollapse: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  centerSide: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_PAN,
  vibratoDistance: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RESONANCE,
  vibratoAmp: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_RESONANCE,
  vibratoSpeed: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED,
  vibratoPhaseVary: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_VARIATION,
  randomizePhase: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  voices: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  octave: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  semitones: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  cents: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  multiply: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_AMPLITUDE,
  add: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  highFrequency: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LPF_FREQUENCY,
  lowFrequency: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_HPF_FREQUENCY,
  cutoff: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FREQUENCY,
  // RobinSupersaw (shared names that do not collide with Hypersaw KEY_IDS).
  detuneCents: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  detuneHz: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_WIDTH,
  detuneAlgorithm: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_CENTER,
  stereoMode: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MODE,
  color: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_STAGES,
  pitchMod: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE,
  ampMod: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_MIX,
  phaseSpread: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_SHAPE,
  portaTimeMin: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_NUMERATOR,
  portaTimeMax: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR,
  portamentoStyle: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET,
  jitterDepth: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE,
  detuneTilt: NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_FEEDBACK,
});

/**
 * Param key → native Control id for ParamModEdge compile.
 * Softwave Morph is SHAPE; Robin Oscillator Morph is WIDTH; Hypersaw Morph is FEEDBACK;
 * Spiral Morph is PHASE.
 */
NodeLiveAudioProcessor.prototype.mapNativeGraphParamId = function mapNativeGraphParamId(
  type,
  key,
) {
  const P = NodeLiveAudioProcessor;
  const k = String(key || "");
  const t = String(type || "");
  if (t === "script") return undefined;
  if (t === "gradient") return { playhead: P.NATIVE_GRAPH_PARAM_ATT_OFFSET }[k];
  if (t === "dividerSequencer") {
    const divide = /^divide([1-4])$/.exec(k);
    if (divide) return P.NATIVE_GRAPH_PARAM_LANE_VOL1 + Number(divide[1]) - 1;
    const offset = /^offset([1-4])$/.exec(k);
    if (offset) return P.NATIVE_GRAPH_PARAM_LANE_BIAS1 + Number(offset[1]) - 1;
    return { rate: P.NATIVE_GRAPH_PARAM_FREQUENCY, logic: P.NATIVE_GRAPH_PARAM_MODE,
      reset: P.NATIVE_GRAPH_PARAM_OVERSAMPLE }[k];
  }
  if (t === "euclideanSequencer") {
    const steps = /^steps([1-4])$/.exec(k);
    if (steps) return P.NATIVE_GRAPH_PARAM_LANE_VOL1 + Number(steps[1]) - 1;
    const hits = /^hits([1-4])$/.exec(k);
    if (hits) return P.NATIVE_GRAPH_PARAM_LANE_BIAS1 + Number(hits[1]) - 1;
    const rotate = /^rotate([1-4])$/.exec(k);
    if (rotate) return [P.NATIVE_GRAPH_PARAM_BLEED2, P.NATIVE_GRAPH_PARAM_BLEED3,
      P.NATIVE_GRAPH_PARAM_BLEED4, P.NATIVE_GRAPH_PARAM_PHASE][Number(rotate[1]) - 1];
    return { rate: P.NATIVE_GRAPH_PARAM_FREQUENCY, drift: P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE,
      reset: P.NATIVE_GRAPH_PARAM_OVERSAMPLE, semitoneOffset: P.NATIVE_GRAPH_PARAM_ATT_OFFSET,
      pitchRange: P.NATIVE_GRAPH_PARAM_WIDTH, pitchSource: P.NATIVE_GRAPH_PARAM_MODE }[k];
  }
  if (t === "sturmianGrid") {
    // Per-type only: these names mean other things on other modules.
    if (k === "stepPattern") return P.NATIVE_GRAPH_PARAM_STURMIAN_PATTERN;
    if (k === "reset") return P.NATIVE_GRAPH_PARAM_STURMIAN_RESET;
    if (k === "alpha") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "beta") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "rho") return P.NATIVE_GRAPH_PARAM_PHASE;
    if (k === "drift") return P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE;
    if (k === "rate") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "steps") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "spread") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "walk") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "snap") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "view") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "cell") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "semitoneOffset") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    if (k === "pitchSource") return P.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_SOURCE;
    if (k === "pitchRange") return P.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_RANGE;
    return undefined;
  }
  if (t === "pitchQuantizer") {
    if (k === "bias") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "scaleMask") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "octave" || k === "octaveOffset") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    if (k === "semitones" || k === "semitoneOffset") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  if (t === "fretQuantizer") {
    if (k === "bias") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "fretReach") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "modulationSource") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "scaleMask") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "stick") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "up01Shape") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "down01Shape") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "upBipolarShape") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "downBipolarShape") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "overshoot") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "settle") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
  }
  if (t === "pulseTrain") {
    // Frequency lives on Time Denominator. Generic KEY_IDS.frequency
    // is kParamFrequency (unused by process_pulse_train) and KEY_IDS.mode is Recalc.
    if (k === "frequency") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "stretch") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "mode") return P.NATIVE_GRAPH_PARAM_TIMING_MODE;
    if (k === "recalculateOnTrigger") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "pulseMode") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
    if (k === "curvePolarity") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (k === "edgeFade") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "spacing") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "morph") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "wave") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "antialiasing") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "count") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "curve") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "ampStart") return P.NATIVE_GRAPH_PARAM_IN_LOW;
    if (k === "ampEnd") return P.NATIVE_GRAPH_PARAM_IN_HIGH;
    if (k === "ampCurve") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
  }
  if (t === "filterMorphOscillator" || t === "flowerChildFilterRev3") {
    if (k === "start") return P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY;
    if (k === "full") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "amount") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "dither") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
    if (k === "poles") return P.NATIVE_GRAPH_PARAM_STAGES;
  }
  if (t === "fluvNoise") {
    if (k === "start") return P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY;
    if (k === "full") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "amount") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "spread") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "hpPoles") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "lpPoles") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "stereo") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "frequency") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
  }
  if (t === "velvetNoise") {
    if (k === "shape") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "sign") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "cutoff") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "lobes") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "density") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "velvetReverb") {
    if (k === "density") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "darkness") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "decay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "tailDarkness") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "ampDecay") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "densitySkew") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "minGap") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "tailRandom") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "tailCurve") return P.NATIVE_GRAPH_PARAM_SATURATE;
    if (k === "precision") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
  }
  if (t === "spectralContrast") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "contrast") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "scale") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "thresholdDb") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "ratio") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "attackMs") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "releaseMs") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "maxBoostDb") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (k === "gainDb") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "spectralBlur") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "fuzz") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "grain") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_PAN;
    if (k === "monoBassHz") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "voices") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if (t === "spectralWarble") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "depth") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "rate") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "drunk") return P.NATIVE_GRAPH_PARAM_LFO_VARIATION;
    if (k === "voices") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_PAN;
    if (k === "monoBassHz") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if (t === "spectralSmear") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "smearSeconds") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "blurHz") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "blurCents") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "diffusion") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "diffusionSpeedHz") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "monoBassHz") return P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_PAN;
    if (k === "phaseSmoothMs") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "amplitudeSmoothMs") return P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if(t==="dispersion") {
    const ids={frequency:10,stages:22,spreadOct:31,curve:13,direction:21,stereoOct:1,mix:40,filterMode:11,tuningMode:54,lowFreq:30,highFreq:59,freqShape:42,lowQ:20,highQ:50,qShape:47,outputGainDb:90};
    if(Object.prototype.hasOwnProperty.call(ids,k))return ids[k];
  }
  if(t==="spectralCrossSynthesis") {
    const ids={fftSize:22,hopMode:21,formantShift:14,amount:13,widthHz:31,attackMs:42,releaseMs:50,mix:40,gainDb:90};
    if(Object.prototype.hasOwnProperty.call(ids,k))return ids[k];
  }
  if(t==="spectralWarp") {
    const ids={fftSize:22,hopMode:21,pitchSemitones:10,stereoShiftHz:31,shiftHz:14,warp:13,pivotHz:30,mix:40,gainDb:90};
    if(Object.prototype.hasOwnProperty.call(ids,k))return ids[k];
  }
  if(t==="spectralPrism") {
    const ids={fftSize:22,hopMode:21,centreDb:90,spread:31,fold:58,amplitude:12,monoBassHz:30,tilt:13,phase:14,smoothCents:42,shimmerSpeedHz:57,shimmerDepth:47,evolveRateHz:46,evolveDepth:45,evolveTransition:41,shimmerQuantize:50,seed:48,mix:40};
    if(Object.prototype.hasOwnProperty.call(ids,k))return ids[k];
  }
  if (t === "materialResonator") {
    const ids={material:21,modes:22,frequency:10,decay:52,dampingHz:59,inharmonicity:13,position:30,stereoSpread:1,inputGainDb:90,mix:40};
    if(Object.prototype.hasOwnProperty.call(ids,k))return ids[k];
  }
  if (t === "spectralDelay") {
    const ids={fftSize:22,hopMode:21,baseDelayMs:55,spreadMs:31,pivotHz:10,curve:13,feedback:50,mix:40,feedbackTiltDb:30,crossfeed:1};
    if (Object.prototype.hasOwnProperty.call(ids,k)) return ids[k];
  }
  if (t === "delayEffect") {
    const ids = { time: P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, feedback: P.NATIVE_GRAPH_PARAM_FEEDBACK, mix: P.NATIVE_GRAPH_PARAM_MIX,
      outLevel: P.NATIVE_GRAPH_PARAM_LEVEL, modAmount: P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, modRate: P.NATIVE_GRAPH_PARAM_LFO_RATE,
      modVariation: P.NATIVE_GRAPH_PARAM_LFO_VARIATION, seed: P.NATIVE_GRAPH_PARAM_SEED,
      shimmer: P.NATIVE_GRAPH_PARAM_CENTER, interval: P.NATIVE_GRAPH_PARAM_SHAPE };
    if (Object.prototype.hasOwnProperty.call(ids, k)) return ids[k];
  }
  if (t === "spectralHarmonicExciter") {
    const ids = { fftSize: 11, hopMode: 32, spacing: 21, stretch: 13, phaseMode: 54, drive: 42, tilt: 20, oddEven: 50, count: 30, focusLoHz: 60, focusHiHz: 59, thresholdDb: 31, mix: 40, stereo: 1 };
    if (Object.prototype.hasOwnProperty.call(ids, k)) return ids[k];
  }
  if (t === "spectralReverb") {
    const ids = { fftSize: P.NATIVE_GRAPH_PARAM_STAGES, hopMode: P.NATIVE_GRAPH_PARAM_MODE, hold: P.NATIVE_GRAPH_PARAM_WAVEFORM,
      decaySeconds: P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, damping: P.NATIVE_GRAPH_PARAM_FEEDBACK, dampingHz: P.NATIVE_GRAPH_PARAM_FREQUENCY,
      preDelayMs: P.NATIVE_GRAPH_PARAM_OFFSET_MS, buildMs: P.NATIVE_GRAPH_PARAM_WIDTH, width: P.NATIVE_GRAPH_PARAM_PAN,
      spread: P.NATIVE_GRAPH_PARAM_LFO_RATE, blur: P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, split: P.NATIVE_GRAPH_PARAM_RECYCLE,
      shimmer: P.NATIVE_GRAPH_PARAM_CENTER, interval: P.NATIVE_GRAPH_PARAM_SHAPE, mix: P.NATIVE_GRAPH_PARAM_MIX };
    if (Object.prototype.hasOwnProperty.call(ids, k)) return ids[k];
  }
  if (t === "earlyReflectionConvolution") {
    const ids = { roomWidth:31, roomDepth:43, roomHeight:41, sourceX:70, sourceY:71, sourceZ:30,
      listenerX:80, listenerY:81, listenerZ:82, absorption:20, dampingHz:10, earDistance:1, reflectionOrder:22, mix:40,
      diffusion:42, diffusionMs:55 };
    if (Object.prototype.hasOwnProperty.call(ids, k)) return ids[k];
  }
  if (t === "spectralFreeze") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "captureBlendMs") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "follow") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "captureHz") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "recapture") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "freeze") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "decaySeconds") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "diffusion") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_PAN;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "spectralNotcher") {
    const ids = { fftSize: 11, hopMode: 32, frequency: 12, f0Source: 54, spacing: 21, stretch: 13, baseHz: 10, perOctave: 22, offsetHz: 59, spacingHz: 60, sweep: 14, count: 30, width: 31, depth: 42, notchShape: 20, invert: 50, spread: 47, drift: 57, mix: 40, spreadCurve: 80, depthCurve: 81, widthCurve: 82, tiltCurve: 83, driftCurve: 91, edge: 41, glide: 55, stereoOffset: 62, envFollow: 92 };
    if (Object.prototype.hasOwnProperty.call(ids, k)) return ids[k];
  }
  if (t === "spectralGate") {
    if (k === "fftSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "hopMode") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "holdMs") return P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE;
    if (k === "kneeDb") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "profileMode") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "thresholdDb") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "marginDb") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "depthDb") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (k === "attackMs") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "releaseMs") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "smooth") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "vocoder") {
    if (k === "bands") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "bandWidth") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (k === "followerMs") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "formantShift") return P.NATIVE_GRAPH_PARAM_PHASE;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "noiseConvReverb") {
    if (k === "decay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "ampShape") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "spectralShape") return P.NATIVE_GRAPH_PARAM_SATURATE;
    if (k === "endCutoffHz") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "startCutoffHz") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "decorrelate") return P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
  }
  if (t === "robinLeakyEnvelope") {
    if (k === "startDecay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "endDecay") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "transition") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if (t === "pumpCurve") {
    if (k === "law") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "ratio") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "depth") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "attack") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "hold") return P.NATIVE_GRAPH_PARAM_LANE_BIAS3;
    if (k === "release") return P.NATIVE_GRAPH_PARAM_LANE_BIAS1;
    if (k === "knee") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "makeup") return P.NATIVE_GRAPH_PARAM_GAIN_DB;
    if (k === "mix") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "trigMode") return P.NATIVE_GRAPH_PARAM_TIMING_MODE;
  }

  if (t === "formantFilter") {
    if (k === "frequency") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "saw") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "sub") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "noise") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (k === "vowel") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "sweep") return P.NATIVE_GRAPH_PARAM_TIMING_MODE;
    if (k === "shift") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "resonance") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "body") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "drive") return P.NATIVE_GRAPH_PARAM_SATURATE;
    if (k === "gain1") return P.NATIVE_GRAPH_PARAM_LANE_VOL1;
    if (k === "gain2") return P.NATIVE_GRAPH_PARAM_LANE_VOL2;
    if (k === "gain3") return P.NATIVE_GRAPH_PARAM_LANE_VOL3;
    if (k === "gain4") return P.NATIVE_GRAPH_PARAM_LANE_VOL4;
    if (k === "gain5") return P.NATIVE_GRAPH_PARAM_LANE_BIAS1;
    if (k === "on1") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "on2") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "on3") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
    if (k === "on4") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "on5") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
    if (k === "wave") return P.NATIVE_GRAPH_PARAM_LANE_BIAS2;
    if (k === "subWave") return P.NATIVE_GRAPH_PARAM_LANE_BIAS3;
    if (k === "pw") return P.NATIVE_GRAPH_PARAM_LANE_BIAS4;
    if (k === "subDirect") return P.NATIVE_GRAPH_PARAM_BLEED2;
    if (k === "subOct") return P.NATIVE_GRAPH_PARAM_BLEED3;
    if (k === "noiseTone") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "jitter") return P.NATIVE_GRAPH_PARAM_IN_HIGH;
    if (k === "shimmer") return P.NATIVE_GRAPH_PARAM_OUT_LOW;
    if (k === "breath") return P.NATIVE_GRAPH_PARAM_IN_LOW;
    if (k === "plosive") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "fricative") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "fricLevel") return P.NATIVE_GRAPH_PARAM_OUT_HIGH;
  }
  if (t === "dsfMorphingOsc") {
    if (k === "symmetry") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "width") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "rotate") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "slice") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "spacing") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "oddEven") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
  }
  if (t === "dsfOscillator" && k === "partials") {
    return P.NATIVE_GRAPH_PARAM_STAGES;
  }
  if (t === "exponentialMix" && k === "rate") return P.NATIVE_GRAPH_PARAM_WIDTH;
  if (t === "logisticMap" && k === "antialias") return P.NATIVE_GRAPH_PARAM_MODE;
  if (k === "morph") {
    if (t === "hypersaw2") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
    if (t === "spiral") return P.NATIVE_GRAPH_PARAM_PHASE;
    // Robin Oscillator: morph Control is WIDTH (see pushControls + process_robin_oscillator).
    // Default SHAPE was Softwave-correct but left ParamModEdge morph silent on Robin (B-063).
    if (t === "robinOscillator") return P.NATIVE_GRAPH_PARAM_WIDTH;
    // Supersaw Random Phase already owns SHAPE. Morph is PHASE (continuous).
    if (t === "robinSupersaw") return P.NATIVE_GRAPH_PARAM_PHASE;
    return P.NATIVE_GRAPH_PARAM_SHAPE;
  }
  // Robin vs Hypersaw share jitter* names on different Control slots.
  if (t === "robinSupersaw") {
    if (k === "jitterSpeed") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "jitterFilter") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "jitterSteps") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
  }
  if (t === "soemReverb") {
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_LEVEL;
  }
  if (t === "flanger") {
    if (k === "delay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "depth") return P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE;
    if (k === "rate") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "stereoSpread") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  if (t === "pll") {
    if (k === "smoothing") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "range") return P.NATIVE_GRAPH_PARAM_MODE;
  }
  if (t === "audioPlayer") {
    if (k === "direction") return P.NATIVE_GRAPH_PARAM_PHASE;
    if (k === "tone") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "tilt") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "range") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  if (t === "tiltFilter") {
    if (k === "pivot") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "amount") return P.NATIVE_GRAPH_PARAM_GAIN_DB;
    if (k === "mode") return P.NATIVE_GRAPH_PARAM_MODE;
  }
  if (t === "sineWavetable" || t === "sinCos") {
    if (k === "polarity") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  if (t === "sampleHold") {
    if (k === "smoothing") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "interpolate") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "polarity") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "sampleFrequency") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "phaseOffset") return P.NATIVE_GRAPH_PARAM_PHASE;
  }
  if (t === "vcvrackSuperloveFilter") {
    if (k === "drive") return P.NATIVE_GRAPH_PARAM_GAIN_DB;
    if (k === "noise") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "spread") return P.NATIVE_GRAPH_PARAM_WIDTH;
  }
  if (t === "vibratoGenerator") {
    if (k === "sideMorph") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "delay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "attack") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "release") return P.NATIVE_GRAPH_PARAM_OFFSET_MS;
    if (k === "attackShape") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
    if (k === "endDelay") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
  }
  if (t === "transport") {
    if (k === "beats") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "bpm") return P.NATIVE_GRAPH_PARAM_TEMPO_BPM;
  }
  if (t === "chorus") {
    if (k === "voices") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "delay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "depth") return P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE;
    if (k === "spread") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "sideMorph") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "randomFreq") return P.NATIVE_GRAPH_PARAM_LFO_VARIATION;
    if (k === "randomAmp") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "hpfFrequency") return P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY;
    if (k === "lpfFrequency") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if (t === "ensemble") {
    if (k === "voices") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "delay") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "depth") return P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE;
    if (k === "spread") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "hpfFrequency") return P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY;
    if (k === "lpfFrequency") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
  }
  if (t === "attenumax") {
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "bias") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
  }
  // XY Pad: UI x/y instant; papoulis/shape = Smooth amount → native Papoulis cutoff.
  if (t === "xyPad") {
    if (k === "x" || k === "xPhase") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    if (k === "y" || k === "yPhase") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "gate") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "papoulis") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "filterOrder") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "xQuantize") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "yQuantize") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "xAmplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "yAmplitude") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "pauseOnLift") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
  }
  // Theremin: pad X/Y + Softwave timbre (Frequency/Range/Volume/Waveform/Morph/Phase).
  if (t === "theremin") {
    if (k === "x" || k === "xPhase") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    if (k === "y" || k === "yPhase") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "gate") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "frequency") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "range") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "volume") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "waveform") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "morph") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "phase") return P.NATIVE_GRAPH_PARAM_PHASE;
    if (k === "pauseOnLift") return P.NATIVE_GRAPH_PARAM_OVERSAMPLE;
  }
  // Pitch Manager: do not use FM's octave→MODE map.
  if (t === "pitchManager") {
    if (k === "tuning") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "octave") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "semitones") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "cents") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "multiply") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "add") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    // 0-1 input range (graph 317).
    if (k === "low") return P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY;
    if (k === "high") return P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY;
  }
  if (t === "helmholtzPitch") {
    if (k === "windowSize") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "threshold") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  if (t === "crossfade2" || t === "crossfade3" || t === "crossfade4") {
    if (k === "crossfade") return P.NATIVE_GRAPH_PARAM_SHAPE;
  }
  if (t === "softpop2") {
    if (k === "crossfade") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "ampOverCrossfade") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "bandwidthOverCrossfade") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "pitchModOverCrossfade") return P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE;
  }
  if (t === "stepRegister") {
    if (k === "antialias") return P.NATIVE_GRAPH_PARAM_SHAPE;
    if (k === "frequency") return P.NATIVE_GRAPH_PARAM_FREQUENCY;
    if (k === "bits") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "clock") return P.NATIVE_GRAPH_PARAM_CENTER;
    if (k === "grid") return P.NATIVE_GRAPH_PARAM_MODE;
    if (k === "gridOffset") return P.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    if (k === "dither") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "method") return P.NATIVE_GRAPH_PARAM_LFO_STYLE;
    if (k === "seed") return P.NATIVE_GRAPH_PARAM_SEED;
    if (k === "updateRate") return P.NATIVE_GRAPH_PARAM_LFO_RATE;
    if (k === "span") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "waveform") return P.NATIVE_GRAPH_PARAM_WAVEFORM;
    if (k === "lfsrLength") return P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR;
    if (k === "pulseWidth") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "ampBits") return P.NATIVE_GRAPH_PARAM_RESONANCE;
    if (k === "amplitude") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "source") return P.NATIVE_GRAPH_PARAM_TIMING_MODE;
    if (k === "patternLength") return P.NATIVE_GRAPH_PARAM_FEEDBACK;
  }
  if (t === "acidSequencer") {
    if (k === "bpm") return P.NATIVE_GRAPH_PARAM_TEMPO_BPM;
    if (k === "stepLength") return P.NATIVE_GRAPH_PARAM_STAGES;
    if (k === "gateHeight") return P.NATIVE_GRAPH_PARAM_AMPLITUDE;
    if (k === "gateLength") return P.NATIVE_GRAPH_PARAM_MIX;
    if (k === "accentLow") return P.NATIVE_GRAPH_PARAM_WIDTH;
    if (k === "accentHigh") return P.NATIVE_GRAPH_PARAM_LEVEL;
    if (k === "slideTime") return P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR;
    if (k === "semitoneOffset") return P.NATIVE_GRAPH_PARAM_CENTER;
  }
  const id = (P.NATIVE_GRAPH_PARAM_KEY_IDS || {})[k];
  return Number.isFinite(id) ? id : undefined;
};

NodeLiveAudioProcessor.prototype.fnv1aHash32 = function fnv1aHash32(text) {
  let hash = 2166136261 >>> 0;
  const s = String(text || "");
  for (let i = 0; i < s.length; i += 1) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

NodeLiveAudioProcessor.prototype.mapNativeGraphTypeId = function mapNativeGraphTypeId(type) {
  const id = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS[String(type || "").trim()];
  return Number.isFinite(id) ? id : 0;
};

/** Audio tap ports only (0–7). Never maps Live aliases — those are destination-only.
 *  Optional `type` disambiguates module-local names that reuse tap slots (Thru, etc.).
 */

NodeLiveAudioProcessor.prototype.mapNativeGraphSrcPortId = function mapNativeGraphSrcPortId(
  port,
  type,
  nodeId,
) {
  const raw = String(port || "").trim();
  const p = raw.toLowerCase();
  const t = String(type || "").trim();
  if (t === "fretQuantizer") {
    if (p === "pitch" || p === "♯/♭") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "f" || p === "ƒ" || p === "frequency") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "fret 0-1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "fret -1+1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "pitchMutator") {
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "f" || p === "\u0192" || p === "frequency") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "pitch") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW; // MIDI-note units: Pitch In + the Pitch knob
    if (p === "unit" || p === "0-1" || p === "0\u20131" || p === "0\u20261") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01; // (Pitch In + Pitch knob) / 127
    if (p === "velocity") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "spectralGate" && p === "ready") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  if (t === "spectralHarmonicExciter") {
    if (p === "harmonics l" || p === "harmonicsl" || p === "harmonics left") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "harmonics r" || p === "harmonicsr" || p === "harmonics right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "spectralFreeze" && p === "held") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  if (t === "earlyReflectionConvolution" && p === "ready") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  if (t === "earlyReflectionConvolution" && p === "error") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE;
  if (t === "spectralDelay" && p === "error") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE;
  if (t === "materialResonator" && p === "error") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE;
  if((t==="dispersion"||t==="spectralCrossSynthesis"||t==="spectralWarp"||t==="spectralPrism")&&p==="error")return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE;
  if (t === "euclideanSequencer") {
    const ports = { kick: "MONO", snare: "LEFT", hat: "RIGHT", melody: "SAW", pitch: "RAMP", f: "SQUARE" };
    if (ports[p]) return NodeLiveAudioProcessor[`NATIVE_GRAPH_PORT_${ports[p]}`];
  }
  if (t === "sturmianGrid") {
    if (p === "kick") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "snare") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "hat") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "melody") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "pitch" || p === "\u266f/\u266d") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "f" || p === "\u0192" || p === "frequency") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "__phase") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    if (p === "__bar") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  }
  if (t === "dividerSequencer") {
    const ports = { a: "MONO", b: "LEFT", c: "RIGHT", d: "SAW", combined: "RAMP" };
    if (ports[p]) return NodeLiveAudioProcessor[`NATIVE_GRAPH_PORT_${ports[p]}`];
  }
  if (t === "vactrol") {
    if (p === "tone") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "mem" || p === "memory") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "out" || p === "env" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (t === "midiCc" || t === "midiLag") {
    if (p === "out" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "white") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "smooth") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "changed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "in") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (t === "script") {
    if (nodeId && this.nodes) {
      const node = this.nodes.get(String(nodeId));
      const ins = node?.emoInputs || [];
      const outs = node?.emoOutputs || [];
      const ii = ins.findIndex((name) => String(name).toLowerCase() === p);
      if (ii >= 0) return ii;
      const oi = outs.findIndex((name) => String(name).toLowerCase() === p);
      if (oi >= 0) return 6 + oi;
    }
    return undefined;
  }
  if (t === "output" || t === "audioInput") {
    if (p === "3") return 3;
    if (p === "4") return 4;
    if (p === "5") return 5;
    if (p === "6") return 6;
    if (p === "7") return 7;
    if (p === "8") return 8;
  }
  if (t === "stepRegister") {
    if (p === "error") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "step") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "__register") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "__ideal") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    if (p === "__tick") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  }
  if (t === "acidSequencer") {
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "pitch" || p === "\u266f/\u266d") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "cv") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "__acidstep") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  }
  // Softpop Oscillator / Filter: Mono (L render), Left, Right, Noise L/R,
  // Oscillator pitch L/R (♯/♭ MIDI), Filter CV L/R (octaves), same slots.
  if (t === "softpopOscillator" || t === "softpopFilter") {
    if (p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "noise l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "noise r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (t === "softpopOscillator" && p === "pitch l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (t === "softpopOscillator" && p === "pitch r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    if (p === "cv l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "cv r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  }
  // XY Pad outs: X/Y bipolar, Gate hold, Spike pulse.
  if (t === "xyPad") {
    if (p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "gate" || p === "g") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "spike" || p === "t") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (t === "theremin") {
    if (p === "wave" || p === "out" || p === "mono") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
  }
  // Mix2: Mix on Mono, Out1 on Left, Out2 on Right (not mix4 Out1=Mono numbering).
  if (t === "mix2") {
    if (p === "mix") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "out1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "out2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Resonant Envelope SC (sidechain duck) on the Saw slot.
  if ((t === "resonantEnvelope" || t === "resonantFollower") && p === "sc") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  // Resonant Compressor: Out L on Mono (+Left), Out R on Right, Gain on Saw, Env on Square.
  if (t === "resonantCompressor") {
    if (p === "out l" || p === "out" || p === "l" || p === "left") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "out r" || p === "r" || p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "gain") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "env") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  }
  // RMS Meter: RMS on Mono, dB on Saw, Env Inverted on Ramp.
  if (t === "rmsMeter") {
    if (p === "rms") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "db") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "env inverted") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  }
  // Electro Snare: Snare L on Left, Snare R on Right, Env on Mono.
  if (t === "modalSnare" && p === "__strike") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  if (t === "electroSnare" || t === "modalSnare") {
    if (p === "snare l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "snare r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "env") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  // Electro Hat / Tom / Kick: <name> L on Left, <name> R on Right, Env on Mono.
  if (t === "electroHat" || t === "electroTom" || t === "electroKick" || t === "electroClap") {
    const nm = t === "electroHat" ? "hat" : (t === "electroTom" ? "tom" : (t === "electroKick" ? "kick" : "clap"));
    if (p === nm + " l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === nm + " r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "env") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  // Bradley 2A stereo outs (graph 187): Out L keeps Mono, Out R on Right.
  if (t === "bradley2a") {
    if (p === "out l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "out r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Comb Pluck / Mode Resonator hit-view taps (graph 359): __Elapsed on Phase01,
  // __Peak on Saw, __Vel on Ramp, __Hits on Square. Audio stays on Mono.
  if (t === "combPluck" || t === "modeResonator") {
    if (p === "__elapsed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    if (p === "__peak") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "__vel") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "__hits") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  }
  // Robin Sinepulse: Kick audio on Mono, sweep Hz (ƒ) on Left, 0–1 envelope on Right.
  // Face playhead (__Elapsed seconds, −1 idle) on Phase01.
  if (t === "robinSinepulse") {
    if (p === "__elapsed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    if (p === "kick") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "env" || p === "0-1" || p === "0\u20131" || p === "0..1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Yellow Graph chunk — never collapse to Mono.
  if (p === "graph") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_GRAPH;
  }
  // Rare isIdle outs (envelopes, reverb, delay) → Meta Voice Idle.
  if (p === "isidle" || p === "idle") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_IS_IDLE;
  }
  // Harmonic Series: ƒ = harmonized (Mono), ƒ0 = base Hz unchanged (Left).
  if (t === "harmonicSeries" && (p === "f0" || p === "ƒ0")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  // t / t2…t11 demux outs "0"…"10".
  if (t === "t" || /^t([2-9]|1[01])$/.test(t)) {
    if (/^\d+$/.test(p)) {
      const n = Number(p);
      if (n >= 0 && n <= 10) return n;
    }
  }
  // 2t…11t mux Out.
  if (/^([2-9]|1[01])t$/.test(t)) {
    if (p === "out" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (
    p === "left" || p === "l" || p === "mix l" || p === "mix left" || p === "wet l"
    || p === "wet left" || p === "left mix" || p === "left out"
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (
    p === "right" || p === "r" || p === "mix r" || p === "mix right" || p === "wet r"
    || p === "wet right" || p === "right mix" || p === "right out"
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (
    p === "dry l" || p === "dry left" || p === "left dry" || p === "mono dry"
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_L;
  }
  if (p === "dry r" || p === "dry right" || p === "right dry") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_R;
  }
  if (t === "phoneTone") {
    if (p === "tone" || p === "out" || p === "mono" || p === "m") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    if (p === "tonel" || p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "toner" || p === "z") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "ƒ1" || p === "f1" || p === "df1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "ƒ2" || p === "f2" || p === "df2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "analog thru") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "digital thru") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  }
  if (p === "saw" || p === "mod l" || p === "lfo l" || p === "mod left" || p === "lfo left") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (p === "ramp" || p === "mod r" || p === "lfo r" || p === "mod right" || p === "lfo right") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (p === "square") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  if (p === "tri" || p === "triangle") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  if (p === "sine" || p === "sin") {
    // Archimedes / sineWavetable primary → Mono; polyBlep/blit tap → Sine bus.
    return (t === "archimedes" || t === "sineWavetable" || t === "sinCos")
      ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO
      : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE;
  }
  if (t === "archimedes") {
    if (p === "cosine" || p === "cos") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "pi") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "noise below") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "noise above") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "surgeOscillator") {
    if (p === "synced") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "internal sync") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "basicShape") {
    if (p === "trisaw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRISAW;
    if (p === "center square") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_CENTER_SQUARE;
    if (p === "__phase" || p === "phase01") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    }
  }
  if ((t === "ellipsoid" || t === "ellipsoidOsc" || t === "dsfOscillator" || t === "dsfMorphingOsc") && (p === "__phase" || p === "phase01")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  }
  if ((t === "sineWavetable" || t === "sinCos") && (p === "cos" || p === "cosine")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (t === "ellipsoid") {
    if (p === "bi x" || p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "bi y" || p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "uni x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "uni y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }

  if (t === "fm") {
    if (p === "f" || p === "ƒ" || p === "freq" || p === "frequency" || p === "out") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
  }
  if (t === "pitchManager") {
    if (p === "f" || p === "ƒ") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "pitch") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "helmholtzPitch") {
    // Mono/Left=Frequency, Right=Fidelity, Saw=Gate, Ramp=Detune
    if (p === "frequency" || p === "f" || p === "ƒ" || p === "freq") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    }
    if (p === "fidelity" || p === "fid") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "gate" || p === "g") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "detune") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "edgeDetector") {
    if (p === "frequency" || p === "f" || p === "freq") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "confidence" || p === "conf") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "gate" || p === "g") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "edge") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "snowflake") {
    if (p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Hilbert Pair: In→Mono, Side→Left, Mid→Right; I/Q/MidI/SideQ → Mono/Left/Right/Saw.
  if (t === "quadrature") {
    if (p === "i" || p === "i+s allpass") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "q" || p === "i+s hilbert") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "midi" || p === "m allpass") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "sideq" || p === "i+s hilbert (copy)") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    }
    if (p === "mid") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "side") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  // Binary Clock: Out/Bit0..3/Gate → Mono/Left/Right/Saw/Ramp/Square.
  if (t === "binaryClock") {
    if (p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "bit0") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "bit1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "bit2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "bit3") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  }
  // Logic named outs (reuse tap slots; Thru=Mono, AND=Left … NOT=Sine, __B=Trisaw).
  if (t === "logic") {
    if (p === "thru" || p === "a") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "and" || p === "b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "or") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "xor") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "nand") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "nor") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "xnor") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    if (p === "not") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE;
    if (p === "__b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRISAW;
  }
  // Comparator named outs (reuse tap slots; see graph_engine kPortCmp*).
  if (p === "up") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  if (p === "down") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  if (p === "change") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  if (p === "steady") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  if (p === "sign") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE;
  if (p === "delayed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "thru") {
    // comparator Thru → Mono; sampleDelay Thru → Dry L.
    return t === "sampleDelay"
      ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_L
      : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  // minMax / mix numbered I/O (buses 0–3).
  if (p === "in 1" || p === "in1" || p === "out1" || p === "max") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (p === "in 2" || p === "in2" || p === "out2" || p === "min") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (p === "in 3" || p === "in3" || p === "out3") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (p === "in 4" || p === "in4" || p === "out4") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  // lutCell A/B/C/D (+ Q/Out handled below); metallic Ratio.
  if (p === "a") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  if (p === "c") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  if (p === "d") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  if (p === "q") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  if (p === "ratio") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "gain" && (t === "lookaheadLimiter" || t === "limiter" || t === "pumpCurve")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (p === "env" && (t === "limiter" || t === "pumpCurve")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  // Sidechain Envelope out (duck amount 0..1) on the Saw tap.
  if ((p === "envelope" || p === "env") && t === "sidechain") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  // Music Player outs: Phase on Saw tap, Trigger on Ramp tap.
  if (t === "audioPlayer") {
    if (p === "phase") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  // transport outs (Gate 0-1; Trigger; f; f adj; Click). Legacy bipolar twin → Gate 0-1.
  // Host BPM (graph 305): BPM Mono, ƒ Saw, pitch Ramp, Beat Right, Phase Square.
  // Velvet Noise: Trigger + on Saw, Trigger - on Ramp (one sample per Left impulse).
  if (t === "velvetNoise") {
    if (p === "trigger +" || p === "+") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "trigger -" || p === "-" || p === "trigger −" || p === "−") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "hostBpm") {
    if (p === "bpm" || p === "out" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "f" || p === "ƒ") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "pitch" || p === "♯/♭") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "beat") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "phase") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "t" || p === "trigger" || p === "pulse") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
  }
  if (t === "transport") {
    if (
      p === "gate 0-1"
      || p === "gate uni"
      || p === "0..1"
      || p === "0…1"
      || p === "gate -1+1"
      || p === "gate bi"
      || p === "-1..1"
      || p === "-1…1"
    ) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    // Trigger (1-sample). Legacy Sample/Smooth/Decay names alias here.
    if (
      p === "trigger"
      || p === "trigger sample"
      || p === "trig sample"
      || p === "trig"
      || p === "trigger smooth"
      || p === "trig smooth"
      || p === "trigger decay"
      || p === "trig decay"
    ) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    }
    if (p === "f") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (
      p === "f adj"
      || p === "fadj"
      || p === "f-adj"
      || p === "beat f"
      || p === "beatf"
      || p === "beat ƒ"
    ) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    }
    if (p === "click" || p === "click l" || p === "click left") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    }
    if (p === "click r" || p === "click right") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    }
  }
  // MixStereo2/4 pair jacks (L1/R1 share Left/Right; L2–L4/R2–R3 on taps; R4 aux).
  if (t === "mixStereo4" || t === "mixStereo2" || t === "mixStereo" || t === "crossfade2" || t === "crossfade3" || t === "crossfade4") {
    if (p === "l1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "r1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "l2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "r2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "l3") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "r3") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    if (p === "l4") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE;
    if (p === "r4") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MIX_STEREO_R4;
  }
  // midSideEncode outs; vectorscope / rotate3d X/Y(/Z) outs.
  if (p === "mid") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "side") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  // clock named outs
  if (p === "digital out" || p === "digital") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "analog out" || p === "analog" || p === "\u223f") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (p === "gate") {
    if (t === "chordSequencer" || t === "chordPad") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    }
    if (t === "chordMemory") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (p === "env") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  if (p === "count") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  if (p === "pulse") {
    return t === "triggerCounter"
      ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO
      : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT; // clock T
  }
  // Logistic Map: Out on Mono, Trigger (1 per iteration sample) on Right. Before the
  // generic "t"/"trigger" catch-all.
  if (t === "logisticMap") {
    if (p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Sample & Hold Trigger (1-sample latch pulse) lives on Square; must precede the
  // generic "trigger" -> Right fallback below (Right is the S&H Right noise hold).
  if (t === "sampleHold" && p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  // Time Quantizer: Out on Mono, Trigger (1-sample, only when Out changed) on Right.
  if (t === "timeQuantizer") {
    if (p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (p === "t" || p === "trigger") {
    // randomClock Trigger → Mono; clock Pulse/T → Right; Trigger dest handled in dst map
    return t === "randomClock"
      ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO
      : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (p === "x" && (t === "vectorscopeTransform" || t === "rotate3dTo2d")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (p === "y" && (t === "vectorscopeTransform" || t === "rotate3dTo2d")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (p === "z" && t === "rotate3dTo2d") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Scan Grid graded outs: R/G/B + rgba luma.
  if (t === "rasterRgb") {
    if (p === "r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "g") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "rgba" || p === "📺") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (t === "pll") {
    if (p === "vco out" || p === "vco") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "pc out" || p === "pc") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "loop" || p === "lpf out" || p === "lfp out" || p === "lpf" || p === "pull") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    }
    if (p === "locked") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "f" || p === "ƒ" || p === "freq" || p === "frequency") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    }
  }
  if (t === "delayEffect" && (p === "wet" || p === "mix")) {
    return p === "wet"
      ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW
      : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  // Chaosfly X/Y are the stereo pair after Output mode, Volume, and Pan.
  if (t === "chaosfly") {
    if (p === "x" || p === "displayx") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "y" || p === "displayy") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (
    t === "lorenzAttractor" || t === "henonMap" || t === "strangeAttractor"
    || t === "rayBouncer" || t === "ellipsoid" || t === "snowflake"
    || t === "spiral" || t === "fractalSpiral" || t === "logSpiral"
    || t === "blubb" || t === "boing" || t === "keplerBouwkamp"
    || t === "mushroom" || t === "nyquistShannon" || t === "radar"
    || t === "torus" || t === "wirdoSpiral" || t === "phosphillator"
  ) {
    if (p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "z") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "chordMemory") {
    if (p === "note 1" || p === "note1") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "note 2" || p === "note2") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "note 3" || p === "note3") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "note 4" || p === "note4") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "arp") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
  }
  if (t === "pitchQuantizer") {
    if (p === "0.1v/oct" || p === "0.1v" || p === "v/oct" || p === "pitch" || p === "out") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    if (p === "scale") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (t === "fretQuantizer") {
    if (p === "pitch" || p === "fretted pitch" || p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "fret distance" || p === "distance") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "fret offset" || p === "offset") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "chordSequencer" || t === "chordPad") {
    if (p === "scale") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "root") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "step") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (t === "turingMachine") {
    if (p === "cv") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "scale") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "degreeTuring" || t === "degreePhrase" || t === "gravityWalker") {
    if (p === "0.1v/oct" || p === "0.1v" || p === "v/oct" || p === "pitch") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    if (t === "gravityWalker" && (p === "f" || p === "freq" || p === "frequency")) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    }
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "trigger" || p === "t") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "degree" || p === "phase" || p === "step") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "cv") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "arp") {
    if (p === "0.1v/oct" || p === "0.1v" || p === "v/oct" || p === "pitch") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    // Square = f (Hz).
    if (p === "f" || p === "ƒ" || p === "freq" || p === "frequency") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    }
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "trigger" || p === "t" || p === "trig") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    }
    if (p === "step") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  if (t === "robinSinusoid") {
    if (p === "out raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (t === "sampleHold") {
    if (p === "left raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "right raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
  }
  if (t === "fractalBrownianNoise") {
    if (p === "out x raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "out y raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "out z raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "out x" || p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "out y" || p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "out z" || p === "z") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "fbmField") {
    if (p === "x raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "y raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    if (p === "z raw") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "z") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  if (t === "piNoise") {
    if (p === "bipolar") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "unipolar") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "index") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
  }
  // Pulse Train: Shape on Mono, Trigger impulses on Right, End on Left, face playhead on Phase01.
  if (t === "pulseTrain") {
    if (p === "__elapsed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    if (p === "shape" || p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "end") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "__end") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RAMP;
    // Params in effect (latched while running with Recalculate On, else live).
    if (p === "__count") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SAW;
    if (p === "__curve") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "__ampstart") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRI;
    if (p === "__ampend") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SINE;
    if (p === "__ampcurve") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRISAW;
    if (p === "__amp") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_CENTER_SQUARE;
  }
  // Clock Divider: Gate on Mono, Trigger (one sample per fire) on Right.
  if (t === "clockDivider") {
    if (p === "gate" || p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "trigger") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Hyperbolic Decay: face phase dot (__EnvPos: 0..1 attack, 1..2 decay, -1 idle) on Phase01.
  if ((t === "hyperbolicDecay" || t === "ellipsoidDecay") && p === "__envpos") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
  if (t === "pulseExplosion") {
    if (p === "__elapsed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01;
    if (p === "out") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "left") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Filter Morph Osc: Wave L on Left (Wave/Out/Mono alias here), Wave R on Right.
  if (t === "filterMorphOscillator") {
    if (p === "wave l" || p === "wave" || p === "out" || p === "mono" || p === "left") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    }
    if (p === "wave r" || p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // crossover2..6: sequential band L/R (band0=0/1, band1=2/3, …).
  if (
    t === "crossover2" || t === "crossover3" || t === "crossover4"
    || t === "crossover5" || t === "crossover6"
  ) {
    if (p === "lfl") return 0;
    if (p === "lfr") return 1;
    if (t === "crossover2") {
      if (p === "hfl") return 2;
      if (p === "hfr") return 3;
    } else if (t === "crossover3") {
      if (p === "ml" || p === "l1") return 2;
      if (p === "mr" || p === "r1") return 3;
      if (p === "hfl") return 4;
      if (p === "hfr") return 5;
    } else if (t === "crossover4") {
      if (p === "l1") return 2;
      if (p === "r1") return 3;
      if (p === "l2") return 4;
      if (p === "r2") return 5;
      if (p === "hfl") return 6;
      if (p === "hfr") return 7;
    } else if (t === "crossover5") {
      if (p === "l1") return 2;
      if (p === "r1") return 3;
      if (p === "l2") return 4;
      if (p === "r2") return 5;
      if (p === "l3") return 6;
      if (p === "r3") return 7;
      if (p === "hfl") return 8;
      if (p === "hfr") return 9;
    } else {
      if (p === "l1") return 2;
      if (p === "r1") return 3;
      if (p === "l2") return 4;
      if (p === "r2") return 5;
      if (p === "l3") return 6;
      if (p === "r3") return 7;
      if (p === "l4") return 8;
      if (p === "r4") return 9;
      if (p === "hfl") return 10;
      if (p === "hfr") return 11;
    }
  }
  // Mono / Out / In / Wave / Wave Out / Noise / Frequency (MIDI out) / empty → mono bus
  return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
};

/** Destination ports: audio buses + Live SIGNAL IN (ƒ / 0.1V / Inc / Reset). */
NodeLiveAudioProcessor.prototype.mapNativeGraphDstPortId = function mapNativeGraphDstPortId(
  port,
  type,
  nodeId,
) {
  const raw = String(port || "").trim();
  const p = raw.toLowerCase();
  const tDst = String(type || "").trim();
  if (tDst === "fretQuantizer" && (p === "pitch" || p === "♯/♭" || p === "0.1v/oct")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV;
  }
  if (tDst === "pitchMutator") {
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    if (p === "pitch") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_F; // Pitch In: MIDI-note units, added to the Playhead knob
    if (p === "velocity") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  if (tDst === "spectralFreeze") {
    if (p === "freeze") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE_CV;
    if (p === "recapture") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET;
  }
  if (tDst === "vocoder" || tDst === "spectralCrossSynthesis") {
    if (p === "voice l" || p === "mod l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "voice r" || p === "mod r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "synth l" || p === "car l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_L;
    if (p === "synth r" || p === "car r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_R;
  }
  if (tDst === "dividerSequencer") {
    if (p === "restart") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET;
    if (p === "adv") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    if (p === "f" || p === "\u0192") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_F;
  }
  if (tDst === "sturmianGrid" || tDst === "euclideanSequencer") {
    if (p === "restart") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET;
    if (p === "adv") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    if (p === "f" || p === "\u0192" || p === "frequency") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_F;
  }
  if (tDst === "script") return this.mapNativeGraphSrcPortId(port, type, nodeId);
  // Sidechain: Wet L/R on Left/Right, Dry L/R on the reverb Dry slots, Envelope
  // on Square, Sidechain key on the Morph live bus (as Pump Limiter).
  if (tDst === "sidechain") {
    if (p === "wet l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "wet r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "dry l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_L;
    if (p === "dry r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_DRY_R;
    if (p === "envelope" || p === "env") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_SQUARE;
    if (p === "sidechain" || p === "sc" || p === "key") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  // Resonant Follower In (old Resonant Envelope Follow jack): Morph live bus.
  if (tDst === "resonantFollower" && (p === "in" || p === "follow")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  // Resonant Compressor: In L on Mono, In R on Right (wired = stereo), Sidechain on Morph.
  if (tDst === "resonantCompressor") {
    if (p === "in l" || p === "in" || p === "l" || p === "left" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "in r" || p === "r" || p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "sidechain" || p === "sc" || p === "key") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  // RMS Meter: L (jack id In) on Mono, R on Right (R wired = stereo).
  if (tDst === "rmsMeter") {
    if (p === "in" || p === "l" || p === "left" || p === "mono") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "r" || p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // Electro Hat: Open hit jack on the Mono live bus (Trigger = Closed on the Trigger bus).
  if (tDst === "electroHat" && p === "open") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  // Pitch Manager 0-1 jack: increment bus (graph 317).
  if (tDst === "pitchManager" && (p === "unit" || p === "0-1" || p === "0–1")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_INCREMENT;
  }
  // ƒ jack only. Frequency is a parameter (slider + MOD add), never kPortF.
  if (p === "f" || p === "ƒ") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_F;
  }
  if (p === "0.1v/oct" || p === "0.1v" || p === "v/oct" || p === "pitch") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV;
  }
  if (p === "reset" || (p === "clear" && type === "chordMemory")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET;
  }
  if (tDst === "fbmField" && p === "in") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RESET;
  }
  if (p === "graph") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_GRAPH;
  }
  // Music Player: Speed CV → pitch bus; Phase scrub CV → increment bus.
  if (String(type || "").trim() === "audioPlayer") {
    if (p === "speed") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV;
    if (p === "phase") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_INCREMENT;
  }
  // Phase offset CV (cycles) — only modules whose process reads kPortPhaseCv.
  // Additive / Yellow / GPU / DSF / BLIT unchanged (cyan set_param_mod).
  if (p === "phase" || p === "phaseoffset" || p === "phase offset") {
    const t = String(type || "").trim();
    if (
      t === "polyBlep"
    ) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE_CV;
    }
  }
  if (p === "kt" && type === "pluckEnvelope") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  // Gate-primary envelopes + Sample Player: Trigger/Trig/Gate → Mono bus.
  // Do not route them to the sampleHold Trigger bus (silent on Mono-only mix).
  {
    const tGateEnv = String(type || "").trim();
    if ((p === "trigger" || p === "trig" || p === "gate")
      && (
        tGateEnv === "expAdsr"
        || tGateEnv === "linearEnvelope"
        || tGateEnv === "wavetableAdsr"
        || tGateEnv === "linearAttackRelease"
        || tGateEnv === "curveAttackRelease"
        || tGateEnv === "attackDecay"
        || tGateEnv === "pingEnvelope"
        || tGateEnv === "resonantEnvelope"
        || tGateEnv === "powerDecay"
        || tGateEnv === "exponentialSkew"
        || tGateEnv === "hyperbolicDecay"
        || tGateEnv === "robinLeakyEnvelope"
        || tGateEnv === "exponentialMix"
        || tGateEnv === "ellipsoidDecay"
        || tGateEnv === "pluckEnvelope"
        || tGateEnv === "samplePlayer"
        || tGateEnv === "vibratoGenerator"
      )) {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
  }
  // Vactrol Retrigger: latches knobs (Recalc On Trig) on the Trigger bus.
  if (p === "retrigger" && tDst === "vactrol") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
  }
  if (p === "trigger" || p === "trig" || (p === "latch" && type === "chordMemory")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
  }
  if (p === "morph") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  // Pump Limiter sidechain key — audio detect on Morph bus slot.
  if ((p === "sidechain" || p === "sc" || p === "key") && (type === "limiter" || type === "noiseGate")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
  }
  if (p === "clock" || (p === "trig" && type === "arp")) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
  }
  if (p === "advance" && type === "blitTrigger") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
  }
  if (p === "advance" && type === "chordMemory") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_INCREMENT;
  }
  if (
    p === "scale"
    && (
      type === "pitchQuantizer" || type === "fretQuantizer" || type === "turingMachine"
      || type === "degreeTuring" || type === "degreePhrase"
    )
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (p === "arp keys" && type === "arp") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if ((p === "keys" || p === "arp keys" || p === "scale") && type === "gravityWalker") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (p === "leap" && type === "gravityWalker") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV;
  }
  if (
    p === "root"
    && (
      type === "turingMachine" || type === "degreeTuring"
      || type === "degreePhrase"
    )
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PITCH_CV;
  }
  if (p === "select" && type === "chordPad") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (String(type || "").trim() === "xyPad") {
    if (p === "x" || p === "x in") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "y" || p === "y in") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  // Amp Curve gold CV inlet.
  if (p === "env" && String(type || "").trim() === "ampCurve") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  // t / t2…t11 demux: In→Mono, Analog→Morph, Digital→Trigger.
  {
    const tt = String(type || "").trim();
    if (tt === "t" || /^t([2-9]|1[01])$/.test(tt)) {
      if (p === "in") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
      if (p === "analog" || p === "a") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
      if (p === "digital" || p === "d") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    }
    // 2t…11t mux: numbered Ins → channels 0…(N-1), A→Morph, D→Trigger.
    if (/^([2-9]|1[01])t$/.test(tt)) {
      if (/^\d+$/.test(p)) {
        const n = Number(p);
        if (n >= 0 && n <= 10) return n;
      }
      if (p === "analog" || p === "a") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MORPH;
      if (p === "digital" || p === "d") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    }
  }
  // Envelope audio-rate control jacks (fold via Mono+L+R mix).
  if (p === "gate" || p === "light" || p === "release") {
    // Phone Tone: Gate is separate from Analog (Mono) / Digital (Left).
    if (String(type || "").trim() === "phoneTone") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
    }
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  const t = String(type || "").trim();
  if (t === "phoneTone") {
    if (p === "analog") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "digital") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "gate") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_TRIGGER;
  }
  if (t === "pll") {
    if (p === "signal in" || p === "signal") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
    if (p === "vco cv in" || p === "vco cv" || p === "cv") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    }
  }
  if (t === "helmholtzPitch" || t === "edgeDetector") {
    if (p === "in" || p === "mono" || p === "m" || p === "audio") {
      return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    }
  }
  // surgeOscillator Sync audio in (reuses Mono bus as destination-only).
  if (p === "sync" && t === "surgeOscillator") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  // MixStereo R4 is destination-only (aux bus, not a Node.buf tap).
  if (
    p === "r4"
    && (t === "mixStereo4" || t === "mixStereo2" || t === "mixStereo" || t === "crossfade2" || t === "crossfade3" || t === "crossfade4")
  ) {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MIX_STEREO_R4;
  }
  // vectorscope: X/Y aliases land on L/R inputs (not the X/Y output buses).
  if (t === "vectorscopeTransform") {
    if (p === "x" || p === "l") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "y" || p === "r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // rotate3dTo2d: X/Y/Z inputs on Mono/Left/Right.
  if (t === "rotate3dTo2d") {
    if (p === "x") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "y") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "z") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  // RingMod: Carrier/Mod bipolar audio (or CV) -> Mono/Left buses.
  if (t === "ringMod") {
    if (p === "carrier" || p === "x" || p === "a") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "mod" || p === "modulator" || p === "y" || p === "b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  if (t === "chorus" || t === "ensemble") {
    if (p === "left") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "right") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
    if (p === "out" || p === "output" || p === "mono" || p === "m") return undefined;
  }
  if (p === "out" || p === "output" || p === "mono" || p === "m") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
  }
  if (p === "curve" || p === "env" || p === "envelope") {
    return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
  }
  // Scan Grid: R/G/B inlets (not generic Out aliases).
  if (t === "rasterRgb") {
    if (p === "r") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (p === "g") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_LEFT;
    if (p === "b") return NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_RIGHT;
  }
  return this.mapNativeGraphSrcPortId(port, type, nodeId);
};

/** @deprecated Prefer mapNativeGraphSrcPortId / mapNativeGraphDstPortId. */
NodeLiveAudioProcessor.prototype.mapNativeGraphPortId = function mapNativeGraphPortId(port) {
  return this.mapNativeGraphDstPortId(port);
};

NodeLiveAudioProcessor.prototype.pushNativeGraphParam = function pushNativeGraphParam(
  native,
  hash,
  paramId,
  value,
) {
  if (!native?.soemdsp_graph_set_param || !this.nativeGraphHandle) return;
  const v = Number(value);
  if (!Number.isFinite(v)) return;
  try {
    native.soemdsp_graph_set_param(this.nativeGraphHandle, hash, paramId, v);
  } catch (_e) { /* ignore */ }
};

// A Mutator keyboard key is one event: write and snap its Playhead before applying gate-on,
// so the first open-gate sample cannot contain the previous note.
NodeLiveAudioProcessor.prototype.setMutatorKeyboardKey = function setMutatorKeyboardKey(nodeId, note, gate) {
  const id = String(nodeId || "");
  const value = Number(note);
  if (!id || !Number.isFinite(value)) return;
  const key = Math.max(0, Math.min(127, value));
  const native = this.nativeGraph;
  if (this.efficientProduct && this.nativeGraphCompiled && this.nativeGraphHandle && native) {
    const hash = this.fnv1aHash32(id);
    const paramId = this.lookupNativeParamId("pitchMutator", "playhead");
    if (Number.isFinite(paramId)) {
      this.pushNativeGraphParam(native, hash, paramId, key);
      this.snapNativeGraphParam(native, hash, paramId);
    }
  }
  if (gate === true || gate === false || gate === 1 || gate === 0) {
    this.setMutatorKeyboardGate(id, gate ? 1 : 0);
  }
};

/** MOD accumulators only — applied in native after Control.out. */
NodeLiveAudioProcessor.prototype.pushNativeGraphParamMod = function pushNativeGraphParamMod(
  native,
  hash,
  paramId,
  unitAdd,
  domainAdd,
) {
  if (!native?.soemdsp_graph_set_param_mod || !this.nativeGraphHandle) return;
  const u = Number(unitAdd);
  const d = Number(domainAdd);
  try {
    native.soemdsp_graph_set_param_mod(
      this.nativeGraphHandle,
      hash,
      paramId,
      Number.isFinite(u) ? u : 0,
      Number.isFinite(d) ? d : 0,
    );
  } catch (_e) { /* ignore */ }
};

/** Domain min/max + wrap / real-values flags for control_effective unit-band map. */
NodeLiveAudioProcessor.prototype.pushNativeGraphParamDomain = function pushNativeGraphParamDomain(
  native,
  hash,
  paramId,
  min,
  max,
  flags,
) {
  if (!native?.soemdsp_graph_set_param_domain || !this.nativeGraphHandle) return;
  const lo = Number(min);
  const hi = Number(max);
  try {
    native.soemdsp_graph_set_param_domain(
      this.nativeGraphHandle,
      hash,
      paramId,
      Number.isFinite(lo) ? lo : 0,
      Number.isFinite(hi) ? hi : 0,
      // bit0 wrap, bit1/bit3 unused, bit2 VCA, bit4 domainValued,
      // bit5 replaceOnly. Must keep & 63 (not 15/31) or domain/replace flags drop.
      (flags | 0) & 63,
    );
  } catch (_e) { /* ignore */ }
};

/**
 * Jump every native Control out → target (clears chase list).
 * Call after compile + initial param sync so the first audible sample is
 * on-patch. Do NOT call on pause→play — frozen mid-ramps must resume.
 */
NodeLiveAudioProcessor.prototype.snapNativeGraphParam = function snapNativeGraphParam(native, hash, paramId) {
  if (!native?.soemdsp_graph_snap_param || !this.nativeGraphHandle) return;
  try {
    native.soemdsp_graph_snap_param(this.nativeGraphHandle, hash, paramId);
  } catch (_e) { /* ignore */ }
};

NodeLiveAudioProcessor.prototype.snapNativeGraphControls = function snapNativeGraphControls() {
  if (!this.efficientProduct || !this.nativeGraphHandle) return false;
  const native = this.nativeGraph;
  if (typeof native?.soemdsp_graph_snap_controls !== "function") return false;
  try {
    return (native.soemdsp_graph_snap_controls(this.nativeGraphHandle) | 0) === 0;
  } catch (_e) {
    return false;
  }
};

/** Alt-click: settle JS controller smoothers (Knob Bias). Native snap is in pushChanged. */
NodeLiveAudioProcessor.prototype.applyPendingParamSnaps = function applyPendingParamSnaps() {
  if (!this.nodes) return;
  for (const [, node] of this.nodes) {
    if (!Array.isArray(node?._pendingSnapParams) || !node._pendingSnapParams.length) continue;
    const keys = node._pendingSnapParams.slice();
    if (typeof this.snapPendingControllerParams === "function") {
      this.snapPendingControllerParams(node);
    }
    node._pendingSnapParams = keys;
  }
};

NodeLiveAudioProcessor.prototype.clearPendingParamSnaps = function clearPendingParamSnaps() {
  if (!this.nodes) return;
  for (const [, node] of this.nodes) {
    node._pendingSnapParams = null;
  }
};

NodeLiveAudioProcessor.prototype.pushNativeGraphSmoothTime = function pushNativeGraphSmoothTime(
  native,
  hash,
  paramId,
  timeSamples,
) {
  if (!native?.soemdsp_graph_set_smooth_time || !this.nativeGraphHandle) return;
  const t = Number(timeSamples);
  if (!Number.isFinite(t) || t < 0) return;
  try {
    native.soemdsp_graph_set_smooth_time(this.nativeGraphHandle, hash, paramId, t);
  } catch (_e) { /* ignore */ }
};

NodeLiveAudioProcessor.prototype.pushNativeGraphSmoothMode = function pushNativeGraphSmoothMode(
  native,
  hash,
  paramId,
  mode,
) {
  if (!native?.soemdsp_graph_set_smooth_mode || !this.nativeGraphHandle) return;
  const m = Number(mode);
  if (!Number.isFinite(m)) return;
  try {
    native.soemdsp_graph_set_smooth_mode(this.nativeGraphHandle, hash, paramId, m | 0);
  } catch (_e) { /* ignore */ }
};

NodeLiveAudioProcessor.prototype.pushNativeGraphSmoothType = function pushNativeGraphSmoothType(
  native,
  hash,
  paramId,
  type,
) {
  if (!native?.soemdsp_graph_set_smooth_type || !this.nativeGraphHandle) return;
  const t = Number(type);
  if (!Number.isFinite(t)) return;
  try {
    native.soemdsp_graph_set_smooth_type(this.nativeGraphHandle, hash, paramId, t | 0);
  } catch (_e) { /* ignore */ }
};

/** paramMeta.smoothingSeconds → samples (same rules as worklet smoother). */
NodeLiveAudioProcessor.prototype.nativeGraphSmoothTimeSamplesFromMeta = function nativeGraphSmoothTimeSamplesFromMeta(
  metadata = {},
) {
  const value = Number(metadata?.smoothingSeconds);
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rate = Math.max(1, nodeGraphFiniteNumber(this.engineSampleRate || sampleRate, 44100));
  if (value > 0 && value < 1) {
    return Math.max(1, Math.round(value * rate));
  }
  return Math.max(0, Math.round(value));
};

/** Map patch smoothingMode → native enum (0 internal, 1 global, 2 internalGlobal, 3 off). */
NodeLiveAudioProcessor.prototype.nativeGraphSmoothModeFromMeta = function nativeGraphSmoothModeFromMeta(
  metadata = {},
) {
  const meta = metadata && typeof metadata === "object" ? metadata : {};
  const raw = meta.smoothingMode;
  const hasExplicit = raw != null && String(raw).trim() !== "";
  // Unset mode: Internal if a per-param time is stored, else Global (header).
  // Never rewrite an explicit Global → Internal just because seconds>0 leftover
  // from defaults — that made Linear+Global silently use Internal time.
  let mode;
  if (hasExplicit) {
    mode = typeof nodeSmoothingModeNormalize === "function"
      ? nodeSmoothingModeNormalize(raw)
      : String(raw);
  } else {
    const seconds = Number(meta.smoothingSeconds);
    mode = (Number.isFinite(seconds) && seconds > 0) ? "internal" : "global";
  }
  if (mode === "global") return 1;
  if (mode === "internalGlobal") return 2;
  if (mode === "off") return 3;
  return 0; // internal
};

/** Map patch smoothingType → native (0 1P, 1 L, 2 2P, 3 none, 4 Π, 5 3P, 6 Bessel). */
NodeLiveAudioProcessor.prototype.nativeGraphSmoothTypeFromMeta = function nativeGraphSmoothTypeFromMeta(
  metadata = {},
) {
  const raw = metadata?.smoothingType;
  const type = typeof normalizeNodeGraphParameterSmootherFilterType === "function"
    ? normalizeNodeGraphParameterSmootherFilterType(raw)
    : (typeof this.smoothingTypeFromMetadata === "function"
      ? this.smoothingTypeFromMetadata(metadata)
      : String(raw || "onePole"));
  if (type === "linear") return 1;
  if (type === "twoPole") return 2;
  if (type === "none" || type === "off" || type === "instant") return 3;
  if (type === "papoulis") return 4;
  if (type === "threePole") return 5;
  if (type === "bessel") return 6;
  return 0; // onePole
};

NodeLiveAudioProcessor.prototype.nativeGraphExportsReady = function nativeGraphExportsReady() {
  const n = this.nativeGraph;
  return Boolean(
    this.nativeGraphReady
    && n?.soemdsp_graph_create
    && n?.soemdsp_graph_clear
    && n?.soemdsp_graph_add_node
    && n?.soemdsp_graph_connect
    && n?.soemdsp_graph_set_param
    && n?.soemdsp_graph_set_smooth_time
    && n?.soemdsp_graph_set_smooth_mode
    && n?.soemdsp_graph_set_smooth_type
    && n?.soemdsp_graph_set_global_smooth_time
    && n?.soemdsp_graph_set_bypassed
    && n?.soemdsp_graph_set_preview_voice_slot
    && n?.soemdsp_graph_set_voice_manager
    && n?.soemdsp_graph_set_node_voice_slot
    && n?.soemdsp_graph_set_sample_rate
    && n?.soemdsp_graph_compile
    && n?.soemdsp_graph_process_block
    && n?.soemdsp_graph_block_output_left_ptr
    && n?.soemdsp_graph_block_output_right_ptr
    && n?.soemdsp_graph_node_port_ptr
    && n?.soemdsp_graph_node_native_handle
    && n?.soemdsp_graph_max_block_frames
  );
};

/** Push engine sample rate into the native graph (no recompile / clear). */
NodeLiveAudioProcessor.prototype.applyNativeGraphSampleRate = function applyNativeGraphSampleRate() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_sample_rate || !handle) return;
  const rate = Math.max(
    1,
    nodeGraphFiniteNumber(
      this.engineSampleRate,
      nodeGraphFiniteNumber(this.hostSampleRate, nodeGraphFiniteNumber(sampleRate, 44100)),
    ),
  );
  native.soemdsp_graph_set_sample_rate(handle, rate);
};

NodeLiveAudioProcessor.prototype.ensureNativeRaptDecimators = function ensureNativeRaptDecimators() {
  const native = this.nativeGraph;
  if (!native?.soemdsp_rapt_elliptic_decimator_create) {
    throw new Error("APP_POLICY: oversampling requires native rapt_elliptic_decimator (no JS DSP)");
  }
  if (!this.nativeRaptDecimatorLeft) {
    this.nativeRaptDecimatorLeft = native.soemdsp_rapt_elliptic_decimator_create() | 0;
  }
  if (!this.nativeRaptDecimatorRight) {
    this.nativeRaptDecimatorRight = native.soemdsp_rapt_elliptic_decimator_create() | 0;
  }
  if (!this.nativeRaptDecimatorLeft || !this.nativeRaptDecimatorRight) {
    throw new Error("native rapt elliptic decimator create failed");
  }
};

NodeLiveAudioProcessor.prototype.resetNativeRaptDecimators = function resetNativeRaptDecimators() {
  const native = this.nativeGraph;
  if (!native?.soemdsp_rapt_elliptic_decimator_reset) return;
  if (this.nativeRaptDecimatorLeft) {
    native.soemdsp_rapt_elliptic_decimator_reset(this.nativeRaptDecimatorLeft);
  }
  if (this.nativeRaptDecimatorRight) {
    native.soemdsp_rapt_elliptic_decimator_reset(this.nativeRaptDecimatorRight);
  }
};

NodeLiveAudioProcessor.prototype.decimateNativeRaptEllipticChannel = function decimateNativeRaptEllipticChannel(
  handle,
  source,
  dest,
  factor,
) {
  const native = this.nativeGraph;
  const memory = native?.memory;
  if (!native?.soemdsp_rapt_elliptic_decimator_process || !memory?.buffer || !handle || !source || !dest) {
    throw new Error("APP_POLICY: oversampling requires native rapt_elliptic_decimator (no JS DSP)");
  }
  const srcCount = source.length | 0;
  const destCount = dest.length | 0;
  const maxSrc = native.soemdsp_rapt_elliptic_decimator_max_src() | 0;
  const maxDest = native.soemdsp_rapt_elliptic_decimator_max_dest() | 0;
  if (srcCount > maxSrc || destCount > maxDest) {
    throw new Error("native rapt elliptic decimator buffer too small");
  }
  const srcPtr = native.soemdsp_rapt_elliptic_decimator_src_ptr(handle) | 0;
  const destPtr = native.soemdsp_rapt_elliptic_decimator_dest_ptr(handle) | 0;
  if (!srcPtr || !destPtr) {
    throw new Error("native rapt elliptic decimator ptr missing");
  }
  const heap = new Float32Array(memory.buffer);
  heap.set(source.subarray(0, srcCount), srcPtr >>> 2);
  native.soemdsp_rapt_elliptic_decimator_process(handle, srcCount, destCount, factor | 0);
  dest.set(new Float32Array(memory.buffer, destPtr, destCount));
};

/** Push 0.1V/Oct reference MIDI note (default A4 / 69) into the native graph. */
NodeLiveAudioProcessor.prototype.applyNativeGraphPitchReference = function applyNativeGraphPitchReference() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_pitch_reference || !handle) return;
  const midi = Number(this.pitchReferenceMidiNote);
  native.soemdsp_graph_set_pitch_reference(
    handle,
    Number.isFinite(midi) ? midi : 69,
  );
};

NodeLiveAudioProcessor.prototype.pushNativeGraphMidiCcMessage = function pushNativeGraphMidiCcMessage(message) {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!handle || !native) return;
  if (Number.isFinite(message.highResValue)) {
    native.soemdsp_graph_push_midi_hr?.(handle, message.status, message.data1, message.highResValue);
  } else {
    native.soemdsp_graph_push_midi?.(handle, message.status, message.data1, message.data2);
  }
};

/** Push the patch's delay compensation setting (STFT plan Phase 2; default On) into the native graph. */
NodeLiveAudioProcessor.prototype.applyNativeGraphDelayCompensation = function applyNativeGraphDelayCompensation() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_delay_compensation || !handle) return;
  native.soemdsp_graph_set_delay_compensation(handle, this.delayCompensation === false ? 0 : 1);
};

/** Push the patch's trigger law (Command Center Trigger switch; default Unipolar) into the native graph: 1 Unipolar, 2 Rising only, 3 Bipolar, 4 Absolute. */
NodeLiveAudioProcessor.prototype.applyNativeGraphTriggerLaw = function applyNativeGraphTriggerLaw() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_trigger_law || !handle) return;
  native.soemdsp_graph_set_trigger_law(handle, this.triggerLaw === "risingOnly" ? 2 : (this.triggerLaw === "bipolar" ? 3 : (this.triggerLaw === "absolute" ? 4 : (this.triggerLaw === "half" ? 5 : 1))));
};

/** Push project Speed Limit (Hz) into the native graph (Robin voice ceiling, etc.). */
NodeLiveAudioProcessor.prototype.applyNativeGraphSpeedLimit = function applyNativeGraphSpeedLimit() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_speed_limit || !handle) return;
  const hz = typeof this.speedLimitHz === "function"
    ? this.speedLimitHz()
    : Number(this.speedLimit);
  native.soemdsp_graph_set_speed_limit(
    handle,
    Number.isFinite(hz) && hz > 0 ? hz : 22050,
  );
};

/** Push project/host tempo into Circuit::hostTempoBpm (Host BPM module reads this). */
NodeLiveAudioProcessor.prototype.applyNativeGraphHostTransport = function applyNativeGraphHostTransport() {
  const native = this.nativeGraph;
  const handle = this.nativeGraphHandle;
  if (!native?.soemdsp_graph_set_host_transport || !handle) return;
  const bpm = Number(this.timing?.tempoBpm);
  // lockPosition=0: do not overwrite masterSamples from JS timing alone.
  native.soemdsp_graph_set_host_transport(
    handle,
    Number.isFinite(bpm) && bpm > 1 ? bpm : 0,
    0,
    0,
  );
};

/**
 * Observer / monitor outs are dry thru (Vector RGB X→X, Spectrogram Thru→In).
 * Efficient Live does not instantiate observers as DSP nodes, so cables from
 * their outs must resolve to the real upstream source at compile + scope tap.
 */
NodeLiveAudioProcessor.prototype.nativeGraphObserverThruInPort = function nativeGraphObserverThruInPort(
  type,
  outPort,
) {
  const t = String(type || "").trim();
  const o = String(outPort || "").trim();
  if (!t || !o) return null;
  // Unimplemented TV / video taps — no audio thru.
  if (o === "rgba" || o === "📺") return null;
  // Analyzer Thru jack (spectrogram, customDisplay, …).
  if (o === "Thru" || o === "←") {
    if (t === "videoFeedback") return "A";
    if (t === "waterfall") return "In";
    return "In";
  }
  if (typeof nodeGraphModuleIsEfficientProductObserverType === "function"
    && nodeGraphModuleIsEfficientProductObserverType(t)) {
    // Same-name thru: Vector RGB X/Y/R/G/B, Gradient Vectorscope X/Y, …
    return o;
  }
  // Non-observer pass maps (when present on the plan node).
  return null;
};

NodeLiveAudioProcessor.prototype.nativeGraphThruInPortForNode = function nativeGraphThruInPortForNode(
  node,
  outPort,
) {
  const o = String(outPort || "").trim();
  if (!node || !o) return null;
  const type = String(node.type || "").trim();
  // Metamodule boundary portals are always unity thrus on Efficient Live.
  // bypassSpec is only stamped when a node is bypassed, so without this the
  // native graph treats Meta In/Out as host/CV sources and invents Bias 0
  // feeders (kills Hypersaw f / breaks Meta Out → Output audio).
  // Do NOT register these as portalOutlet (130) — that would speaker-mix.
  // (Worklet blob has no module definitions, so BypassPortMap alone is empty.)
  if ((type === "metamoduleIn" || type === "metamoduleOut")
    && (o === "Out" || o === "Mono")) {
    return "In";
  }
  let map = node.bypassSpec?.map;
  if (!Array.isArray(map) && typeof nodeGraphModuleBypassPortMap === "function" && type) {
    // Non-bypassed pass-mode chrome still needs Out→In walks when defs exist.
    map = nodeGraphModuleBypassPortMap(type);
  }
  if (Array.isArray(map)) {
    for (let i = 0; i < map.length; i += 1) {
      const row = map[i];
      if (String(row?.out || "") === o && row?.in) {
        return String(row.in);
      }
    }
  }
  return this.nativeGraphObserverThruInPort(type, o);
};

/** Index plan cables by destination node+port for thru walks. */
NodeLiveAudioProcessor.prototype.ensurePlanConnectionsByDst = function ensurePlanConnectionsByDst() {
  if (this._planConnectionsByDst && this._planConnectionsByDstSerial === this._planConnections) {
    return this._planConnectionsByDst;
  }
  const index = new Map();
  const connections = Array.isArray(this._planConnections) ? this._planConnections : [];
  for (let i = 0; i < connections.length; i += 1) {
    const c = connections[i];
    const dst = String(c?.destinationNode || "");
    const dstPort = String(c?.destinationPort || "");
    if (!dst) continue;
    const key = `${dst}\0${dstPort}`;
    let list = index.get(key);
    if (!list) {
      list = [];
      index.set(key, list);
    }
    list.push(c);
  }
  this._planConnectionsByDst = index;
  this._planConnectionsByDstSerial = this._planConnections;
  return index;
};

/**
 * Walk observer thru nodes until native / host sources.
 * @returns {Array<{ sourceNode: string, sourcePort: string }>}
 */
NodeLiveAudioProcessor.prototype.resolveNativeGraphThruSources = function resolveNativeGraphThruSources(
  sourceNode,
  sourcePort,
  nativeIdSet = null,
  depth = 0,
) {
  const src = String(sourceNode || "");
  const port = String(sourcePort || "");
  if (!src) return [];
  if (depth > 8) return [];
  // Parameter out = THRU of that param's MOD input; nothing wired = no source.
  if (this.parameterOutputExists(this.nodes.get(src), port)) {
    const mods = this.parameterThruModulations(src, port);
    const thru = [];
    const seenThru = new Set();
    for (let i = 0; i < mods.length; i += 1) {
      const m = mods[i];
      if (!m) continue;
      const resolved = this.resolveNativeGraphThruSources(m.sourceNode, m.sourcePort, nativeIdSet, depth + 1);
      for (let r = 0; r < resolved.length; r += 1) {
        const item = resolved[r];
        const key = `${item.sourceNode}\0${item.sourcePort}`;
        if (seenThru.has(key)) continue;
        seenThru.add(key);
        thru.push(item);
      }
    }
    return thru;
  }
  if (nativeIdSet && nativeIdSet.has(src)) {
    return [{ sourceNode: src, sourcePort: port }];
  }
  const node = this.nodes.get(src);
  const type = String(node?.type || "");
  const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
  if (Object.prototype.hasOwnProperty.call(audioTypes, type)) {
    return [{ sourceNode: src, sourcePort: port }];
  }
  const inPort = this.nativeGraphThruInPortForNode(node, port);
  if (!inPort) {
    // Not a thru out (e.g. rgba) — leave as host/CV-style source.
    return [{ sourceNode: src, sourcePort: port }];
  }
  const index = this.ensurePlanConnectionsByDst();
  const ups = index.get(`${src}\0${inPort}`) || [];
  if (!ups.length) {
    return [];
  }
  const out = [];
  const seen = new Set();
  for (let i = 0; i < ups.length; i += 1) {
    const up = ups[i];
    const resolved = this.resolveNativeGraphThruSources(
      up?.sourceNode,
      up?.sourcePort,
      nativeIdSet,
      depth + 1,
    );
    for (let r = 0; r < resolved.length; r += 1) {
      const item = resolved[r];
      const key = `${item.sourceNode}\0${item.sourcePort}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
};

/** Topology fingerprint — bypass-only changes must NOT rebuild natives. */
NodeLiveAudioProcessor.prototype.nativeGraphMetaPlaymode = function nativeGraphMetaPlaymode(node) {
  return typeof nodeGraphMetamodulePlaymode === "function"
    ? nodeGraphMetamodulePlaymode(node)
    : Math.round(Number(node?.metamodule?.playmode) || 4);
};

NodeLiveAudioProcessor.prototype.nativeGraphMetaKey = function nativeGraphMetaKey() {
  const metaParts = [];
  for (const [id, node] of this.nodes) {
    if (String(node?.type || "") !== "metamodule") continue;
    const pm = this.nativeGraphMetaPlaymode(node);
    const vc = typeof nodeGraphMetamoduleVoiceCount === "function"
      ? nodeGraphMetamoduleVoiceCount(node)
      : Math.max(1, Math.min(32, Math.round(Number(node?.metamodule?.voices) || 10)));
    metaParts.push(`${id}\0${pm}\0${vc}`);
  }
  metaParts.sort();
  return metaParts.join("|");
};

NodeLiveAudioProcessor.prototype.nativeGraphWireParts = function nativeGraphWireParts() {
  const connParts = [];
  const connections = Array.isArray(this._planConnections) ? this._planConnections : [];
  for (const c of connections) {
    const src = String(c?.sourceNode || "");
    const dst = String(c?.destinationNode || "");
    if (!src || !dst) continue;
    connParts.push(
      `${src}\0${String(c?.sourcePort || "")}\0${dst}\0${String(c?.destinationPort || "")}`,
    );
  }
  connParts.sort();
  const modParts = [];
  if (this.modulationConnections && typeof this.modulationConnections.forEach === "function") {
    this.modulationConnections.forEach((mods, key) => {
      if (!Array.isArray(mods)) return;
      for (let i = 0; i < mods.length; i += 1) {
        const m = mods[i];
        if (!m) continue;
        modParts.push(
          `${String(key || "")}\0${String(m.sourceNode || "")}\0${String(m.sourcePort || "")}`,
        );
      }
    });
  }
  modParts.sort();
  return { conns: connParts, mods: modParts };
};

NodeLiveAudioProcessor.prototype.nativeGraphWireKey = function nativeGraphWireKey() {
  const parts = this.nativeGraphWireParts();
  return `${parts.conns.join("|")}#${parts.mods.join("|")}`;
};

// Reachable native nodes only. Missing lists (older tests / hosts) keep all nodes.
NodeLiveAudioProcessor.prototype.storeNativeGraphReachableFromPlan = function storeNativeGraphReachableFromPlan(plan) {
  const reachable = Array.isArray(plan?.reachableNodes)
    ? plan.reachableNodes.map((id) => String(id || "")).filter(Boolean)
    : null;
  const inactive = Array.isArray(plan?.inactiveNodes)
    ? plan.inactiveNodes.map((id) => String(id || "")).filter(Boolean)
    : null;
  // An empty list is "no list": a plan with nothing reachable also has no nodes, and a
  // stale empty list must never strip every node (that silenced the engine on bypass).
  if (reachable && reachable.length) {
    this._nativeGraphReachableIds = new Set(reachable);
    return;
  }
  if (inactive) {
    const skip = new Set(inactive);
    this._nativeGraphReachableIds = new Set();
    for (const id of this.nodes.keys()) {
      if (!skip.has(String(id))) this._nativeGraphReachableIds.add(String(id));
    }
    return;
  }
  this._nativeGraphReachableIds = null;
};

NodeLiveAudioProcessor.prototype.nativeGraphNodeIsReachable = function nativeGraphNodeIsReachable(id) {
  if (!(this._nativeGraphReachableIds instanceof Set)) return true;
  return this._nativeGraphReachableIds.has(String(id || ""));
};

NodeLiveAudioProcessor.prototype.nativeGraphKeyParts = function nativeGraphKeyParts() {
  const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
  const nodes = [];
  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (!Object.prototype.hasOwnProperty.call(audioTypes, type)) continue;
    if (!this.nativeGraphNodeIsReachable(id)) continue;
    nodes.push(`${id}\0${type}`);
  }
  nodes.sort();
  const wire = this.nativeGraphWireParts();
  return {
    nodes,
    conns: wire.conns,
    mods: wire.mods,
    tail: `${this.nativeGraphMetaKey()}#${this.nativeGraphPortalKey()}#view:${String(this._metaViewId || "")}`,
  };
};

NodeLiveAudioProcessor.prototype.nativeGraphTopologyKey = function nativeGraphTopologyKey() {
  const parts = this.nativeGraphKeyParts();
  return `${parts.nodes.join("|")}#${parts.conns.join("|")}#${parts.mods.join("|")}#${parts.tail}`;
};

NodeLiveAudioProcessor.prototype.nativeGraphPortalKey = function nativeGraphPortalKey() {
  const parts = [];
  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (type !== "namedPortalIn" && type !== "namedPortalOut") continue;
    parts.push(
      `${id}\0${type}\0${String(node?.alias || "").trim().toLowerCase()}\0${String(node?.ownerMetamoduleId || "")}`,
    );
  }
  parts.sort();
  return parts.join("|");
};

NodeLiveAudioProcessor.prototype.syncNativeGraphBypass = function syncNativeGraphBypass() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_set_bypassed) return;
  const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (!Object.prototype.hasOwnProperty.call(audioTypes, type)) continue;
    if (!this.nativeGraphNodeIsReachable(id)) continue;
    const hash = this.fnv1aHash32(id);
    try {
      native.soemdsp_graph_set_bypassed(
        this.nativeGraphHandle,
        hash,
        node?.bypassed ? 1 : 0,
      );
    } catch (_e) { /* ignore */ }
  }
};

/**
 * Recompile only when nodes/wires change; bypass is a light flag sync.
 * Prefer surgical add/remove so deleting an unrelated module does not wipe
 * Ping Envelope / filter / delay state (soemdsp_graph_clear was a full reset).
 */
NodeLiveAudioProcessor.prototype.syncNativeGraphFromPlan = function syncNativeGraphFromPlan() {
  if (!this.efficientProduct) return false;
  // Timing (project/host BPM) can change without topology — keep Circuit::hostTempoBpm fresh.
  if (typeof this.applyNativeGraphHostTransport === "function") {
    this.applyNativeGraphHostTransport();
  }
  const key = this.nativeGraphTopologyKey();
  if (this.nativeGraphCompiled && key === this._nativeGraphTopologyKey) {
    // Observer-only wires can change without changing the executable circuit.
    const ids = this._nativeGraphNodeIds || new Set();
    this.pushNativeGraphScopeTaps(this.nativeGraph, this._planConnections, ids,
      new Map([...ids].map(id => [id, this.nodes.get(id)?.type])),
      new Map([...ids].map(id => [id, this.fnv1aHash32(id)])));
    this.syncNativeGraphBypass();
    if (typeof this.syncNativeGraphParams === "function") {
      this.syncNativeGraphParams();
    }
    return true;
  }
  // Only wires (and the nodes that come or go with them) changed: edit in place.
  if (this.nativeGraphCompiled && this.syncNativeGraphWireChangeInPlace(key)) return true;
  // Cold start or missing surgical APIs → full compile.
  // Voice-lane clones (__v1…) are only rebuilt when playmode/voice count
  // changes, or a new node is placed inside a Voices-mode Metamodule.
  // An unrelated unconnected spawn must not soemdsp_graph_clear.
  const metaKey = this.nativeGraphMetaKey();
  let needsMetaVoiceLanes = metaKey !== (this._nativeGraphMetaKey ?? metaKey);
  if (!needsMetaVoiceLanes && this._nativeGraphNodeIds instanceof Set) {
    for (const [id, node] of this.nodes) {
      if (this._nativeGraphNodeIds.has(id)) continue;
      const addedType = String(node?.type || "");
      if (!Object.prototype.hasOwnProperty.call(NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS, addedType)) {
        continue;
      }
      const owner = String(node?.ownerMetamoduleId || "");
      if (!owner) continue;
      const meta = this.nodes.get(owner);
      if (String(meta?.type || "") !== "metamodule") continue;
      if (this.nativeGraphMetaPlaymode(meta) === 4) {
        needsMetaVoiceLanes = true;
        break;
      }
    }
  }
  const native = this.nativeGraph;
  const canSurgical = Boolean(
    this.nativeGraphHandle
    && this.nativeGraphCompiled
    && !needsMetaVoiceLanes
    && typeof native?.soemdsp_graph_remove_node === "function"
    && typeof native?.soemdsp_graph_clear_connections === "function"
    && typeof native?.soemdsp_graph_compile === "function"
  );
  const ok = canSurgical
    ? this.syncNativeGraphFromPlanSurgical()
    : this.compileNativeGraphFromPlan();
  if (ok) {
    this._nativeGraphTopologyKey = key;
    this._nativeGraphMetaKey = this.nativeGraphMetaKey();
    this._nativeGraphWireKey = this.nativeGraphWireKey();
    this.rememberNativeGraphKeyParts();
    this.syncNativeGraphBypass();
  } else {
    this._nativeGraphTopologyKey = "";
  }
  return ok;
};

// Types whose audio-rate modulation is not a live ParamModEdge (block-rate only).
const NATIVE_GRAPH_ZOH_ONLY_MOD_TYPES = Object.freeze(new Set([
  "additiveGenerator",
  "additiveNoisyAmp",
  "additivePan",
  "additivePhaseEntry",
  "additiveQuantizeFreq",
  "additiveQuantizePhase",
  "additiveLinearFilter",
  "additiveAnalogFilter",
  "additiveLadderFilter",
]));

/**
 * Visit every audio->param MOD that becomes a native ParamModEdge. One place
 * decides which modulations are live edges and how their source resolves, so
 * adding them (rewire) and removing them (incremental disconnect) cannot
 * disagree. `mods` is a Map of "dstId.param" -> [{ sourceNode, sourcePort }].
 * edge.hostCv: the source is a host CV feeder node, not a graph node.
 */
NodeLiveAudioProcessor.prototype.forEachNativeParamModEdge =
  function forEachNativeParamModEdge(mods, idSet, typeById, hashById, visit) {
    const discrete = NodeLiveAudioProcessor.NATIVE_GRAPH_DISCRETE_PARAMS || {};
    mods.forEach((list, modKey) => {
      const keyStr = String(modKey || "");
      const dot = keyStr.lastIndexOf(".");
      if (dot < 0) return;
      const dstId = keyStr.slice(0, dot);
      const paramKey = keyStr.slice(dot + 1);
      if (!idSet.has(dstId)) return;
      const dstType = String(typeById.get(dstId) || "");
      const continuousPitchManagerOverride = dstType === "pitchManager"
        && (paramKey === "octave" || paramKey === "semitones");
      const continuousFreqManagerOverride = dstType === "fm"
        && (paramKey === "octave" || paramKey === "semitones");
      if (discrete[paramKey] && !continuousPitchManagerOverride && !continuousFreqManagerOverride) return;
      if (NATIVE_GRAPH_ZOH_ONLY_MOD_TYPES.has(dstType)) return;
      const paramId = this.requireNativeParamIdForMod(dstType, paramKey);
      if (!Number.isFinite(paramId)) return;
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length; i += 1) {
        const m = list[i];
        if (!m) continue;
        const rawSrcId = String(m.sourceNode || "");
        const rawSrcPort = String(m.sourcePort || "");
        if (!rawSrcId) continue;
        const resolved = this.resolveNativeGraphThruSources(rawSrcId, rawSrcPort, idSet, 0);
        const rawIsParamOut = this.parameterOutputExists(this.nodes.get(rawSrcId), rawSrcPort);
        const hops = resolved.length || rawIsParamOut
          ? resolved
          : [{ sourceNode: rawSrcId, sourcePort: rawSrcPort, hostCv: true }];
        for (let hi = 0; hi < hops.length; hi += 1) {
          const srcId = String(hops[hi]?.sourceNode || "");
          const srcPort = String(hops[hi]?.sourcePort || rawSrcPort);
          if (!srcId) continue;
          const srcHash = idSet.has(srcId)
            ? (hashById.get(srcId) || this.fnv1aHash32(srcId))
            : this.nativeHostCvFeederHash(srcId, srcPort);
          const srcPortId = idSet.has(srcId)
            ? this.mapNativeGraphSrcPortId(srcPort, typeById.get(srcId), srcId)
            : NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
          if (!srcHash || !Number.isFinite(srcPortId) || srcPortId < 0) continue;
          visit({
            dstId,
            paramKey,
            srcId,
            srcPort,
            srcHash,
            srcPortId,
            dstHash: hashById.get(dstId),
            paramId,
            hostCv: Boolean(hops[hi]?.hostCv),
          });
        }
      }
    });
  };

NodeLiveAudioProcessor.prototype.rememberNativeGraphKeyParts = function rememberNativeGraphKeyParts() {
  this._nativeGraphKeyParts = this.nativeGraphKeyParts();
  // Kept so a later in-place disconnect can still resolve nodes the plan has dropped.
  this._nativeGraphTypeById = new Map();
  if (this._nativeGraphNodeIds instanceof Set) {
    for (const id of this._nativeGraphNodeIds) {
      this._nativeGraphTypeById.set(id, String(this.nodes.get(id)?.type || ""));
    }
  }
};

/**
 * Wire changes without a rewire. Handles the edit where the only change since
 * the last sync is wires added and/or removed (modulation and plain node->node
 * cables), plus the nodes that appear or disappear because of it (a module
 * wired in for the first time, a dedicated LFO left with no use). Only the
 * changed edges are touched: removed ones are disconnected, added ones are
 * connected; the compiled order is rebuilt (state untouched) only when a node
 * went, a modulation wire was added, or a new cable does not run forward in
 * the current order. No clear_connections, no re-wire of anything
 * else.
 *
 * Returns false for anything with special routing, so the caller does the full
 * surgical rewire: host CV feeder sources, voice lanes (a node owned by a
 * metamodule), portals, Scale, controller inlet ports, thru or param-out
 * sources, an observer that feeds onward, meta/portal changes, a wire present
 * twice. Feedback loops are not special-cased here: the engine simply asks for
 * a recompile (soemdsp_graph_connect_live) and compile owns feedback.
 */
NodeLiveAudioProcessor.prototype.syncNativeGraphWireChangeInPlace =
  function syncNativeGraphWireChangeInPlace(key) {
    const native = this.nativeGraph;
    if (!this.efficientProduct || !this.nativeGraphHandle || !this.nativeGraphCompiled) return false;
    if (
      typeof native?.soemdsp_graph_connect_live !== "function"
      || typeof native?.soemdsp_graph_add_param_mod_edge !== "function"
      || typeof native?.soemdsp_graph_disconnect_param_mod !== "function"
      || typeof native?.soemdsp_graph_disconnect !== "function"
      || typeof native?.soemdsp_graph_add_node !== "function"
      || typeof native?.soemdsp_graph_remove_node !== "function"
      || typeof native?.soemdsp_graph_compile !== "function"
    ) return false;
    if (!this._nativeGraphTopologyKey || !this._nativeGraphKeyParts || !this._nativeGraphTypeById) return false;
    if (!(this._nativeGraphNodeIds instanceof Set)) return false;
    const prev = this._nativeGraphKeyParts;
    const cur = this.nativeGraphKeyParts();
    if (cur.tail !== prev.tail) return false;

    const idOf = (part) => part.split("\0")[0];
    const prevNodes = new Set(prev.nodes);
    const curNodes = new Set(cur.nodes);
    const goneIds = new Set();
    for (const n of prev.nodes) if (!curNodes.has(n)) goneIds.add(idOf(n));
    const addedIds = new Set();
    for (const n of cur.nodes) if (!prevNodes.has(n)) addedIds.add(idOf(n));
    for (const id of addedIds) if (goneIds.has(id)) return false; // same id, new type

    // Wires: a key may appear or disappear once; anything else is left to the rewire.
    const count = (list) => {
      const counts = new Map();
      for (const k of list) counts.set(k, (counts.get(k) || 0) + 1);
      return counts;
    };
    const diffKeys = (before, after) => {
      const b0 = count(before);
      const a0 = count(after);
      const added = [];
      const removed = [];
      for (const [k, n] of a0) {
        const bn = b0.get(k) || 0;
        if (n > bn) {
          if (bn > 0 || n > 1) return null;
          added.push(k);
        }
      }
      for (const [k, n] of b0) {
        const an = a0.get(k) || 0;
        if (an === n) continue;
        if (an > 0 || n > 1) return null;
        removed.push(k);
      }
      return { added, removed };
    };
    const cableDiff = diffKeys(prev.conns, cur.conns);
    const modDiff = diffKeys(prev.mods, cur.mods);
    if (!cableDiff || !modDiff) return false;
    if (!cableDiff.added.length && !cableDiff.removed.length
      && !modDiff.added.length && !modDiff.removed.length) return false;

    // Added nodes must be plain native nodes (no metamodule voice lanes, no portals).
    const prevTypes = this._nativeGraphTypeById;
    const nextTypes = new Map(prevTypes);
    const addedTypeIds = new Map();
    for (const id of addedIds) {
      const node = this.nodes.get(id);
      const type = String(node?.type || "");
      const typeId = this.mapNativeGraphTypeId(type);
      if (!typeId || type === "namedPortalIn" || type === "namedPortalOut") return false;
      if (String(node?.ownerMetamoduleId || "")) return false;
      nextTypes.set(id, type);
      addedTypeIds.set(id, typeId);
    }
    const prevIds = this._nativeGraphNodeIds;
    const nextIds = new Set(prevIds);
    for (const id of goneIds) nextIds.delete(id);
    for (const id of addedIds) nextIds.add(id);
    if (!nextIds.size) return false;
    const hashById = new Map();
    for (const id of prevIds) hashById.set(id, this.fnv1aHash32(id));
    for (const id of addedIds) hashById.set(id, this.fnv1aHash32(id));

    // Classify one cable. null = needs the full rewire; otherwise what to do with it.
    const inletMix = (type) => NodeLiveAudioProcessor.hostInletMixPorts(type);
    const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
    const emitsOnward = (id) => {
      const prefix = `${id}\0`;
      return cur.conns.some((k) => k.startsWith(prefix)) || cur.mods.some((k) => k.split("\0")[1] === id);
    };
    const classify = (k, idSet, types) => {
      const [src, sp, dst, dp] = k.split("\0");
      const srcType = String(types.get(src) || this.nodes.get(src)?.type || "");
      const dstType = String(types.get(dst) || this.nodes.get(dst)?.type || "");
      if (srcType === "namedPortalIn" || srcType === "namedPortalOut"
        || dstType === "namedPortalIn" || dstType === "namedPortalOut") return null;
      const srcMix = inletMix(srcType);
      const dstMix = inletMix(dstType);
      if ((srcMix && srcMix.indexOf(sp) >= 0) || (dstMix && dstMix.indexOf(dp) >= 0)) return null;
      if (!idSet.has(dst)) {
        // Observer sink (scope, plot): no native cable. It must not feed anything
        // onward (a thru node would change how other cables resolve).
        return emitsOnward(dst) ? null : { observer: true };
      }
      if (!idSet.has(src)) return null; // host feeder / thru source
      if (srcType === "voiceFrequency" || srcType === "voiceGate" || srcType === "voiceTrigger") return null;
      for (let li = 0; li < lanes.length; li += 1) {
        const base = String(lanes[li]?.baseId || "");
        if (base === src || base === dst) return null;
      }
      if (dp === "Scale") return null;
      if (this.parameterOutputExists(this.nodes.get(src), sp)) return null;
      if (dstType === "rasterRgb" && (dp === "H Sync" || dp === "V Sync")) return { skip: true };
      const srcPortId = this.mapNativeGraphSrcPortId(sp, srcType, src);
      if (!Number.isFinite(srcPortId)) return { skip: true }; // the rewire never connected this one either
      return {
        op: {
          srcHash: hashById.get(src),
          srcPortId,
          dstHash: hashById.get(dst),
          dstPortId: this.mapNativeGraphDstPortId(dp, dstType, dst),
        },
      };
    };
    const removedOps = [];
    const addedOps = [];
    let tapsChange = modDiff.added.length > 0 || modDiff.removed.length > 0;
    for (const k of cableDiff.removed) {
      const [src, , dst] = k.split("\0");
      if (goneIds.has(src) || goneIds.has(dst)) continue; // remove_node drops these edges
      const c = classify(k, prevIds, prevTypes);
      if (!c) return false;
      if (c.observer) tapsChange = true;
      if (c.op) {
        removedOps.push(c.op);
        tapsChange = true;
      }
    }
    for (const k of cableDiff.added) {
      const c = classify(k, nextIds, nextTypes);
      if (!c) return false;
      if (c.observer) tapsChange = true;
      if (c.op) {
        addedOps.push(c.op);
        tapsChange = true;
      }
    }

    // Modulation: removed ones resolve with the node set the wires were made with, added ones with the new set.
    const groupMods = (keys) => {
      const map = new Map();
      for (const k of keys) {
        const [modKey, sourceNode, sourcePort] = k.split("\0");
        if (!map.has(modKey)) map.set(modKey, []);
        map.get(modKey).push({ sourceNode, sourcePort });
      }
      return map;
    };
    const collectMods = (keys, idSet, types) => {
      const edges = [];
      let needsFeeder = false;
      this.forEachNativeParamModEdge(groupMods(keys), idSet, types, hashById, (edge) => {
        if (edge.hostCv) needsFeeder = true;
        edges.push(edge);
      });
      return needsFeeder ? null : edges;
    };
    const removedEdges = collectMods(modDiff.removed, prevIds, prevTypes);
    const addedEdges = collectMods(modDiff.added, nextIds, nextTypes);
    if (!removedEdges || !addedEdges) return false; // a host CV feeder may need adding or pruning: full rewire

    // --- apply (everything above only reads; from here on we change the engine).
    // prevIds is kept exact after every step, so if a later step fails and we
    // return false, the full rewire starts from the true state of the engine.
    const handle = this.nativeGraphHandle;
    for (const op of removedOps) {
      try {
        native.soemdsp_graph_disconnect(handle, op.srcHash, op.srcPortId | 0, op.dstHash, op.dstPortId | 0);
      } catch (_e) {
        return false;
      }
    }
    for (const edge of removedEdges) {
      if (goneIds.has(edge.srcId) || goneIds.has(edge.dstId)) continue;
      try {
        native.soemdsp_graph_disconnect_param_mod(
          handle,
          edge.srcHash,
          edge.srcPortId | 0,
          edge.dstHash,
          edge.paramId | 0,
        );
      } catch (_e) {
        return false;
      }
    }
    for (const edge of removedEdges) {
      this._nativeLiveParamModKeys?.delete?.(
        `${edge.dstId}\0${edge.paramKey}\0${edge.srcId}\0${edge.srcPort}`,
      );
    }
    for (const id of goneIds) {
      const rc = native.soemdsp_graph_remove_node(handle, this.fnv1aHash32(id)) | 0;
      if (rc !== 0 && rc !== -3) return false;
      prevIds.delete(id);
    }
    for (const id of addedIds) {
      if ((native.soemdsp_graph_add_node(handle, hashById.get(id), addedTypeIds.get(id)) | 0) !== 0) return false;
      prevIds.add(id);
    }
    // add_node already places a new node in the compiled order. The order is rebuilt
    // (state untouched) when a node went, a modulation wire was added, or the engine
    // says a new cable needs it (connect_live: it runs backward, or the graph has feedback).
    let needsCompile = goneIds.size > 0 || addedEdges.length > 0;
    for (const op of addedOps) {
      const rc = native.soemdsp_graph_connect_live(handle, op.srcHash, op.srcPortId | 0, op.dstHash, op.dstPortId | 0) | 0;
      if (rc < 0) return false;
      if (rc === 1) needsCompile = true;
    }
    for (const edge of addedEdges) {
      let rc = -1;
      try {
        rc = native.soemdsp_graph_add_param_mod_edge(
          handle,
          edge.srcHash,
          edge.srcPortId | 0,
          edge.dstHash,
          edge.paramId | 0,
        ) | 0;
      } catch (_e) {
        rc = -1;
      }
      if (rc === 0) this._nativeLiveParamModKeys?.add?.(`${edge.dstId}\0${edge.paramKey}\0${edge.srcId}\0${edge.srcPort}`);
      else this.reportNativeWireFailure(`modulation ${edge.srcId}.${edge.srcPort} -> ${edge.dstId}.${edge.paramKey}`, rc);
    }
    if (needsCompile && (native.soemdsp_graph_compile(handle) | 0) !== 0) return false;

    if (tapsChange && typeof this.pushNativeGraphScopeTaps === "function") {
      const planConnections = Array.isArray(this._planConnections) ? this._planConnections : [];
      const connections = typeof this.expandControllerDigitalThruConnections === "function"
        ? this.expandControllerDigitalThruConnections(planConnections)
        : planConnections;
      const typesNow = new Map();
      for (const id of prevIds) typesNow.set(id, String(nextTypes.get(id) || ""));
      this.pushNativeGraphScopeTaps(native, connections, prevIds, typesNow, hashById);
    }
    // New nodes need their parameters pushed (forces a full push for them only).
    if (addedIds.size) {
      this.forgetNativeGraphParamCache(addedIds);
      // This hot path handles ordinary rewires. A removed-and-readded player
      // gets a fresh native handle even though its node id and sample match.
      this.invalidateNativeAudioPlayerPcmCache?.(addedIds);
    }
    this._nativeGraphParamCacheCold = false;
    this._planConnectionsByDst = null;
    this._nativeGraphTopologyKey = key;
    this._nativeGraphWireKey = this.nativeGraphWireKey();
    this.rememberNativeGraphKeyParts(); // the next edit must diff against this state, not the one before it
    this.syncNativeGraphBypass();
    if (typeof this.syncNativeGraphParams === "function") this.syncNativeGraphParams();
    // Port views are cached by node hash + port. A module removed and added
    // back under the same id (same hash) kept the old module's freed memory,
    // so its scope and every MOD ghost reading it showed zeros. Drop them.
    if (addedIds.size || goneIds.size) this.nativeGraphPortViewCache = null;
    {
      const planConns = Array.isArray(this._planConnections) ? this._planConnections : [];
      this.refreshNativeWiredNodeIds(typeof this.expandControllerDigitalThruConnections === "function"
        ? this.expandControllerDigitalThruConnections(planConns)
        : planConns);
    }
    const summary =`cables +${addedOps.length} -${removedOps.length} mods +${addedEdges.length} -${removedEdges.length}`
      + ` nodes +${addedIds.size} -${goneIds.size}${needsCompile ? " (order rebuilt)" : ""}`;
    this.postNativeGraphStatus("ok", `wire-change ${summary}`);
    this.postPortalDebug?.("wire-change", {
      cablesAdded: addedOps.length,
      cablesRemoved: removedOps.length,
      modsAdded: addedEdges.length,
      modsRemoved: removedEdges.length,
      nodesAdded: addedIds.size,
      nodesRemoved: goneIds.size,
      orderRebuilt: needsCompile,
    });
    return true;
  };

/**
 * Why the engine refused to compile. -10 means a hard engine limit was hit while
 * the graph was built (more audio modules, connections, ... than the engine
 * holds): it is reported as an error naming the limit, and the engine stays
 * stopped. nativeGraphCompiled is cleared so the next edit rebuilds the graph
 * from scratch, which clears the overflow once the patch fits again.
 */
NodeLiveAudioProcessor.prototype.nativeCompileFailureText =
  function nativeCompileFailureText(native, crc, what) {
    if (crc !== -10 || typeof native?.soemdsp_graph_overflow !== "function") {
      return `${what} failed (${crc})`;
    }
    const bits = native.soemdsp_graph_overflow(this.nativeGraphHandle) | 0;
    const names = [
      [1, "audio modules"],
      [2, "native instances of one module type"],
      [4, "connections"],
      [8, "edges"],
      [16, "modulation edges"],
      [256, "MB of module memory"],
    ];
    const hit = [];
    for (const [bit, name] of names) {
      if (!(bits & bit)) continue;
      const limit = typeof native.soemdsp_graph_limit === "function" ? (native.soemdsp_graph_limit(bit) | 0) : 0;
      hit.push(limit ? `more than ${limit} ${name}` : `too many ${name}`);
    }
    this.nativeGraphCompiled = false;
    this._nativeGraphOverflowBlocked = true;
    const which = (bits & (2 | 256)) && this._nativeLastCapacityFailure ? ` [${this._nativeLastCapacityFailure}]` : "";
    return `${what} refused: the patch exceeds an engine limit (${hit.join(", ") || "unknown"}${which}); the engine is stopped until it fits`;
  };

/**
 * A wire the plan asked for that the engine refused. An error, never silent
 * (policy section 10): it reaches the plan status and the browser console.
 * Running out of connections or modulation edges is also stopped by the
 * engine's overflow (compile refuses); anything else here is a real fault.
 */
NodeLiveAudioProcessor.prototype.reportNativeWireFailure = function reportNativeWireFailure(what, rc) {
  this.postNativeGraphStatus("error", `${what} was not connected (engine returned ${rc})`);
};

/**
 * Tell the page the engine's fixed limits (read from the engine, so the numbers
 * cannot drift from the code). Posted once each time the graph engine loads.
 */
NodeLiveAudioProcessor.prototype.postNativeGraphLimits = function postNativeGraphLimits() {
  const native = this.nativeGraph;
  if (typeof native?.soemdsp_graph_limit !== "function") return;
  const limit = (bit) => native.soemdsp_graph_limit(bit) | 0;
  try {
    this.port.postMessage({
      type: "nativeGraphLimits",
      limits: {
        version: typeof native.soemdsp_graph_version === "function" ? native.soemdsp_graph_version() | 0 : 0,
        nodes: limit(1),
        connections: limit(4),
        edges: limit(8),
        modEdges: limit(16),
        channels: limit(32),
        loopNodes: limit(64),
        blockFrames: limit(128),
        memoryMb: limit(256),
      },
    });
  } catch (_e) { /* the page may not be listening yet */ }
};

/** The memory budget (MB) for heavy modules, set by the page (Command Center). Kept until the engine has loaded. */
NodeLiveAudioProcessor.prototype.applyMemoryBudget = function applyMemoryBudget() {
  const native = this.nativeGraph;
  if (this._memoryBudgetMb && typeof native?.soemdsp_memory_set_budget_mb === "function") {
    native.soemdsp_memory_set_budget_mb(this._memoryBudgetMb | 0);
  }
};

NodeLiveAudioProcessor.prototype.setMemoryBudgetMb = function setMemoryBudgetMb(mb) {
  const value = Math.round(Number(mb));
  if (!(value > 0)) return;
  this._memoryBudgetMb = value;
  this.applyMemoryBudget();
  this.answerMemory?.();
};

/** Shared memory pool numbers (MB), for the page's console: what heavy modules hold now, the budget, the peak. */
NodeLiveAudioProcessor.prototype.answerMemory = function answerMemory() {
  const native = this.nativeGraph;
  if (typeof native?.soemdsp_memory_stat !== "function") return;
  const mb = (which) => Math.round((native.soemdsp_memory_stat(which) / 1048576) * 10) / 10;
  try {
    this.port.postMessage({ type: "nativeMemory", memory: { usedMb: mb(0), committedMb: mb(1), budgetMb: mb(2), peakMb: mb(3) } });
  } catch (_e) { /* ignore */ }
};

/**
 * How many modules of each asked-for type the engine can hold. Takes and gives
 * back real instances (about a millisecond per type), so the page asks once per
 * type, when a module of that type is first added.
 */
NodeLiveAudioProcessor.prototype.answerTypeCapacity = function answerTypeCapacity(types) {
  const native = this.nativeGraph;
  if (typeof native?.soemdsp_graph_type_capacity !== "function" || !Array.isArray(types)) return;
  const capacity = {};
  for (const type of types) {
    const typeId = this.mapNativeGraphTypeId(String(type || ""));
    if (typeId) capacity[type] = native.soemdsp_graph_type_capacity(typeId) | 0;
  }
  try {
    this.port.postMessage({ type: "nativeTypeCapacity", capacity });
  } catch (_e) { /* ignore */ }
};

/**
 * Incremental topology sync: remove deleted natives, add new ones, rebuild
 * wires only. Surviving nodes keep env/phase/filter memory.
 */
NodeLiveAudioProcessor.prototype.syncNativeGraphFromPlanSurgical =
  function syncNativeGraphFromPlanSurgical() {
    if (!this.efficientProduct || !this.nativeGraphHandle) return false;
    if (!this.nativeGraphExportsReady()) {
      this.postNativeGraphStatus("missing", "graph_engine exports not loaded");
      return false;
    }
    this.applyNamedPortalSplice?.();
    const native = this.nativeGraph;
    const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
    const desired = new Map();
    for (const [id, node] of this.nodes) {
      const type = String(node?.type || "");
      if (type === "namedPortalIn" || type === "namedPortalOut") continue;
      if (!this.nativeGraphNodeIsReachable(id)) continue;
      const typeId = this.mapNativeGraphTypeId(type);
      if (!typeId || !Object.prototype.hasOwnProperty.call(audioTypes, type)) continue;
      desired.set(id, { type, typeId, hash: this.fnv1aHash32(id), params: node.params || {} });
    }
    const prev = this._nativeGraphNodeIds instanceof Set
      ? this._nativeGraphNodeIds
      : new Set();

    try {
      for (const id of prev) {
        if (desired.has(id)) continue;
        const rc = native.soemdsp_graph_remove_node(this.nativeGraphHandle, this.fnv1aHash32(id)) | 0;
        if (rc !== 0 && rc !== -3) {
          this.postNativeGraphStatus("warning", `remove_node ${id} rc=${rc}`);
        }
      }

      const addedIds = [];
      for (const [id, info] of desired) {
        if (prev.has(id)) continue;
        const rc = native.soemdsp_graph_add_node(this.nativeGraphHandle, info.hash, info.typeId) | 0;
        if (rc !== 0) {
          this.postNativeGraphStatus(
            "warning",
            rc === -5
              ? `native instance pool exhausted for ${id} (${info.type}) — skipped`
              : `add_node failed (${rc}) for ${id} (${info.type}) — skipped`,
          );
          this._nativeLastCapacityFailure = info.type;
          desired.delete(id);
          continue;
        }
        addedIds.push(id);
      }

      if (!desired.size) {
        this.nativeGraphCompiled = false;
        this._nativeGraphNodeIds = new Set();
        this.postNativeGraphStatus("idle", "nodes=0 after surgical sync");
        return false;
      }

      // Unconnected spawn/remove: cables and mod edges did not change.
      // add_node/remove_node already ran. Compile only so the new id is ordered.
      const wireKey = this.nativeGraphWireKey();
      if (wireKey === this._nativeGraphWireKey) {
        this.bindNativeNamedPortals?.();
        const crcSpawn = native.soemdsp_graph_compile(this.nativeGraphHandle) | 0;
        if (crcSpawn !== 0) {
          this.postNativeGraphStatus("error", this.nativeCompileFailureText(native, crcSpawn, "spawn compile"));
          return false;
        }
        this.nativeGraphCompiled = true;
        this._nativeGraphNodeIds = new Set(desired.keys());
        if (addedIds.length) this.forgetNativeGraphParamCache(addedIds);
        this._nativeGraphParamCacheCold = false;
        if (typeof this.syncNativeGraphParams === "function") {
          this.syncNativeGraphParams();
        }
        this.postNativeGraphStatus(
          "ok",
          `spawn nodes=${desired.size} added=${addedIds.length}`,
        );
        return true;
      }

      // Keep host Bias / Scale feeders that the new cable set still uses.
      // Destroying them dropped Keyboard gates to 0 and retriggered envelopes.
      const previousFeeders = []
        .concat(Array.isArray(this._nativeHostCvFeeders) ? this._nativeHostCvFeeders : [])
        .concat(Array.isArray(this._nativeScaleFeeders) ? this._nativeScaleFeeders : []);
      const hostFeederHashByKey = new Map();
      for (let i = 0; i < previousFeeders.length; i += 1) {
        const feed = previousFeeders[i];
        const feedHash = feed?.hash || feed?.feedHash;
        if (!feedHash) continue;
        const key = feed?.scaleMaskFeeder
          ? `__scaleMask:${feed.destinationNode}`
          : `${feed.sourceNode}\0${String(feed.sourcePort || "")}`;
        hostFeederHashByKey.set(key, feedHash | 0);
      }

      // Rebuild edges without destroying surviving DSP instances.
      native.soemdsp_graph_clear_connections(this.nativeGraphHandle);

      const idSet = new Set(desired.keys());
      const hashById = new Map([...desired].map(([id, info]) => [id, info.hash]));
      const typeById = new Map([...desired].map(([id, info]) => [id, info.type]));
      this._planConnectionsByDst = null;
      this.ensurePlanConnectionsByDst();

      const hostFeeders = [];
      const biasTypeId = audioTypes.bias;
      this._nativeHostFeederBuild = { native, biasTypeId, hostFeeders, hostFeederHashByKey };
      const attOffsetParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
      const monoPort = NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
      const connectOne = (srcId, srcPort, dstId, dstPort) => {
        const srcType = String(this.nodes.get(String(srcId))?.type || "");
        const dstType = String(this.nodes.get(String(dstId))?.type || "");
        if (
          srcType === "namedPortalIn" || srcType === "namedPortalOut"
          || dstType === "namedPortalIn" || dstType === "namedPortalOut"
        ) {
          return true;
        }
        // Scan Grid H Sync / V Sync are read on the host (scope rings). The
        // kernel has no such port: unmapped, the cable would land on MONO (= R).
        if (dstType === "rasterRgb" && (dstPort === "H Sync" || dstPort === "V Sync")) {
          return true;
        }


        // Scale dest: 12-bit feeder (Pitch Quantizer / Turing / Degree).
        // Scale SOURCE into Keys / Arp Keys is a real cable — do not drop it.
        if (String(dstPort || "") === "Scale") {
          const scaleKey = `__scaleMask:${dstId}`;
          let scaleHash = hostFeederHashByKey.get(scaleKey);
          if (scaleHash) {
            const already = hostFeeders.some((f) => f?.scaleMaskFeeder && f.destinationNode === dstId);
            if (!already) {
              hostFeeders.push({
                hash: scaleHash,
                sourceNode: srcId,
                sourcePort: "Scale",
                destinationNode: dstId,
                scaleMaskFeeder: true,
              });
              const crcReuse = native.soemdsp_graph_connect(
                this.nativeGraphHandle,
                scaleHash,
                monoPort,
                hashById.get(dstId),
                this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
              ) | 0;
              if (crcReuse !== 0) {
                this.postNativeGraphStatus("error", `scale feeder reconnect failed (${crcReuse}) Scale->${dstId}`);
                return false;
              }
            }
            return true;
          }
          if (!biasTypeId) return true;
          scaleHash = this.fnv1aHash32(scaleKey);
          const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, scaleHash, biasTypeId) | 0;
          if (arc !== 0) {
            this.postNativeGraphStatus("error", `scale feeder add_node failed (${arc}) ${scaleKey}`);
            return false;
          }
          hostFeederHashByKey.set(scaleKey, scaleHash);
          hostFeeders.push({
            hash: scaleHash,
            sourceNode: srcId,
            sourcePort: "Scale",
            destinationNode: dstId,
            scaleMaskFeeder: true,
          });
          this.pushNativeGraphSmoothType(native, scaleHash, attOffsetParam, 3);
          this.pushNativeGraphSmoothMode(native, scaleHash, attOffsetParam, 3);
          this.pushNativeGraphSmoothTime(native, scaleHash, attOffsetParam, 0);
          const crcScale = native.soemdsp_graph_connect(
            this.nativeGraphHandle,
            scaleHash,
            monoPort,
            hashById.get(dstId),
            this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
          ) | 0;
          if (crcScale !== 0) {
            this.postNativeGraphStatus(
              "error",
              `scale feeder connect failed (${crcScale}) Scale->${dstId}`,
            );
            return false;
          }
          return true;
        }

        if (idSet.has(srcId)) {
          const srcPortId = this.mapNativeGraphSrcPortId(srcPort, typeById.get(srcId), srcId);
          if (!Number.isFinite(srcPortId)) return true;
          const rc = native.soemdsp_graph_connect(
            this.nativeGraphHandle,
            hashById.get(srcId),
            srcPortId,
            hashById.get(dstId),
            this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
          ) | 0;
          if (rc !== 0) this.reportNativeWireFailure(`cable ${srcId}.${srcPort} -> ${dstId}.${dstPort}`, rc);
          return rc === 0;
        }
        if (!srcId || !biasTypeId) return true;
        const feedKey = `${srcId}\0${String(srcPort || "")}`;
        let feedHash = hostFeederHashByKey.get(feedKey);
        if (!feedHash) {
          const feedId = `__hostCv:${srcId}:${String(srcPort || "")}`;
          feedHash = this.fnv1aHash32(feedId);
          const feedKind = this.nativeHostCvFeederKind(srcId, srcPort, biasTypeId);
          const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, feedHash, feedKind.typeId) | 0;
          if (arc !== 0) return false;
          hostFeederHashByKey.set(feedKey, feedHash);
          // Same shape as compileNativeGraphFromPlan — syncNativeHostCvFeeders
          // reads feed.hash (not feedHash). Without this, Keyboard Gate→ADSR
          // dies after surgical rewires while the Keyboard LCD still shows Gate.
          hostFeeders.push({
            hash: feedHash,
            sourceNode: srcId,
            sourcePort: String(srcPort || ""),
            sampleBlock: feedKind.sampleBlock,
          });
          // Snap — Gate / CV must not chase Bias smoother.
          this.pushNativeGraphSmoothType(native, feedHash, attOffsetParam, 3);
          this.pushNativeGraphSmoothMode(native, feedHash, attOffsetParam, 3);
          this.pushNativeGraphSmoothTime(native, feedHash, attOffsetParam, 0);
        } else if (!hostFeeders.some((f) => (f?.hash | 0) === (feedHash | 0))) {
          const prev = previousFeeders.find((f) => ((f?.hash || f?.feedHash) | 0) === (feedHash | 0));
          hostFeeders.push({
            hash: feedHash,
            sourceNode: srcId,
            sourcePort: String(srcPort || ""),
            sampleBlock: Boolean(prev?.sampleBlock),
          });
        }
        const rc = native.soemdsp_graph_connect(
          this.nativeGraphHandle,
          feedHash,
          monoPort,
          hashById.get(dstId),
          this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
        ) | 0;
        if (rc !== 0) this.reportNativeWireFailure(`host cable ${srcId}.${srcPort} -> ${dstId}.${dstPort}`, rc);
        return rc === 0;
      };

      const planConnections = Array.isArray(this._planConnections) ? this._planConnections : [];
      const connections = typeof this.expandControllerDigitalThruConnections === "function"
        ? this.expandControllerDigitalThruConnections(planConnections)
        : planConnections;
      for (const c of connections) {
        const src = String(c?.sourceNode || "");
        const dst = String(c?.destinationNode || "");
        if (!dst || !idSet.has(dst)) continue;
        const srcPort = String(c?.sourcePort || "");
        const dstPort = String(c?.destinationPort || "");
        // Same as full compile: walk 1D Phosphor Thru / observer outs to upstream.
        // Without this, surgical rewire Bias-feeds the monitor (silence).
        const resolved = this.resolveNativeGraphThruSources(src, srcPort, idSet, 0);
        if (!resolved.length) continue;
        const srcBusType = String(this.nodes.get(src)?.type || "");
        if (
          srcBusType === "voiceFrequency"
          || srcBusType === "voiceGate"
          || srcBusType === "voiceTrigger"
        ) {
          continue;
        }
        for (let ri = 0; ri < resolved.length; ri += 1) {
          const r = resolved[ri];
          this.forEachNativeVoiceCircuitPair?.(
            String(r?.sourceNode || ""),
            dst,
            (s, d) => connectOne(s, r?.sourcePort, d, dstPort),
          );
        }
      }

      this.installNativeMetaVoiceBusFeeders({
        native,
        connections,
        idSet,
        hashById,
        typeById,
        removeOld: false,
      });

      // Audio→param MOD = ParamModEdge (orders src before dst; stamps each sample).
      // Controllers stay on quantum set_param_mod. clear_connections already wiped edges.
      if (typeof this.syncNativeGraphParams === "function") {
        this.syncNativeGraphParams(128, true);
      }
      if (typeof native.soemdsp_graph_clear_param_mod_edges === "function") {
        try {
          native.soemdsp_graph_clear_param_mod_edges(this.nativeGraphHandle);
          this._gradientLaneSig = null; // lanes went with the MOD edges
        } catch (_e) { /* older wasm */ }
      }
      const liveParamModKeys = new Set();
      const modsMap = this.modulationConnections;
      if (
        modsMap
        && typeof modsMap.forEach === "function"
        && typeof native.soemdsp_graph_add_param_mod_edge === "function"
      ) {
        this.forEachNativeParamModEdge(modsMap, idSet, typeById, hashById, (edge) => {
          try {
            const rc = native.soemdsp_graph_add_param_mod_edge(
              this.nativeGraphHandle,
              edge.srcHash,
              edge.srcPortId | 0,
              edge.dstHash,
              edge.paramId | 0,
            ) | 0;
            if (rc !== 0) {
              this.reportNativeWireFailure(`modulation ${edge.srcId}.${edge.srcPort} -> ${edge.dstId}.${edge.paramKey}`, rc);
              return;
            }
          } catch (_e) {
            this.reportNativeWireFailure(`modulation ${edge.srcId}.${edge.srcPort} -> ${edge.dstId}.${edge.paramKey}`, "exception");
            return;
          }
          liveParamModKeys.add(`${edge.dstId}\0${edge.paramKey}\0${edge.srcId}\0${edge.srcPort}`);
        });
      }
      this._nativeLiveParamModKeys = liveParamModKeys;
      this._nativePhaseModLiveKeys = liveParamModKeys;
      this.refreshNativeWiredNodeIds(connections);
      this.pushNativeGraphScopeTaps(native, connections, idSet, typeById, hashById);

      this.bindNativeNamedPortals?.();
      const crc = native.soemdsp_graph_compile(this.nativeGraphHandle) | 0;
      if (crc !== 0) {
        this.postNativeGraphStatus("error", this.nativeCompileFailureText(native, crc, "surgical compile"));
        return false;
      }

      const usedFeederHashes = new Set();
      for (let i = 0; i < hostFeeders.length; i += 1) {
        const h = hostFeeders[i]?.hash;
        if (h) usedFeederHashes.add(h | 0);
      }
      for (let i = 0; i < previousFeeders.length; i += 1) {
        const h = (previousFeeders[i]?.hash || previousFeeders[i]?.feedHash) | 0;
        if (!h || usedFeederHashes.has(h)) continue;
        try {
          native.soemdsp_graph_remove_node(this.nativeGraphHandle, h);
        } catch (_e) { /* feeder already gone */ }
      }

      this.nativeGraphCompiled = true;
      this._nativeGraphNodeIds = new Set(desired.keys());
      this._nativeHostCvFeeders = hostFeeders.filter((f) => !f?.scaleMaskFeeder);
      this._nativeScaleFeeders = hostFeeders.filter((f) => f?.scaleMaskFeeder);
      if (typeof this.snapNativeHostCvFeederSmoothing === "function") {
        this.snapNativeHostCvFeederSmoothing(native, hostFeeders);
      }
      // Keep param cache warm for survivors; only force push for newly added.
      if (addedIds.length) {
        this.forgetNativeGraphParamCache(addedIds);
        // The new native player instance has no PCM even if its node id and
        // sample match an earlier instance removed while disconnected.
        this.invalidateNativeAudioPlayerPcmCache?.(addedIds);
      }
      this._nativeGraphParamCacheCold = false;
      // Same as the in-place path: a node re-added under an old id must not
      // read the removed node's cached port memory (scopes, MOD ghosts).
      this.nativeGraphPortViewCache = null;
      if (typeof this.syncNativeGraphParams === "function") {
        this.syncNativeGraphParams();
      }
      this.postNativeGraphStatus(
        "ok",
        `surgical nodes=${desired.size} removed=${[...prev].filter((id) => !desired.has(id)).length} added=${addedIds.length}`,
      );
      this.postPortalDebug?.("surgical-ok", { nativeNodes: desired.size });
      return true;
    } catch (error) {
      this.postNativeGraphStatus("error", String(error?.message || error || "surgical sync failed"));
      this.postPortalDebug?.("surgical-error", { error: String(error?.message || error || "") });
      return false;
    }
  };

/**
 * Voice Inc/Gate/Trigger are not native nodes. Full compile and surgical
 * rewire both need Bias feeders into osc f / gate / trigger. Surgical used to
 * skip this (bypass of an unrelated module dropped pitch until Stop/Start).
 */
NodeLiveAudioProcessor.prototype.installNativeMetaVoiceBusFeeders =
  function installNativeMetaVoiceBusFeeders(opts = {}) {
    const native = opts.native || this.nativeGraph;
    const connections = Array.isArray(opts.connections)
      ? opts.connections
      : (Array.isArray(this._planConnections) ? this._planConnections : []);
    const idSet = opts.idSet instanceof Set
      ? opts.idSet
      : (this._nativeGraphNodeIds instanceof Set ? this._nativeGraphNodeIds : new Set());
    const hashById = opts.hashById instanceof Map ? opts.hashById : null;
    const typeById = opts.typeById instanceof Map ? opts.typeById : null;
    if (!native?.soemdsp_graph_add_node || !this.nativeGraphHandle || !hashById || !typeById) {
      return;
    }
    const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
    const biasTypeId = audioTypes.bias;
    const attOffsetParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    const monoPort = NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    if (!biasTypeId) return;

    if (opts.removeOld !== false && Array.isArray(this._nativeMetaVoiceBusFeeders)) {
      for (let i = 0; i < this._nativeMetaVoiceBusFeeders.length; i += 1) {
        const feed = this._nativeMetaVoiceBusFeeders[i];
        if (!feed?.hash) continue;
        try {
          native.soemdsp_graph_remove_node(this.nativeGraphHandle, feed.hash | 0);
        } catch (_e) { /* ignore */ }
      }
    }

    const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
    const expandVoiceIds = (id) => {
      const sid = String(id || "");
      for (let i = 0; i < lanes.length; i += 1) {
        if (String(lanes[i]?.baseId || "") === sid) {
          const ids = lanes[i]?.voiceIds;
          return Array.isArray(ids) && ids.length ? ids : [sid];
        }
      }
      return [sid];
    };
    const findVoicePortalId = (metaId, type) => {
      const prefer = `${metaId}__${type}`;
      const preferred = this.nodes.get(prefer);
      if (preferred && String(preferred.type || "") === type) return prefer;
      for (const [nid, n] of this.nodes) {
        if (String(n?.type || "") !== type) continue;
        if (String(n?.ownerMetamoduleId || "") === metaId) return String(nid);
      }
      return "";
    };
    const previousVoiceFeeders = Array.isArray(this._nativeMetaVoiceBusFeeders)
      ? this._nativeMetaVoiceBusFeeders.slice()
      : [];
    const metaVoiceBusFeeders = [];
    const metaVoiceGateCableMetas = new Set();
    const addVoiceBusFeeder = (kind, metaId, voiceIndex, dstId, dstPort) => {
      if (!idSet.has(dstId)) return;
      const mergeKey = `${metaId}:${voiceIndex}:${dstId}:${dstPort}`;
      for (let ei = 0; ei < metaVoiceBusFeeders.length; ei += 1) {
        const prev = metaVoiceBusFeeders[ei];
        if (prev.mergeKey === mergeKey) {
          if (!Array.isArray(prev.kinds)) prev.kinds = [prev.kind];
          if (prev.kinds.indexOf(kind) < 0) prev.kinds.push(kind);
          return;
        }
      }
      const feedId = `__metaVoiceBus:${kind}:${metaId}:${voiceIndex}:${dstId}:${dstPort}`;
      const feedHash = this.fnv1aHash32(feedId);
      const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, feedHash, biasTypeId) | 0;
      const existed = arc === -3;
      if (arc !== 0 && !existed) {
        this.postNativeGraphStatus("warning", `voice ${kind} feeder add failed (${arc}) ${feedId}`);
        return;
      }
      if (!existed) {
        this.pushNativeGraphSmoothType(native, feedHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothMode(native, feedHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothTime(native, feedHash, attOffsetParam, 0);
        this.pushNativeGraphParam(native, feedHash, attOffsetParam, 0);
      }
      const crcBus = native.soemdsp_graph_connect(
        this.nativeGraphHandle,
        feedHash,
        monoPort,
        hashById.get(dstId),
        this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
      ) | 0;
      if (crcBus !== 0) {
        this.reportNativeWireFailure(`voice ${kind} bus ${feedId}`, crcBus);
        return;
      }
      metaVoiceBusFeeders.push({
        hash: feedHash,
        kind,
        kinds: [kind],
        mergeKey,
        metaId: String(metaId),
        voiceIndex: Number(voiceIndex),
        shared: Number(voiceIndex) < 0,
        dstId: String(dstId),
        dstPort: String(dstPort || ""),
      });
    };

    for (const [metaId, metaNode] of this.nodes) {
      if (String(metaNode?.type || "") !== "metamodule") continue;
      if (!this.nativeGraphNodeIsReachable(metaId)) continue;
      const playmode = typeof nodeGraphMetamodulePlaymode === "function"
        ? nodeGraphMetamodulePlaymode(metaNode)
        : Math.round(Number(metaNode?.metamodule?.playmode) || 4);
      if (!(playmode >= 1)) continue;
      const voiceCount = typeof nodeGraphMetamoduleVoiceCount === "function"
        ? nodeGraphMetamoduleVoiceCount(metaNode)
        : Math.max(1, Math.min(32, Math.round(Number(metaNode?.metamodule?.voices) || 10)));
      const laneVoiceCount = playmode === 4 ? voiceCount : 1;
      const busKinds = [
        { type: "voiceFrequency", kind: "frequency" },
        { type: "voiceGate", kind: "gate" },
        { type: "voiceTrigger", kind: "trigger" },
      ];
      for (let bi = 0; bi < busKinds.length; bi += 1) {
        const { type, kind } = busKinds[bi];
        const portalId = findVoicePortalId(String(metaId), type);
        if (!portalId) continue;
        for (const c of connections) {
          if (String(c?.sourceNode || "") !== portalId) continue;
          const dst = String(c?.destinationNode || "");
          const dstPort = String(c?.destinationPort || "");
          if (!dst || !dstPort) continue;
          if (kind === "gate") metaVoiceGateCableMetas.add(String(metaId));
          const dstIds = expandVoiceIds(dst);
          for (let v = 0; v < laneVoiceCount; v += 1) {
            const laneDst = dstIds[v] || (v === 0 ? dst : `${dst}__v${v}`);
            if (!idSet.has(laneDst)) continue;
            addVoiceBusFeeder(kind, metaId, v, laneDst, dstPort);
          }
        }
      }
    }

    if (opts.removeOld === false) {
      const keepVoice = new Set(metaVoiceBusFeeders.map((f) => f?.hash | 0));
      for (let i = 0; i < previousVoiceFeeders.length; i += 1) {
        const h = previousVoiceFeeders[i]?.hash | 0;
        if (!h || keepVoice.has(h)) continue;
        try {
          native.soemdsp_graph_remove_node(this.nativeGraphHandle, h);
        } catch (_e) { /* feeder already gone */ }
      }
    }
    this._nativeMetaVoiceBusFeeders = metaVoiceBusFeeders;
    this._nativeMetaVoiceGateCableMetas = metaVoiceGateCableMetas;
    this._nativeMetaVoicePitchFeeders = metaVoiceBusFeeders.filter((f) => f.kind === "frequency");
    this._metaVoiceBusFeederCache = new Map();
  };

/**
 * Efficient compile owns allowlist natives. Release leftover per-module
 * evaluator handles so pools are not double-allocated after full→efficient
 * toggles without a session restart (sabrina pool is only 2).
 */
NodeLiveAudioProcessor.prototype.releaseEfficientLegacyNativeHandles =
  function releaseEfficientLegacyNativeHandles() {
    if (this.polyBlepStates instanceof Map) {
      for (const state of this.polyBlepStates.values()) {
        this.destroyPolyBlepNativeState?.(state);
        if (state) state.blockCache = null;
      }
      this.polyBlepStates.clear();
    }
    if (this.ladderFilterStates instanceof Map) {
      for (const state of this.ladderFilterStates.values()) {
        this.destroyStereoFilterNativeState?.(state, (s) => this.destroyLadderFilterNativeState?.(s));
        this.resetLadderBlockCache?.(state?.mono);
        this.resetLadderBlockCache?.(state?.left);
        this.resetLadderBlockCache?.(state?.right);
      }
      this.ladderFilterStates.clear();
    }
    if (this.softClipperStates instanceof Map) {
      for (const state of this.softClipperStates.values()) {
        this.destroySoftClipperState?.(state);
      }
      this.softClipperStates.clear();
    }
    if (this.reverbEffectStates instanceof Map) {
      for (const state of this.reverbEffectStates.values()) {
        this.destroySabrinaReverbState?.(state);
      }
      this.reverbEffectStates.clear();
    }
  };

NodeLiveAudioProcessor.prototype.destroyNativeGraphHandle = function destroyNativeGraphHandle() {
  if (this.nativeGraphHandle && this.nativeGraph?.soemdsp_graph_destroy) {
    try {
      this.nativeGraph.soemdsp_graph_destroy(this.nativeGraphHandle);
    } catch (_e) { /* ignore */ }
  }
  this.nativeGraphHandle = 0;
  this.nativeGraphCompiled = false;
  this.nativeGraphStatus = "";
  this.nativeGraphStatusMessage = "";
  this.nativeGraphBlockViews = null;
  this.nativeGraphPortViewCache = null;
  this._nativeGraphParamCache = null;
  this._nativeGraphNodeIds = new Set();
  this._nativeHostCvFeeders = [];
  // Next syncNativeGraphParams must re-push every Control after a destroy/clear.
  this._nativeGraphParamCacheCold = true;
};

NodeLiveAudioProcessor.prototype.postNativeGraphStatus = function postNativeGraphStatus(status, message = "") {
  const next = String(status || "");
  const msg = String(message || "");
  // Skip no-op re-posts (idle silence path must not flood the message port).
  if (next === this.nativeGraphStatus && msg === (this.nativeGraphStatusMessage || "")) {
    return;
  }
  this.nativeGraphStatus = next;
  this.nativeGraphStatusMessage = msg;
  try {
    this.port.postMessage({
      type: "nativeGraphStatus",
      status: this.nativeGraphStatus,
      message: msg,
      compiled: Boolean(this.nativeGraphCompiled),
      handle: nodeGraphFiniteNumber(this.nativeGraphHandle),
      planSerial: this.planSerial,
      sessionId: this.sessionId,
    });
  } catch (_e) { /* ignore */ }
};



// Discrete Controls: push snapped targets (avoid fractional enum while ramping).
NodeLiveAudioProcessor.NATIVE_GRAPH_DISCRETE_PARAMS = Object.freeze({
  recapture: true,
  reflectionOrder: true,
  material: true,
  modes: true,
  filterMode: true,
  tuningMode: true,
  freeze: true,
  fftSize: true,
  waveform: true,
  mode: true,
  upShape: true,
  downShape: true,
  stages: true,
  smoothingMode: true,
  segmentShape: true,
  voices: true,
  oversample: true,
  timingMode: true,
  lfoStyle: true,
  seed: true,
  sequenceOffset: true,
  patternOffset: true,
  octaveOffset: true,
  octave: true,
  semitones: true,
  filter: true, // Yellow spectral LP/BP/HP
  noise: true, // Yellow Noisy* mode
  // FrequencySkew / curveOsc "curve" = discrete family. NOT additiveBlaster /
  // attackDecay "curve" (continuous DOMAIN) — those must receive smooth settings.
  curve: true,
  quantizeFreq: true,
  quantize: true,
  quantizePhase: true,
  affectFundamental: true,
  transport: true,
  channel: true,
  cc: true,
  highRes: true,
  learn: true,
  antialias: true,
  antialiasing: true,
  monoSum: true,
  reflections: true,
  profile: true,
  // harmonics continuous on Additive Generator (Decimal fade); other modules may still disc().
  lobes: true,
  bandLimit: true,
  order: true,
  feedbackCircuit: true,
  gainCompensation: true,
  hpSlope: true,
  lpSlope: true,
  hold: true,
  topology: true,
  invert: true,
  loop: true,
  part: true,
  echoMode: true,
  pingPong: true,
  doModulateEcho: true,
  numDelays: true,
  lpfStages: true,
  bandStages: true,
  echoTempoSync: true,
  range: true,
  type: true,
  jitterDistanceTiltSource: true,
  vibratoDistanceTiltSource: true,
  jitterSteps: true,
  phaseCollapse: true,
  delayMode: true,
  dither: true,
  dual: true,
  voiceFade: true,
  stepLength: true,
  semitoneOffset: true,
  wave: true, // Robin Sinepulse Wave (choiceId)
  model: true,
  color: true,
  stereoMode: true,
});

/**
 * Push non-native source values (MIDI Frequency, …) into Bias host feeders
 * that bridge host→native cables created at compile time.
 */
NodeLiveAudioProcessor.prototype.mixNativeShellPortCv = function mixNativeShellPortCv(nodeId, port) {
  const id = String(nodeId || "");
  const p = String(port || "");
  if (!id || !p) return 0;
  const key = typeof this.inputKey === "function" ? this.inputKey(id, p) : `${id}.${p}`;
  const conns = this.inputConnections?.get?.(key);
  if (!conns || !conns.length) return 0;
  let sum = 0;
  for (let i = 0; i < conns.length; i += 1) {
    const c = conns[i];
    if (typeof this.readEfficientModSourceSample === "function") {
      const raw = Number(this.readEfficientModSourceSample(c.sourceNode, c.sourcePort));
      sum += Number.isFinite(raw) ? raw : 0;
    } else {
      const out = this.nodeOutputs?.get?.(String(c.sourceNode));
      if (out && typeof out === "object") {
        const raw = Number(out[c.sourcePort] ?? out.Out ?? out.Bias ?? out.value);
        sum += Number.isFinite(raw) ? raw : 0;
      }
    }
  }
  return sum;
};

/**
 * Host controllers are not native DSP.
 * quantum — one value for the whole audio block (Bias). Mouse-only outs
 *   (knob, toggle, momentary Bias/Gate/Trigger). No audio-rate inlet.
 * inletMix — mouse signal is a sample block, and audio-rate inputs on the
 *   same port are spliced onto each destination inlet (mix_live_port).
 *   level: held for every sample in the block while the control is on.
 *   edge: first sample high on the down edge, then zeros.
 */
NodeLiveAudioProcessor.HOST_INLET_MIX = Object.freeze({
  keyboardController: Object.freeze({
    level: Object.freeze(["Gate"]),
    edge: Object.freeze(["Trigger"]),
  }),
  keyboard: Object.freeze({
    level: Object.freeze(["Gate"]),
    edge: Object.freeze(["Trigger"]),
  }),
  gridKeyboard: Object.freeze({
    level: Object.freeze(["Gate"]),
    edge: Object.freeze(["Trigger"]),
  }),
});

/**
 * Keyboard F / Pitch: host-filled per-sample blocks from the same stamped
 * events as Gate, so pitch steps on exactly the edge sample. Not inlet-mix
 * (keyboards have no F / Pitch inputs), so thru expansion ignores them.
 */
NodeLiveAudioProcessor.HOST_PITCH_BLOCK = Object.freeze({
  freq: Object.freeze(["f", "F", "Frequency", "\u0192"]),
  pitch: Object.freeze(["pitch", "Pitch"]),
});

NodeLiveAudioProcessor.hostPitchBlockKind = function hostPitchBlockKind(type, port) {
  if (!NodeLiveAudioProcessor.HOST_INLET_MIX[String(type || "")]) return "";
  const name = String(port || "");
  const spec = NodeLiveAudioProcessor.HOST_PITCH_BLOCK;
  if (spec.freq.indexOf(name) >= 0) return "freq";
  if (spec.pitch.indexOf(name) >= 0) return "pitch";
  return "";
};

NodeLiveAudioProcessor.hostInletMixSpec = function hostInletMixSpec(type) {
  return NodeLiveAudioProcessor.HOST_INLET_MIX[String(type || "")] || null;
};

NodeLiveAudioProcessor.hostInletMixPorts = function hostInletMixPorts(type) {
  const spec = NodeLiveAudioProcessor.hostInletMixSpec(type);
  if (!spec) return null;
  return spec.level.concat(spec.edge);
};

NodeLiveAudioProcessor.hostInletMixKind = function hostInletMixKind(type, port) {
  const spec = NodeLiveAudioProcessor.hostInletMixSpec(type);
  if (!spec) return "";
  const name = String(port || "");
  if (spec.edge.indexOf(name) >= 0) return "edge";
  if (spec.level.indexOf(name) >= 0) return "level";
  return "";
};

NodeLiveAudioProcessor.prototype.expandControllerDigitalThruConnections = function expandControllerDigitalThruConnections(
  connections,
) {
  const list = Array.isArray(connections) ? connections.slice() : [];
  const nodes = this.nodes;
  if (!nodes || typeof nodes.get !== "function" || !list.length) {
    return list;
  }

  const byCtrl = new Map();
  const ensure = (id, port) => {
    const key = `${id}\0${port}`;
    let entry = byCtrl.get(key);
    if (!entry) {
      entry = { id: String(id), port: String(port), ins: [], outs: [] };
      byCtrl.set(key, entry);
    }
    return entry;
  };

  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    const src = String(c?.sourceNode || "");
    const dst = String(c?.destinationNode || "");
    const sp = String(c?.sourcePort || "");
    const dp = String(c?.destinationPort || "");
    if (!src || !dst || !sp || !dp) continue;
    const srcType = String(nodes.get(src)?.type || "");
    const dstType = String(nodes.get(dst)?.type || "");
    const dstPorts = NodeLiveAudioProcessor.hostInletMixPorts(dstType);
    if (dstPorts && dstPorts.indexOf(dp) >= 0) {
      ensure(dst, dp).ins.push({ sourceNode: src, sourcePort: sp });
    }
    const srcPorts = NodeLiveAudioProcessor.hostInletMixPorts(srcType);
    if (srcPorts && srcPorts.indexOf(sp) >= 0) {
      ensure(src, sp).outs.push({ destinationNode: dst, destinationPort: dp });
    }
  }

  const seen = new Set();
  const mark = (a, b, c, d) => `${a}\0${b}\0${c}\0${d}`;
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    seen.add(mark(
      String(c?.sourceNode || ""),
      String(c?.sourcePort || ""),
      String(c?.destinationNode || ""),
      String(c?.destinationPort || ""),
    ));
  }

  const extra = [];
  byCtrl.forEach((entry) => {
    for (let ii = 0; ii < entry.ins.length; ii += 1) {
      const inn = entry.ins[ii];
      for (let oi = 0; oi < entry.outs.length; oi += 1) {
        const out = entry.outs[oi];
        if (String(out.destinationNode) === entry.id) continue;
        const k = mark(
          inn.sourceNode,
          inn.sourcePort,
          out.destinationNode,
          out.destinationPort,
        );
        if (seen.has(k)) continue;
        seen.add(k);
        extra.push({
          sourceNode: inn.sourceNode,
          sourcePort: inn.sourcePort,
          destinationNode: out.destinationNode,
          destinationPort: out.destinationPort,
          _controllerDigitalThru: true,
          _viaNode: entry.id,
          _viaPort: entry.port,
        });
      }
    }
  });

  return extra.length ? list.concat(extra) : list;
};

/**
 * After native outs are published, Keyboard Gate/Trigger out = key + Σ ins.
 * Early sidecar publishes key-only so host CV feeders do not double-count thru
 * legs that expandControllerDigitalThruConnections already wired natively.
 */
NodeLiveAudioProcessor.prototype.refreshControllerDigitalThruOuts = function refreshControllerDigitalThruOuts() {
  if (!this.nodes || typeof this.nodes.entries !== "function") return;
  const clamp11 = (x) => (x > 1 ? 1 : x < -1 ? -1 : x);

  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    const ports = NodeLiveAudioProcessor.hostInletMixPorts(type);
    if (!ports) continue;
    const nid = String(id);
    const prev = this.nodeOutputs?.get?.(nid);
    if (!prev || typeof prev !== "object") continue;
    const next = { ...prev };
    let changed = false;
    for (let pi = 0; pi < ports.length; pi += 1) {
      const port = ports[pi];
      const keyOnly = Number(prev[`${port}Key`]);
      const base = Number.isFinite(keyOnly) ? keyOnly : Number(prev[port]) || 0;
      const keyName = typeof this.inputKey === "function"
        ? this.inputKey(nid, port)
        : `${nid}.${port}`;
      const list = this.inputConnections?.get?.(keyName);
      let thru = 0;
      if (Array.isArray(list) && list.length) {
        for (let i = 0; i < list.length; i += 1) {
          const c = list[i];
          const src = this.nodeOutputs?.get?.(String(c?.sourceNode || ""));
          if (!src || typeof src !== "object") continue;
          const v = Number(src[String(c?.sourcePort || "")]);
          if (Number.isFinite(v)) thru += v;
        }
      }
      const mixed = clamp11(base + thru);
      if (next[port] !== mixed) {
        next[port] = mixed;
        changed = true;
      }
    }
    if (changed) this.nodeOutputs.set(nid, next);
  }
};

NodeLiveAudioProcessor.prototype.hostCvControllerBiasKey = function hostCvControllerBiasKey(node, port) {
  const type = String(node?.type || "");
  const sp = String(port || "");
  if (
    type === "knob"
    || type === "pluginSlider"
    || type === "toggleButton"
    || type === "momentaryButton"
    || type === "playerMode"
  ) {
    if (sp === "Bias" || sp === "Out" || sp === "Ext Out" || sp === "offset" || sp === "value") {
      return "offset";
    }
    return "";
  }
  if (type === "pitchModWheel") {
    if (sp === "Pitch" || sp === "Pitch Wheel") return "pitch";
    if (sp === "Mod" || sp === "Mod Wheel") return "mod";
    return "";
  }
  return "";
};

/** Chase only knob/slider/buttons/wheels. Off, type none, or internal time 0 snaps. */
NodeLiveAudioProcessor.prototype.hostCvFeederSmoothSpec = function hostCvFeederSmoothSpec(feed) {
  const snap = { mode: 3, type: 3, samples: 0, key: "" };
  if (!feed || feed.keyTrackMaskFeeder || feed.scaleMaskFeeder) return snap;
  const node = this.nodes?.get?.(String(feed.sourceNode || ""));
  const key = this.hostCvControllerBiasKey(node, feed.sourcePort);
  if (!key) return snap;
  const defaults = {
    smoothingMode: "internal",
    smoothingSeconds: 0.0333,
    smoothingType: "linear",
  };
  let defParam = null;
  const defs = typeof nodeGraphModuleDefinitions !== "undefined"
    ? nodeGraphModuleDefinitions
    : null;
  const list = defs?.[String(node?.type || "")]?.parameters;
  if (Array.isArray(list)) {
    defParam = list.find((item) => item && item.key === key) || null;
  }
  const meta = {
    ...defaults,
    ...(defParam || {}),
    ...(node?.paramMeta?.[key] || {}),
  };
  let mode = this.nativeGraphSmoothModeFromMeta?.(meta) ?? 0;
  let type = this.nativeGraphSmoothTypeFromMeta?.(meta) ?? 1;
  let samples = this.nativeGraphSmoothTimeSamplesFromMeta?.(meta) || 0;
  if (mode === 3) samples = 0;
  if (mode === 3 || type === 3 || (mode === 0 && !(samples > 0))) {
    return { mode: 3, type: 3, samples: 0, key };
  }
  return { mode, type, samples, key };
};

NodeLiveAudioProcessor.prototype.applyNativeHostCvFeederSmoothing = function applyNativeHostCvFeederSmoothing(
  native,
  feed,
  spec,
  paramId,
  value,
) {
  const hash = feed?.hash || feed?.feedHash;
  if (!hash || !spec) return false;
  const token = `${spec.mode}\0${spec.type}\0${spec.samples}`;
  const node = this.nodes?.get?.(String(feed.sourceNode || ""));
  const snapList = node?._pendingSnapParams;
  const shouldSnap = Boolean(spec.key)
    && Array.isArray(snapList)
    && snapList.indexOf(spec.key) >= 0;
  const pushSpec = (mode, type, samples) => {
    this.pushNativeGraphSmoothType(native, hash, paramId, type);
    this.pushNativeGraphSmoothMode(native, hash, paramId, mode);
    this.pushNativeGraphSmoothTime(native, hash, paramId, samples);
  };
  if (shouldSnap) {
    this.pushNativeGraphParam(native, hash, paramId, value);
    this.snapNativeGraphParam(native, hash, paramId);
    feed._hostCvValue = value;
    feed._hostCvValueSeen = true;
    feed._hostCvSmoothToken = token;
    return true;
  }
  if (feed._hostCvSmoothToken !== token) {
    pushSpec(spec.mode, spec.type, spec.samples);
    feed._hostCvSmoothToken = token;
  }
  return false;
};

/**
 * Host feeder for one controller port.
 * inletMix ports (HOST_INLET_MIX) use a host-filled AudioInput block.
 * Every other controller port is quantum: one snapped Bias value for the block.
 */
NodeLiveAudioProcessor.prototype.nativeHostCvFeederKind = function nativeHostCvFeederKind(
  srcId,
  srcPort,
  biasTypeId,
) {
  const blockTypeId = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS?.audioInput;
  if (
    blockTypeId
    && typeof this.efficientModSourceIsSampleBlock === "function"
    && this.efficientModSourceIsSampleBlock(srcId, srcPort)
  ) {
    return { typeId: blockTypeId, sampleBlock: true };
  }
  return { typeId: biasTypeId, sampleBlock: false };
};

NodeLiveAudioProcessor.prototype.efficientModSourceIsSampleBlock = function efficientModSourceIsSampleBlock(srcId, srcPort) {
  const type = String(this.nodes?.get?.(String(srcId))?.type || "");
  return NodeLiveAudioProcessor.hostInletMixKind(type, srcPort) !== ""
    || NodeLiveAudioProcessor.hostPitchBlockKind(type, srcPort) !== ""
    // Toggle / Momentary Trigger: controller-efficient-sidecar.js.
    || (typeof this.controllerButtonIsSampleBlock === "function"
      && this.controllerButtonIsSampleBlock(srcId, srcPort));
};

NodeLiveAudioProcessor.prototype.readEfficientModSourceBlock = function readEfficientModSourceBlock(srcId, srcPort, view) {
  if (!this.efficientModSourceIsSampleBlock(srcId, srcPort) || !view?.length) return false;
  if (
    typeof this.controllerButtonIsSampleBlock === "function"
    && this.controllerButtonIsSampleBlock(srcId, srcPort)
  ) {
    return this.readControllerButtonBlock(srcId, srcPort, view);
  }
  const type = String(this.nodes?.get?.(String(srcId))?.type || "");
  const kind = NodeLiveAudioProcessor.hostInletMixKind(type, srcPort)
    || NodeLiveAudioProcessor.hostPitchBlockKind(type, srcPort);
  // This quantum's plan (prepareKeyboardEventBlock), written for the current
  // process_block window [base, base + len).
  const st = typeof this.keyboardEventStateFor === "function" ? this.keyboardEventStateFor(srcId) : null;
  const plan = st?.plan || null;
  const base = Math.max(0, Number(this._keyboardChunkStart) || 0);
  const chunkFrames = Number(this._keyboardChunkFrames);
  const len = chunkFrames > 0 ? Math.min(view.length, chunkFrames) : view.length;
  for (let j = len; j < view.length; j += 1) view[j] = 0;
  if (kind === "freq" || kind === "pitch") {
    // Steps on the exact edge sample, held otherwise; no glide.
    const isHz = kind === "freq";
    const edges = plan ? plan.edges : [];
    let v = isHz
      ? (plan ? plan.startHz : st?.hz)
      : (plan ? plan.startMidi : st?.midi);
    if (!(Number.isFinite(v)) || (!st && !plan)) {
      const types = String(this.nodes?.get?.(String(srcId))?.type || "");
      const sig = types === "keyboardController"
        ? this.midiKeyboardSignal
        : this.keyboardSignalByNode?.get?.(String(srcId));
      const m = Number(sig?.midi);
      let hz = Number(sig?.frequency);
      if (!(hz > 0) && Number.isFinite(m)) hz = 440 * (2 ** ((m - 69) / 12));
      v = isHz ? (Number.isFinite(hz) && hz > 0 ? hz : 0) : (Number.isFinite(m) ? m : 0);
    }
    let e = 0;
    for (let j = 0; j < len; j += 1) {
      const at = base + j;
      while (e < edges.length && edges[e].off <= at) {
        const nv = isHz ? edges[e].hz : edges[e].midi;
        if (Number.isFinite(nv)) v = nv;
        e += 1;
      }
      view[j] = v;
    }
  } else if (kind === "level") {
    const edges = plan ? plan.edges : [];
    let level = plan
      ? (plan.startGate ? plan.startVel : 0)
      : (st?.gate ? st.vel : 0);
    let e = 0;
    for (let j = 0; j < len; j += 1) {
      const at = base + j;
      while (e < edges.length && edges[e].off <= at) {
        level = edges[e].gate ? edges[e].vel : 0;
        e += 1;
      }
      view[j] = level;
    }
  } else {
    for (let j = 0; j < len; j += 1) view[j] = 0;
    // Trigger: exactly one sample per strike, at its offset in this window.
    const pulses = plan ? plan.pulses : [];
    for (let p = 0; p < pulses.length; p += 1) {
      const at = pulses[p].off - base;
      if (at < 0 || at >= len) continue;
      view[at] = pulses[p].vel > 0 ? pulses[p].vel : 1;
    }
  }
  return true;
};

/**
 * Mono buf of a sample-block feeder (Float64Array, max block frames) or null.
 * Cached on the feed record, not nativeGraphPortViewCache: surgical rewires
 * remove + re-add feeders under the same hash in a new node slot, so a
 * hash-keyed view would keep writing the dead slot. Feed records are rebuilt
 * with every rewire, so this cache dies with them.
 */
NodeLiveAudioProcessor.prototype.nativeHostCvSampleBlockView = function nativeHostCvSampleBlockView(feed) {
  const feedHash = feed?.hash || feed?.feedHash;
  const native = this.nativeGraph;
  const memory = native?.memory;
  if (!feedHash || !memory?.buffer || !this.nativeGraphHandle || !native.soemdsp_graph_node_port_ptr) {
    return null;
  }
  const hit = feed._sampleBlockView;
  if (hit && hit.memory === memory.buffer && hit.handle === this.nativeGraphHandle) return hit.view;
  const rawMax = Number(native.soemdsp_graph_max_block_frames?.());
  const maxBlock = Number.isFinite(rawMax) && rawMax >= 1 ? Math.floor(rawMax) : 128;
  let ptr = 0;
  try {
    ptr = native.soemdsp_graph_node_port_ptr(
      this.nativeGraphHandle,
      feedHash,
      NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO,
    ) | 0;
  } catch (_e) {
    return null;
  }
  if (!ptr) return null;
  const view = new Float64Array(memory.buffer, ptr, maxBlock);
  feed._sampleBlockView = { memory: memory.buffer, handle: this.nativeGraphHandle, view };
  return view;
};

/** Write this window's per-sample block (Keyboard Gate edges + 1-sample Triggers at their offsets). */
NodeLiveAudioProcessor.prototype.writeNativeHostCvSampleBlock = function writeNativeHostCvSampleBlock(feed) {
  const view = this.nativeHostCvSampleBlockView(feed);
  if (!view) return;
  if (
    typeof this.readEfficientModSourceBlock === "function"
    && this.readEfficientModSourceBlock(feed.sourceNode, feed.sourcePort, view)
  ) {
    return;
  }
  view.fill(0);
};

/** Later process_block chunks of one quantum (oversampling): rewrite sample-block feeders for that window. */
NodeLiveAudioProcessor.prototype.writeNativeHostCvSampleBlocksChunk = function writeNativeHostCvSampleBlocksChunk() {
  const feeders = this._nativeHostCvFeeders;
  if (!Array.isArray(feeders) || !feeders.length) return;
  for (let i = 0; i < feeders.length; i += 1) {
    const feed = feeders[i];
    if (!feed?.sampleBlock) continue;
    this.writeNativeHostCvSampleBlock(feed);
  }
};

/**
 * After every process_block chunk: zero sample-block feeders so a pulse never
 * repeats (later chunks of a long host block, or quanta where the sync is
 * skipped — process_block does not clear AudioInput bufs).
 */
NodeLiveAudioProcessor.prototype.clearNativeHostCvSampleBlocks = function clearNativeHostCvSampleBlocks() {
  const feeders = this._nativeHostCvFeeders;
  if (!Array.isArray(feeders) || !feeders.length) return;
  for (let i = 0; i < feeders.length; i += 1) {
    const feed = feeders[i];
    if (!feed?.sampleBlock) continue;
    const view = this.nativeHostCvSampleBlockView(feed);
    if (view) view.fill(0);
  }
};

NodeLiveAudioProcessor.prototype.syncNativeHostCvFeeders = function syncNativeHostCvFeeders() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const feeders = this._nativeHostCvFeeders;
  const native = this.nativeGraph;
  if (Array.isArray(feeders) && feeders.length) {
    const paramId = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    for (let i = 0; i < feeders.length; i += 1) {
      const feed = feeders[i];
      // Accept legacy surgical shape (feedHash) so Gate does not go silent.
      const feedHash = feed?.hash || feed?.feedHash;
      if (!feedHash) continue;
      let v = 0;
      if (feed?.keyTrackMaskFeeder) {
        const mask = this.mixNoteMask128(String(feed.destinationNode || ""), "KT");
        v = typeof noteMaskKeyTrackUnit === "function"
          ? noteMaskKeyTrackUnit(mask)
          : 0;
        this.pushNativeGraphParam(native, feedHash, paramId, v);
        continue;
      }
      // Toggle / Momentary Trigger: per-sample block (1 at [0] on the edge quantum).
      if (feed?.sampleBlock) {
        const srcType = String(this.nodes?.get?.(String(feed.sourceNode || ""))?.type || "");
        if (NodeLiveAudioProcessor.hostInletMixSpec(srcType)) {
          feed._keyboardBlockLate = true;
          continue;
        }
        this.writeNativeHostCvSampleBlock(feed);
        continue;
      }
      const sp = String(feed.sourcePort || "");
      const srcType = String(this.nodes?.get?.(String(feed.sourceNode || ""))?.type || "");
      const keySig = srcType === "keyboard" || srcType === "gridKeyboard"
        ? this.keyboardSignalByNode?.get?.(String(feed.sourceNode || ""))
        : (srcType === "keyboardController" ? this.midiKeyboardSignal : null);
      if (keySig && typeof keySig === "object") {
        const pl = sp.toLowerCase();
        if (pl === "f" || pl === "frequency" || sp === "\u0192") {
          let hz = Number(keySig.frequency);
          if (!(hz > 0)) {
            const midi = Number(keySig.midi);
            if (Number.isFinite(midi)) hz = 440 * (2 ** ((midi - 69) / 12));
          }
          v = Number.isFinite(hz) && hz > 0 ? hz : 0;
        } else if (pl === "pitch") {
          const midi = Number(keySig.midi);
          v = Number.isFinite(midi) ? midi : 0;
        } else if (typeof this.readEfficientModSourceSample === "function") {
          const raw = Number(this.readEfficientModSourceSample(feed.sourceNode, sp));
          v = Number.isFinite(raw) ? raw : 0;
        }
      } else if (typeof this.readEfficientModSourceSample === "function") {
        const raw = Number(this.readEfficientModSourceSample(feed.sourceNode, sp));
        v = Number.isFinite(raw) ? raw : 0;
      } else {
        const out = this.nodeOutputs?.get?.(String(feed.sourceNode));
        if (out && typeof out === "object") {
          const raw = Number(out[sp] ?? out.Frequency ?? out.Bias ?? out.Out ?? out.value);
          v = Number.isFinite(raw) ? raw : 0;
        }
      }
      const smoothSpec = typeof this.hostCvFeederSmoothSpec === "function"
        ? this.hostCvFeederSmoothSpec(feed)
        : null;
      const snappedNow = smoothSpec && typeof this.applyNativeHostCvFeederSmoothing === "function"
        ? this.applyNativeHostCvFeederSmoothing(native, feed, smoothSpec, paramId, v)
        : false;
      if (snappedNow) continue;
      if (feed._hostCvValueSeen && feed._hostCvValue === v) continue;
      feed._hostCvValueSeen = true;
      feed._hostCvValue = v;
      this.pushNativeGraphParam(native, feedHash, paramId, v);
    }
    for (let i = 0; i < feeders.length; i += 1) {
      const feed = feeders[i];
      if (!feed?._keyboardBlockLate) continue;
      this.writeNativeHostCvSampleBlock(feed);
    }
  }
  // Metamodule Amplitude inlet → attenuverter VCAs on Meta Out exits.
  // Unwired Amplitude = unity (1). Wired = sum of cables into shell Amplitude.
  const metaAmps = this._nativeMetaAmpVcas;
  if (Array.isArray(metaAmps) && metaAmps.length) {
    for (let i = 0; i < metaAmps.length; i += 1) {
      const vca = metaAmps[i];
      if (!vca?.hash || !vca.metaId) continue;
      const ampKey = typeof this.inputKey === "function"
        ? this.inputKey(vca.metaId, "Amplitude")
        : `${vca.metaId}.Amplitude`;
      const hasAmp = this.inputConnections?.has?.(ampKey);
      let level = 1;
      if (hasAmp) {
        level = this.mixNativeShellPortCv(vca.metaId, "Amplitude");
        if (!Number.isFinite(level)) level = 0;
      }
      this.pushNativeGraphParam(
        native,
        vca.hash,
        vca.paramId || NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_AMPLITUDE,
        level,
      );
    }
  }
};

/**
 * Arp Keys from Keyboard/Sequencer is a 128-key mask. Host→native Bias is
 * one float per block, so analog 3-chunk mux cannot assemble a chord
 * atomically (high MIDI notes stick from the previous chord). Push all
 * three chunks into the arp instance before process_block.
 */
NodeLiveAudioProcessor.prototype.mixNoteMask128 = function mixNoteMask128(nodeId, port) {
  const mask = typeof noteMaskCreate === "function" ? noteMaskCreate() : new Uint8Array(128);
  const id = String(nodeId || "");
  const p = String(port || "");
  if (!id || !p) return mask;
  const gather = (portName) => {
    const k = typeof this.inputKey === "function" ? this.inputKey(id, portName) : `${id}.${portName}`;
    const list = this.inputConnections?.get?.(k);
    return Array.isArray(list) ? list : [];
  };
  const keyPorts = p === "KT"
    ? ["KT"]
    : ((p === "Keys" || p === "Arp Keys" || p === "Scale")
      ? ["Keys", "Arp Keys", "Scale"]
      : [p]);
  const conns = [];
  const seen = new Set();
  for (let pi = 0; pi < keyPorts.length; pi += 1) {
    const list = gather(keyPorts[pi]);
    for (let i = 0; i < list.length; i += 1) {
      const c = list[i];
      const k = `${c.sourceNode}.${c.sourcePort}->${c.destinationPort}`;
      if (seen.has(k)) continue;
      seen.add(k);
      conns.push(c);
    }
  }
  if (!conns.length) return mask;
  const orIn = (src) => {
    if (!(src instanceof Uint8Array)) return;
    if (typeof noteMaskOr === "function") {
      const next = noteMaskOr(mask, src);
      mask.set(next);
      return;
    }
    for (let i = 0; i < 128; i += 1) {
      if (src[i]) mask[i] = 1;
    }
  };
  for (let i = 0; i < conns.length; i += 1) {
    const out = this.nodeOutputs?.get?.(String(conns[i].sourceNode || ""));
    if (!out || typeof out !== "object") continue;
    const sp = String(conns[i].sourcePort || "");
    if (sp === "Play Keys" || sp === "Keys") orIn(out.playMask || out.keysMask || out.playKeysMask);
    else if (sp === "Arp Keys") orIn(out.arpMask || out.scaleMask);
    else if (sp === "Chord Memory") orIn(out.chordMask || out.chordPlayMask);
    else if (sp === "Scale") {
      if (out.scaleMask instanceof Uint8Array) orIn(out.scaleMask);
      else if (typeof noteMaskScaleOutFromNode === "function"
        || typeof noteMaskFromPitchClassBits === "function") {
        const bits = typeof noteMaskResolveScaleBits === "function"
          ? noteMaskResolveScaleBits(out.Scale ?? out.scale ?? out.Mono)
          : (Math.round(Number(out.Scale ?? out.Mono)) & 0xFFF);
        if (!bits) continue;
        const srcNode = this.nodes?.get?.(String(conns[i].sourceNode || ""));
        if (typeof noteMaskScaleOutFromNode === "function") {
          orIn(noteMaskScaleOutFromNode(srcNode, bits));
        } else {
          orIn(noteMaskFromPitchClassBits(bits));
        }
      }
    }
  }
  return mask;
};

/**
 * Scale is a noteMask128 bus (same family as Play/Arp/Chord Keys).
 * Fold lit MIDI notes via n%12 → 12-bit pitch-class mask, then Bias-feed
 * each Scale consumer's Mono inlet. One path for Keys→Scale and Scale→Scale.
 */
NodeLiveAudioProcessor.prototype.syncNativeScaleMasks = function syncNativeScaleMasks() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const feeders = this._nativeScaleFeeders;
  if (!Array.isArray(feeders) || !feeders.length) return;
  const native = this.nativeGraph;
  const paramId = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
  for (let i = 0; i < feeders.length; i += 1) {
    const feed = feeders[i];
    const feedHash = feed?.hash || feed?.feedHash;
    const dstId = String(feed?.destinationNode || "");
    if (!feedHash || !dstId) continue;
    const mask = this.mixNoteMask128(dstId, "Scale");
    const bits = typeof noteMaskPitchClassBits === "function"
      ? noteMaskPitchClassBits(mask)
      : 0;
    this.pushNativeGraphParam(native, feedHash, paramId, bits);
  }
};

NodeLiveAudioProcessor.prototype.syncNativeArpNoteMasks = function syncNativeArpNoteMasks() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_arp_set_chunks || !native.soemdsp_graph_node_native_handle) return;
  for (const [id, node] of this.nodes) {
    if (String(node?.type || "") !== "arp") continue;
    const hash = typeof this.fnv1aHash32 === "function"
      ? this.fnv1aHash32(String(id))
      : 0;
    let handle = 0;
    try {
      handle = native.soemdsp_graph_node_native_handle(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      handle = 0;
    }
    if (!(handle > 0)) continue;
    const mask = this.mixNoteMask128(id, "Arp Keys");
    const chunks = typeof noteMaskPackChunks === "function"
      ? noteMaskPackChunks(mask)
      : { c0: 0, c1: 0, c2: 0 };
    native.soemdsp_arp_set_chunks(handle, chunks.c0 || 0, chunks.c1 || 0, chunks.c2 || 0);
    if (typeof native.soemdsp_arp_set_override_midi === "function") {
      const over = this._arpOverrideByNode?.get?.(String(id));
      native.soemdsp_arp_set_override_midi(handle, Number.isFinite(Number(over)) ? (over | 0) : -1);
    }
  }
};

NodeLiveAudioProcessor.prototype.syncNativeGravityWalkerNoteMasks = function syncNativeGravityWalkerNoteMasks() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_gravity_walker_set_chunks || !native.soemdsp_graph_node_native_handle) return;
  for (const [id, node] of this.nodes) {
    if (String(node?.type || "") !== "gravityWalker") continue;
    const hash = typeof this.fnv1aHash32 === "function"
      ? this.fnv1aHash32(String(id))
      : 0;
    let handle = 0;
    try {
      handle = native.soemdsp_graph_node_native_handle(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      handle = 0;
    }
    if (!(handle > 0)) continue;
    const mask = this.mixNoteMask128(id, "Arp Keys");
    const chunks = typeof noteMaskPackChunks === "function"
      ? noteMaskPackChunks(mask)
      : { c0: 0, c1: 0, c2: 0 };
    native.soemdsp_gravity_walker_set_chunks(handle, chunks.c0 || 0, chunks.c1 || 0, chunks.c2 || 0);
    if (typeof native.soemdsp_gravity_walker_set_override_midi === "function") {
      const over = this._arpOverrideByNode?.get?.(String(id));
      native.soemdsp_gravity_walker_set_override_midi(
        handle,
        Number.isFinite(Number(over)) ? (over | 0) : -1,
      );
    }
  }
};


NodeLiveAudioProcessor.prototype.syncNativeArpFacesAndMonophony = function syncNativeArpFacesAndMonophony() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!this._arpPolyTables) this._arpPolyTables = new Map();
  if (!this._arpFaceFp) this._arpFaceFp = new Map();
  const live = new Set();
  const gravityLive = new Set();
  for (const [id, node] of this.nodes) {
    if (String(node?.type || "") !== "arp") continue;
    const nid = String(id);
    live.add(nid);
    const hash = this.fnv1aHash32(nid);
    let handle = 0;
    try {
      handle = native.soemdsp_graph_node_native_handle?.(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      handle = 0;
    }
    const mask = this.mixNoteMask128(nid, "Arp Keys");
    const oct = Math.round(Number(node?.params?.octaveOffset) || 0);
    const notes = [];
    if (mask instanceof Uint8Array) {
      for (let m = 0; m < 128; m += 1) {
        if (!mask[m]) continue;
        let midi = m + oct * 12;
        if (midi < 0) midi = 0;
        if (midi > 127) midi = 127;
        notes.push(midi);
      }
    }
    let play = -1;
    let gate = 0;
    if (handle > 0) {
      if (typeof native.soemdsp_arp_play_midi === "function") {
        play = native.soemdsp_arp_play_midi(handle) | 0;
      }
      if (typeof native.soemdsp_arp_gate === "function") {
        gate = Number(native.soemdsp_arp_gate(handle)) > 0 ? 1 : 0;
      }
    }
    const table = typeof polyphonyCreateTable === "function"
      ? polyphonyCreateTable()
      : new Uint8Array(128);
    const playMask = typeof noteMaskCreate === "function" ? noteMaskCreate() : new Uint8Array(128);
    if (gate && play >= 0 && play <= 127) {
      table[play] = 100;
      if (typeof noteMaskSet === "function") noteMaskSet(playMask, play, true);
      else playMask[play] = 1;
    }
    this._arpPolyTables.set(nid, table);
    const prev = this.nodeOutputs.get(nid);
    const phaseOn = this.midiKeyboardHeldKeysPhase | 0;
    const playTx = typeof noteMaskTransmit === "function"
      ? noteMaskTransmit(playMask, phaseOn)
      : (typeof polyphonyTableWireSample === "function" ? polyphonyTableWireSample(table) : 0);
    this.nodeOutputs.set(nid, {
      ...(prev && typeof prev === "object" ? prev : {}),
      "Play Keys": playTx,
      playMask,
      Monophony: typeof polyphonyTableWireSample === "function"
        ? polyphonyTableWireSample(table)
        : 0,
    });
    let fp = `${play}:${gate}:`;
    for (let i = 0; i < notes.length; i += 1) fp += `${notes[i]},`;
    if (fp !== this._arpFaceFp.get(nid)) {
      this._arpFaceFp.set(nid, fp);
      try {
        this.port.postMessage({
          type: "arpFace",
          nodeId: nid,
          notes,
          play: gate ? play : -1,
        });
      } catch (_e) { /* ignore */ }
    }
  }

  // Gravity Walker uses the same piano-key face, but its displayed pool is
  // the expanded/voicing-rotated Keys pool and its playhead is the current
  // MIDI pitch published by the native node.
  for (const [id, node] of this.nodes) {
    if (String(node?.type || "") !== "gravityWalker") continue;
    const nid = String(id);
    gravityLive.add(nid);
    const mask = this.mixNoteMask128(nid, "Arp Keys");
    const held = [];
    if (mask instanceof Uint8Array) {
      for (let midi = 0; midi < 128; midi += 1) {
        if (mask[midi]) held.push(midi);
      }
    }
    const octaves = Math.max(0, Math.min(4, Math.round(Number(node?.params?.octaves) || 0)));
    const notes = [];
    for (let i = 0; i < held.length; i += 1) {
      for (let octave = 0; octave <= octaves; octave += 1) {
        const midi = held[i] + octave * 12;
        if (midi >= 0 && midi <= 127) notes.push(midi);
      }
    }
    notes.sort((a, b) => a - b);
    const uniqueNotes = [];
    for (let i = 0; i < notes.length; i += 1) {
      if (uniqueNotes[uniqueNotes.length - 1] !== notes[i]) uniqueNotes.push(notes[i]);
    }
    const out = this.nodeOutputs.get(nid);
    const gate = Number(out?.Gate ?? out?.Left) > 0 ? 1 : 0;
    const pitch = Number(out?.pitch);
    let play = -1;
    if (gate && Number.isFinite(pitch) && uniqueNotes.length) {
      let bestDistance = Infinity;
      for (let i = 0; i < uniqueNotes.length; i += 1) {
        const distance = Math.abs(uniqueNotes[i] - pitch);
        if (distance < bestDistance) {
          bestDistance = distance;
          play = uniqueNotes[i];
        }
      }
    }
    let fp = `${play}:${gate}:`;
    for (let i = 0; i < uniqueNotes.length; i += 1) fp += `${uniqueNotes[i]},`;
    if (fp !== this._arpFaceFp.get(nid)) {
      this._arpFaceFp.set(nid, fp);
      try {
        this.port.postMessage({
          type: "arpFace",
          nodeId: nid,
          notes: uniqueNotes,
          play: gate ? play : -1,
        });
      } catch (_e) { /* ignore */ }
    }
  }

  for (const id of [...this._arpPolyTables.keys()]) {
    if (!live.has(id)) {
      this._arpPolyTables.delete(id);
    }
  }
  for (const id of [...this._arpFaceFp.keys()]) {
    if (!live.has(id) && !gravityLive.has(id)) {
      this._arpFaceFp.delete(id);
    }
  }
};

/** Cached: patch contains at least one metamodule shell. */
NodeLiveAudioProcessor.prototype.patchHasMetamodule = function patchHasMetamodule() {
  if (this._patchHasMetamodule === true || this._patchHasMetamodule === false) {
    return this._patchHasMetamodule;
  }
  let has = false;
  for (const node of this.nodes.values()) {
    if (String(node?.type || "") === "metamodule") {
      has = true;
      break;
    }
  }
  this._patchHasMetamodule = has;
  return has;
};

/**
 * Walk a Meta-internal cable across every voice circuit (same slot on src and
 * dst). Sum to a shell bus. Never fan one circuit into another.
 */
NodeLiveAudioProcessor.prototype.forEachNativeVoiceCircuitPair = function forEachNativeVoiceCircuitPair(
  srcId,
  dstId,
  visit,
) {
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  const byBase = new Map();
  for (let i = 0; i < lanes.length; i += 1) {
    const lane = lanes[i];
    if (lane?.baseId) byBase.set(String(lane.baseId), lane);
  }
  const srcLane = byBase.get(String(srcId || ""));
  const dstLane = byBase.get(String(dstId || ""));
  if (srcLane && dstLane && srcLane.metaId === dstLane.metaId) {
    const n = Math.min(srcLane.voiceIds.length, dstLane.voiceIds.length);
    for (let v = 0; v < n; v += 1) visit(srcLane.voiceIds[v], dstLane.voiceIds[v]);
    return;
  }
  if (srcLane && !dstLane) {
    for (let v = 0; v < srcLane.voiceIds.length; v += 1) visit(srcLane.voiceIds[v], dstId);
    return;
  }
  if (!srcLane && dstLane) {
    visit(srcId, dstLane.voiceIds[0]);
    return;
  }
  visit(srcId, dstId);
};

const META_VOICE_FACE_TYPES = {
  metamodule: 1,
  metamoduleIn: 1,
  metamoduleOut: 1,
  voiceFrequency: 1,
  voiceGate: 1,
  voiceTrigger: 1,
  voiceIdle: 1,
};

/**
 * Compile each Voices Meta as N sealed circuits.
 * Owned modules + cables + param-mods stay inside slot v.
 * Face knobs/inputs are shared. Voice Inc/Gate/Trigger are per-slot
 * feeders. Circuits mix only at Meta Out.
 */
NodeLiveAudioProcessor.prototype.compileNativeMetaVoiceCircuits = function compileNativeMetaVoiceCircuits(ctx) {
  const native = ctx?.native || this.nativeGraph;
  const connectOne = ctx?.connectOne;
  const hashById = ctx?.hashById;
  const typeById = ctx?.typeById;
  const idSet = ctx?.idSet;
  if (!native || typeof connectOne !== "function") {
    return { cables: 0, mods: 0 };
  }
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  const byBase = new Map();
  for (let i = 0; i < lanes.length; i += 1) {
    if (lanes[i]?.baseId) byBase.set(String(lanes[i].baseId), lanes[i]);
  }
  const connections = Array.isArray(ctx?.connections)
    ? ctx.connections
    : (Array.isArray(this._planConnections) ? this._planConnections : []);
  let cables = 0;
  for (let ci = 0; ci < connections.length; ci += 1) {
    const c = connections[ci];
    const srcLane = byBase.get(String(c?.sourceNode || ""));
    const dstLane = byBase.get(String(c?.destinationNode || ""));
    if (!srcLane || !dstLane || srcLane.metaId !== dstLane.metaId) continue;
    const n = Math.min(srcLane.voiceIds.length, dstLane.voiceIds.length);
    for (let v = 0; v < n; v += 1) {
      if (connectOne(
        srcLane.voiceIds[v],
        String(c.sourcePort || ""),
        dstLane.voiceIds[v],
        String(c.destinationPort || ""),
      )) cables += 1;
    }
  }
  let mods = 0;
  const modsMap = this.modulationConnections;
  if (
    modsMap
    && typeof modsMap.forEach === "function"
    && typeof native.soemdsp_graph_add_param_mod_edge === "function"
  ) {
    const P = NodeLiveAudioProcessor;
    const keyIds = P.NATIVE_GRAPH_PARAM_KEY_IDS || {};
    const discrete = P.NATIVE_GRAPH_DISCRETE_PARAMS || {};
    modsMap.forEach((list, modKey) => {
      const keyStr = String(modKey || "");
      const dot = keyStr.lastIndexOf(".");
      if (dot < 0) return;
      const dstId = keyStr.slice(0, dot);
      const paramKey = keyStr.slice(dot + 1);
      const dstLane = byBase.get(dstId);
      const dstType = String(typeById?.get?.(dstId) || dstLane?.type || "");
      const continuousPitchManagerOverride = dstType === "pitchManager"
        && (paramKey === "octave" || paramKey === "semitones");
      const continuousFreqManagerOverride = dstType === "fm"
        && (paramKey === "octave" || paramKey === "semitones");
      if (!dstLane || (discrete[paramKey] && !continuousPitchManagerOverride && !continuousFreqManagerOverride)) return;
      const paramId = this.requireNativeParamIdForMod(dstType, paramKey);
      if (!Number.isFinite(paramId)) return;
      const arr = Array.isArray(list) ? list : [];
      for (let i = 0; i < arr.length; i += 1) {
        const srcId = String(arr[i]?.sourceNode || "");
        const srcPort = String(arr[i]?.sourcePort || "");
        const srcLane = byBase.get(srcId);
        if (!srcLane || srcLane.metaId !== dstLane.metaId) continue;
        if (!idSet?.has?.(srcId)) continue;
        const srcPortId = this.mapNativeGraphSrcPortId(srcPort, typeById?.get?.(srcId), srcId);
        if (!Number.isFinite(srcPortId) || srcPortId < 0) continue;
        const n = Math.min(srcLane.voiceIds.length, dstLane.voiceIds.length);
        for (let v = 0; v < n; v += 1) {
          try {
            const rc = native.soemdsp_graph_add_param_mod_edge(
              this.nativeGraphHandle,
              this.fnv1aHash32(srcLane.voiceIds[v]),
              srcPortId | 0,
              this.fnv1aHash32(dstLane.voiceIds[v]),
              paramId | 0,
            ) | 0;
            if (rc === 0) {
              mods += 1;
              ctx?.liveParamModKeys?.add?.(
                `${dstLane.voiceIds[v]}\0${paramKey}\0${srcLane.voiceIds[v]}\0${srcPort}`,
              );
            } else {
              this.reportNativeWireFailure(`voice modulation ${srcLane.voiceIds[v]}.${srcPort} -> ${dstLane.voiceIds[v]}.${paramKey}`, rc);
            }
          } catch (_e) {
            this.reportNativeWireFailure(`voice modulation ${srcLane.voiceIds[v]}.${srcPort} -> ${dstLane.voiceIds[v]}.${paramKey}`, "exception");
          }
        }
      }
    });
  }
  this._nativeVoiceCircuitPairs = cables;
  this._nativeVoiceCircuitMods = mods;
  return { cables, mods };
};

/**
 * Tag Meta Voices clones with VoiceManager slot indices and bind the VM to the
 * graph. process_block then steps only Sustaining + Releasing slots.
 */
NodeLiveAudioProcessor.prototype.bindNativeMetaVoiceProcessSlots = function bindNativeMetaVoiceProcessSlots(force) {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_set_node_voice_slot || !native?.soemdsp_graph_set_voice_manager) {
    return;
  }
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  if (!lanes.length) return;
  const h = this.ensureVoiceManager?.() | 0;
  if (!(h > 0)) return;
  // Bind once per compile (or when forced). Re-tagging every quantum used to
  // reset voiceSilent and leave Available Hypersaw buffers in the mix.
  if (!force && this._nativeMetaVoiceSlotsBound && this._nativeMetaVoiceSlotsVm === h) {
    return;
  }
  try {
    native.soemdsp_graph_set_voice_manager(this.nativeGraphHandle, h);
  } catch (_e) { /* keep audio */ }
  for (let li = 0; li < lanes.length; li += 1) {
    const ids = lanes[li]?.voiceIds || [];
    for (let v = 0; v < ids.length; v += 1) {
      const id = String(ids[v] || "");
      if (!id) continue;
      try {
        native.soemdsp_graph_set_node_voice_slot(
          this.nativeGraphHandle,
          this.fnv1aHash32(id),
          v,
        );
      } catch (_e) { /* ignore */ }
    }
  }
  this._nativeMetaVoiceSlotsBound = true;
  this._nativeMetaVoiceSlotsVm = h;
};

/** After DSP: isIdle on envelope clones frees Releasing slots. */
NodeLiveAudioProcessor.prototype.syncNativeVoiceIdleCleanup = function syncNativeVoiceIdleCleanup(frames) {
  const native = this.nativeGraph;
  const h = this._voiceManagerHandle | 0;
  if (!(h > 0) || !native?.soemdsp_voice_manager_clean_slot) return;
  const poly = native.soemdsp_voice_manager_polyphony?.(h) | 0;
  if (!(poly > 0)) return;
  const n = Math.max(1, frames | 0);
  const idle = new Array(poly).fill(false);
  const P = NodeLiveAudioProcessor;
  const envTypes = {
    pingEnvelope: 1,
    powerDecay: 1,
    exponentialSkew: 1,
    hyperbolicDecay: 1,
    robinLeakyEnvelope: 1,
    exponentialMix: 1,
    ellipsoidDecay: 1,
    expAdsr: 1,
    linearEnvelope: 1,
    wavetableAdsr: 1,
    pluckEnvelope: 1,
    curveAttackRelease: 1,
    linearAttackRelease: 1,
  };
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  for (let li = 0; li < lanes.length; li += 1) {
    const lane = lanes[li];
    if (!envTypes[String(lane?.type || "")]) continue;
    const ids = lane.voiceIds || [];
    for (let v = 0; v < ids.length && v < poly; v += 1) {
      const id = String(ids[v] || "");
      if (!id) continue;
      const hash = this.fnv1aHash32(id);
      const idleView = this.bindNativeGraphNodePortView?.(hash, P.NATIVE_GRAPH_PORT_IS_IDLE, n);
      let hi = 0;
      if (idleView && idleView.length) hi = Number(idleView[idleView.length - 1]);
      const outObj = this.nodeOutputs?.get?.(id);
      if (!(hi > 0.5)) hi = Number(outObj?.isIdle ?? outObj?.Idle ?? 0);
      const ampView = this.bindNativeGraphNodePortView?.(hash, P.NATIVE_GRAPH_PORT_MONO, n);
      const amp = ampView && ampView.length
        ? Math.abs(Number(ampView[ampView.length - 1]) || 0)
        : Math.abs(Number(outObj?.Out ?? outObj?.Mono ?? 0));
      const st = native.soemdsp_voice_manager_voice_state?.(h, v) | 0;
      if (hi > 0.5 || (st === 2 && amp < 1e-4)) idle[v] = true;
    }
  }
  this._vmIdleBySlot = idle;
  for (let v = 0; v < poly; v += 1) {
    if (!idle[v]) continue;
    if ((native.soemdsp_voice_manager_voice_state?.(h, v) | 0) !== 2) continue;
    native.soemdsp_voice_manager_clean_slot(h, v, 1);
    this.vmLog?.(`idle-clean v${v}`);
  }
};

/**
 * Metamodule Voices ← soemdsp VoiceManager (wasm).
 * Blue/gold/MIDI are plain note_on/note_off events. Monophony only when
 * Meta playmode is Mono/Legato (VM PhonyMode), never because the source is blue.
 * No gold-bitmask OR into Voices. No /N amp.
 */
NodeLiveAudioProcessor.prototype.publishKeyboardPlayKeyMasks = function publishKeyboardPlayKeyMasks() {
  if (!this.nodes || typeof this.nodes.entries !== "function") return;
  if (!this.nodeOutputs) this.nodeOutputs = new Map();
  const create = () => (typeof noteMaskCreate === "function" ? noteMaskCreate() : new Uint8Array(128));
  const setBit = (mask, midi) => {
    const m = Math.round(Number(midi));
    if (!(m >= 0 && m <= 127)) return;
    if (typeof noteMaskSet === "function") noteMaskSet(mask, m, true);
    else mask[m] = 1;
  };
  const orIn = (dst, src) => {
    if (!(dst instanceof Uint8Array) || !(src instanceof Uint8Array)) return;
    if (typeof noteMaskOr === "function") {
      const next = noteMaskOr(dst, src);
      dst.set(next);
      return;
    }
    const n = Math.min(dst.length, src.length);
    for (let i = 0; i < n; i += 1) {
      if (src[i]) dst[i] = 1;
    }
  };

  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (type !== "keyboard" && type !== "gridKeyboard" && type !== "keyboardController") continue;
    const nid = String(id);
    const mask = create();
    if (type === "keyboardController") {
      orIn(mask, this.midiKeyboardPlayMask);
    } else {
      const sig = this.keyboardSignalByNode?.get?.(nid);
      if (sig && Number(sig.gate) > 0) {
        const raw = Number.isFinite(Number(sig.rawMidi)) ? Number(sig.rawMidi) : Number(sig.midi);
        setBit(mask, raw);
      }
      if (typeof nodeGraphChordMemoryMomentaryMaskForNode === "function") {
        orIn(mask, nodeGraphChordMemoryMomentaryMaskForNode(nid));
      }
    }
    const arp = this.keyboardArpByNode?.get?.(nid);
    const arpMask = arp?.mask instanceof Uint8Array ? Uint8Array.from(arp.mask) : create();
    const prev = this.nodeOutputs.get(nid);
    this.nodeOutputs.set(nid, {
      ...(prev && typeof prev === "object" ? prev : {}),
      playMask: mask,
      arpMask,
    });
  }

  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (type !== "keyboard" && type !== "gridKeyboard") continue;
    const nid = String(id);
    const out = this.nodeOutputs.get(nid);
    if (!out?.playMask) continue;
    if (typeof this.mixNoteMask128 === "function") {
      orIn(out.playMask, this.mixNoteMask128(nid, "Play Keys"));
    }
  }
};

NodeLiveAudioProcessor.prototype.syncNativeMetaPolyphonyVoiceGates = function syncNativeMetaPolyphonyVoiceGates() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {

    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_set_param) {

    return;
  }
  if (!native.soemdsp_voice_manager_create) {

    return;
  }
  // Non-meta patches must not create a VoiceManager or walk MIDI/idle every quantum.
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  if (!lanes.length && !this.patchHasMetamodule?.()) {
    return;
  }
  // Keep graph bound to VM pools (Sustaining / Releasing / Available).
  this.bindNativeMetaVoiceProcessSlots?.();
  const attOffset = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
  const busFeeders = Array.isArray(this._nativeMetaVoiceBusFeeders)
    ? this._nativeMetaVoiceBusFeeders
    : (Array.isArray(this._nativeMetaVoicePitchFeeders) ? this._nativeMetaVoicePitchFeeders : []);
  if (!this._metaVoicePrevMidiByMeta) {
    this._metaVoicePrevMidiByMeta = new Map();
  }
  if (!this._metaVoicePrevEventKind) {
    this._metaVoicePrevEventKind = new Map();
  }
  if (!this._metaVoiceBusFeederCache) {
    this._metaVoiceBusFeederCache = new Map();
  }
  const feederCache = this._metaVoiceBusFeederCache;

  const voicesConnected = (metaId) => {
    for (const port of ["Voices", "Polyphony"]) {
      const polyKey = typeof this.inputKey === "function"
        ? this.inputKey(metaId, port)
        : `${metaId}.${port}`;
      const conns = this.inputConnections?.get?.(polyKey);
      if (!conns || !conns.length) continue;
      for (let i = 0; i < conns.length; i += 1) {
        const sp = String(conns[i].sourcePort || "");
        if (
          sp === "Play Keys"
          || sp === "Arp Keys"
          || sp === "Chord Memory"
          || sp === "Polyphony"
          || sp === "Monophony"
        ) return true;
      }
    }
    return false;
  };

  const voiceHz = typeof polyphonyVoiceHz === "function"
    ? polyphonyVoiceHz
    : (midi, metaNode) => {
      if (!(midi >= 0)) return 0;
      const oct = Number(metaNode?.params?.octave) || 0;
      const st = Number(metaNode?.params?.semitones) || 0;
      const cents = Number(metaNode?.params?.cents) || 0;
      const freqOff = Number(metaNode?.params?.frequency) || 0;
      const base = 440 * (2 ** ((midi - 69) / 12));
      return base * (2 ** (oct + (st / 12) + (cents / 1200))) + freqOff;
    };

  // Meta playmode → VoiceManager PhonyMode / SlideMode.
  // 1 Mono → mono + never_slide
  // 2 Legato Ties → mono + allow_slide
  // 3 Legato Always → mono + always_slide
  // 4 Voices → poly + never_slide
  const applyPlaymode = (handle, playmode, voiceCount) => {
    const poly = playmode === 4 ? Math.max(1, Math.min(32, voiceCount)) : 1;
    native.soemdsp_voice_manager_set_polyphony?.(handle, poly);
    if (playmode === 4) {
      native.soemdsp_voice_manager_set_phony_mode?.(handle, 1); // poly
      native.soemdsp_voice_manager_set_slide_mode?.(handle, 0);
    } else {
      native.soemdsp_voice_manager_set_phony_mode?.(handle, 0); // mono
      const slide = playmode === 2 ? 1 : (playmode === 3 ? 2 : 0);
      native.soemdsp_voice_manager_set_slide_mode?.(handle, slide);
    }
    return poly;
  };

  const h = this.ensureVoiceManager?.() | 0;
  if (!(h > 0)) {
    // No VM — force Voice Gate feeders low so ADSR cannot stick open.
    for (let fi = 0; fi < busFeeders.length; fi += 1) {
      const feed = busFeeders[fi];
      if (!feed?.hash) continue;
      if (String(feed.kind || "") === "gate") {
        this.pushNativeGraphParam(native, feed.hash, attOffset, 0);
      }
    }

    return;
  }

  // Publish Keyboard / Grid / MIDI-module Play Keys masks so cables into
  // Voices can be read as note bits (not Bias). Local press or hardware
  // MIDI bits only; no global VM injection.
  if (typeof this.publishKeyboardPlayKeyMasks === "function") {
    this.publishKeyboardPlayKeyMasks();
  }

  // VoiceManager follows Play Keys / Arp Keys / Chord Memory cables into
  // Voices — not a global soup of every note source. Sequencer Play Keys →
  // Keyboard Chord Memory expands slots; mix those buses into Voices.
  {
    const want = typeof polyphonyCreateTable === "function"
      ? polyphonyCreateTable()
      : new Uint8Array(128);
    const addMask = (mask, vels, defVel) => {
      if (!(mask instanceof Uint8Array)) return;
      if (typeof polyphonyTableAddNoteMask === "function") {
        polyphonyTableAddNoteMask(want, mask, 0, vels, defVel || 100);
        return;
      }
      let fallback = Math.round(Number(defVel));
      if (!(fallback > 0)) fallback = 100;
      if (fallback > 127) fallback = 127;
      for (let i = 0; i < 128; i += 1) {
        if (!mask[i]) continue;
        const v = (vels instanceof Uint8Array && (vels[i] | 0) > 0) ? (vels[i] | 0) : fallback;
        if (v > want[i]) want[i] = Math.min(127, v);
      }
    };
    const addFromSource = (sourceNodeId, sourcePort) => {
      const port = String(sourcePort || "");
      const out = this.nodeOutputs?.get?.(String(sourceNodeId));
      if (port === "Play Keys" || port === "Polyphony" || port === "Monophony") {
        addMask(out?.playMask, null, 100);
        return;
      }
      if (port === "Arp Keys") {
        addMask(out?.arpMask, this.keyboardArpByNode?.get?.(String(sourceNodeId))?.velocities, 100);
        return;
      }
      if (port === "Chord Memory") {
        // Live tones only. Rest latch stays on the Chord Memory jack for arp.
        if (out?.chordPlayMask instanceof Uint8Array) addMask(out.chordPlayMask, null, 100);
        else if (typeof nodeGraphChordMemoryLiveMaskForNode === "function") {
          addMask(nodeGraphChordMemoryLiveMaskForNode(sourceNodeId), null, 100);
        }
      }
    };
    for (const [metaIdRaw, metaNode] of this.nodes) {
      if (String(metaNode?.type || "") !== "metamodule") continue;
      const metaId = String(metaIdRaw);
      const previewing = typeof this.isMetaViewPreview === "function"
        ? this.isMetaViewPreview(metaId)
        : (String(this._metaViewId || "") === metaId);
      if (!voicesConnected(metaId) && !previewing) continue;
      for (const port of ["Voices", "Polyphony"]) {
        const polyKey = typeof this.inputKey === "function"
          ? this.inputKey(metaId, port)
          : `${metaId}.${port}`;
        const conns = this.inputConnections?.get?.(polyKey);
        if (!conns) continue;
        for (let i = 0; i < conns.length; i += 1) {
          addFromSource(conns[i].sourceNode, conns[i].sourcePort);
        }
      }
    }
    this._vmWant = want;
    const prev = this._vmWantPrev instanceof Uint8Array ? this._vmWantPrev : new Uint8Array(128);
    let poly = native.soemdsp_voice_manager_polyphony?.(h) | 0;
    if (!(poly > 0)) poly = 4;
    for (const [metaIdRaw, metaNode] of this.nodes) {
      if (String(metaNode?.type || "") !== "metamodule") continue;
      const playmode = typeof nodeGraphMetamodulePlaymode === "function"
        ? nodeGraphMetamodulePlaymode(metaNode)
        : Math.round(Number(metaNode?.metamodule?.playmode) || 4);
      if (playmode !== 4) continue;
      const voiceCount = typeof nodeGraphMetamoduleVoiceCount === "function"
        ? nodeGraphMetamoduleVoiceCount(metaNode)
        : Math.max(1, Math.min(32, Math.round(Number(metaNode?.metamodule?.voices) || 10)));
      poly = applyPlaymode(h, playmode, voiceCount);
      break;
    }

    // Bitmask is current held state, not a note-on/off stream. History ranks
    // newest-on so at most `poly` notes get sustaining voices.
    if (!Array.isArray(this._vmBitOnOrder)) this._vmBitOnOrder = [];
    const order = this._vmBitOnOrder;
    for (let i = order.length - 1; i >= 0; i -= 1) {
      if ((want[order[i]] | 0) <= 0) order.splice(i, 1);
    }
    for (let m = 0; m < 128; m += 1) {
      if ((want[m] | 0) <= 0) continue;
      if ((prev[m] | 0) > 0) {
        if (order.indexOf(m) < 0) order.push(m);
        continue;
      }
      const at = order.indexOf(m);
      if (at >= 0) order.splice(at, 1);
      order.push(m);
    }

    const keep = [];
    for (let i = order.length - 1; i >= 0 && keep.length < poly; i -= 1) {
      keep.push(order[i]);
    }
    const keepSet = new Set(keep);
    this._vmKeepNotes = keepSet;

    // Release only voices whose note is no longer in the keep set.
    const susN = native.soemdsp_voice_manager_sustaining_count?.(h) | 0;
    const drop = [];
    for (let i = 0; i < susN; i += 1) {
      const slot = native.soemdsp_voice_manager_sustaining_at
        ? (native.soemdsp_voice_manager_sustaining_at(h, i) | 0)
        : -1;
      if (slot < 0) continue;
      const raw = native.soemdsp_voice_manager_voice_note?.(h, slot);
      const n = Number.isFinite(Number(raw)) ? (raw | 0) : -1;
      if (n < 0 || !keepSet.has(n)) drop.push(n);
    }
    for (let i = 0; i < drop.length; i += 1) {
      if (drop[i] >= 0) this.vmNoteOff?.(drop[i]);
    }

    // Every keep bit MUST have a sustaining voice. Steal uses available,
    // then oldest releasing, then oldest sustaining (VoiceManager add_voice).
    for (let i = 0; i < keep.length; i += 1) {
      const n = keep[i];
      if (native.soemdsp_voice_manager_note_is_on?.(h, n)) continue;
      this.vmNoteOn?.(n, (want[n] | 0) / 127);
    }
    this._vmWantPrev = Uint8Array.from(want);
  }

  {
    let anyIdleCable = false;
    for (const [, node] of this.nodes) {
      if (String(node?.type || "") !== "voiceIdle") continue;
      const idleKey = typeof this.inputKey === "function"
        ? this.inputKey(String(node.id || ""), "Idle")
        : `${node.id}.Idle`;
      const conns = this.inputConnections?.get?.(idleKey);
      if (conns && conns.length) {
        anyIdleCable = true;
        break;
      }
    }
    this._vmIdleWired = anyIdleCable;
  }

  for (const [metaIdRaw, metaNode] of this.nodes) {
    if (String(metaNode?.type || "") !== "metamodule") continue;
    const metaId = String(metaIdRaw);
    const playmode = typeof nodeGraphMetamodulePlaymode === "function"
      ? nodeGraphMetamodulePlaymode(metaNode)
      : Math.round(Number(metaNode?.metamodule?.playmode) || 4);
    if (!(playmode >= 1)) {
      continue;
    }
    const voiceCount = typeof nodeGraphMetamoduleVoiceCount === "function"
      ? nodeGraphMetamoduleVoiceCount(metaNode)
      : Math.max(1, Math.min(32, Math.round(Number(metaNode?.metamodule?.voices) || 10)));
    // Unwired Voice Idle → monophony (one slot) + free-run voice 0.
    const idleWired = Boolean(this._vmIdleWired);
    const effectivePlaymode = idleWired ? playmode : 1;
    const laneCount = applyPlaymode(h, effectivePlaymode, voiceCount);
    // Free-run voice 0 only when nothing is patched into Voices.
    if (
      !idleWired
      && !voicesConnected(metaId)
      && typeof native.soemdsp_voice_manager_keep_sustaining === "function"
    ) {
      native.soemdsp_voice_manager_keep_sustaining(h, 0);
    }

    // Walk VoiceManager pools — Sustaining + Releasing only (Available is idle).
    const curMidi = [];
    const curState = [];
    for (let v = 0; v < laneCount; v += 1) {
      curState[v] = 0;
      curMidi[v] = -1;
    }
    const sustainingCount = native.soemdsp_voice_manager_sustaining_count?.(h) | 0;
    const releasingCount = native.soemdsp_voice_manager_releasing_count?.(h) | 0;
    const sustainingAny = sustainingCount > 0;
    const activeSlots = [];
    for (let i = 0; i < sustainingCount; i += 1) {
      const slot = native.soemdsp_voice_manager_sustaining_at
        ? (native.soemdsp_voice_manager_sustaining_at(h, i) | 0)
        : -1;
      if (slot < 0 || slot >= laneCount) continue;
      curState[slot] = 1;
      const note = native.soemdsp_voice_manager_voice_note?.(h, slot);
      curMidi[slot] = Number.isFinite(Number(note)) ? (note | 0) : -1;
      activeSlots.push(slot);
    }
    for (let i = 0; i < releasingCount; i += 1) {
      const slot = native.soemdsp_voice_manager_releasing_at
        ? (native.soemdsp_voice_manager_releasing_at(h, i) | 0)
        : -1;
      if (slot < 0 || slot >= laneCount) continue;
      if (curState[slot] === 1) continue;
      curState[slot] = 2;
      const note = native.soemdsp_voice_manager_voice_note?.(h, slot);
      curMidi[slot] = Number.isFinite(Number(note)) ? (note | 0) : -1;
      activeSlots.push(slot);
    }
    // Fallback when pool-index exports are missing (older wasm): scan states.
    if (!native.soemdsp_voice_manager_sustaining_at) {
      for (let v = 0; v < laneCount; v += 1) {
        const state = native.soemdsp_voice_manager_voice_state?.(h, v) | 0;
        if (state !== 1 && state !== 2) continue;
        curState[v] = state;
        const note = native.soemdsp_voice_manager_voice_note?.(h, v);
        curMidi[v] = Number.isFinite(Number(note)) ? (note | 0) : -1;
        activeSlots.push(v);
      }
    }

    if (!this._metaVoicePrevMidiByMeta) this._metaVoicePrevMidiByMeta = new Map();
    if (!this._metaVoicePrevStateByMeta) this._metaVoicePrevStateByMeta = new Map();
    const prevMidi = this._metaVoicePrevMidiByMeta.get(metaId) || [];
    const prevStateArr = this._metaVoicePrevStateByMeta.get(metaId) || [];
    const eventKind = native.soemdsp_voice_manager_last_event_kind?.(h) | 0;
    // EV_LEGATO / EV_SLIDE — retarget pitch only; do not pulse Trigger.
    const legatoOrSlide = eventKind === 2 || eventKind === 3;

    // Voice Trigger: only a real new attack (Available/Releasing → Sustaining)
    // while that MIDI is still wanted. Steal of a still-held slot keeps Gate
    // and only changes Frequency — no Trigger.
    const slotTriggerPulse = (v) => {
      if (legatoOrSlide) return false;
      const state = v < curState.length ? curState[v] : 0;
      if (state !== 1) return false;
      const midi = v < curMidi.length ? curMidi[v] : -1;
      const held = midi >= 0 && this._vmKeepNotes instanceof Set && this._vmKeepNotes.has(midi);
      if (!held) return false;
      const prevSt = v < prevStateArr.length ? (prevStateArr[v] | 0) : 0;
      return prevSt !== 1;
    };

    if (!this._metaVoiceLastHz) this._metaVoiceLastHz = new Map();
    const lastHz = this._metaVoiceLastHz;
    const activeSet = new Set(activeSlots);
    const want = this._vmWant;

    const pushFeeder = (feed, value) => {
      const key = feed.hash >>> 0;
      const v = Number(value);
      if (!Number.isFinite(v)) return;
      const kinds = Array.isArray(feed.kinds) ? feed.kinds : [feed.kind];
      const isGate = kinds.indexOf("gate") >= 0 || kinds.indexOf("trigger") >= 0;
      if (!isGate && feederCache.get(key) === v) return;
      feederCache.set(key, v);
      this.pushNativeGraphParam(native, feed.hash, attOffset, v);
    };

    for (let fi = 0; fi < busFeeders.length; fi += 1) {
      const feed = busFeeders[fi];
      if (!feed?.hash || feed.metaId !== metaId) continue;
      const kind = String(feed.kind || "frequency");
      let value = 0;
      if (feed.shared || feed.voiceIndex < 0) {
        pushFeeder(feed, 0);
        continue;
      }
      {
        const v = feed.voiceIndex | 0;
        const hzKey = `${metaId}:${v}:${feed.dstId}:${feed.dstPort}`;
        // Available (isIdle cleaned): no pitch/gate/trigger — same for every slot.
        if (!activeSet.has(v)) {
          pushFeeder(feed, 0);
          continue;
        }
        const midi = v < curMidi.length ? curMidi[v] : -1;
        const state = v < curState.length ? curState[v] : 0;
        const sustaining = state === 1;
        const releasing = state === 2;
        const kinds = Array.isArray(feed.kinds) && feed.kinds.length ? feed.kinds : [kind];
        const wantsHz = kinds.indexOf("frequency") >= 0;
        const wantsGate = kinds.indexOf("gate") >= 0;
        const wantsTrig = kinds.indexOf("trigger") >= 0;
        const held = midi >= 0 && this._vmKeepNotes instanceof Set && this._vmKeepNotes.has(midi);
        const gateOn = sustaining && held;
        if (wantsHz) {
          let hz = 0;
          if (sustaining && held) {
            hz = voiceHz(midi, metaNode);
            lastHz.set(hzKey, hz);
          } else if (sustaining || releasing) {
            hz = lastHz.has(hzKey)
              ? lastHz.get(hzKey)
              : (midi >= 0 ? voiceHz(midi, metaNode) : 0);
            if (hz > 0) lastHz.set(hzKey, hz);
          }
          value = hz;
        } else if (wantsGate || wantsTrig) {
          // Same dest (Ping Trigger) must not get Gate=1 then Trigger=0.
          value = (gateOn || (wantsTrig && slotTriggerPulse(v))) ? 1 : 0;
        }
      }
      pushFeeder(feed, value);
    }

    // Do NOT touch oscillator Amplitude here. Amp is user-wired only
    // (Voice Gate → ADSR → Amp Curve → Amp). Direct amp mute caused a second
    // envelope (click on/off) while ADSR still ran.

    this._metaVoicePrevMidiByMeta.set(metaId, curMidi.slice());
    this._metaVoicePrevStateByMeta.set(metaId, curState.slice());
    this._metaVoicePrevEventKind.set(metaId, eventKind);

    const wantNotes = [];
    if (want) {
      for (let m = 0; m < 128; m += 1) {
        if ((want[m] | 0) > 0) wantNotes.push(m);
      }
    }
    const keepNotes = [];
    if (this._vmKeepNotes instanceof Set) {
      this._vmKeepNotes.forEach((n) => keepNotes.push(n));
    }
    const stName = (st) => (st === 1 ? "SUS" : (st === 2 ? "REL" : "AVA"));
    const voices = [];
    const bads = [];
    for (let v = 0; v < laneCount; v += 1) {
      const midi = v < curMidi.length ? curMidi[v] : -1;
      const st = v < curState.length ? curState[v] : 0;
      const bit = midi >= 0 && want && (want[midi] | 0) > 0 ? 1 : 0;
      const keep = midi >= 0 && this._vmKeepNotes instanceof Set && this._vmKeepNotes.has(midi);
      const gate = (st === 1 && keep) ? 1 : 0;
      const line = `v${v} ${stName(st)} n=${midi} bit=${bit} keep=${keep ? 1 : 0} gate=${gate}`;
      voices.push(line);
      if (st === 1 && !bit) bads.push(`BAD v${v} SUS n=${midi} bitmask OFF`);
      if (st === 1 && bit && !keep) bads.push(`BAD v${v} SUS n=${midi} not in keep`);
      if (gate && !bit) bads.push(`BAD v${v} gate=1 n=${midi} bitmask OFF`);
    }
    const idleBits = Array.isArray(this._vmIdleBySlot)
      ? this._vmIdleBySlot.map((x, i) => (x ? String(i) : "")).filter(Boolean).join(",")
      : "";
    const acts = Array.isArray(this._vmActLog) ? this._vmActLog.slice() : [];
    this._vmActLog = [];
    const gateFeeds = [];
    for (let fi = 0; fi < busFeeders.length; fi += 1) {
      const f = busFeeders[fi];
      if (!f || f.metaId !== metaId || f.kind !== "gate") continue;
      gateFeeds.push(f.shared || f.voiceIndex < 0 ? "shared" : String(f.voiceIndex | 0));
    }
    this._vmDebugSnap = {
      want: wantNotes.join(","),
      keep: keepNotes.join(","),
      hist: Array.isArray(this._vmBitOnOrder) ? this._vmBitOnOrder.join(",") : "",
      voices: voices.join(" | "),
      clones: (Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [])
        .map((l) => `${String(l.type || "?")}:${(l.voiceIds || []).length}`)
        .join(","),
      pairs: String(this._nativeVoiceCircuitPairs || 0),
      mods: String(this._nativeVoiceCircuitMods || 0),
      feeds: `gate:${gateFeeds.join(",") || "none"} idle:${idleBits || "—"}`,
      acts: acts.join(" ; "),
      bad: bads.join(" ; "),
      ev: eventKind,
    };
  }
  const snap = this._vmDebugSnap;
  if (snap && this.port) {
    const key = `${snap.want}|${snap.keep}|${snap.voices}|${snap.acts}|${snap.bad}|${snap.feeds}`;
    this._vmDebugBeat = (this._vmDebugBeat | 0) + 1;
    if (key !== this._vmDebugKey || snap.bad || snap.acts) {
      this._vmDebugKey = key;
      try {
        this.port.postMessage({ type: "vmDebug", ...snap });
      } catch (_e) { /* ignore */ }
    }
  }
};

/**
 * Write Control targets (+ smooth times from paramMeta) into native graph.
 * Efficient path must not sample JS smoothers — native SmootherManager chases.
 * Only pushes when the domain target / time changed (dirty cache).
 */
NodeLiveAudioProcessor.prototype.noteNativeParamId = function noteNativeParamId(type, key, paramId) {
  if (!this._nativeParamIdsByType) this._nativeParamIdsByType = new Map();
  const t = String(type || "");
  const k = String(key || "");
  if (!t || !k || !Number.isFinite(Number(paramId))) return;
  let table = this._nativeParamIdsByType.get(t);
  if (!table) {
    table = Object.create(null);
    this._nativeParamIdsByType.set(t, table);
  }
  table[k] = paramId | 0;
};

NodeLiveAudioProcessor.prototype.lookupNativeParamId = function lookupNativeParamId(type, key) {
  const t = String(type || "");
  const k = String(key || "");
  const table = this._nativeParamIdsByType?.get?.(t);
  const fromPush = table ? table[k] : undefined;
  if (Number.isFinite(fromPush)) return fromPush | 0;
  if (typeof this.mapNativeGraphParamId === "function") {
    const fallback = this.mapNativeGraphParamId(t, k);
    if (Number.isFinite(fallback)) return fallback | 0;
  }
  return undefined;
};

NodeLiveAudioProcessor.prototype.requireNativeParamIdForMod = function requireNativeParamIdForMod(type, key) {
  const id = this.lookupNativeParamId(type, key);
  if (Number.isFinite(id)) return id | 0;
  const msg = `ParamModEdge: no native Control id for ${type}.${key}`;
  try {
    this.postNativeGraphStatus?.("error", msg);
  } catch (_e) { /* ignore */ }
  try {
    this.port?.postMessage?.({ type: "nativeGraphError", message: msg });
  } catch (_e2) { /* ignore */ }
  return undefined;
};

// A node that is (re)added to the engine starts at its defaults, so its cached "already pushed"
// values must go or its parameters are never sent (the page shows the saved value, the audio
// does not have it). The cache is a Map keyed by node id; `delete cache[id]` on a Map removes nothing.
NodeLiveAudioProcessor.prototype.forgetNativeGraphParamCache = function forgetNativeGraphParamCache(ids) {
  const cache = this._nativeGraphParamCache;
  if (!cache) return;
  for (const id of ids) {
    try {
      if (typeof cache.delete === "function") cache.delete(id);
      else delete cache[id];
    } catch (_e) { /* ignore */ }
  }
};

NodeLiveAudioProcessor.prototype.syncNativeGraphParams = function syncNativeGraphParams(_frames = 128, collectOnly = false) {
  if (!collectOnly && (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle)) {
    return;
  }
  const native = this.nativeGraph;
  if (!collectOnly && !native?.soemdsp_graph_set_param) {
    return;
  }
  const P = NodeLiveAudioProcessor;
  const cacheById = this._nativeGraphParamCache || (this._nativeGraphParamCache = new Map());
  // APP_POLICY stickiness: cold push ONLY after compile/destroy.
  // Never key this off planSerial — setParams bumps serial every gesture frame;
  // wiping the dirty cache then re-pushing every target/smooth/domain cell
  // fights Control chase ("moves while dragging, won't stay").
  const forceAll = this._nativeGraphParamCacheCold === true;
  this._nativeGraphParamCacheCold = false;

  // Optional global time cell from worklet autoSmoothingSeconds.
  if (!collectOnly && native.soemdsp_graph_set_global_smooth_time) {
    const rate = Math.max(1, nodeGraphFiniteNumber(this.engineSampleRate || sampleRate, 44100));
    const seconds = Math.max(0, nodeGraphFiniteNumber(this.autoSmoothingSeconds));
    const globalSamples = seconds > 0 ? Math.max(1, Math.round(seconds * rate)) : 0;
    if (forceAll || this._nativeGraphGlobalSmoothSamples !== globalSamples) {
      this._nativeGraphGlobalSmoothSamples = globalSamples;
      try {
        native.soemdsp_graph_set_global_smooth_time(this.nativeGraphHandle, globalSamples);
      } catch (_e) { /* ignore */ }
    }
  }

  // Knob DOMAIN only — MOD is a separate cell (set_param_mod) applied after smooth.
  const readContinuous = (node, key, fallback) => {
    const raw = Number(node?.params?.[key]);
    return Number.isFinite(raw) ? raw : fallback;
  };
  // Enum / choice knobs: snapped knob target (MOD applied natively after out).
  const readDiscrete = (node, key, fallback) => {
    const bag = node?.params || node?.parameters || {};
    let raw = bag[key];
    if (raw === true) raw = 1;
    if (raw === false) raw = 0;
    if (typeof raw === "string") {
      const s = raw.trim().toLowerCase();
      if (s === "on" || s === "true" || s === "yes") raw = 1;
      else if (s === "off" || s === "false" || s === "no") raw = 0;
    }
    const v = Number(raw);
    return Math.round(Number.isFinite(v) ? v : fallback);
  };
  const pushChanged = (hash, cache, key, paramId, value, node) => {
    // A gradient lane adds its offset in the engine: push the param's base, not the UI-rate offset value.
    const laneBase = this._gradientLaneBase?.get?.(`${node?.id}\0${key}`);
    const v = Number(laneBase !== undefined ? laneBase : value);
    if (!Number.isFinite(v)) return;
    const modKey = `${key}__mod`;
    const domainKey = `${key}__domain`;
    const timeKey = `${key}__smoothTime`;
    const modeKey = `${key}__smoothMode`;
    const typeKey = `${key}__smoothType`;
    const snapList = node?._pendingSnapParams;
    const shouldSnap = Array.isArray(snapList) && snapList.indexOf(key) >= 0;
    const valueChanged = forceAll || cache[key] !== v;
    if (valueChanged || shouldSnap) {
      cache[key] = v;
      this.pushNativeGraphParam(native, hash, paramId, v);
      if (shouldSnap) this.snapNativeGraphParam(native, hash, paramId);
    }
    // Polyphony hot path: once value/domain/smooth are warm, skip meta merges +
    // mod accumulators unless this param actually has MOD cables (or forceAll).
    // Dirty cache used to only gate set_param — we still paid full JS every quantum
    // × Voice Count clones (~200 pushChanged/quantum on the poly Hypersaw patch).
    const paramMods = this.modulationConnections?.get?.(
      typeof this.parameterKey === "function" ? this.parameterKey(node?.id, key) : `${node?.id}.${key}`,
    );
    const hasModCables = Array.isArray(paramMods) && paramMods.length > 0;
    const defParamEarly = (typeof nodeGraphModuleDefinitions !== "undefined"
      && nodeGraphModuleDefinitions?.[String(node?.type || "")]?.parameters
      || []).find?.((p) => p && p.key === key) || null;
    const metaEarly = { ...(defParamEarly || {}), ...(node?.paramMeta?.[key] || {}) };
    const destDomain = metaEarly.outputDomain === true;
    const warm = cache[domainKey] != null
      && cache[modeKey] != null
      && cache[typeKey] != null
      && cache[timeKey] != null
      && cache[modKey] != null;
    // Domain mode must keep stamping offset even with no mod cables.
    if (!forceAll && !valueChanged && !shouldSnap && warm && !hasModCables && !destDomain) {
      return;
    }
    // Merge patch paramMeta with module-definition defaults so Softwave Amp
    // modMultiply survives older saved paramMeta blobs.
    const defParam = defParamEarly;
    const meta = metaEarly;
    let unitAdd = 0;
    let domainAdd = 0;
    if (hasModCables && typeof this.efficientParamModAccumulators === "function") {
      const acc = this.efficientParamModAccumulators(node, key);
      unitAdd = nodeGraphFiniteNumber(acc?.unitAdd);
      domainAdd = nodeGraphFiniteNumber(acc?.domainAdd);
    }
    if (destDomain) {
      // Cables add in real units. Knob value is params[key] (full min…max).
      unitAdd = 0;
    }
    const modToken = `${unitAdd}\0${domainAdd}`;
    if (forceAll || cache[modKey] !== modToken) {
      cache[modKey] = modToken;
      this.pushNativeGraphParamMod(native, hash, paramId, unitAdd, domainAdd);
    }
    // Domain guides for unit-band MOD. Skip when meta has no real range —
    // pushing a fake 0…1 domain was wrong: liveModActive (even at CV=0) then
    // clamped Frequency/etc into 0…1 and killed ghosts + audible MOD.
    const min = Number(meta.min);
    const max = Number(meta.max);
    let flags = 0;
    if (meta.wraparound) flags |= 1;
    // Real values (outputDomain): domain ADD, no clamp (bit4).
    // Unit-band (B-082): native ADDs then always clamps to min/max. No opt-out.
    if (destDomain || (Number.isFinite(domainAdd) && domainAdd !== 0)) {
      flags |= 16;
    }
    if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
      const domainToken = `${min}\0${max}\0${flags}`;
      if (forceAll || cache[domainKey] !== domainToken) {
        cache[domainKey] = domainToken;
        this.pushNativeGraphParamDomain(native, hash, paramId, min, max, flags);
      }
    } else if (cache[domainKey] == null) {
      cache[domainKey] = ""; // mark warm even when no domain range
    }
    // Music Player playlistScrub: ensureNativeAudioPlayerInternalSmoothing owns
    // this Control's glide (Linear 20 ms, definition SSOT). Pushing the patch
    // meta smoothing here as well flipped the Control to the meta mode on every
    // write; an Off push snaps the chase to its target, so drag seeks jumped
    // instead of gliding. Taps snap on purpose via _pendingSnapParams above.
    if (key === "playlistScrub" && String(node?.type || "") === "audioPlayer") {
      return;
    }
    // Discrete enum keys skip Control chase. Shared names like "curve" are
    // continuous on some modules (Blaster Log Curve, AttackDecay γ) — those
    // must still get smooth time/mode/type so quantum targets follow smoothing.
    // Use node.type here — `type` from the caller loop is not in this closure.
    const discreteKey = Boolean(P.NATIVE_GRAPH_DISCRETE_PARAMS[key]);
    const nodeType = String(node?.type || "");
    // Pulse Train Curve is continuous too (E_k exponent); without this its
    // smoothing settings never reached native and Curve jumped.
    const continuousCurveOverride = key === "curve"
      && (nodeType === "additiveBlaster" || nodeType === "attackDecay" || nodeType === "pulseTrain"
        || nodeType === "spectralDelay" || nodeType === "dispersion");
    // Hypersaw Oscillators is continuous (Decimal ceil + trailing frac amp).
    const continuousVoicesOverride = key === "voices"
      && nodeType === "hypersaw2";
    const continuousPitchManagerOverride = nodeType === "pitchManager"
      && (key === "octave" || key === "semitones");
    const continuousFreqManagerOverride = nodeType === "fm"
      && (key === "octave" || key === "semitones");
    if (discreteKey
      && !continuousCurveOverride
      && !continuousVoicesOverride
      && !continuousPitchManagerOverride
      && !continuousFreqManagerOverride) {
      // Mark warm so next quantum can early-out (no smooth cells for discrete).
      if (cache[domainKey] == null) cache[domainKey] = "";
      if (cache[modeKey] == null) cache[modeKey] = -1;
      if (cache[typeKey] == null) cache[typeKey] = -1;
      if (cache[timeKey] == null) cache[timeKey] = -1;
      return;
    }
    const smoothMode = this.nativeGraphSmoothModeFromMeta?.(meta) ?? 0;
    const smoothType = this.nativeGraphSmoothTypeFromMeta?.(meta) ?? 0;
    // Off ≡ Internal with samples 0: do not push leftover Lin seconds/samples.
    // Native Off already resolves time to 0, but leftover cells fought debugging
    // and older wasm builds that keyed chase off timeSamples alone.
    let timeSamples = this.nativeGraphSmoothTimeSamplesFromMeta?.(meta) || 0;
    if (smoothMode === 3) {
      timeSamples = 0;
    }
    if (forceAll || cache[modeKey] !== smoothMode) {
      cache[modeKey] = smoothMode;
      this.pushNativeGraphSmoothMode(native, hash, paramId, smoothMode);
    }
    if (forceAll || cache[typeKey] !== smoothType) {
      cache[typeKey] = smoothType;
      this.pushNativeGraphSmoothType(native, hash, paramId, smoothType);
    }
    if (forceAll || cache[timeKey] !== timeSamples) {
      cache[timeKey] = timeSamples;
      this.pushNativeGraphSmoothTime(native, hash, paramId, timeSamples);
    }
  };

  // Face knobs → every Meta Voices clone. Do not whitelist types here:
  // Ping Envelope / Passive Filter / Amp Curve must get the same params as
  // voice 0 or only slot 0 sounds (init.json vs Hypersaw+ADSR).
  const paramTargets = [];
  for (const [id, node] of this.nodes) {
    paramTargets.push([String(id), node]);
  }
  {
    const voiceLanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
    for (let li = 0; li < voiceLanes.length; li += 1) {
      const lane = voiceLanes[li];
      const baseNode = this.nodes.get(lane.baseId);
      if (!baseNode) continue;
      const ids = lane.voiceIds || [];
      for (let v = 1; v < ids.length; v += 1) {
        const vid = String(ids[v] || "");
        if (vid) paramTargets.push([vid, baseNode]);
      }
    }
  }
  for (const [id, node] of paramTargets) {
    const type = String(node?.type || "");
    if (!Object.prototype.hasOwnProperty.call(P.NATIVE_GRAPH_TYPE_IDS, type)) continue;
    const hash = this.fnv1aHash32(id);
    let cache = cacheById.get(id);
    if (!cache || forceAll) {
      cache = Object.create(null);
      cacheById.set(id, cache);
    }
    const cont = (key, fallback) => readContinuous(node, key, fallback);
    const disc = (key, fallback) => readDiscrete(node, key, fallback);
    const push = (key, paramId, value) => {
      this.noteNativeParamId(type, key, paramId);
      if (!collectOnly) pushChanged(hash, cache, key, paramId, value, node);
    };

    if (type === "script") {
      const order = Array.isArray(node.emoParamOrder) ? node.emoParamOrder : [];
      const choiceMap = node.emoChoices || {};
      for (let i = 0; i < order.length && i < 16; i += 1) {
        const key = order[i];
        const names = choiceMap[key];
        let value;
        if (Array.isArray(names)) {
          const raw = String((node.params || {})[key] ?? names[0]);
          const idx = names.indexOf(raw);
          value = idx >= 0 ? idx : 0;
        } else {
          value = cont(key, 0);
        }
        push(key, 300 + i, value);
      }
      continue;
    }
    if (type === "namedPortalIn" || type === "namedPortalOut") {
      const title = String(node.alias || "").trim().toLowerCase();
      const uni = String(node.ownerMetamoduleId || "");
      let slot = 0;
      const m = String(id).match(/__v(\d+)$/);
      if (m) slot = Number(m[1]) || 0;
      const key = title ? (this.fnv1aHash32(`${uni}\0${title}\0${slot}`) >>> 0) : 0;
      push("portalBus", P.NATIVE_GRAPH_PARAM_PORTAL_BUS, key);
      continue;
    }
    if (type === "output") {
      push("volume", P.NATIVE_GRAPH_PARAM_VOLUME_DB, cont("volume", -3));
      push("pan", P.NATIVE_GRAPH_PARAM_PAN, cont("pan", 0));
      continue;
    }
    if (type === "portalOutlet" || type.startsWith("portalOutlet")) {
      push("volume", P.NATIVE_GRAPH_PARAM_VOLUME_DB,
        Number.isFinite(this.sharedOutputVolumeDb) ? this.sharedOutputVolumeDb : -3);
      continue;
    }
    if (type === "polyBlep") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 220));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      // Cycle: 0 Free run / 1 Single trigger (one cycle per Reset hit), timingMode slot.
      push("cycleMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("cycleMode", 0));
      // Antialiasing: 0 Off (naive) / 1 PolyBLEP (default), lfoStyle slot.
      push("antialiasing", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("antialiasing", 1));
      continue;
    }
    if (type === "ladderFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, disc("stages", 4));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "tubeSaturation") {
      push("drive", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("drive", 0.5));
      push("bias", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("bias", 0));
      push("load", P.NATIVE_GRAPH_PARAM_WIDTH, cont("load", 0.5));
      // waveform = Gain Compensation choiceId (0 smallSignal / 1 largeSignal); main thread resolves choiceKeys.
      push("gainCompensation", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("gainCompensation", 0));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "softClipper") {
      push("drive", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("drive", 1));
      push("threshold", P.NATIVE_GRAPH_PARAM_CENTER, cont("threshold", 1));
      push("knee", P.NATIVE_GRAPH_PARAM_WIDTH, cont("knee", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("aa", P.NATIVE_GRAPH_PARAM_MODE, disc("aa", 1));
      continue;
    }
    if (type === "reverbEffect" || type === "sabrinaReverbOriginal") {
      const sabOrig = type === "sabrinaReverbOriginal";
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.43));
      push("diffusionSize", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("diffusionSize", sabOrig ? 0.35 : 140));
      push("diffusionAmount", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("diffusionAmount", 0.7));
      push("delaySize", P.NATIVE_GRAPH_PARAM_DELAY_SIZE, cont("delaySize", sabOrig ? 0.02 : 8));
      push("recycle", P.NATIVE_GRAPH_PARAM_RECYCLE, cont("recycle", 0.7));
      push("lfoAmplitude", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("lfoAmplitude", sabOrig ? 0.07 : 0.028));
      push("lfoBaseSpeed", P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED, cont("lfoBaseSpeed", sabOrig ? 0.83 : 2.40684));
      push("lfoVariation", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("lfoVariation", sabOrig ? 0.999 : 249.75));
      push("lfoStyle", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("lfoStyle", 0));
      push("delayTapMod", P.NATIVE_GRAPH_PARAM_MODE, cont("delayTapMod", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "pingPongDelay") {
      // Control slots match Delay (Amp→45, Rate→57); depth units differ:
      // Delay modAmount = fraction of delay time; Ping Pong lfoAmp = absolute ms.
      const ppAmp = Number(node?.params?.amplitude);
      const ppOffset = Number(node?.params?.offset);
      const ppLfoAmp = Number(node?.params?.lfoAmp);
      const ppLfoRate = Number(node?.params?.lfoRate);
      push("feedback", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("feedback", 0.35));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.35));
      push("amplitude", P.NATIVE_GRAPH_PARAM_LEVEL, Number.isFinite(ppAmp) ? ppAmp : 1);
      push("timeNumerator", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("timeNumerator", 1));
      push("timeDenominator", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("timeDenominator", 4));
      push("timingMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("timingMode", 0));
      push("pingPong", P.NATIVE_GRAPH_PARAM_MODE, disc("pingPong", 1));
      push("offset", P.NATIVE_GRAPH_PARAM_OFFSET_MS, Number.isFinite(ppOffset) ? ppOffset : 0);
      push("lfoAmp", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, Number.isFinite(ppLfoAmp) ? ppLfoAmp : 25);
      push("lfoStyle", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("lfoStyle", 0));
      push("lfoRate", P.NATIVE_GRAPH_PARAM_LFO_RATE, Number.isFinite(ppLfoRate) ? ppLfoRate : 0.35);
      push("lfoVariation", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("lfoVariation", 0.25));
      push("saturate", P.NATIVE_GRAPH_PARAM_SATURATE, cont("saturate", 1));
      push("lpfFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("lpfFrequency", 8000));
      push("hpfFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("hpfFrequency", 20));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("hpfPoles", P.NATIVE_GRAPH_PARAM_STAGES, disc("hpfPoles", 1));
      push("lpfPoles", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("lpfPoles", 1));
      push("hpfShelf", P.NATIVE_GRAPH_PARAM_CENTER, cont("hpfShelf", 100));
      push("lpfShelf", P.NATIVE_GRAPH_PARAM_SHAPE, cont("lpfShelf", 100));
      const bpm = Number(this.timing?.tempoBpm);
      push(
        "tempoBpm",
        P.NATIVE_GRAPH_PARAM_TEMPO_BPM,
        Number.isFinite(bpm) && bpm > 0 ? bpm : 120,
      );
      continue;
    }
    if (type === "attenuverter") {
      push("amplitude", P.NATIVE_GRAPH_PARAM_ATT_AMPLITUDE, cont("amplitude", 0.5));
      push("offset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("offset", 0));
      continue;
    }
    if (type === "rectifier") {
      // mode = Full / Half + / Half -, soft = Soft knee (shape slot).
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("soft", P.NATIVE_GRAPH_PARAM_SHAPE, cont("soft", 0));
      continue;
    }
    if (type === "attenumax") {
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("bias", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("bias", 1));
      continue;
    }
    if (type === "ampCurve") {
      // mode=Lin/Exp only
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      continue;
    }
    if (type === "rasterRgb") {
      // Grade only — blur/glow are screen-only (not pushed).
      // mode=polarity (0 bipolar / 1 unipolar) — analog outs; face stays 0…1.
      push("contrast", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("contrast", 1));
      push("brightness", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("brightness", 1));
      push("invert", P.NATIVE_GRAPH_PARAM_CENTER, cont("invert", 0));
      push("hue", P.NATIVE_GRAPH_PARAM_PHASE, cont("hue", 0));
      push("polarity", P.NATIVE_GRAPH_PARAM_MODE, disc("polarity", 0));
      continue;
    }
    if (type === "t" || /^t([2-9]|1[01])$/.test(type)) {
      // stages = last path index (t→0, t2→1, … t11→10). Name digit = path count.
      const last = type === "t" ? 0 : Number(type.slice(1)) - 1;
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, Number.isFinite(last) ? last : 0);
      continue;
    }
    if (/^([2-9]|1[01])t$/.test(type)) {
      // stages = last path index (2t→1 … 11t→10). Name digit = path count.
      const last = Number(String(type).replace(/t$/, "")) - 1;
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, Number.isFinite(last) && last >= 0 ? last : 1);
      continue;
    }
    if (type === "bias") {
      push("offset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("offset", 0));
      continue;
    }
    if (type === "gain") {
      push("gainDb", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("gainDb", 0));
      push("leftDb", P.NATIVE_GRAPH_PARAM_GAIN_LEFT_DB, cont("leftDb", 0));
      push("rightDb", P.NATIVE_GRAPH_PARAM_GAIN_RIGHT_DB, cont("rightDb", 0));
      push("monoSum", P.NATIVE_GRAPH_PARAM_GAIN_MONO_SUM, disc("monoSum", 0));
      push("offset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("offset", 0));
      continue;
    }
    if (type === "divide") {
      push("divide", P.NATIVE_GRAPH_PARAM_WIDTH, cont("divide", 127));
      continue;
    }
    if (type === "noiseGenerator") {
      // Reuse existing Control slots: mode, shape, offset=mean, width=deviation,
      // seed, amplitude=level.
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("shape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("shape", 0));
      push("mean", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("mean", 0));
      push("deviation", P.NATIVE_GRAPH_PARAM_WIDTH, cont("deviation", 0.5));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "robinOscillator") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_WIDTH, cont("morph", 0.5));
      push("freqUpdate", P.NATIVE_GRAPH_PARAM_MODE, disc("freqUpdate", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "robinSinusoid") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      continue;
    }
    if (type === "aliasSine") {
      // frequency Control slot holds normFreq (0→sampleRate); amplitude = level.
      push("normFreq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("normFreq", 0.1));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      continue;
    }
    if (type === "purr") {
      // Slots match process_purr (graph_engine).
      push("inhaleRate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("inhaleRate", 24));
      push("exhaleRate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("exhaleRate", 21));
      push("inhaleTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("inhaleTime", 1.6));
      push("exhaleTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("exhaleTime", 1.2));
      push("exhaleLevel", P.NATIVE_GRAPH_PARAM_MIX, cont("exhaleLevel", 0.6));
      push("rumble", P.NATIVE_GRAPH_PARAM_SATURATE, cont("rumble", 0.3));
      push("floor", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("floor", 0.15));
      push("body", P.NATIVE_GRAPH_PARAM_CENTER, cont("body", 0.35));
      push("bodyRatio", P.NATIVE_GRAPH_PARAM_WIDTH, cont("bodyRatio", 2.5));
      push("softness", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("softness", 2.5));
      push("tone", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("tone", 180));
      push("wobble", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("wobble", 0.03));
      push("unevenness", P.NATIVE_GRAPH_PARAM_SHAPE, cont("unevenness", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 0.9));
      continue;
    }
    if (type === "phoneTone") {
      // frequency = Frequency Offset Hz; shape = Pitch Offset octaves.
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 0.5));
      push("pitchOffset", P.NATIVE_GRAPH_PARAM_SHAPE, cont("pitchOffset", 0));
      push("freqOffset", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("freqOffset", 0));
      continue;
    }
    if (type === "blit") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      continue;
    }
    if (type === "sineWavetable") {
      // freq/amp/phase keys match module defs; mode → A/B/C/D layout from sin/cos.
      // method → shape: 0=poly, 1=wavetable (SSOT default), 2=stdlib, 3=taylor.
      push("freq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("freq", 100));
      push("amp", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amp", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 2));
      push("method", P.NATIVE_GRAPH_PARAM_SHAPE, disc("method", 1));
      // center = polarity (0 bipolar / 1 unipolar 0.5*amp*(v+1)) on active outs.
      push("polarity", P.NATIVE_GRAPH_PARAM_CENTER, disc("polarity", 0));
      continue;
    }
    if (type === "sinCos") {
      push("freq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("freq", 100));
      push("amp", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amp", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("method", P.NATIVE_GRAPH_PARAM_SHAPE, disc("method", 1));
      push("polarity", P.NATIVE_GRAPH_PARAM_CENTER, disc("polarity", 0));
      continue;
    }
    if (type === "antisaw") {
      // stages = reflections, shape = tilt, amplitude → native level.
      push("fundamental", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("fundamental", 1000));
      push("reflections", P.NATIVE_GRAPH_PARAM_STAGES, disc("reflections", 128));
      push("tilt", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tilt", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "archimedes") {
      // stages = profile dtShift, width = dither bits.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("profile", P.NATIVE_GRAPH_PARAM_STAGES, disc("profile", 12));
      push("dither", P.NATIVE_GRAPH_PARAM_WIDTH, cont("dither", 3));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "additiveOsc") {
      // stages=harmonics, shape=morph, center=phaseAdd, width=phaseMul, lpf=damping.
      // waveform 0..16 = soemdsp AdditiveWaveform enum.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("harmonicPhaseAdd", P.NATIVE_GRAPH_PARAM_CENTER, cont("harmonicPhaseAdd", 0));
      push("harmonicPhaseMultiply", P.NATIVE_GRAPH_PARAM_WIDTH, cont("harmonicPhaseMultiply", 0));
      push("harmonics", P.NATIVE_GRAPH_PARAM_STAGES, disc("harmonics", 32));
      push("dampingFilterFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("dampingFilterFrequency", 20000));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 0.35));
      continue;
    }
    if (type === "surgeOscillator") {
      // width = syncFrequency Hz.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("syncFrequency", P.NATIVE_GRAPH_PARAM_WIDTH, cont("syncFrequency", 50));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "softwaveOsc") {
      // shape=morph, center=antialias. Morph/Phase/Amp via param MOD (no SIGNAL IN).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("antialias", P.NATIVE_GRAPH_PARAM_CENTER, cont("antialias", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "sineWarp") {
      // mode=Sine|Rect, resonance=warp. Phase/Warp/Amp via param MOD (no twin CV jacks).
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("warp", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("warp", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "filterMorphOscillator") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 1));
      push("poles", P.NATIVE_GRAPH_PARAM_STAGES, disc("poles", 1));
      push("dither", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("dither", 1));
      push("start", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("start", 2000));
      push("full", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("full", 7000));
      push("amount", P.NATIVE_GRAPH_PARAM_MIX, cont("amount", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "fluvNoise") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 4000));
      push("start", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("start", 2000));
      push("full", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("full", 7000));
      push("amount", P.NATIVE_GRAPH_PARAM_MIX, cont("amount", 1));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 4));
      push("hpPoles", P.NATIVE_GRAPH_PARAM_STAGES, disc("hpPoles", 2));
      push("lpPoles", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("lpPoles", 2));
      push("stereo", P.NATIVE_GRAPH_PARAM_MODE, disc("stereo", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "velvetNoise") {
      push("shape", P.NATIVE_GRAPH_PARAM_MODE, disc("shape", 0));
      push("sign", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("sign", 0));
      push("cutoff", P.NATIVE_GRAPH_PARAM_WIDTH, cont("cutoff", 2000));
      push("lobes", P.NATIVE_GRAPH_PARAM_STAGES, disc("lobes", 8));
      push("density", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("density", 2500));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("stereoSpread", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "velvetReverb") {
      push("density", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("density", 2500));
      push("darkness", P.NATIVE_GRAPH_PARAM_WIDTH, cont("darkness", 1)); // continuous pulse width
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("stereoSpread", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 0.025)); // tail length s
      push("tailDarkness", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("tailDarkness", 0));
      push("ampDecay", P.NATIVE_GRAPH_PARAM_LEVEL, cont("ampDecay", -60));
      push("densitySkew", P.NATIVE_GRAPH_PARAM_SHAPE, cont("densitySkew", 0));
      push("minGap", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("minGap", 1)); // Min Gap ms
      push("tailRandom", P.NATIVE_GRAPH_PARAM_CENTER, cont("tailRandom", 1));
      push("tailCurve", P.NATIVE_GRAPH_PARAM_SATURATE, cont("tailCurve", 0));
      push("precision", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("precision", 1));
      continue;
    }
    if(type==="dispersion") {
      push("stages",P.NATIVE_GRAPH_PARAM_STAGES,disc("stages",50));push("direction",P.NATIVE_GRAPH_PARAM_MODE,disc("direction",0));
      push("filterMode",P.NATIVE_GRAPH_PARAM_WAVEFORM,disc("filterMode",1));push("tuningMode",P.NATIVE_GRAPH_PARAM_TIMING_MODE,disc("tuningMode",1));
      for(const[key,value]of Object.entries({frequency:300,spreadOct:2,curve:0,stereoOct:0,mix:1,lowFreq:15,highFreq:8000,freqShape:0,lowQ:1,highQ:1,qShape:0,outputGainDb:0}))push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      continue;
    }
    if(type==="spectralCrossSynthesis") {
      push("fftSize",P.NATIVE_GRAPH_PARAM_STAGES,disc("fftSize",2048));
      push("hopMode",P.NATIVE_GRAPH_PARAM_MODE,disc("hopMode",4));
      for(const[key,value]of Object.entries({formantShift:0,amount:1,widthHz:300,attackMs:5,releaseMs:50,mix:1,gainDb:0}))
        push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      continue;
    }
    if(type==="spectralPrism") {
      push("fftSize",P.NATIVE_GRAPH_PARAM_STAGES,disc("fftSize",2048));
      push("hopMode",P.NATIVE_GRAPH_PARAM_MODE,disc("hopMode",4));
      push("seed",P.NATIVE_GRAPH_PARAM_SEED,disc("seed",1));
      for(const[key,value]of Object.entries({centreDb:0,spread:1,fold:0,amplitude:1,monoBassHz:120,tilt:0,phase:.25,smoothCents:300,shimmerSpeedHz:0,shimmerDepth:.5,evolveRateHz:1,evolveDepth:0,evolveTransition:1,shimmerQuantize:0,mix:1}))
        push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      continue;
    }
    if(type==="spectralWarp") {
      push("fftSize",P.NATIVE_GRAPH_PARAM_STAGES,disc("fftSize",1024));
      push("hopMode",P.NATIVE_GRAPH_PARAM_MODE,disc("hopMode",4));
      for(const[key,value]of Object.entries({pitchSemitones:0,stereoShiftHz:0,shiftHz:0,warp:1,pivotHz:1000,mix:1,gainDb:0}))
        push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      continue;
    }
    if (type === "materialResonator") {
      push("material",P.NATIVE_GRAPH_PARAM_MODE,disc("material",1));
      push("modes",P.NATIVE_GRAPH_PARAM_STAGES,disc("modes",32));
      for(const [key,value]of Object.entries({frequency:220,decay:1,dampingHz:4000,inharmonicity:1,position:.31,stereoSpread:.6,inputGainDb:0,mix:1})) {
        push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      }
      continue;
    }
    if (type === "spectralDelay") {
      push("fftSize",P.NATIVE_GRAPH_PARAM_STAGES,disc("fftSize",4096));
      push("hopMode",P.NATIVE_GRAPH_PARAM_MODE,disc("hopMode",4));
      for (const [key,value] of Object.entries({baseDelayMs:120,spreadMs:180,pivotHz:1000,curve:0,feedback:.35,mix:1,feedbackTiltDb:0,crossfeed:0})) {
        push(key,this.mapNativeGraphParamId(type,key),cont(key,value));
      }
      continue;
    }
    if (type === "spectralHarmonicExciter") {
      for (const [key, value] of Object.entries({ fftSize: 2048, hopMode: 4, spacing: 0, phaseMode: 0 })) push(key, this.mapNativeGraphParamId(type, key), disc(key, value));
      for (const [key, value] of Object.entries({ stretch: 0.2, drive: 0.3, tilt: 0, oddEven: 0, count: 4, focusLoHz: 0, focusHiHz: 20000, thresholdDb: -60, mix: 1, stereo: 0 })) {
        push(key, this.mapNativeGraphParamId(type, key), cont(key, value));
      }
      continue;
    }
    if (type === "spectralReverb") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 2048));
      push("hopMode", P.NATIVE_GRAPH_PARAM_MODE, disc("hopMode", 4));
      push("hold", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("hold", 0));
      for (const [key, value] of Object.entries({ decaySeconds: 4, damping: .6, dampingHz: 2500, preDelayMs: 0, buildMs: 60, width: 1, spread: 1, blur: 0, split: 0, shimmer: 0, interval: 12, mix: .4 })) {
        push(key, this.mapNativeGraphParamId(type, key), cont(key, value));
      }
      continue;
    }
    if (type === "earlyReflectionConvolution") {
      for (const [key, value] of Object.entries({ roomWidth:4, roomDepth:5, roomHeight:2.5, sourceX:.3, sourceY:.3,
        sourceZ:.5, listenerX:.6, listenerY:.7, listenerZ:.5, absorption:.6, dampingHz:12000, earDistance:.18, mix:.35,
        diffusion:0, diffusionMs:8 })) {
        push(key, this.mapNativeGraphParamId(type, key), cont(key, value));
      }
      push("reflectionOrder", P.NATIVE_GRAPH_PARAM_STAGES, disc("reflectionOrder", 3));
      continue;
    }
    if (type === "spectralFreeze") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 4096));
      push("hopMode", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("hopMode", 4));
      push("captureBlendMs", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("captureBlendMs", 20));
      push("follow", P.NATIVE_GRAPH_PARAM_WIDTH, cont("follow", 0));
      push("captureHz", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("captureHz", 0));
      push("recapture", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("recapture", 0));
      push("freeze", P.NATIVE_GRAPH_PARAM_MODE, disc("freeze", 0));
      push("decaySeconds", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decaySeconds", 0));
      push("diffusion", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("diffusion", 0));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_PAN, cont("stereoSpread", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "spectralBlur") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 4096));
      push("hopMode", P.NATIVE_GRAPH_PARAM_MODE, disc("hopMode", 8));
      push("fuzz", P.NATIVE_GRAPH_PARAM_CENTER, cont("fuzz", 100));
      push("grain", P.NATIVE_GRAPH_PARAM_LEVEL, cont("grain", 1));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_PAN, cont("stereoSpread", 1));
      push("monoBassHz", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("monoBassHz", 0));
      push("voices", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("voices", 3));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "spectralWarble") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 4096));
      push("hopMode", P.NATIVE_GRAPH_PARAM_MODE, disc("hopMode", 8));
      push("depth", P.NATIVE_GRAPH_PARAM_SHAPE, cont("depth", 25));
      push("rate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("rate", 4));
      push("drunk", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("drunk", 0.5));
      push("voices", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("voices", 3));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_PAN, cont("stereoSpread", 1));
      push("monoBassHz", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("monoBassHz", 120));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "spectralSmear") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 4096));
      push("smearSeconds", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("smearSeconds", 2));
      push("blurHz", P.NATIVE_GRAPH_PARAM_WIDTH, cont("blurHz", 100));
      push("blurCents", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("blurCents", 0));
      push("diffusion", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("diffusion", 1));
      push("diffusionSpeedHz", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("diffusionSpeedHz", 30));
      push("monoBassHz", P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED, cont("monoBassHz", 120));
      push("hopMode", P.NATIVE_GRAPH_PARAM_MODE, disc("hopMode", 4));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_PAN, cont("stereoSpread", 1));
      push("phaseSmoothMs", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("phaseSmoothMs", 10));
      push("amplitudeSmoothMs", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("amplitudeSmoothMs", 0));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "spectralContrast") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 1024));
      push("hopMode", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("hopMode", 4));
      push("contrast", P.NATIVE_GRAPH_PARAM_SHAPE, cont("contrast", -0.35));
      push("scale", P.NATIVE_GRAPH_PARAM_WIDTH, cont("scale", 1));
      push("thresholdDb", P.NATIVE_GRAPH_PARAM_CENTER, cont("thresholdDb", -24));
      push("ratio", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("ratio", 2));
      push("attackMs", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attackMs", 10));
      push("releaseMs", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("releaseMs", 100));
      push("maxBoostDb", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("maxBoostDb", 18));
      push("gainDb", P.NATIVE_GRAPH_PARAM_LEVEL, cont("gainDb", 0));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "spectralNotcher") {
      push("fftSize", 11, disc("fftSize", 2048));
      push("hopMode", 32, disc("hopMode", 4));
      push("spacing", 21, disc("spacing", 0));
      push("frequency", 12, cont("frequency", 100));
      push("f0Source", 54, disc("f0Source", 0));
      const defs = { stretch: 0.5, baseHz: 100, perOctave: 3, offsetHz: 100, spacingHz: 200, sweep: 0, count: 8, width: 4, depth: 1, notchShape: 0.5, invert: -1, spread: 0, drift: 0, mix: 1, spreadCurve: 0, depthCurve: 0, widthCurve: 0, tiltCurve: 0, driftCurve: 0, edge: 0, glide: 0, stereoOffset: 0, envFollow: 0 };
      for (const key of Object.keys(defs)) push(key, this.mapNativeGraphParamId(type, key), cont(key, defs[key]));
      continue;
    }
    if (type === "spectralGate") {
      push("fftSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("fftSize", 1024));
      push("hopMode", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("hopMode", 4));
      push("holdMs", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("holdMs", 0));
      push("kneeDb", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("kneeDb", 6));
      push("profileMode", P.NATIVE_GRAPH_PARAM_MODE, disc("profileMode", 0));
      push("thresholdDb", P.NATIVE_GRAPH_PARAM_CENTER, cont("thresholdDb", -60));
      push("marginDb", P.NATIVE_GRAPH_PARAM_WIDTH, cont("marginDb", 3));
      push("depthDb", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("depthDb", 60));
      push("attackMs", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attackMs", 5));
      push("releaseMs", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("releaseMs", 100));
      push("smooth", P.NATIVE_GRAPH_PARAM_SHAPE, cont("smooth", 0.5));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "vocoder") {
      push("bands", P.NATIVE_GRAPH_PARAM_STAGES, disc("bands", 32));
      push("bandWidth", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("bandWidth", 0.75));
      push("followerMs", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("followerMs", 0.25));
      push("formantShift", P.NATIVE_GRAPH_PARAM_PHASE, cont("formantShift", 0));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "spectralResonator") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 110));
      push("bodySize", P.NATIVE_GRAPH_PARAM_STAGES, cont("bodySize", 4));
      push("body", P.NATIVE_GRAPH_PARAM_SHAPE, cont("body", 0));
      push("bodyDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("bodyDecay", 0.08));
      push("vocoderMix", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("vocoderMix", 0));
      push("formantShift", P.NATIVE_GRAPH_PARAM_PHASE, cont("formantShift", 0));
      push("crunch", P.NATIVE_GRAPH_PARAM_CENTER, cont("crunch", 0.25));
      push("response", P.NATIVE_GRAPH_PARAM_WIDTH, cont("response", 0));
      push("bandwidth", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("bandwidth", 0));
      push("transitionMs", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("transitionMs", 20));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      continue;
    }
    if (type === "noiseConvReverb") {
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 1.5));
      push("ampShape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("ampShape", 0));
      push("spectralShape", P.NATIVE_GRAPH_PARAM_SATURATE, cont("spectralShape", 0));
      push("endCutoffHz", P.NATIVE_GRAPH_PARAM_WIDTH, cont("endCutoffHz", 120));
      push("startCutoffHz", P.NATIVE_GRAPH_PARAM_CENTER, cont("startCutoffHz", 1500));
      push("decorrelate", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("decorrelate", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.5));
      continue;
    }
    if (type === "softpopOscillator") {
      push("source", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("source", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("pitchMod", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("pitchMod", 0));
      push("ampMod", P.NATIVE_GRAPH_PARAM_MIX, cont("ampMod", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("color", P.NATIVE_GRAPH_PARAM_STAGES, disc("color", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "softpopFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("width", P.NATIVE_GRAPH_PARAM_WIDTH, cont("width", 0.3));
      push("pitchMod", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("pitchMod", 0));
      push("ampMod", P.NATIVE_GRAPH_PARAM_MIX, cont("ampMod", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("color", P.NATIVE_GRAPH_PARAM_STAGES, disc("color", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "softpop2") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("crossfade", P.NATIVE_GRAPH_PARAM_MIX, cont("crossfade", 0));
      push("ampOverCrossfade", P.NATIVE_GRAPH_PARAM_SHAPE, cont("ampOverCrossfade", 0));
      push("bandwidthOverCrossfade", P.NATIVE_GRAPH_PARAM_WIDTH, cont("bandwidthOverCrossfade", 1));
      push("pitchModOverCrossfade", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("pitchModOverCrossfade", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("color", P.NATIVE_GRAPH_PARAM_STAGES, disc("color", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "dsfOscillator") {
      // shape=Bright (harmonic tilt), width=Morph (Trimorph peak / PWM), mix=Blend (SquSaw).
      // stages=Partials (1..1048576; spawn default 20000; max = soft ceiling).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("partials", P.NATIVE_GRAPH_PARAM_STAGES, cont("partials", 20000));
      push("bright", P.NATIVE_GRAPH_PARAM_SHAPE, cont("bright", 1));
      push("morph", P.NATIVE_GRAPH_PARAM_WIDTH, cont("morph", 0.5));
      push("blend", P.NATIVE_GRAPH_PARAM_MIX, cont("blend", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }

    if (type === "formantFilter") {
      // shape=Vowel, timingMode=Sweep, center=Shift (oct), resonance=Q scale, mix=Body,
      // saturate=Drive, amplitude=Out; laneVol1..4 + laneBias1 = Gain 1..5;
      // mode / stages / lfoStyle / waveform / oversample = On 1..5;
      // frequency = osc Hz, level = Osc, width = Sub, feedback = Noise;
      // laneBias2 = Wave (Saw / Square), laneBias3 = Sub Wave (Sine / Saw / Square),
      // laneBias4 = PW, bleed2 = Sub Direct, bleed3 = Sub Oct, lpfFrequency = Noise Tone Hz,
      // inHigh = Jitter, outLow = Shimmer, inLow = Breath, timeNumerator = Plosive,
      // timeDenominator = Fricative, outHigh = Fric level.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 110));
      push("saw", P.NATIVE_GRAPH_PARAM_LEVEL, cont("saw", 1));
      push("sub", P.NATIVE_GRAPH_PARAM_WIDTH, cont("sub", 0));
      push("noise", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("noise", 0));
      push("vowel", P.NATIVE_GRAPH_PARAM_SHAPE, cont("vowel", 0));
      push("sweep", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("sweep", 0));
      push("shift", P.NATIVE_GRAPH_PARAM_CENTER, cont("shift", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 1));
      push("body", P.NATIVE_GRAPH_PARAM_MIX, cont("body", 0.5));
      push("drive", P.NATIVE_GRAPH_PARAM_SATURATE, cont("drive", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("gain1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("gain1", 1));
      push("gain2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("gain2", 1));
      push("gain3", P.NATIVE_GRAPH_PARAM_LANE_VOL3, cont("gain3", 1));
      push("gain4", P.NATIVE_GRAPH_PARAM_LANE_VOL4, cont("gain4", 1));
      push("gain5", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("gain5", 1));
      push("on1", P.NATIVE_GRAPH_PARAM_MODE, disc("on1", 1));
      push("on2", P.NATIVE_GRAPH_PARAM_STAGES, disc("on2", 1));
      push("on3", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("on3", 1));
      push("on4", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("on4", 1));
      push("on5", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("on5", 1));
      push("wave", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, disc("wave", 0));
      push("subWave", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, disc("subWave", 0));
      push("pw", P.NATIVE_GRAPH_PARAM_LANE_BIAS4, cont("pw", 0.5));
      push("subPw", P.NATIVE_GRAPH_PARAM_PHASE, cont("subPw", 0.5));
      push("subDirect", P.NATIVE_GRAPH_PARAM_BLEED2, cont("subDirect", 0));
      push("subOct", P.NATIVE_GRAPH_PARAM_BLEED3, disc("subOct", 0));
      push("noiseTone", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("noiseTone", 8000));
      push("jitter", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("jitter", 0));
      push("shimmer", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("shimmer", 0));
      push("breath", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("breath", 0));
      push("plosive", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, disc("plosive", 0));
      push("fricative", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, disc("fricative", 0));
      push("fricLevel", P.NATIVE_GRAPH_PARAM_OUT_HIGH, cont("fricLevel", 0));
      continue;
    }
    if (type === "dsfMorphingOsc") {
      // Morph/shape, Symmetry/mix, Width/width, Rotate/resonance, Slice/center,
      // Spacing/stages (default 1 harmonic), Odd/Even/feedback (default 0 all).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 1));
      push("symmetry", P.NATIVE_GRAPH_PARAM_MIX, cont("symmetry", 0));
      push("width", P.NATIVE_GRAPH_PARAM_WIDTH, cont("width", 0));
      push("rotate", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("rotate", 0));
      push("slice", P.NATIVE_GRAPH_PARAM_CENTER, cont("slice", 0));
      push("spacing", P.NATIVE_GRAPH_PARAM_STAGES, cont("spacing", 1));
      push("oddEven", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("oddEven", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "hypersaw2") {
      // Hypersaw2: HypersawUnit phase math + Random Steps jitter.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, cont("voices", 7));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, cont("voices", 7));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 1));
      push("morph", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("morph", 0.5));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("centerSide", P.NATIVE_GRAPH_PARAM_PAN, cont("centerSide", 1));
      push("phaseCollapse", P.NATIVE_GRAPH_PARAM_SHAPE, disc("phaseCollapse", 0));
      push("jitterDistance", P.NATIVE_GRAPH_PARAM_CENTER, cont("jitterDistance", 2));
      push("jitterSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("jitterSpeed", 3.6));
      push("jitterDistanceTiltSource", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("jitterDistanceTiltSource", 0));
      push("jitterSteps", P.NATIVE_GRAPH_PARAM_MODE, disc("jitterSteps", 0));
      push("jitterFilter", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("jitterFilter", 20));
      push("vibratoDistance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("vibratoDistance", 0));
      push("vibratoSpeed", P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED, cont("vibratoSpeed", 0));
      push("vibratoPhaseVary", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("vibratoPhaseVary", 0));
      push("vibratoDistanceTiltSource", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("vibratoDistanceTiltSource", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 0.35));
      push("randomizePhase", P.NATIVE_GRAPH_PARAM_WIDTH, cont("randomizePhase", 0.1));
      continue;
    }
    if (type === "vibratoGenerator") {
      // frequency=speed, phase=offset, shape=morph, width=randomFreq, center=randomAmp.
      // timeNumerator=delay, timeDenominator=attack, offsetMs=release,
      // timingMode=releaseShape, lfoStyle=attackShape (stable ids: 0 log, 1 lin, 2 exp).
      // lfoRate=endDelay seconds. Gate→Mono. isIdle out → kPortIsIdle.
      // No Gate cable: module skips to sustain. Reset→kPortReset.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 3.5));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0));
      push("sideMorph", P.NATIVE_GRAPH_PARAM_MIX, cont("sideMorph", 0));
      push("randomFreq", P.NATIVE_GRAPH_PARAM_WIDTH, cont("randomFreq", 0));
      push("randomAmp", P.NATIVE_GRAPH_PARAM_CENTER, cont("randomAmp", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 0));
      push("endDelay", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("endDelay", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("release", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("release", 0.1));
      push("attackShape", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("attackShape", 2));
      push("releaseShape", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("releaseShape", 2));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "wowAndFlutter") {
      // frequency=wowSpeed, phase=wowPhase, shape=wowAmp,
      // lfoRate=flutterFrequency, width=flutterJitter, center=flutterAmp.
      push("wowSpeed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("wowSpeed", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("wowAmp", P.NATIVE_GRAPH_PARAM_SHAPE, cont("wowAmp", 1));
      push("flutterFrequency", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("flutterFrequency", 1));
      push("flutterJitter", P.NATIVE_GRAPH_PARAM_WIDTH, cont("flutterJitter", 0.01));
      push("flutterAmp", P.NATIVE_GRAPH_PARAM_CENTER, cont("flutterAmp", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "sinc") {
      // stages=lobes, mode=bandLimit; freq key matches module def.
      push("freq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("freq", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("lobes", P.NATIVE_GRAPH_PARAM_STAGES, disc("lobes", 4));
      push("bandLimit", P.NATIVE_GRAPH_PARAM_MODE, disc("bandLimit", 1));
      // Cycle: 0 Free run / 1 Single trigger (one cycle per Reset hit), timingMode slot (as PolyBLEP).
      push("cycleMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("cycleMode", 0));
      continue;
    }
    if (type === "bradley2a") {
      // Remap crowded params onto spare Controls (see process_bradley2a).
      push("carrierFreq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("carrierFreq", 1004));
      push("freqOffset", P.NATIVE_GRAPH_PARAM_WIDTH, cont("freqOffset", 0));
      push("jitterDepth", P.NATIVE_GRAPH_PARAM_SHAPE, cont("jitterDepth", 0));
      push("jitterRate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("jitterRate", 60));
      push("ampDepth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("ampDepth", 0));
      push("ampRate", P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED, cont("ampRate", 40));
      push("interfLevel", P.NATIVE_GRAPH_PARAM_MIX, cont("interfLevel", 0));
      push("interfFreq", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("interfFreq", 2600));
      push("harm2", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("harm2", 0));
      push("harm3", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("harm3", 0));
      push("hitRate", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("hitRate", 1));
      push("hitDuration", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("hitDuration", 0.005));
      push("hitGain", P.NATIVE_GRAPH_PARAM_LEVEL, cont("hitGain", 1));
      push("hitPhase", P.NATIVE_GRAPH_PARAM_PHASE, cont("hitPhase", 0));
      push("impulseLevel", P.NATIVE_GRAPH_PARAM_RECYCLE, cont("impulseLevel", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "ellipsoid") {
      // mode=motion; shape=morph; center=AA (0 Off / 1 Limit); free-fn host phase.
      push("motion", P.NATIVE_GRAPH_PARAM_MODE, disc("motion", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0));
      push("antialias", P.NATIVE_GRAPH_PARAM_CENTER, disc("antialias", 1));
      push("dither", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("dither", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "ellipsoidOsc") {
      // center=AA (0 Off / 1 Limit / 2 Dither); shape=B; width=C scale; offset=A. Free-fn host phase.
      push("antialias", P.NATIVE_GRAPH_PARAM_CENTER, disc("antialias", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("offset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("offset", 0));
      push("shape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("shape", 0));
      push("scale", P.NATIVE_GRAPH_PARAM_WIDTH, cont("scale", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "snowflake") {
      // mode=pattern, stages=iterations, width=angle, shape=direction, center=spin.
      push("pattern", P.NATIVE_GRAPH_PARAM_MODE, disc("pattern", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 55));
      push("iterations", P.NATIVE_GRAPH_PARAM_STAGES, disc("iterations", 3));
      push("angle", P.NATIVE_GRAPH_PARAM_WIDTH, cont("angle", 60));
      push("direction", P.NATIVE_GRAPH_PARAM_SHAPE, cont("direction", 0));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("spin", P.NATIVE_GRAPH_PARAM_CENTER, cont("spin", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (
      type === "butterworth" || type === "linkwitzRiley" || type === "bessel"
      || type === "chebyshev" || type === "elliptic"
    ) {
      // stages=order, width=bandwidth oct; resonance=ripple (cheby/elliptic).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("order", P.NATIVE_GRAPH_PARAM_STAGES, disc("order", 4));
      push("bandwidth", P.NATIVE_GRAPH_PARAM_WIDTH, cont("bandwidth", 1));
      if (type === "chebyshev" || type === "elliptic") {
        push("ripple", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("ripple", 1));
      }
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "papoulisFilter") {
      // Face param is cutoff Hz (not frequency); live ƒ also drives cutoff.
      push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("cutoff", 1000));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "speakerProtection") {
      // No face params — hard mute only.
      continue;
    }
    if (type === "speakerProtector2") {
      // drop/hold/rise seconds on reused time Control slots.
      push("dropSeconds", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("dropSeconds", 0.008));
      push("holdSeconds", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("holdSeconds", 0.333));
      push("riseSeconds", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("riseSeconds", 0.375));
      continue;
    }
    if (type === "attackDecay") {
      // timeDen=attack, feedback=decay, shape=curve, mode=inputMode,
      // timingMode=cycle, amplitude=amplitude.
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("decay", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("decay", 0.25));
      push("curve", P.NATIVE_GRAPH_PARAM_SHAPE, cont("curve", 1));
      push("inputMode", P.NATIVE_GRAPH_PARAM_MODE, disc("inputMode", 0));
      push("cycle", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("cycle", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "phaser") {
      push("slope", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("slope", 0));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, disc("stages", 4));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0.5));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_CENTER, cont("stereoSpread", 0));
      push("q", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("q", 1));
      push("rate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("rate", 0.2));
      push("depth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("depth", 0.5));
      push("feedback", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("feedback", 0.3));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "flanger") {
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 0.005));
      push("depth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("depth", 0.002));
      push("rate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("rate", 0.2));
      push("stereoSpread", P.NATIVE_GRAPH_PARAM_CENTER, cont("stereoSpread", 0));
      push("feedback", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("feedback", 0.5));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "chorus") {
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, disc("voices", 7));
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 18));
      push("depth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("depth", 3));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.5));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0.5));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 3.5));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0));
      push("sideMorph", P.NATIVE_GRAPH_PARAM_CENTER, cont("sideMorph", 0));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("randomFreq", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("randomFreq", 0));
      push("randomAmp", P.NATIVE_GRAPH_PARAM_LEVEL, cont("randomAmp", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("hpfFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("hpfFrequency", 200));
      push("lpfFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("lpfFrequency", 8000));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "ensemble") {
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, disc("voices", 7));
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 18));
      push("depth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("depth", 3));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.5));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0.5));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.4));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("hpfFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("hpfFrequency", 200));
      push("lpfFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("lpfFrequency", 8000));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "xyPad") {
      // UI x/y instant → offset/mix; papoulis → shape (Papoulis amount);
      // filterOrder → stages; x/yQuantize → center/width; x/yAmplitude → amp/level;
      // pauseOnLift → oversample; gate → mode. Face phosphor reads Out X/Y.
      push("x", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("x", 0.5));
      push("y", P.NATIVE_GRAPH_PARAM_MIX, cont("y", 0.5));
      push("gate", P.NATIVE_GRAPH_PARAM_MODE, cont("gate", 0));
      push("papoulis", P.NATIVE_GRAPH_PARAM_SHAPE, cont("papoulis", 0.35));
      push("filterOrder", P.NATIVE_GRAPH_PARAM_STAGES, disc("filterOrder", 0));
      push("xQuantize", P.NATIVE_GRAPH_PARAM_CENTER, cont("xQuantize", 0));
      push("yQuantize", P.NATIVE_GRAPH_PARAM_WIDTH, cont("yQuantize", 0));
      push("xAmplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("xAmplitude", 1));
      push("yAmplitude", P.NATIVE_GRAPH_PARAM_LEVEL, cont("yAmplitude", 1));
      push("pauseOnLift", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("pauseOnLift", 0));
      continue;
    }
    if (type === "theremin") {
      // Pad X/Y instant; Softwave Frequency/Range/Volume/Waveform/Morph/Phase.
      push("x", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("x", 0.5));
      push("y", P.NATIVE_GRAPH_PARAM_MIX, cont("y", 0.8));
      push("gate", P.NATIVE_GRAPH_PARAM_MODE, cont("gate", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("range", P.NATIVE_GRAPH_PARAM_WIDTH, cont("range", 1));
      push("volume", P.NATIVE_GRAPH_PARAM_LEVEL, cont("volume", 0.8));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 9));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.35));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("pauseOnLift", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("pauseOnLift", 0));
      continue;
    }
    if (type === "bandpass" || type === "allpass" || type === "lowpass" || type === "highpass") {
      const q0 = type === "bandpass" ? 1 : 0.707;
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("q", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("q", q0));
      push("slope", P.NATIVE_GRAPH_PARAM_STAGES, disc("slope", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "basicShape") {
      // mode=motion, shape=morph, center=polarity (0 bipolar / 1 unipolar).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("motion", P.NATIVE_GRAPH_PARAM_MODE, disc("motion", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("polarity", P.NATIVE_GRAPH_PARAM_CENTER, disc("polarity", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "stepRegister") {
      // See process_step_register in graph_engine.cpp for the slot map.
      push("antialias", P.NATIVE_GRAPH_PARAM_SHAPE, disc("antialias", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 220));
      push("bits", P.NATIVE_GRAPH_PARAM_STAGES, disc("bits", 5));
      push("clock", P.NATIVE_GRAPH_PARAM_CENTER, cont("clock", 4000));
      push("grid", P.NATIVE_GRAPH_PARAM_MODE, disc("grid", 0));
      push("gridOffset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("gridOffset", 0));
      push("dither", P.NATIVE_GRAPH_PARAM_MIX, cont("dither", 1));
      push("method", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("method", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("updateRate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("updateRate", 60));
      push("span", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, disc("span", 1));
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 5));
      push("lfsrLength", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, disc("lfsrLength", 5));
      push("pulseWidth", P.NATIVE_GRAPH_PARAM_WIDTH, cont("pulseWidth", 0.25));
      push("ampBits", P.NATIVE_GRAPH_PARAM_RESONANCE, disc("ampBits", 4));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("source", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("source", 0));
      push("patternLength", P.NATIVE_GRAPH_PARAM_FEEDBACK, disc("patternLength", 8));
      const srStep0 = P.NATIVE_GRAPH_PARAM_STEP_REG_STEP0;
      const srSteps = Array.isArray(node.stepRegister && node.stepRegister.steps)
        ? node.stepRegister.steps
        : [];
      for (let srI = 0; srI < 64; srI += 1) {
        let v = Math.round(Number(srSteps[srI]));
        if (!Number.isFinite(v)) v = 0;
        push("stepRegStep" + srI, srStep0 + srI, v);
      }
      continue;
    }
    if (type === "acidSequencer") {
      push("bpm", P.NATIVE_GRAPH_PARAM_TEMPO_BPM, cont("bpm", 120));
      push("stepLength", P.NATIVE_GRAPH_PARAM_STAGES, disc("stepLength", 16));
      push("gateHeight", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("gateHeight", 1));
      push("gateLength", P.NATIVE_GRAPH_PARAM_MIX, cont("gateLength", 100));
      push("accentLow", P.NATIVE_GRAPH_PARAM_WIDTH, cont("accentLow", 0));
      push("accentHigh", P.NATIVE_GRAPH_PARAM_LEVEL, cont("accentHigh", 1));
      push("slideTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("slideTime", 0.06));
      push("semitoneOffset", P.NATIVE_GRAPH_PARAM_CENTER, disc("semitoneOffset", 0));
      const step0 = P.NATIVE_GRAPH_PARAM_ACID_STEP0;
      const steps = Array.isArray(node.acidSequencer && node.acidSequencer.steps)
        ? node.acidSequencer.steps
        : [];
      for (let acidI = 0; acidI < 32; acidI += 1) {
        const s = steps[acidI] && typeof steps[acidI] === "object" ? steps[acidI] : {};
        let pitch = Math.round(Number(s.pitchIndex));
        if (!Number.isFinite(pitch)) pitch = 0;
        pitch = Math.max(0, Math.min(12, pitch));
        let gate = Math.round(Number(s.gate));
        if (gate !== 1 && gate !== 2) gate = 0;
        let oct = Math.round(Number(s.octave));
        const octCode = oct === 1 ? 1 : oct === -1 ? 2 : 0;
        const accent = s.accent === true || s.accent === 1;
        const slide = s.slide === true || s.slide === 1;
        const packed = (pitch & 15) | ((gate & 3) << 4) | (accent ? 64 : 0) | (slide ? 128 : 0) | (octCode << 8);
        push("acidStep" + acidI, step0 + acidI, packed);
      }
      continue;
    }
    if (type === "chordPad") {
      // mode=key, waveform=maj/min, stages=degree, amplitude=level, width=octaves.
      push("key", P.NATIVE_GRAPH_PARAM_MODE, disc("key", 0));
      push("mode", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("mode", 0));
      push("degree", P.NATIVE_GRAPH_PARAM_STAGES, disc("degree", 0));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      push("octaves", P.NATIVE_GRAPH_PARAM_WIDTH, disc("octaves", 3));
      push("octaveOffset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("octaveOffset", 0));
      continue;
    }
    if (type === "noteGlide") {
      push("time", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("time", 0.05));
      continue;
    }
    if (type === "noteTranspose") {
      push("semitones", P.NATIVE_GRAPH_PARAM_STAGES, disc("semitones", 0));
      push("octaves", P.NATIVE_GRAPH_PARAM_MODE, disc("octaves", 0));
      continue;
    }
    if (type === "degreeTuring") {
      push("length", P.NATIVE_GRAPH_PARAM_STAGES, disc("length", 8));
      push("probability", P.NATIVE_GRAPH_PARAM_SHAPE, cont("probability", 0.18));
      push("octaves", P.NATIVE_GRAPH_PARAM_MODE, disc("octaves", 1));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      push("scale", P.NATIVE_GRAPH_PARAM_CENTER, disc("scale", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "degreePhrase") {
      push("steps", P.NATIVE_GRAPH_PARAM_STAGES, disc("steps", 8));
      push("mutate", P.NATIVE_GRAPH_PARAM_SHAPE, cont("mutate", 0.08));
      push("octaves", P.NATIVE_GRAPH_PARAM_MODE, disc("octaves", 1));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      push("scale", P.NATIVE_GRAPH_PARAM_CENTER, disc("scale", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("step1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("step1", 0));
      push("step2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("step2", 0.25));
      push("step3", P.NATIVE_GRAPH_PARAM_LANE_VOL3, cont("step3", 0.5));
      push("step4", P.NATIVE_GRAPH_PARAM_LANE_VOL4, cont("step4", 0.15));
      push("step5", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("step5", 0.75));
      push("step6", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("step6", 0.4));
      push("step7", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("step7", 0.6));
      push("step8", P.NATIVE_GRAPH_PARAM_LANE_BIAS4, cont("step8", 0));
      push("rest1", P.NATIVE_GRAPH_PARAM_IN_LOW, disc("rest1", 0));
      push("rest2", P.NATIVE_GRAPH_PARAM_IN_HIGH, disc("rest2", 0));
      push("rest3", P.NATIVE_GRAPH_PARAM_OUT_LOW, disc("rest3", 0));
      push("rest4", P.NATIVE_GRAPH_PARAM_OUT_HIGH, disc("rest4", 1));
      push("rest5", P.NATIVE_GRAPH_PARAM_BLEED2, disc("rest5", 0));
      push("rest6", P.NATIVE_GRAPH_PARAM_BLEED3, disc("rest6", 0));
      push("rest7", P.NATIVE_GRAPH_PARAM_BLEED4, disc("rest7", 1));
      push("rest8", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("rest8", 0));
      continue;
    }
    if (type === "gravityWalker") {
      // gravity->SHAPE, leap->WIDTH, octaves->MODE,
      // steps->STAGES, seed->SEED, patternOffset->IN_LOW.
      push("gravity", P.NATIVE_GRAPH_PARAM_SHAPE, cont("gravity", 0.65));
      push("leap", P.NATIVE_GRAPH_PARAM_WIDTH, cont("leap", 0.15));
      push("octaves", P.NATIVE_GRAPH_PARAM_MODE, disc("octaves", 0));
      push("steps", P.NATIVE_GRAPH_PARAM_STAGES, disc("steps", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("patternOffset", P.NATIVE_GRAPH_PARAM_IN_LOW, disc("patternOffset", 0));
      continue;
    }
    if (type === "arp") {
      // rate→FREQUENCY (Internal Clock), mode→MODE, steps→STAGES, seed→SEED,
      // octaveOffset→ATT_OFFSET (−4…+4 whole octaves on pitch/ƒ).
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("steps", P.NATIVE_GRAPH_PARAM_STAGES, disc("steps", 8));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("octaveOffset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("octaveOffset", 0));
      push("sequenceOffset", P.NATIVE_GRAPH_PARAM_IN_LOW, disc("sequenceOffset", 0));
      // gateLength→IN_HIGH: share of the step the Gate stays high (1 = legato).
      push("gateLength", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("gateLength", 1));
      continue;
    }
    if (type === "hilbert") {
      // shift→MODE, amplitude.
      push("shift", P.NATIVE_GRAPH_PARAM_MODE, disc("shift", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "binaryClock") {
      // rate→FREQUENCY, bits→STAGES.
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 2));
      push("bits", P.NATIVE_GRAPH_PARAM_STAGES, disc("bits", 4));
      continue;
    }
    if (type === "smoothGraph") {
      // mode→MODE, rate→FREQUENCY, phase→PHASE, tension→SHAPE,
      // smoothingMode→STAGES, inputMin/Max→inLow/inHigh, outputMin/Max→outLow/outHigh.
      // Curve points uploaded separately (syncNativeGraphCurvePoints).
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("tension", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tension", 1));
      push("smoothingMode", P.NATIVE_GRAPH_PARAM_STAGES, disc("smoothingMode", 1));
      push("inputMin", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("inputMin", 0));
      push("inputMax", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("inputMax", 1));
      // Display Zoom Min/Max is face-only; DSP always maps curve samples 0..1.
      push("outputMin", P.NATIVE_GRAPH_PARAM_OUT_LOW, 0);
      push("outputMax", P.NATIVE_GRAPH_PARAM_OUT_HIGH, 1);
      continue;
    }
    if (type === "stepGraph") {
      // mode→MODE, rate→FREQUENCY, phase→PHASE, curveOffset→CENTER,
      // segmentShape→WAVEFORM, inputMin/Max→inLow/inHigh, outputMin/Max→outLow/outHigh.
      // `steps` is face-only (grid snap); curve points uploaded separately.
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("skewOffset", P.NATIVE_GRAPH_PARAM_CENTER, (() => { const s = cont("skewOffset", NaN); return Number.isFinite(s) ? s : cont("curveOffset", 0); })());
      push("segmentShape", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("segmentShape", 0));
      push("inputMin", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("inputMin", 0));
      push("inputMax", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("inputMax", 1));
      // Display Zoom Min/Max is face-only; DSP always maps curve samples 0..1.
      push("outputMin", P.NATIVE_GRAPH_PARAM_OUT_LOW, 0);
      push("outputMax", P.NATIVE_GRAPH_PARAM_OUT_HIGH, 1);
      continue;
    }
    if (type === "phaseDisperse") {
      // filters→STAGES, pinch→RESONANCE (native converts pinch→Q).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("filters", P.NATIVE_GRAPH_PARAM_STAGES, cont("filters", 32));
      push("pinch", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("pinch", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "quadrature") {
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (
      type === "crossover2" || type === "crossover3" || type === "crossover4"
      || type === "crossover5" || type === "crossover6"
    ) {
      // stages=LR order; splits on frequency/center/width/lpf/hpf.
      push("order", P.NATIVE_GRAPH_PARAM_STAGES, disc("order", 4));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      if (type === "crossover2") {
        push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      } else {
        const fDefaults = {
          crossover3: [300, 3000],
          crossover4: [200, 1000, 5000],
          crossover5: [150, 500, 2000, 8000],
          crossover6: [100, 300, 1000, 3000, 10000],
        };
        const fs = fDefaults[type] || [1000];
        push("frequency1", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency1", fs[0]));
        if (fs[1] != null) {
          push("frequency2", P.NATIVE_GRAPH_PARAM_CENTER, cont("frequency2", fs[1]));
        }
        if (fs[2] != null) {
          push("frequency3", P.NATIVE_GRAPH_PARAM_WIDTH, cont("frequency3", fs[2]));
        }
        if (fs[3] != null) {
          push("frequency4", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("frequency4", fs[3]));
        }
        if (fs[4] != null) {
          push("frequency5", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("frequency5", fs[4]));
        }
      }
      continue;
    }
    if (type === "tiltFilter") {
      push("pivot", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("pivot", 1000));
      push("amount", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("amount", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      continue;
    }
    if (type === "midiCc" || type === "midiLag") {
      push("offset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("offset", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("channel", P.NATIVE_GRAPH_PARAM_MODE, disc("channel", 0));
      push("cc", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("cc", 1));
      push("learn", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("learn", 0));
      continue;
    }
    if (type === "eqFilter") {
      // Face mode is remapped to Robin DSP in process_eq_filter.
      // stages=slope 0..3 (12/24/36/48), same binding as Lowpass Filter ZDF.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("slope", P.NATIVE_GRAPH_PARAM_STAGES, disc("slope", 0));
      push("q", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("q", 0.707));
      push("gain", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("gain", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "cookbookFilter") {
      // q→RESONANCE, stages 0..5, topology→WAVEFORM (0 Direct / 1 Lattice).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1000));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("q", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("q", 1));
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, disc("stages", 2));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "graphicEq") {
      // Bands are absolute dB (±12 UI). Q 4.32 is one-third octave.
      push("q", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("q", 4.32));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      const band0 = P.NATIVE_GRAPH_PARAM_GRAPHIC_EQ_BAND0;
      for (let i = 0; i < 30; i += 1) {
        const key = "band" + i;
        push(key, band0 + i, cont(key, 0));
      }
      continue;
    }
    if (type === "activeFilter") {
      // Dual Ladder: waveform=hpSlope, shape=lpSlope (0 Bypass … 4=24),
      // stages=feedbackCircuit, timingMode=gainCompensation,
      // hpf/lpf = cuts; wired ƒ moves the band center in the engine.
      push("hpSlope", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("hpSlope", 0));
      push("lpSlope", P.NATIVE_GRAPH_PARAM_SHAPE, disc("lpSlope", 4));
      push("highFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("highFrequency", 1000));
      push("lowFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("lowFrequency", 200));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("feedbackCircuit", P.NATIVE_GRAPH_PARAM_STAGES, disc("feedbackCircuit", 3));
      push("gainCompensation", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("gainCompensation", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "passiveFilter") {
      // stages=slope 0..3, width=stagger, shape=gainComp. Wired ƒ = center (engine).
      // Mode default 1 = LP (0 = Bypass).
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("slope", P.NATIVE_GRAPH_PARAM_STAGES, disc("slope", 0));
      push("stagger", P.NATIVE_GRAPH_PARAM_WIDTH, cont("stagger", 1));
      push("lowFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("lowFrequency", 200));
      push("highFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("highFrequency", 1000));
      push("gainCompensation", P.NATIVE_GRAPH_PARAM_SHAPE, disc("gainCompensation", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "tb303Filter") {
      // frequency←cutoff Hz, gainDb←drive, amplitude←output scale.
      push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("cutoff", 1000));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 4));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0));
      push("drive", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("drive", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "flowerChildFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "flowerChildFilterRev3") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0));
      push("dither", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("dither", 1));
      push("start", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("start", 2000));
      push("full", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("full", 7000));
      push("amount", P.NATIVE_GRAPH_PARAM_MIX, cont("amount", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "yellowjacketFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "superloveFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "superloveRev2") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.75));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("noise", P.NATIVE_GRAPH_PARAM_MIX, cont("noise", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "vcvrackSuperloveFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("drive", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("drive", 0.5));
      push("noise", P.NATIVE_GRAPH_PARAM_MIX, cont("noise", 0));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "humanFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "resonatorFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "combResonator") {
      // decay=timeNumerator, hold=timingMode, damping=shape, lowCut=hpfFrequency, topology=mode,
      // invert=stages, depth=width.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 110));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 1));
      push("hold", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("hold", 0));
      push("damping", P.NATIVE_GRAPH_PARAM_SHAPE, cont("damping", 0));
      push("lowCut", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("lowCut", 1));
      push("topology", P.NATIVE_GRAPH_PARAM_MODE, disc("topology", 0));
      push("invert", P.NATIVE_GRAPH_PARAM_STAGES, disc("invert", 0));
      push("depth", P.NATIVE_GRAPH_PARAM_WIDTH, cont("depth", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "modeResonator") {
      // Strict trigger (graph 359): shape=waveform, soft=center, width=width,
      // retrigger=mode (0 Stack / 1 Choke), seed=seed, noiseHit=lfoStyle (graph 361),
      // curve=saturate (Edge, graph 362).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 1));
      push("hold", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("hold", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("shape", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("shape", 0));
      push("soft", P.NATIVE_GRAPH_PARAM_CENTER, cont("soft", 0.5));
      push("width", P.NATIVE_GRAPH_PARAM_WIDTH, cont("width", 0.5));
      push("curve", P.NATIVE_GRAPH_PARAM_SATURATE, cont("curve", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("noiseHit", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("noiseHit", 0));
      push("retrigger", P.NATIVE_GRAPH_PARAM_MODE, disc("retrigger", 0));
      continue;
    }
    if (type === "combPluck") {
      // Comb Pluck (graph 359): decay=timeNumerator, damping=shape, invert=stages,
      // shape=waveform, soft=center, width=width, retrigger=mode, level=amplitude,
      // lowCut=hpfFrequency (graph 360), seed=seed, noiseHit=lfoStyle (graph 361),
      // curve=saturate (Edge, graph 362).
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 110));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 1));
      push("damping", P.NATIVE_GRAPH_PARAM_SHAPE, cont("damping", 0.2));
      push("lowCut", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("lowCut", 1));
      push("invert", P.NATIVE_GRAPH_PARAM_STAGES, disc("invert", 0));
      push("shape", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("shape", 0));
      push("soft", P.NATIVE_GRAPH_PARAM_CENTER, cont("soft", 0.3));
      push("width", P.NATIVE_GRAPH_PARAM_WIDTH, cont("width", 0.5));
      push("curve", P.NATIVE_GRAPH_PARAM_SATURATE, cont("curve", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("noiseHit", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("noiseHit", 0));
      push("retrigger", P.NATIVE_GRAPH_PARAM_MODE, disc("retrigger", 0));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      continue;
    }
    if (type === "chaoticPhaseLockingFilter") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0.2));
      push("chaos", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chaos", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "inertialFilter") {
      // mode=smoothAttack (On=use Attack Hz; Off=instant rise).
      push("smoothAttack", P.NATIVE_GRAPH_PARAM_MODE, disc("smoothAttack", 1));
      push("attack", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("attack", 20000));
      push("release", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("release", 20));
      continue;
    }
    if (type === "expAdsr" || type === "curveEnvelopeMod") {
      // timeNum=delay, timeDen=attack, feedback=decay, mix=sustain,
      // offsetMs=release s, shape=attackShape, center=releaseShape,
      // mode=loop, timingMode=updateOnTrigger, level=level.
      push("updateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("updateOnTrigger", 0));
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.08));
      push("decay", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("decay", 0.22));
      push("sustain", P.NATIVE_GRAPH_PARAM_MIX, cont("sustain", 0.55));
      push("release", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("release", 0.45));
      push("attackShape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("attackShape", 0));
      push("releaseShape", P.NATIVE_GRAPH_PARAM_CENTER, cont("releaseShape", 0));
      push("loop", P.NATIVE_GRAPH_PARAM_MODE, disc("loop", 0));
      push("level", P.NATIVE_GRAPH_PARAM_LEVEL, cont("level", 1));
      continue;
    }
    if (type === "linearEnvelope") {
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.08));
      push("decay", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("decay", 0.22));
      push("sustain", P.NATIVE_GRAPH_PARAM_MIX, cont("sustain", 0.55));
      push("release", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("release", 0.45));
      push("loop", P.NATIVE_GRAPH_PARAM_MODE, disc("loop", 0));
      push("level", P.NATIVE_GRAPH_PARAM_LEVEL, cont("level", 1));
      continue;
    }
    if (type === "wavetableAdsr") {
      // mode=shape; A/D/S/R/Level use control_audio so MOD is live per sample.
      push("shape", P.NATIVE_GRAPH_PARAM_MODE, disc("shape", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("decay", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("decay", 0.2));
      push("sustain", P.NATIVE_GRAPH_PARAM_MIX, cont("sustain", 0.7));
      push("release", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("release", 0.3));
      push("level", P.NATIVE_GRAPH_PARAM_LEVEL, cont("level", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "vactrol") {
      // timeNumerator=attack, timeDenominator=release, shape=curve,
      // center=memoryDepth, offsetMs=memoryCharge, lfoRate=memoryDischarge,
      // feedback=releaseSpan, level=memoryBright, resonance=fltCurve.
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("attack", 0));
      push("release", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("release", 0.1));
      push("curve", P.NATIVE_GRAPH_PARAM_SHAPE, cont("curve", 1));
      push("memoryDepth", P.NATIVE_GRAPH_PARAM_CENTER, cont("memoryDepth", 2));
      push("memoryCharge", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("memoryCharge", 1));
      push("memoryDischarge", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("memoryDischarge", 3));
      push("releaseSpan", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("releaseSpan", 100));
      push("memoryBright", P.NATIVE_GRAPH_PARAM_LEVEL, cont("memoryBright", 0));
      push("fltCurve", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("fltCurve", 2));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_MODE, disc("recalculateOnTrigger", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "linearAttackRelease") {
      // timeNumerator=attack, timeDenominator=release, mode=inputMode, amplitude.
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("attack", 0.01));
      push("release", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("release", 0.25));
      push("inputMode", P.NATIVE_GRAPH_PARAM_MODE, disc("inputMode", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "curveAttackRelease") {
      // timeDen=attack, offsetMs=release, shape=attackShape, center=releaseShape,
      // mode=inputMode, timingMode=updateOnTrigger, amplitude.
      push("updateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("updateOnTrigger", 0));
      push("inputMode", P.NATIVE_GRAPH_PARAM_MODE, disc("inputMode", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("attackShape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("attackShape", 0));
      push("release", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("release", 0.25));
      push("releaseShape", P.NATIVE_GRAPH_PARAM_CENTER, cont("releaseShape", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "pluckEnvelope") {
      // Breadboard knobs: softenAttack→timeDen, tail→width (inverted Dampen), synthVsAcoustic→feedback.
      // Free/Latch is timingMode (updateOnTrigger). Do not use MODE — that is inputMode.
      push("softenAttack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("softenAttack", 0));
      push("tail", P.NATIVE_GRAPH_PARAM_WIDTH, cont("tail", 1.1));
      push("synthVsAcoustic", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("synthVsAcoustic", 1.64));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "pingEnvelope") {
      // waveform=Model (0 Short "for Exp Amp" / 1 Long "for Lin Amp", default Long), timeDenominator=attack s, width=Decay, mode=Recalc.
      // Persist by choiceKeys name; map Short/Long -> choiceIds here when still a string.
      let modelId = disc("model", 1);
      const rawModel = node?.params?.model;
      if (typeof rawModel === "string") {
        const s = rawModel.trim();
        if (s === "Short") modelId = 0;
        else if (s === "Long") modelId = 1;
      }
      push("model", P.NATIVE_GRAPH_PARAM_WAVEFORM, modelId);
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_MODE, disc("recalculateOnTrigger", 1));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0));
      push("decay", P.NATIVE_GRAPH_PARAM_WIDTH, cont("decay", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "resonantEnvelope") {
      // timeDen=attack, width=decay, resonance, shape=impulse, mix=tracking,
      // mode=output range (0 Fit / 1 Raw), timingMode=recalculate on trigger.
      let rangeId = disc("outputRange", 0);
      const rawRange = node?.params?.outputRange;
      if (typeof rawRange === "string") {
        const s = rawRange.trim().toLowerCase();
        if (s === "raw") rangeId = 1;
        else if (s === "fit") rangeId = 0;
      }
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("decay", P.NATIVE_GRAPH_PARAM_WIDTH, cont("decay", 0.3));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0));
      push("impulse", P.NATIVE_GRAPH_PARAM_SHAPE, cont("impulse", 0));
      push("tracking", P.NATIVE_GRAPH_PARAM_MIX, cont("tracking", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("outputRange", P.NATIVE_GRAPH_PARAM_MODE, rangeId);
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 1));
      // waveform=Mode (0 Envelope / 1 Filter), lfoAmplitude=Hold. The trigger is the dynamic trigger (no detect option).
      push("mode", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("mode", 0));
      push("holdMode", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, disc("holdMode", 0));
      continue;
    }
    if (type === "resonantFollower") {
      // Same slots as Resonant Envelope: timeDen=attack, width=decay, resonance,
      // mix=tracking, mode=output range (0 Fit / 1 Raw), frequency,
      // diffusionAmount=Follow Source, lfoVariation=Follow Detect.
      let rangeId = disc("outputRange", 0);
      const rawRange = node?.params?.outputRange;
      if (typeof rawRange === "string") {
        const s = rawRange.trim().toLowerCase();
        if (s === "raw") rangeId = 1;
        else if (s === "fit") rangeId = 0;
      }
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("decay", P.NATIVE_GRAPH_PARAM_WIDTH, cont("decay", 0.3));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0));
      push("tracking", P.NATIVE_GRAPH_PARAM_MIX, cont("tracking", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("outputRange", P.NATIVE_GRAPH_PARAM_MODE, rangeId);
      push("followSource", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, disc("followSource", 0));
      push("followDetect", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, disc("followDetect", 0));
      continue;
    }
    if (type === "resonantCompressor") {
      // frequency, center=tracking, resonance, timeDen=attack, width=decay, shape=impulse,
      // level=sensitivity, saturate=depth, mix, amplitude=makeup, lfoAmplitude=Hold.
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("tracking", P.NATIVE_GRAPH_PARAM_CENTER, cont("tracking", 0));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 0.01));
      push("decay", P.NATIVE_GRAPH_PARAM_WIDTH, cont("decay", 0.3));
      push("impulse", P.NATIVE_GRAPH_PARAM_SHAPE, cont("impulse", 0));
      push("sensitivity", P.NATIVE_GRAPH_PARAM_LEVEL, cont("sensitivity", 8));
      push("depth", P.NATIVE_GRAPH_PARAM_SATURATE, cont("depth", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("makeup", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("makeup", 1));

      push("holdMode", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, disc("holdMode", 0));
      continue;
    }
    if (type === "rmsMeter") {
      // timeDenominator=Attack ms, width=Release ms, amplitude=Env Inverted scale.
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("attack", 300));
      push("release", P.NATIVE_GRAPH_PARAM_WIDTH, cont("release", 300));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("peakHold", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("peakHold", 0)); // Hold s (dB outs)
      push("thresholdDb", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("thresholdDb", -12)); // Gate threshold dBFS
      continue;
    }
    if (type === "powerDecay") {
      // timeDenominator=decayTime s, shape=power, amplitude.
      push("decayTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("decayTime", 1));
      push("power", P.NATIVE_GRAPH_PARAM_SHAPE, cont("power", 2));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "exponentialSkew" || type === "hyperbolicDecay") {
      push("decayTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("decayTime", 2));
      push("shape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("shape", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      if (type === "hyperbolicDecay") {
        push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
        push("attackTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("attackTime", 0)); // s, 0 = no attack stage
        push("attackShape", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("attackShape", 0));
      }
      continue;
    }
    if (type === "robinLeakyEnvelope") {
      push("startDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("startDecay", 0.2)); // s T60
      push("endDecay", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("endDecay", 4)); // s T60, 1000 = hold
      push("transition", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("transition", 0.1)); // s
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "ellipsoidDecay") {
      push("decayTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("decayTime", 2));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("attackTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("attackTime", 0)); // s, 0 = no attack stage
      push("attackMorph", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("attackMorph", 0));        // offset to Morph
      push("decayMorph", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("decayMorph", 0));         // offset to Morph
      continue;
    }
    if (type === "exponentialMix") {
      push("decayTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("decayTime", 2));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.75));
      push("rate", P.NATIVE_GRAPH_PARAM_WIDTH, cont("rate", 15));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "robinSinepulse") {
      // Robin Schmidt's SweepKicker: frequency=highFreq, center=lowFreq,
      // timeNumerator=sweepTime, shape=chirp, width=chirpShape, mix=waveShape,
      // phase=phase (cycles), timeDenominator=decay, amplitude.
      // waveform = Wave choiceId (0 sawSine / 1 triSine / 2 sawTri); main thread resolves choiceKeys.
      push("highFreq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("highFreq", 10000));
      push("lowFreq", P.NATIVE_GRAPH_PARAM_CENTER, cont("lowFreq", 0));
      push("sweepTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("sweepTime", 0.2));
      push("chirp", P.NATIVE_GRAPH_PARAM_SHAPE, cont("chirp", 0));
      push("chirpShape", P.NATIVE_GRAPH_PARAM_WIDTH, cont("chirpShape", 0));
      push("wave", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("wave", 0));
      push("waveShape", P.NATIVE_GRAPH_PARAM_MIX, cont("waveShape", 1));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("decay", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, disc("voices", 1));
      push("voiceFade", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("voiceFade", 1));
      push("fadeTime", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("fadeTime", 2));
      continue;
    }
    if (type === "electroSnare") {
      // Electro Snare (docs/SNARE_PLAN.md): waveform = Algorithm choiceId
      // (0 tr808 / 1 tr909 / 2 simmons / 3 modal / 4 fm; main thread resolves choiceKeys),
      // frequency=tune, shape=tone, width=snappy, timeNumerator=bodyDecay,
      // timeDenominator=snapDecay, center=bend, amplitude.
      push("algorithm", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("algorithm", 0));
      push("tune", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tune", 180));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("snappy", P.NATIVE_GRAPH_PARAM_WIDTH, cont("snappy", 0.5));
      push("bodyDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("bodyDecay", 0.25));
      push("snapDecay", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("snapDecay", 0.2));
      push("bend", P.NATIVE_GRAPH_PARAM_CENTER, cont("bend", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("simNoiseQ", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("simNoiseQ", 2));
      push("simClick", P.NATIVE_GRAPH_PARAM_LEVEL, cont("simClick", 0.4));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "modalSnare") {
      // Modal Snare: frequency=tune, shape=tone, width=snappy, timeNumerator=bodyDecay,
      // timeDenominator=snapDecay, center=bend, amplitude, lpfFrequency=noiseFreq,
      // resonance=noiseQ, level=click, offsetMs=clickDecay (ms), saturate=noiseTilt.
      push("tune", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tune", 180));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("snappy", P.NATIVE_GRAPH_PARAM_WIDTH, cont("snappy", 0.5));
      push("bodyDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("bodyDecay", 0.25));
      push("snapDecay", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("snapDecay", 0.2));
      push("bend", P.NATIVE_GRAPH_PARAM_CENTER, cont("bend", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("noiseFreq", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("noiseFreq", 3000));
      push("noiseQ", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("noiseQ", 1));
      push("click", P.NATIVE_GRAPH_PARAM_LEVEL, cont("click", 0.3));
      push("clickDecay", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("clickDecay", 2));
      push("noiseTilt", P.NATIVE_GRAPH_PARAM_SATURATE, cont("noiseTilt", 0));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      push("bodyNoise", P.NATIVE_GRAPH_PARAM_MIX, cont("bodyNoise", 0)); // Body / Noise (mix slot)
      continue;
    }
    if (type === "electroHat") {
      // Electro Hat (docs/DRUM_PACK_PLAN.md): waveform = Algorithm choiceId
      // (0 tr808 / 1 tr606 / 2 fm / 3 noise), frequency=tune x, shape=tone,
      // timeNumerator=closedDecay, timeDenominator=openDecay, width=metal,
      // lpfFrequency=noiseFreq, resonance=noiseQ, saturate=noiseTilt, amplitude.
      push("algorithm", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("algorithm", 0));
      push("tune", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tune", 1));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("closedDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("closedDecay", 0.05));
      push("openDecay", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("openDecay", 0.5));
      push("metal", P.NATIVE_GRAPH_PARAM_WIDTH, cont("metal", 1));
      push("noiseFreq", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("noiseFreq", 3000));
      push("noiseQ", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("noiseQ", 1));
      push("noiseTilt", P.NATIVE_GRAPH_PARAM_SATURATE, cont("noiseTilt", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "electroTom") {
      // Electro Tom: waveform = Algorithm choiceId (0 tr808 / 1 tr909 / 2 simmons),
      // frequency=tune, center=bend, shape=tone, timeNumerator=bodyDecay, width=noise, amplitude.
      push("algorithm", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("algorithm", 0));
      push("tune", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tune", 135));
      push("bend", P.NATIVE_GRAPH_PARAM_CENTER, cont("bend", 0.25));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("bodyDecay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("bodyDecay", 0.2));
      push("noise", P.NATIVE_GRAPH_PARAM_WIDTH, cont("noise", 0.2));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "electroKick") {
      // Electro Kick: waveform = Algorithm choiceId (0 tr808 / 1 tr909 / 2 simmons),
      // frequency=tune, center=bend, timeDenominator=bendTime, timeNumerator=decay,
      // width=click, shape=tone, amplitude.
      push("algorithm", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("algorithm", 0));
      push("tune", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tune", 52));
      push("bend", P.NATIVE_GRAPH_PARAM_CENTER, cont("bend", 1.5));
      push("bendTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("bendTime", 0.005));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 0.6));
      push("click", P.NATIVE_GRAPH_PARAM_WIDTH, cont("click", 0.3));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "electroClap") {
      // Electro Clap: waveform = Algorithm choiceId (0 tr808 / 1 tr909 / 2 simple),
      // shape=tone, center=spread, timeNumerator=decay, width=snappy, amplitude.
      push("algorithm", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("algorithm", 0));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0.5));
      push("spread", P.NATIVE_GRAPH_PARAM_CENTER, cont("spread", 0.5));
      push("decay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("decay", 0.3));
      push("snappy", P.NATIVE_GRAPH_PARAM_WIDTH, cont("snappy", 0.6));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("recalculateOnTrigger", 0));
      continue;
    }
    if (type === "robinSinepulseAllpass") {
      // Robin Schmidt's rsFlatZapper: stages, mode = choiceId (0 onePole /
      // 1 biquad; main thread resolves choiceKeys), center=lowFreq,
      // frequency=highFreq, shape=freqShape, resonance=lowQ, width=highQ,
      // offset=qShape, level=impulse, feedback=input, mix, amplitude.
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, cont("stages", 50));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("lowFreq", P.NATIVE_GRAPH_PARAM_CENTER, cont("lowFreq", 15));
      push("highFreq", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("highFreq", 8000));
      push("freqShape", P.NATIVE_GRAPH_PARAM_SHAPE, cont("freqShape", 0));
      push("lowQ", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("lowQ", 1));
      push("highQ", P.NATIVE_GRAPH_PARAM_WIDTH, cont("highQ", 1));
      push("qShape", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("qShape", 0));
      push("impulse", P.NATIVE_GRAPH_PARAM_LEVEL, cont("impulse", 1));
      push("input", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("input", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "flowerChildEnvelopeFollower") {
      push("attack", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("attack", 0.001));
      push("hold", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("hold", 0.001));
      push("decay", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("decay", 0.001));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "delayEffect") {
      // Native parabolic mod only; JS modStyle/interp stay UI-side.
      push("time", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("time", 0.18));
      push("feedback", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("feedback", 0.25));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.35));
      push("outLevel", P.NATIVE_GRAPH_PARAM_LEVEL, cont("outLevel", 1));
      push("modAmount", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("modAmount", 0.02));
      push("modRate", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("modRate", 0.1));
      push("modVariation", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("modVariation", 0));
      push("shimmer", P.NATIVE_GRAPH_PARAM_CENTER, cont("shimmer", 0));
      push("interval", P.NATIVE_GRAPH_PARAM_SHAPE, cont("interval", 12));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "soemReverb") {
      // Tempo sync resolved here → delaySize/echoTime seconds.
      let echoTime = cont("echoTime", 0.35);
      if (disc("echoTempoSync", 0) >= 1) {
        const bpm = Number(this.timing?.tempoBpm);
        const safeBpm = Number.isFinite(bpm) && bpm > 0 ? bpm : 120;
        const num = cont("timeNumerator", 1);
        const denRaw = cont("timeDenominator", 4);
        const den = denRaw > 0 ? denRaw : 1;
        const mode = disc("timingMode", 0);
        const mult = mode === 1 ? 1.5 : mode === 2 ? 2 / 3 : 1;
        const offsetSec = cont("offsetMs", 0) * 0.001;
        echoTime = (num / den) * (240 / safeBpm) * mult + offsetSec;
        if (!Number.isFinite(echoTime)) echoTime = 0.35;
      }
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.43));
      push("echoTime", P.NATIVE_GRAPH_PARAM_DELAY_SIZE, echoTime);
      push("recycle", P.NATIVE_GRAPH_PARAM_RECYCLE, cont("recycle", 0.5));
      push("numDelays", P.NATIVE_GRAPH_PARAM_STAGES, disc("numDelays", 10));
      push("diffusionSize", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("diffusionSize", 0.35));
      push("diffusionAmount", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("diffusionAmount", 0.7));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 500));
      push("lfoAmp", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("lfoAmp", 0.002));
      push("lfoFrequency", P.NATIVE_GRAPH_PARAM_LFO_BASE_SPEED, cont("lfoFrequency", 0.5));
      push("lfoVariation", P.NATIVE_GRAPH_PARAM_LFO_VARIATION, cont("lfoVariation", 1));
      push("lfoStyle", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("lfoStyle", 0));
      push("echoMode", P.NATIVE_GRAPH_PARAM_MODE, disc("echoMode", 0));
      push("pingPong", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("pingPong", 0));
      push("doModulateEcho", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("doModulateEcho", 1));
      push("saturate", P.NATIVE_GRAPH_PARAM_SATURATE, cont("saturate", 1));
      push("lpfFrequency", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("lpfFrequency", 8000));
      push("hpfFrequency", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("hpfFrequency", 20));
      push("bandFrequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("bandFrequency", 1000));
      push("bandDecibels", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("bandDecibels", 0));
      push("bandQ", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("bandQ", 1));
      push("lpfStages", P.NATIVE_GRAPH_PARAM_WIDTH, disc("lpfStages", 2));
      push("bandStages", P.NATIVE_GRAPH_PARAM_CENTER, disc("bandStages", 2));
      push("duckLimit", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("duckLimit", 1));
      push("duckRelease", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("duckRelease", 0.04));
      push("amplitude", P.NATIVE_GRAPH_PARAM_LEVEL, cont("amplitude", 1));
      continue;
    }
    if (type === "pll") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 110));
      push("range", P.NATIVE_GRAPH_PARAM_MODE, cont("range", 4));
      push("type", P.NATIVE_GRAPH_PARAM_STAGES, disc("type", 1));
      push("smoothing", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("smoothing", 10));
      continue;
    }
    if (type === "lorenzAttractor") {
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 1));
      push("sigma", P.NATIVE_GRAPH_PARAM_SHAPE, cont("sigma", 10));
      push("rho", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("rho", 28));
      push("beta", P.NATIVE_GRAPH_PARAM_WIDTH, cont("beta", 2.6667));
      push("rotate", P.NATIVE_GRAPH_PARAM_PHASE, cont("rotate", 0));
      push("scale", P.NATIVE_GRAPH_PARAM_CENTER, cont("scale", 1));
      push("zDepth", P.NATIVE_GRAPH_PARAM_MIX, cont("zDepth", 0.4));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "logisticMap") {
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("antialias", P.NATIVE_GRAPH_PARAM_MODE, disc("antialias", 0));
      push("r", P.NATIVE_GRAPH_PARAM_SHAPE, cont("r", 3.9));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "henonMap") {
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("a", P.NATIVE_GRAPH_PARAM_SHAPE, cont("a", 1.4));
      push("b", P.NATIVE_GRAPH_PARAM_WIDTH, cont("b", 0.3));
      push("seedX", P.NATIVE_GRAPH_PARAM_CENTER, cont("seedX", 0.1));
      push("seedY", P.NATIVE_GRAPH_PARAM_MIX, cont("seedY", 0.1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "strangeAttractor") {
      // mode=algorithm, frequency=speed, shape/width/center/mix/resonance/feedback/level = sliders A..G,
      // inLow/inHigh/outLow = Rotate X/Y/Z (cycles).
      push("algorithm", P.NATIVE_GRAPH_PARAM_MODE, disc("algorithm", 0));
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 1));
      push("coefA", P.NATIVE_GRAPH_PARAM_SHAPE, cont("coefA", 10));
      push("coefB", P.NATIVE_GRAPH_PARAM_WIDTH, cont("coefB", 28));
      push("coefC", P.NATIVE_GRAPH_PARAM_CENTER, cont("coefC", 2.6666666666666665));
      push("coefD", P.NATIVE_GRAPH_PARAM_MIX, cont("coefD", 0));
      push("coefE", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("coefE", 0));
      push("coefF", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("coefF", 0));
      push("coefG", P.NATIVE_GRAPH_PARAM_LEVEL, cont("coefG", 0));
      push("rotateX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("rotateX", 0));
      push("rotateY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("rotateY", 0));
      push("rotateZ", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("rotateZ", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "chaosfly") {
      push("outputMode", P.NATIVE_GRAPH_PARAM_MODE, disc("outputMode", 0));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 55));
      push("pitch", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("pitch", 0));
      push("masterFm", P.NATIVE_GRAPH_PARAM_SHAPE, cont("masterFm", 0));
      // LP/HP = octave offsets from pitched master (Frequency × 2^Pitch).
      push("lowpass", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("lowpass", 6));
      push("highpass", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("highpass", -2));
      push("taps", P.NATIVE_GRAPH_PARAM_STAGES, disc("taps", 4));
      push("hpPosition", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("hpPosition", 0));
      push("osc1Detune", P.NATIVE_GRAPH_PARAM_WIDTH, cont("osc1Detune", 0));
      push("osc2Detune", P.NATIVE_GRAPH_PARAM_CENTER, cont("osc2Detune", 0));
      push("fm1", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("fm1", 0));
      push("fm2", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("fm2", 0));
      push("pan", P.NATIVE_GRAPH_PARAM_PAN, cont("pan", 0));
      // Volume (key amplitude, 0…10) — master gain on Out/L/R and face X/Y/Z.
      {
        const ampRaw = Number(node?.params?.amplitude ?? node?.params?.volume);
        push(
          "amplitude",
          P.NATIVE_GRAPH_PARAM_AMPLITUDE,
          Number.isFinite(ampRaw) ? ampRaw : 1.3,
        );
      }
      continue;
    }
    if (type === "rayBouncer") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("launchAngle", P.NATIVE_GRAPH_PARAM_PHASE, cont("launchAngle", 30));
      push("startX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("startX", 0));
      push("startY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("startY", 0));
      push("size", P.NATIVE_GRAPH_PARAM_WIDTH, cont("size", 1));
      push("aspect", P.NATIVE_GRAPH_PARAM_CENTER, cont("aspect", 1.5));
      push("rotate", P.NATIVE_GRAPH_PARAM_MIX, cont("rotate", 0));
      push("centerX", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("centerX", 0));
      push("centerY", P.NATIVE_GRAPH_PARAM_OUT_HIGH, cont("centerY", 0));
      push("maxDistance", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("maxDistance", 0));
      push("bend", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("bend", 0));
      push("xToY", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("xToY", 0));
      push("yToX", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("yToX", 0));
      push("level", P.NATIVE_GRAPH_PARAM_LEVEL, cont("level", 1));
      continue;
    }
    if (type === "chordMemory") {
      continue;
    }
    if (type === "chordSequencer") {
      push("progression", P.NATIVE_GRAPH_PARAM_MODE, disc("progression", 0));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      continue;
    }
    if (type === "pitchQuantizer") {
      push("bias", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("bias", 60));
      push("scaleMask", P.NATIVE_GRAPH_PARAM_SEED, disc("scaleMask", 2741));
      push("octave", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("octave", disc("octaveOffset", 0)));
      push("semitones", P.NATIVE_GRAPH_PARAM_CENTER, disc("semitones", disc("semitoneOffset", 0)));
      push("fretting", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("fretting", 0));
      continue;
    }
    if (type === "fretQuantizer") {
      push("bias", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("bias", 60));
      push("fretReach", P.NATIVE_GRAPH_PARAM_MIX, cont("fretReach", 1));
      push("modulationSource", P.NATIVE_GRAPH_PARAM_MODE, disc("modulationSource", 1));
      push("scaleMask", P.NATIVE_GRAPH_PARAM_SEED, disc("scaleMask", 2741));
      push("stick", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("stick", 0));
      push("up01Shape", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("up01Shape", 1));
      push("down01Shape", P.NATIVE_GRAPH_PARAM_CENTER, cont("down01Shape", 1));
      push("upBipolarShape", P.NATIVE_GRAPH_PARAM_LEVEL, cont("upBipolarShape", 1));
      push("downBipolarShape", P.NATIVE_GRAPH_PARAM_WIDTH, cont("downBipolarShape", 1));
      push("overshoot", P.NATIVE_GRAPH_PARAM_SHAPE, cont("overshoot", 0));
      push("settle", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("settle", 80));
      continue;
    }
    if (type === "turingMachine") {
      push("length", P.NATIVE_GRAPH_PARAM_STAGES, disc("length", 8));
      push("probability", P.NATIVE_GRAPH_PARAM_SHAPE, cont("probability", 0.25));
      push("octaves", P.NATIVE_GRAPH_PARAM_MODE, disc("octaves", 3));
      push("octaveOffset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("octaveOffset", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "fractalBrownianNoise") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 0.5));
      push("octaves", P.NATIVE_GRAPH_PARAM_STAGES, disc("octaves", 4));
      push("persistence", P.NATIVE_GRAPH_PARAM_SHAPE, cont("persistence", 0.5));
      push("scale", P.NATIVE_GRAPH_PARAM_CENTER, cont("scale", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "fbmField") {
      push("motion", P.NATIVE_GRAPH_PARAM_MODE, disc("motion", 1));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 20));
      push("octaves", P.NATIVE_GRAPH_PARAM_STAGES, disc("octaves", 4));
      push("persistence", P.NATIVE_GRAPH_PARAM_SHAPE, cont("persistence", 0.5));
      push("lacunarity", P.NATIVE_GRAPH_PARAM_WIDTH, cont("lacunarity", 2));
      push("scale", P.NATIVE_GRAPH_PARAM_CENTER, cont("scale", 1));
      push("smoothness", P.NATIVE_GRAPH_PARAM_MIX, cont("smoothness", 0.55));
      push("zoom", P.NATIVE_GRAPH_PARAM_LEVEL, cont("zoom", 1));
      push("panX", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("panX", 0));
      push("panY", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("panY", 0));
      push("brightness", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("brightness", 1));
      push("contrast", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("contrast", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "timeQuantizer") {
      push("division", P.NATIVE_GRAPH_PARAM_MODE, disc("division", 4));
      push("timing", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("timing", 0));
      push("changeThreshold", P.NATIVE_GRAPH_PARAM_CENTER, cont("changeThreshold", 1e-6));
      continue;
    }
    if (type === "piNoise") {
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 44100));
      push("interpolation", P.NATIVE_GRAPH_PARAM_MODE, disc("interpolation", 0));
      push("start", P.NATIVE_GRAPH_PARAM_CENTER, cont("start", 0));
      push("loop", P.NATIVE_GRAPH_PARAM_STAGES, disc("loop", 0));
      push("quantize", P.NATIVE_GRAPH_PARAM_WIDTH, disc("quantize", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "randomWalk") {
      push("method", P.NATIVE_GRAPH_PARAM_MODE, disc("method", 3));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 2));
      push("jitter", P.NATIVE_GRAPH_PARAM_WIDTH, cont("jitter", 0.25));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "cheapWalk") {
      // rate → frequency Control (process_cheap_walk reads node.frequency)
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "pulseTrain") {
      // Count is continuous (pulse_train v37); disc() rounded it, so the
      // fading last pulse never reached the DSP.
      push("count", P.NATIVE_GRAPH_PARAM_STAGES, cont("count", 12));
      push("frequency", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("frequency", 1)); // Hz, cycle rate
      push("curve", P.NATIVE_GRAPH_PARAM_SHAPE, cont("curve", 3));
      push("ampStart", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("ampStart", 1));
      push("ampEnd", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("ampEnd", 0.2));
      push("ampCurve", P.NATIVE_GRAPH_PARAM_WIDTH, cont("ampCurve", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("mode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("mode", 1)); // 0 One shot / 1 Loop
      push("recalculateOnTrigger", P.NATIVE_GRAPH_PARAM_MODE, disc("recalculateOnTrigger", 0)); // 0 Off live / 1 On latched
      push("pulseMode", P.NATIVE_GRAPH_PARAM_LFO_STYLE, cont("pulseMode", 0)); // 0 Forward / 0.5 out-and-back / 1 peak-right
      push("curvePolarity", P.NATIVE_GRAPH_PARAM_FEEDBACK, disc("curvePolarity", 0)); // 0 + peak / 1 - trough
      push("spacing", P.NATIVE_GRAPH_PARAM_CENTER, disc("spacing", 0)); // 0 Expo / 1 Harmonic / 2 Rational
      push("stretch", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("stretch", 0)); // -1..+1, mapped to the span multiplier in graph_engine
      push("antialiasing", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("antialiasing", 0)); // 0 Quant / 1 Rand / 2 Dither (Robin1)
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      push("wave", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("wave", 2)); // 0 Trigger / 1 Gate / 2 Saw / 3 Ramp / 4 TriSaw / 5 Sine / 6-8 Pulse Left/Center/Right / 9 Rect Sine
      push("morph", P.NATIVE_GRAPH_PARAM_MIX, cont("morph", 0.5)); // TriSaw peak / Pulse width
      // Edge Fade: stored 0 On / 1 Off (On sits on top of the face stack); DSP takes 1 On / 0 Off.
      push("edgeFade", P.NATIVE_GRAPH_PARAM_RESONANCE, 1 - disc("edgeFade", 0));
      continue;
    }
    if (type === "pulseExplosion") {
      push("startTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("startTime", 0));
      push("centerTime", P.NATIVE_GRAPH_PARAM_CENTER, cont("centerTime", 0.5));
      push("endTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("endTime", 1));
      push("timeSpread", P.NATIVE_GRAPH_PARAM_MIX, cont("timeSpread", 0.3));
      push("numberOfPulses", P.NATIVE_GRAPH_PARAM_STAGES, disc("numberOfPulses", 20));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0.5));
      push("x0", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("x0", 0));
      push("y0", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("y0", 0));
      push("hold", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("hold", 0.002));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "spiral") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 440));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 1));
      push("size", P.NATIVE_GRAPH_PARAM_WIDTH, cont("size", 0.5));
      push("sharp", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("sharp", 0.5));
      push("sharpCurve", P.NATIVE_GRAPH_PARAM_MIX, cont("sharpCurve", 0));
      push("sharpCurveMult", P.NATIVE_GRAPH_PARAM_CENTER, cont("sharpCurveMult", 1));
      push("morph", P.NATIVE_GRAPH_PARAM_PHASE, cont("morph", 0));
      push("position", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("position", 0));
      push("rotX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("rotX", 0));
      push("rotY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("rotY", 0));
      push("zAmount", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("zAmount", 0));
      push("zDepth", P.NATIVE_GRAPH_PARAM_LEVEL, cont("zDepth", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "fractalSpiral") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1));
      push("spin", P.NATIVE_GRAPH_PARAM_PHASE, cont("spin", 0.05));
      push("size", P.NATIVE_GRAPH_PARAM_WIDTH, cont("size", 0.5));
      push("growth", P.NATIVE_GRAPH_PARAM_SHAPE, cont("growth", 1.5));
      push("gain", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("gain", 0.5));
      push("lacunarity", P.NATIVE_GRAPH_PARAM_CENTER, cont("lacunarity", 2));
      push("octaves", P.NATIVE_GRAPH_PARAM_STAGES, disc("octaves", 5));
      push("twist", P.NATIVE_GRAPH_PARAM_MIX, cont("twist", 0.381966));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "logSpiral") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1));
      push("spin", P.NATIVE_GRAPH_PARAM_PHASE, cont("spin", 0.05));
      push("size", P.NATIVE_GRAPH_PARAM_WIDTH, cont("size", 0.5));
      push("growth", P.NATIVE_GRAPH_PARAM_SHAPE, cont("growth", 3));
      push("turns", P.NATIVE_GRAPH_PARAM_STAGES, cont("turns", 4));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "blubb") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("shape", P.NATIVE_GRAPH_PARAM_SHAPE, disc("shape", 0));
      push("rotX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("rotX", 0));
      push("rotY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("rotY", 0));
      push("zDepth", P.NATIVE_GRAPH_PARAM_LEVEL, cont("zDepth", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "boing") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 1));
      push("sharpness", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("sharpness", 0));
      push("rotX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("rotX", 0));
      push("rotY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("rotY", 0));
      push("zDepth", P.NATIVE_GRAPH_PARAM_LEVEL, cont("zDepth", 0));
      push("zAmount", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("zAmount", 0));
      push("ends", P.NATIVE_GRAPH_PARAM_MIX, cont("ends", 0));
      push("boing", P.NATIVE_GRAPH_PARAM_CENTER, cont("boing", 0));
      push("boingStrength", P.NATIVE_GRAPH_PARAM_WIDTH, cont("boingStrength", 0));
      push("dir", P.NATIVE_GRAPH_PARAM_MODE, cont("dir", 0));
      push("shape", P.NATIVE_GRAPH_PARAM_PHASE, cont("shape", 0));
      push("volume", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("volume", 1));
      push("volumePreJump", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("volumePreJump", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "keplerBouwkamp") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("start", P.NATIVE_GRAPH_PARAM_CENTER, disc("start", 3));
      push("length", P.NATIVE_GRAPH_PARAM_STAGES, disc("length", 1));
      push("circles", P.NATIVE_GRAPH_PARAM_SHAPE, cont("circles", 0.5));
      push("zoom", P.NATIVE_GRAPH_PARAM_MIX, cont("zoom", 0));
      push("rotation", P.NATIVE_GRAPH_PARAM_PHASE, cont("rotation", 0));
      push("tri", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("tri", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "mushroom") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("phaseOffset", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseOffset", 0));
      push("numMushrooms", P.NATIVE_GRAPH_PARAM_STAGES, disc("numMushrooms", 1));
      push("grow", P.NATIVE_GRAPH_PARAM_MIX, cont("grow", 1));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 3));
      push("capRotation", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("capRotation", 0));
      push("stemRotationSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("stemRotationSpeed", 0));
      push("head", P.NATIVE_GRAPH_PARAM_CENTER, cont("head", 0.6667));
      push("spread", P.NATIVE_GRAPH_PARAM_WIDTH, cont("spread", 0.5));
      push("wobble", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("wobble", 0.0625));
      push("clusterRotation", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("clusterRotation", 0));
      push("clusterRotationSpeed", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("clusterRotationSpeed", 0));
      push("sharp", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("sharp", 0));
      push("width", P.NATIVE_GRAPH_PARAM_LEVEL, cont("width", 1));
      push("stem", P.NATIVE_GRAPH_PARAM_MODE, cont("stem", 0));
      push("apart", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, cont("apart", 0));
      push("capStemTransition", P.NATIVE_GRAPH_PARAM_RECYCLE, cont("capStemTransition", 0.1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "nyquistShannon") {
      push("frequencyA", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequencyA", 440));
      push("midiNoteRaw", P.NATIVE_GRAPH_PARAM_SEED, disc("midiNoteRaw", 48));
      push("rate", P.NATIVE_GRAPH_PARAM_CENTER, cont("rate", 20));
      push("sampleDots", P.NATIVE_GRAPH_PARAM_MIX, cont("sampleDots", 0));
      push("phaseOffset", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseOffset", 0));
      push("frequencyB", P.NATIVE_GRAPH_PARAM_WIDTH, cont("frequencyB", 5));
      push("subPhase", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("subPhase", 0));
      push("subPhaseRotationSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("subPhaseRotationSpeed", 0));
      push("tone", P.NATIVE_GRAPH_PARAM_SHAPE, cont("tone", 0));
      push("toneSmoothTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("toneSmoothTime", 0.01));
      push("artifact", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("artifact", 0));
      push("enableToneModPitch", P.NATIVE_GRAPH_PARAM_MODE, disc("enableToneModPitch", 1));
      push("enableToneModFreq", P.NATIVE_GRAPH_PARAM_STAGES, disc("enableToneModFreq", 0));
      push("enableToneModNote", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("enableToneModNote", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "radar") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 1));
      push("phaseOffset", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseOffset", 0));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 1));
      push("sharp", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("sharp", 0));
      push("fade", P.NATIVE_GRAPH_PARAM_CENTER, cont("fade", 1));
      push("rotation", P.NATIVE_GRAPH_PARAM_MIX, cont("rotation", 0));
      push("direction", P.NATIVE_GRAPH_PARAM_MODE, cont("direction", 0));
      push("shade", P.NATIVE_GRAPH_PARAM_WIDTH, cont("shade", 1));
      push("lap", P.NATIVE_GRAPH_PARAM_LEVEL, cont("lap", 0));
      push("length", P.NATIVE_GRAPH_PARAM_STAGES, cont("length", 1));
      push("ratio", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("ratio", 0));
      push("frontring", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("frontring", 0));
      push("zoom", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("zoom", 0));
      push("zDepth", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("zDepth", 0));
      push("inner", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("inner", 0));
      push("x", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("x", 0));
      push("y", P.NATIVE_GRAPH_PARAM_OUT_HIGH, cont("y", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "torus") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 1));
      push("quantizeDensity", P.NATIVE_GRAPH_PARAM_MODE, disc("quantizeDensity", 1));
      push("subdensity", P.NATIVE_GRAPH_PARAM_CENTER, cont("subdensity", 0));
      push("quantizeSubDensity", P.NATIVE_GRAPH_PARAM_STAGES, disc("quantizeSubDensity", 1));
      push("sharp", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("sharp", 0.5));
      push("size", P.NATIVE_GRAPH_PARAM_WIDTH, cont("size", 1));
      push("length", P.NATIVE_GRAPH_PARAM_MIX, cont("length", 0));
      push("balance", P.NATIVE_GRAPH_PARAM_PHASE, cont("balance", 0));
      push("wander", P.NATIVE_GRAPH_PARAM_LEVEL, cont("wander", 0));
      push("darkAngle", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("darkAngle", 0));
      push("darkIntensity", P.NATIVE_GRAPH_PARAM_SEED, disc("darkIntensity", 0));
      push("rotX", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("rotX", 0));
      push("rotY", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("rotY", 0));
      push("rotZ", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("rotZ", 0));
      push("zAngleX", P.NATIVE_GRAPH_PARAM_OUT_HIGH, cont("zAngleX", 0));
      push("zAngleY", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("zAngleY", 0));
      push("zDepth", P.NATIVE_GRAPH_PARAM_DIFFUSION_SIZE, cont("zDepth", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "wirdoSpiral") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 8));
      push("sharp", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("sharp", 0));
      push("cross", P.NATIVE_GRAPH_PARAM_MIX, cont("cross", 0));
      push("density", P.NATIVE_GRAPH_PARAM_SHAPE, cont("density", 0.8));
      push("length", P.NATIVE_GRAPH_PARAM_WIDTH, cont("length", 1));
      push("rotate", P.NATIVE_GRAPH_PARAM_PHASE, cont("rotate", 0));
      push("splashDepth", P.NATIVE_GRAPH_PARAM_CENTER, cont("splashDepth", 0));
      push("splashDensity", P.NATIVE_GRAPH_PARAM_LEVEL, cont("splashDensity", 0));
      push("cut", P.NATIVE_GRAPH_PARAM_STAGES, disc("cut", 1000));
      push("scrap", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("scrap", 1));
      push("ringCut", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("ringCut", 10));
      push("splashSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("splashSpeed", 0));
      push("syncCut", P.NATIVE_GRAPH_PARAM_MODE, cont("syncCut", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "phosphillator") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 2));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("sharpness", P.NATIVE_GRAPH_PARAM_SHAPE, cont("sharpness", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "hyperpluck") {
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 1));
      push("morph", P.NATIVE_GRAPH_PARAM_PHASE, cont("morph", 0.5));
      push("stereoMode", P.NATIVE_GRAPH_PARAM_MODE, disc("stereoMode", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("detuneAlgorithm", P.NATIVE_GRAPH_PARAM_CENTER, disc("detuneAlgorithm", 2));
      push("detuneHz", P.NATIVE_GRAPH_PARAM_WIDTH, cont("detuneHz", 5));
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, cont("voices", 7));
      push("phaseAlgorithm", P.NATIVE_GRAPH_PARAM_SHAPE, disc("phaseAlgorithm", 0));
      push("phaseMultiply", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("phaseMultiply", 0));
      push("phaseMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("phaseMode", 0));
      push("darkness", P.NATIVE_GRAPH_PARAM_LEVEL, cont("darkness", 1));
      push("darknessStages", P.NATIVE_GRAPH_PARAM_FEEDBACK, disc("darknessStages", 3));
      push("darknessShape", P.NATIVE_GRAPH_PARAM_SATURATE, disc("darknessShape", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "robinSupersaw") {
      // width=detuneCents, stages=voices, shape=Random Phase, mode=stereoMode,
      // center=detuneAlgorithm; timeNum/Den=porta min/max; offset=portamentoStyle
      // Pitch jitter: lfoRate=speed, lfoAmp=depth¢, lpf=filter, feedback=detuneTilt.
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_PHASE, cont("morph", 0));
      push("squareAa", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("squareAa", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("detuneCents", P.NATIVE_GRAPH_PARAM_WIDTH, cont("detuneCents", 30));
      push("detuneTilt", P.NATIVE_GRAPH_PARAM_FEEDBACK, cont("detuneTilt", 0));
      push("voices", P.NATIVE_GRAPH_PARAM_STAGES, cont("voices", 7));
      push("stereoMode", P.NATIVE_GRAPH_PARAM_MODE, disc("stereoMode", 0));
      push("detuneAlgorithm", P.NATIVE_GRAPH_PARAM_CENTER, disc("detuneAlgorithm", 2));
      push("phaseSpread", P.NATIVE_GRAPH_PARAM_SHAPE, cont("phaseSpread", 1)); // Random Phase
      push("portaTimeMin", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("portaTimeMin", 0));
      push("portaTimeMax", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("portaTimeMax", 0));
      push("portamentoStyle", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("portamentoStyle", 0.126));
      push("jitterSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("jitterSpeed", 3.6));
      push("jitterDepth", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("jitterDepth", 0));
      push("jitterFilter", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("jitterFilter", 20));
      push("jitterSteps", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("jitterSteps", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    if (type === "slewLimiter") {
      // timeNumerator=upTime, timeDenominator=downTime, shape=upShape, mode=downShape, offset=bias
      // Legacy single `shape` seeds both when up/down keys are absent.
      const legacyShape = Number.isFinite(Number(node?.params?.shape))
        ? Number(node.params.shape)
        : 0;
      push("upShape", P.NATIVE_GRAPH_PARAM_SHAPE, disc("upShape", legacyShape));
      push("downShape", P.NATIVE_GRAPH_PARAM_MODE, disc("downShape", legacyShape));
      push("upTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("upTime", 0.05));
      push("downTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("downTime", 0.05));
      push("bias", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("bias", 0));
      continue;
    }
    // comparator: no Control params
    if (type === "sampleDelay") {
      // timeNumerator=time (s), timeDenominator=samples
      push("time", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("time", 0));
      push("samples", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("samples", 0));
      continue;
    }
    if (type === "earlyReflections") {
      push("stereoMode", P.NATIVE_GRAPH_PARAM_MODE, disc("stereoMode", 0));
      push("time", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("time", 0.1));
      push("delays", P.NATIVE_GRAPH_PARAM_STAGES, disc("delays", 7));
      push("randomOffset", P.NATIVE_GRAPH_PARAM_WIDTH, cont("randomOffset", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("driftSpeed", P.NATIVE_GRAPH_PARAM_LFO_RATE, cont("driftSpeed", 0.25));
      push("driftAmp", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("driftAmp", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "sampleHold") {
      // frequency=sampleFrequency, amplitude=Amplitude,
      // mode=polarity (0 bipolar / 1 unipolar) — audio outs only; face Left Raw/Right Raw stay bipolar.
      // shape=interpolate (0 Linear / 1 Smoothstep / 2 Quadratic Out / 3 Quadratic In / 4 Cosine / 5 Hold),
      // mix=smoothing (clock-period factor; <=0 instant), phase=phaseOffset (Right lane).
      push("sampleFrequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("sampleFrequency", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("polarity", P.NATIVE_GRAPH_PARAM_MODE, disc("polarity", 0));
      push("interpolate", P.NATIVE_GRAPH_PARAM_SHAPE, disc("interpolate", 0));
      push("smoothing", P.NATIVE_GRAPH_PARAM_MIX, cont("smoothing", 0));
      push("phaseOffset", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseOffset", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      continue;
    }
    // minMax: no Control params
    if (type === "mix4" || type === "mix" || type === "gainBiasMix") {
      push("volume1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("volume1", 1));
      push("volume2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("volume2", 1));
      push("volume3", P.NATIVE_GRAPH_PARAM_LANE_VOL3, cont("volume3", 1));
      push("volume4", P.NATIVE_GRAPH_PARAM_LANE_VOL4, cont("volume4", 1));
      // Bias removed from Mix4 face; keep native lanes at 0 for old patches.
      push("bleed2to1", P.NATIVE_GRAPH_PARAM_BLEED2, cont("bleed2to1", 0));
      push("bleed3to1", P.NATIVE_GRAPH_PARAM_BLEED3, cont("bleed3to1", 0));
      push("bleed4to1", P.NATIVE_GRAPH_PARAM_BLEED4, cont("bleed4to1", 0));
      continue;
    }
    if (type === "mix2") {
      push("amplitude1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("amplitude1", 1));
      push("amplitude2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("amplitude2", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "mixStereo4" || type === "mixStereo") {
      push("volume1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("volume1", 0));
      push("volume2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("volume2", 0));
      push("volume3", P.NATIVE_GRAPH_PARAM_LANE_VOL3, cont("volume3", 0));
      push("volume4", P.NATIVE_GRAPH_PARAM_LANE_VOL4, cont("volume4", 0));
      push("pan1", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("pan1", 0));
      push("pan2", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("pan2", 0));
      push("pan3", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("pan3", 0));
      push("pan4", P.NATIVE_GRAPH_PARAM_LANE_BIAS4, cont("pan4", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_VOLUME_DB, cont("amplitude", 0));
      continue;
    }
    if (type === "mixStereo2") {
      push("volume1", P.NATIVE_GRAPH_PARAM_LANE_VOL1, cont("volume1", 0));
      push("volume2", P.NATIVE_GRAPH_PARAM_LANE_VOL2, cont("volume2", 0));
      // Silence unused pairs 3/4 (−140 dB).
      push("volume3", P.NATIVE_GRAPH_PARAM_LANE_VOL3, -140);
      push("volume4", P.NATIVE_GRAPH_PARAM_LANE_VOL4, -140);
      push("pan1", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("pan1", 0));
      push("pan2", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("pan2", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_VOLUME_DB, cont("amplitude", 0));
      continue;
    }
    if (type === "crossfade2" || type === "crossfade3" || type === "crossfade4") {
      const last = type === "crossfade4" ? 3 : type === "crossfade3" ? 2 : 1;
      push("stages", P.NATIVE_GRAPH_PARAM_STAGES, last);
      push("crossfade", P.NATIVE_GRAPH_PARAM_SHAPE, cont("crossfade", 0));
      continue;
    }

    if (type === "midSideEncode") {
      push("midGain", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("midGain", 0));
      push("sideGain", P.NATIVE_GRAPH_PARAM_GAIN_LEFT_DB, cont("sideGain", 0));
      continue;
    }
    if (type === "vectorscopeTransform") {
      push("rotate", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("rotate", 0));
      continue;
    }
    if (type === "rotate3dTo2d") {
      push("rotateX", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("rotateX", 0));
      push("rotateY", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("rotateY", 0));
      push("rotateZ", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("rotateZ", 0));
      continue;
    }
    if (type === "dividerSequencer") {
      for (let lane = 1; lane <= 4; lane += 1) {
        push(`divide${lane}`, P.NATIVE_GRAPH_PARAM_LANE_VOL1 + lane - 1, disc(`divide${lane}`, [2, 3, 5, 7][lane - 1]));
        push(`offset${lane}`, P.NATIVE_GRAPH_PARAM_LANE_BIAS1 + lane - 1, disc(`offset${lane}`, 0));
      }
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("logic", P.NATIVE_GRAPH_PARAM_MODE, disc("logic", 1));
      push("reset", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("reset", 0));
      continue;
    }
    if (type === "euclideanSequencer") {
      for (let lane = 1; lane <= 4; lane += 1) {
        for (const [prefix, defaults, continuous] of [
          ["steps", [16, 12, 8, 15], false], ["hits", [4, 3, 3, 5], false], ["rotate", [0, 0, 0, 0], true],
        ]) {
          const key = `${prefix}${lane}`;
          push(key, this.mapNativeGraphParamId(type, key), (continuous ? cont : disc)(key, defaults[lane - 1]));
        }
      }
      for (const [key, value, continuous] of [
        ["rate", 8, true], ["drift", 0, true], ["reset", 0, false],
        ["semitoneOffset", 0, true], ["pitchRange", 21, true], ["pitchSource", 0, false],
      ]) push(key, this.mapNativeGraphParamId(type, key), (continuous ? cont : disc)(key, value));
      continue;
    }
    if (type === "sturmianGrid") {
      // Face knobs must reach process_sturmian_grid. Without this push, the
      // engine keeps Control defaults (alpha 0, view Binary), so Kick's tile-1
      // bits never fire even when the face, driven by patch params, shows hits.
      push("alpha", P.NATIVE_GRAPH_PARAM_WAVEFORM, cont("alpha", 0.2955977425));
      push("beta", P.NATIVE_GRAPH_PARAM_SHAPE, cont("beta", 0.1607132448));
      push("rho", P.NATIVE_GRAPH_PARAM_PHASE, cont("rho", 0));
      push("drift", P.NATIVE_GRAPH_PARAM_LFO_AMPLITUDE, cont("drift", 0));
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 8));
      push("steps", P.NATIVE_GRAPH_PARAM_STAGES, disc("steps", 16));
      push("reset", P.NATIVE_GRAPH_PARAM_STURMIAN_RESET, disc("reset", 16));
      push("spread", P.NATIVE_GRAPH_PARAM_CENTER, disc("spread", 1));
      push("walk", P.NATIVE_GRAPH_PARAM_WIDTH, disc("walk", 1));
      push("snap", P.NATIVE_GRAPH_PARAM_MIX, disc("snap", 0));
      push("view", P.NATIVE_GRAPH_PARAM_MODE, disc("view", 0));
      push("cell", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("cell", 14));
      push("stepPattern", P.NATIVE_GRAPH_PARAM_STURMIAN_PATTERN, disc("stepPattern", 3170));
      push("semitoneOffset", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, disc("semitoneOffset", 0));
      push("pitchSource", P.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_SOURCE, disc("pitchSource", 0));
      push("pitchRange", P.NATIVE_GRAPH_PARAM_STURMIAN_PITCH_RANGE, disc("pitchRange", 21));
      continue;
    }
    if (type === "blitTrigger") {
      // Rounding Error Sequencer: spacing=frequency, gate=width, level=amplitude,
      // rate (Hz, steps per second)=center, length=stages, rotate=phaseParam.
      push("spacing", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("spacing", 218.2));
      push("gate", P.NATIVE_GRAPH_PARAM_WIDTH, cont("gate", 2));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("rate", P.NATIVE_GRAPH_PARAM_CENTER, cont("rate", 4));
      push("length", P.NATIVE_GRAPH_PARAM_STAGES, disc("length", 8));
      push("rotate", P.NATIVE_GRAPH_PARAM_PHASE, cont("rotate", 0));
      push("exaggerate", P.NATIVE_GRAPH_PARAM_MIX, cont("exaggerate", 0));
      push("sharpness", P.NATIVE_GRAPH_PARAM_SHAPE, cont("sharpness", 0));
      push("loopShift", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("loopShift", 0));
      continue;
    }
    if (type === "clock") {
      // frequency=rate, phaseParam=phase, center=pulseStart, shape=pulseEnd, amplitude=level
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 2));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("pulseStart", P.NATIVE_GRAPH_PARAM_CENTER, cont("pulseStart", 0));
      push("pulseEnd", P.NATIVE_GRAPH_PARAM_SHAPE, cont("pulseEnd", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "clockDivider") {
      // Clock→kPortTrigger; duty→shape; timingMode=1 selects process_clock_divider.
      push("division", P.NATIVE_GRAPH_PARAM_STAGES, disc("division", 2));
      push("duty", P.NATIVE_GRAPH_PARAM_SHAPE, cont("duty", 0.5));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("timingMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, 1);
      continue;
    }
    if (type === "delayedTrigger") {
      push("delay", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("delay", 0.1));
      push("pulseTime", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("pulseTime", 0.01));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      continue;
    }
    if (type === "randomClock") {
      // timeNumerator=minSeconds, timeDenominator=maxSeconds, shape=duty,
      // offsetMs=triggerTime (seconds), seed, amplitude=level
      push("minSeconds", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("minSeconds", 0.25));
      push("maxSeconds", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("maxSeconds", 1));
      push("duty", P.NATIVE_GRAPH_PARAM_SHAPE, cont("duty", 0.5));
      push("triggerTime", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("triggerTime", 0.01));
      push("level", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("level", 1));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "triggerCounter") {
      push("countMax", P.NATIVE_GRAPH_PARAM_STAGES, disc("countMax", 8));
      push("increment", P.NATIVE_GRAPH_PARAM_WIDTH, cont("increment", 1));
      push("pulseTime", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("pulseTime", 0.01));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "metallicRatio") {
      push("index", P.NATIVE_GRAPH_PARAM_WIDTH, cont("index", 1));
      continue;
    }
    if (type === "harmonicSeries") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("harmonic", P.NATIVE_GRAPH_PARAM_WIDTH, cont("harmonic", 0));
      push("offset", P.NATIVE_GRAPH_PARAM_CENTER, cont("offset", 0));
      continue;
    }

    if (type === "pitchMutator") {
      push("playhead", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("playhead", 0));
      continue;
    }
    if (type === "pitchHz") {
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("tuning", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tuning", 440));
      continue;
    }
    if (type === "pitchManager") {
      push("tuning", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("tuning", 440));
      push("octave", P.NATIVE_GRAPH_PARAM_STAGES, cont("octave", 0));
      push("semitones", P.NATIVE_GRAPH_PARAM_CENTER, cont("semitones", 0));
      push("cents", P.NATIVE_GRAPH_PARAM_WIDTH, cont("cents", 0));
      push("multiply", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("multiply", 1));
      push("add", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("add", 0));
      push("low", P.NATIVE_GRAPH_PARAM_HPF_FREQUENCY, cont("low", 55));
      push("high", P.NATIVE_GRAPH_PARAM_LPF_FREQUENCY, cont("high", 3520));
      continue;
    }
    if (type === "helmholtzPitch") {
      push("windowSize", P.NATIVE_GRAPH_PARAM_STAGES, disc("windowSize", 1024));
      push("threshold", P.NATIVE_GRAPH_PARAM_CENTER, cont("threshold", 0.93));
      continue;
    }
    if (type === "ampDb") {
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      continue;
    }
    if (type === "fm") {
      push("octave", P.NATIVE_GRAPH_PARAM_MODE, cont("octave", 0));
      push("semitones", P.NATIVE_GRAPH_PARAM_STAGES, cont("semitones", 0));
      push("cents", P.NATIVE_GRAPH_PARAM_CENTER, cont("cents", 0));
      push("multiply", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("multiply", 1));
      push("add", P.NATIVE_GRAPH_PARAM_ATT_OFFSET, cont("add", 0));
      continue;
    }
    if (type === "lutCell") {
      push("truthTable", P.NATIVE_GRAPH_PARAM_SEED, disc("truthTable", 27030));
      continue;
    }
    if (type === "lookaheadLimiter") {
      push("ceiling", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("ceiling", -1));
      push("lookaheadEnabled", P.NATIVE_GRAPH_PARAM_MODE, disc("lookaheadEnabled", 1));
      push("lookaheadMs", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("lookaheadMs", 5));
      push("lookaheadSamples", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("lookaheadSamples", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attack", 0.2));
      push("release", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("release", 100));
      push("gainCompensation", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("gainCompensation", 0));
      push("dipGain", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("dipGain", 1));
      continue;
    }
    if (type === "sidechain") {
      // Same Control slots as Pump Limiter (process_sidechain); Hold on timeNumerator.
      push("threshold", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("threshold", -18));
      push("ratio", P.NATIVE_GRAPH_PARAM_WIDTH, cont("ratio", 8));
      push("attack", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attack", 5));
      push("hold", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("hold", 0));
      push("release", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("release", 250));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 0.35));
      push("duckedMix", P.NATIVE_GRAPH_PARAM_DIFFUSION_AMOUNT, cont("duckedMix", 0));
      continue;
    }
    if (type === "noiseGate") {
      push("openThreshold", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("openThreshold", -32));
      push("closeThreshold", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("closeThreshold", -44));
      push("attack", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attack", 1));
      push("hold", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("hold", 50));
      push("release", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("release", 80));
      push("range", P.NATIVE_GRAPH_PARAM_WIDTH, cont("range", -80));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "limiter") {
      push("inputGain", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("inputGain", 0));
      push("threshold", P.NATIVE_GRAPH_PARAM_LANE_BIAS2, cont("threshold", -18));
      push("ratio", P.NATIVE_GRAPH_PARAM_WIDTH, cont("ratio", 8));
      push("lookaheadEnabled", P.NATIVE_GRAPH_PARAM_MODE, disc("lookaheadEnabled", 1));
      push("lookaheadMs", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("lookaheadMs", 5));
      push("lookaheadSamples", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("lookaheadSamples", 0));
      push("attack", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attack", 5));
      push("hold", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("hold", 0));
      push("release", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("release", 250));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "pumpCurve") {
      push("law", P.NATIVE_GRAPH_PARAM_MODE, disc("law", 0));
      push("ratio", P.NATIVE_GRAPH_PARAM_WIDTH, cont("ratio", 8));
      push("depth", P.NATIVE_GRAPH_PARAM_CENTER, cont("depth", 12));
      push("attack", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("attack", 5));
      push("hold", P.NATIVE_GRAPH_PARAM_LANE_BIAS3, cont("hold", 0));
      push("release", P.NATIVE_GRAPH_PARAM_LANE_BIAS1, cont("release", 250));
      push("knee", P.NATIVE_GRAPH_PARAM_SHAPE, cont("knee", 0));
      push("makeup", P.NATIVE_GRAPH_PARAM_GAIN_DB, cont("makeup", 0));
      push("mix", P.NATIVE_GRAPH_PARAM_MIX, cont("mix", 1));
      push("trigMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("trigMode", 0));
      continue;
    }
    if (type === "audioPlayer") {
      // Matches process_audio_player Control map in graph_engine.
      const transportFallback = Object.prototype.hasOwnProperty.call(node?.params || {}, "transport")
        ? 4
        : ((nodeGraphFiniteNumber(node?.params?.loop)) >= 0.5 ? 4 : 0);
      push("transport", P.NATIVE_GRAPH_PARAM_MODE, disc("transport", transportFallback));
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 1));
      push("start", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("start", 0));
      push("end", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("end", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      // << >> (direction) rides the phase slot; graph_engine adds it to Speed.
      push("direction", P.NATIVE_GRAPH_PARAM_PHASE, cont("direction", 0));
      push("phase", P.NATIVE_GRAPH_PARAM_SHAPE, cont("phase", 0));
      push("playlistScrub", P.NATIVE_GRAPH_PARAM_SEED, cont("playlistScrub", 0));
      push("interpolation", P.NATIVE_GRAPH_PARAM_STAGES, disc("interpolation", 2));
      push("tone", P.NATIVE_GRAPH_PARAM_WIDTH, cont("tone", -2));
      push("tilt", P.NATIVE_GRAPH_PARAM_LEVEL, cont("tilt", -6));
      push("range", P.NATIVE_GRAPH_PARAM_CENTER, cont("range", 2));
      // Definition SSOT for internal glides — keep native chase correct even if
      // worklet paramMeta lost smoothingMode/seconds on a lean params push.
      this.ensureNativeAudioPlayerInternalSmoothing?.(native, hash, cache, forceAll);
      continue;
    }
    if (type === "samplePlayer") {
      // Matches process_sample_player Control map in graph_engine.
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 1));
      push("start", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("start", 0));
      push("loopStart", P.NATIVE_GRAPH_PARAM_OFFSET_MS, cont("loopStart", 0));
      push("end", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("end", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "spectralOsc") {
      // Matches process_spectral_osc: waveform = Shape, shape = A, resonance = B, width = Gibbs, timingMode = Cycle.
      push("shape", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("shape", 0));
      push("shapeA", P.NATIVE_GRAPH_PARAM_SHAPE, cont("shapeA", 0.5));
      push("shapeB", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("shapeB", 0));
      push("gibbs", P.NATIVE_GRAPH_PARAM_WIDTH, cont("gibbs", 0));
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("phase", P.NATIVE_GRAPH_PARAM_PHASE, cont("phase", 0));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      push("cycleMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("cycleMode", 0));
      continue;
    }
    if (type === "additiveGenerator") {
      // stages=harmonics (continuous for Decimal), mode=harmonicFade.
      push("waveform", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("waveform", 0));
      push("morph", P.NATIVE_GRAPH_PARAM_SHAPE, cont("morph", 0.5));
      push("harmonics", P.NATIVE_GRAPH_PARAM_STAGES, cont("harmonics", 32));
      push("harmonicFade", P.NATIVE_GRAPH_PARAM_MODE, disc("harmonicFade", 1));
      push("phaseRotation", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseRotation", 0));
      continue;
    }
    if (type === "additiveBubble") {
      // phaseSkew→phase, bubble→shape, invertBubble→mode,
      // cutoff→frequency, unskew→resonance.
      push("phaseSkew", P.NATIVE_GRAPH_PARAM_PHASE, cont("phaseSkew", 0));
      push("bubble", P.NATIVE_GRAPH_PARAM_SHAPE, cont("bubble", 0));
      push("invertBubble", P.NATIVE_GRAPH_PARAM_MODE, disc("invertBubble", 0));
      const cutStrip = typeof this.resolveAdditiveBubbleCutoffStrip === "function"
        ? this.resolveAdditiveBubbleCutoffStrip(node)
        : null;
      if (cutStrip?.strip?.length) {
        const last = Number(cutStrip.strip[cutStrip.strip.length - 1]);
        const skewCut = Number.isFinite(last) ? last : 1;
        push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, skewCut);
        if (!this._pendingYellowCutoffStrips) this._pendingYellowCutoffStrips = new Map();
        this._pendingYellowCutoffStrips.set(String(id), cutStrip.strip);
      } else {
        this._pendingYellowCutoffStrips?.delete?.(String(id));
        push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("cutoff", 1));
      }
      push("unskew", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("unskew", 481.53));
      continue;
    }
    if (type === "additiveOut") {
      push("frequency", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("frequency", 100));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 0.35));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 0));
      // Final slope (after Sync). Same slots the Generator used to own.
      push("slope", P.NATIVE_GRAPH_PARAM_CENTER, cont("slope", 1));
      push("slopeStart", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("slopeStart", 1));
      push("slopeEnd", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("slopeEnd", 32));
      push("skew", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("skew", 1));
      push("curve", P.NATIVE_GRAPH_PARAM_LFO_STYLE, disc("curve", 0));
      // Cycle: 0 Free run / 1 Single trigger (one fundamental cycle per Reset hit), timingMode slot (as PolyBLEP).
      push("cycleMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("cycleMode", 0));
      continue;
    }
    if (type === "additiveLinearFilter" || type === "additiveAnalogFilter") {
      push("filter", P.NATIVE_GRAPH_PARAM_MODE, disc("filter", 0));
      push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("cutoff", 2000));
      push("slope", P.NATIVE_GRAPH_PARAM_SHAPE, cont("slope", type === "additiveLinearFilter" ? 0.25 : 12));
      push("skew", P.NATIVE_GRAPH_PARAM_PHASE, cont("skew", 0));
      if (type === "additiveLinearFilter") {
        push("curve", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("curve", 0));
      }
      continue;
    }
    if (type === "additiveLadderFilter") {
      push("filter", P.NATIVE_GRAPH_PARAM_MODE, disc("filter", 0));
      push("cutoff", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("cutoff", 2000));
      push("slope", P.NATIVE_GRAPH_PARAM_SHAPE, cont("slope", 12));
      push("resonance", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("resonance", 0));
      continue;
    }
    if (type === "additiveFrequencySkew") {
      push("curve", P.NATIVE_GRAPH_PARAM_MODE, disc("curve", 0));
      push("lowStretch", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("lowStretch", 1));
      push("highStretch", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("highStretch", 1));
      push("skew", P.NATIVE_GRAPH_PARAM_SHAPE, cont("skew", 0));
      continue;
    }
    if (type === "additiveSync") {
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      push("ratio", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("ratio", 1));
      push("cramp", P.NATIVE_GRAPH_PARAM_PHASE, cont("cramp", 0));
      push("pinch", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("pinch", 0));
      push("formant", P.NATIVE_GRAPH_PARAM_SHAPE, cont("formant", 1));
      push("shift", P.NATIVE_GRAPH_PARAM_WIDTH, cont("shift", 0));
      continue;
    }
    if (type === "additiveQuantizeFreq") {
      push("quantizeFreq", P.NATIVE_GRAPH_PARAM_MODE, disc("quantizeFreq", 0));
      push("randomFreqAmount", P.NATIVE_GRAPH_PARAM_WIDTH, cont("randomFreqAmount", 0));
      push("affectFundamental", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("affectFundamental", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "additiveQuantizePhase") {
      push("quantizePhase", P.NATIVE_GRAPH_PARAM_MODE, disc("quantizePhase", 0));
      push("randomPhaseAmount", P.NATIVE_GRAPH_PARAM_PHASE, cont("randomPhaseAmount", 0));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (type === "additivePan") {
      // AutoPan: width→Width, frequency→rate, amplitude→depth, shape→spread,
      // pan→bias, center→shimmer, phaseParam→shimmerHz, mix→orbit.
      push("width", P.NATIVE_GRAPH_PARAM_WIDTH, cont("width", 0.75));
      push("rate", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("rate", 0.25));
      push("depth", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("depth", 0.85));
      push("spread", P.NATIVE_GRAPH_PARAM_SHAPE, cont("spread", 1));
      push("bias", P.NATIVE_GRAPH_PARAM_PAN, cont("bias", 0));
      push("shimmer", P.NATIVE_GRAPH_PARAM_CENTER, cont("shimmer", 0.35));
      push("shimmerRate", P.NATIVE_GRAPH_PARAM_PHASE, cont("shimmerRate", 18));
      push("orbit", P.NATIVE_GRAPH_PARAM_MIX, cont("orbit", 1));
      continue;
    }
    if (type === "additivePhaseEntry") {
      // 0 Lock / 1 Free / 2 Random — stamps Graph.phaseEntryMode for Out.
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 0));
      continue;
    }
    if (type === "additiveBlaster") {
      // Defaults match crystalized PoC spawn settings.
      push("quantization", P.NATIVE_GRAPH_PARAM_SHAPE, disc("quantization", 179));
      push("depth", P.NATIVE_GRAPH_PARAM_PHASE, cont("depth", 145.84));
      push("curve", P.NATIVE_GRAPH_PARAM_RESONANCE, cont("curve", -0.2));
      push("curveKind", P.NATIVE_GRAPH_PARAM_WAVEFORM, disc("curveKind", 1));
      push("offset", P.NATIVE_GRAPH_PARAM_WIDTH, cont("offset", 0.58));
      push("phaseMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("phaseMode", 0));
      push("invert", P.NATIVE_GRAPH_PARAM_OVERSAMPLE, disc("invert", 0));
      push("bias", P.NATIVE_GRAPH_PARAM_CENTER, cont("bias", 0.44));
      push("jump", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("jump", 1.0757));
      continue;
    }
    if (type === "additiveDiffusor") {
      push("diffusion", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("diffusion", 1));
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 35));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }
    if (
      type === "additiveNoisyFreq"
      || type === "additiveNoisyPhase"
      || type === "additiveNoisyPan"
      || type === "additiveNoisyAmp"
    ) {
      push("noise", P.NATIVE_GRAPH_PARAM_MODE, disc("noise", 0));
      push("add", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("add", 0.5));
      push("speed", P.NATIVE_GRAPH_PARAM_FREQUENCY, cont("speed", 35));
      push("seed", P.NATIVE_GRAPH_PARAM_SEED, disc("seed", 1));
      continue;
    }

    if (type === "hostBpm") {
      // Division of the shared project beat (graph 305): Numer/Denom x Normal/Dotted/Triplet.
      push("timeNumerator", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("timeNumerator", 1));
      push("timeDenominator", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("timeDenominator", 4));
      push("timingMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("timingMode", 0));
      continue;
    }
    if (type === "transport") {
      push("bpm", P.NATIVE_GRAPH_PARAM_TEMPO_BPM, cont("bpm", 120));
      push("pulseWidth", P.NATIVE_GRAPH_PARAM_WIDTH, cont("pulseWidth", 0.5));
      push("timeNumerator", P.NATIVE_GRAPH_PARAM_TIME_NUMERATOR, cont("timeNumerator", 1));
      push("timeDenominator", P.NATIVE_GRAPH_PARAM_TIME_DENOMINATOR, cont("timeDenominator", 4));
      push("timingMode", P.NATIVE_GRAPH_PARAM_TIMING_MODE, disc("timingMode", 0));
      push("beats", P.NATIVE_GRAPH_PARAM_STAGES, disc("beats", 4));
      push("mode", P.NATIVE_GRAPH_PARAM_MODE, disc("mode", 1));
      push("amplitude", P.NATIVE_GRAPH_PARAM_AMPLITUDE, cont("amplitude", 1));
      continue;
    }
    if (type === "range") {
      push("inLow", P.NATIVE_GRAPH_PARAM_IN_LOW, cont("inLow", -1));
      push("inHigh", P.NATIVE_GRAPH_PARAM_IN_HIGH, cont("inHigh", 1));
      push("outLow", P.NATIVE_GRAPH_PARAM_OUT_LOW, cont("outLow", 0));
      push("outHigh", P.NATIVE_GRAPH_PARAM_OUT_HIGH, cont("outHigh", 1));
      continue;
    }
    // inv / u2b / b2u: no Control params
  }
};

/**
 * If Bubble Cutoff is modulated by an Additive packet source, return its strip.
 * v1: first allowlisted packet source wins (Pluck / Curve / …).
 */
NodeLiveAudioProcessor.prototype.resolveAdditiveBubbleCutoffStrip =
  function resolveAdditiveBubbleCutoffStrip(node) {
    if (!node?.id) return null;
    const key = typeof this.parameterKey === "function"
      ? this.parameterKey(node.id, "cutoff")
      : `${node.id}.cutoff`;
    const mods = this.modulationConnections?.get?.(key);
    if (!mods || !mods.length) return null;
    for (let i = 0; i < mods.length; i += 1) {
      const m = mods[i];
      if (!m) continue;
      const srcId = String(m.sourceNode || "");
      const src = this.nodes?.get?.(srcId);
      if (!src) continue;
      const srcType = String(src.type || "");
      const ok = typeof additiveModControlIsPacketSourceType === "function"
        ? additiveModControlIsPacketSourceType(srcType)
        : (
          srcType === "curveEnvelopeMod"
          || srcType === "expAdsr"
          || srcType === "pingEnvelope"
          || srcType === "curveAttackRelease"
          || srcType === "linearAttackRelease"
          || srcType === "additiveCurveEnvelope"
          || srcType === "additiveSinMod"
          || srcType === "additiveKnob"
        );
      if (!ok) continue;
      const fromMap = this.additiveModStrips?.get?.(srcId);
      const fromOut = this.nodeOutputs?.get?.(srcId)?.modStrip;
      const strip = fromMap || fromOut;
      if (strip && typeof strip.length === "number" && strip.length > 0) {
        return { strip, sourceId: srcId };
      }
    }
    return null;
  };

/**
 * Upload pending Bubble Cutoff strips into graph_engine (set + Float32 write).
 * Clears strip when a Bubble no longer has a packet mod source.
 */
NodeLiveAudioProcessor.prototype.syncNativeYellowCutoffStrips =
  function syncNativeYellowCutoffStrips(_frames = 128) {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    if (
      !native?.soemdsp_graph_set_yellow_cutoff_strip
      || !native?.soemdsp_graph_yellow_cutoff_strip_ptr
      || !native.memory?.buffer
    ) {
      return;
    }
    const pending = this._pendingYellowCutoffStrips || new Map();
    const seen = new Set();
    for (const [nodeId, strip] of pending) {
      const id = String(nodeId || "");
      if (!id || !strip || !strip.length) continue;
      const node = this.nodes?.get?.(id);
      if (!node || String(node.type) !== "additiveBubble") continue;
      const hash = this.fnv1aHash32(id);
      const n = Math.min(
        strip.length | 0,
        Math.max(1, nodeGraphFiniteNumber(native.soemdsp_graph_max_block_frames?.(), 128)) | 0,
        _frames | 0 || 128,
      );
      if (n < 1) continue;
      let ok = 0;
      try {
        ok = native.soemdsp_graph_set_yellow_cutoff_strip(this.nativeGraphHandle, hash, n) | 0;
      } catch (_e) {
        ok = 0;
      }
      if (!ok) continue;
      let ptr = 0;
      try {
        ptr = native.soemdsp_graph_yellow_cutoff_strip_ptr(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        ptr = 0;
      }
      if (!(ptr > 0)) continue;
      try {
        new Float32Array(native.memory.buffer, ptr, n).set(
          strip.length === n ? strip : strip.subarray(0, n),
        );
        seen.add(id);
      } catch (_e) { /* keep previous strip */ }
    }
    // Clear strips on Bubbles that were pending last quantum but not this one.
    if (!this._yellowCutoffStripActive) this._yellowCutoffStripActive = new Set();
    for (const id of this._yellowCutoffStripActive) {
      if (seen.has(id)) continue;
      const hash = this.fnv1aHash32(id);
      try {
        native.soemdsp_graph_set_yellow_cutoff_strip(this.nativeGraphHandle, hash, 0);
      } catch (_e) { /* ignore */ }
    }
    this._yellowCutoffStripActive = seen;
  };

// Efficient blob has no JS DSP evaluators — keep minimal state factories here.
NodeLiveAudioProcessor.prototype.syncNativeMutatorFreqLuts = function syncNativeMutatorFreqLuts() {
  const native = this.nativeGraph;
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) return;
  if (!native?.soemdsp_graph_set_mutator_freq_lut || !native?.soemdsp_graph_mutator_freq_lut_ptr || !native.memory?.buffer) {
    return;
  }
  const nodes = this.nodes;
  if (!nodes || typeof nodes.forEach !== "function" && typeof nodes.values !== "function") return;
  const list = typeof nodes.values === "function" ? nodes.values() : [];
  for (const node of list) {
    if (!node || node.type !== "pitchMutator") continue;
    const hash = this.fnv1aHash32(node.id);
    const baked = node._mutatorFreqLut;
    const valid = !!(baked && baked.valid && baked.table && baked.table.length >= 128);
    let ok = 0;
    try {
      ok = native.soemdsp_graph_set_mutator_freq_lut(this.nativeGraphHandle, hash, valid ? 1 : 0) | 0;
    } catch (_e) {
      ok = 0;
    }
    if (!ok || !valid) continue;
    let ptr = 0;
    try {
      ptr = native.soemdsp_graph_mutator_freq_lut_ptr(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      ptr = 0;
    }
    if (!(ptr > 0)) continue;
    try {
      const src = baked.table.length === 128 ? baked.table : baked.table.subarray(0, 128);
      new Float32Array(native.memory.buffer, ptr, 128).set(Float32Array.from(src));
    } catch (_e) { /* keep previous table */ }
  }
};

// Gradient lanes (HP-23): every enabled gradient plays at audio rate in the native graph. Its source is a Gradient node (type 286): the
// Gradient module bound to it, or a hidden one this host adds (id "__gradient:<gradientId>", its Playhead knob = the page's playhead).
// Each target param gets a lane (ParamModEdge with a LUT the main thread baked from the stops and the param's slider curve); the engine
// reads the source's playhead every sample and adds the LUT offset after the target's smoother. Laned params are pushed at their BASE
// (the main thread's params carry the UI-rate offset for engines without lanes). A change of WHICH params are laned re-installs the
// lanes and recompiles; a value change only rewrites the LUTs.
NodeLiveAudioProcessor.GRADIENT_TYPE_ID = 286;
NodeLiveAudioProcessor.GRADIENT_LUT_SIZE = 257;

NodeLiveAudioProcessor.prototype.syncNativeGradientLanes = function syncNativeGradientLanes(lanes) {
  if (Array.isArray(lanes)) this._gradientLanes = lanes;
  const native = this.nativeGraph;
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) return;
  if (!native?.soemdsp_graph_add_param_lut_edge || !native?.soemdsp_graph_param_lut_ptr || !native?.soemdsp_graph_clear_lut_edges
    || !native?.soemdsp_graph_add_node || !native?.soemdsp_graph_compile || !native.memory?.buffer) return;
  const handle = this.nativeGraphHandle;
  const P = NodeLiveAudioProcessor;
  const list = Array.isArray(this._gradientLanes) ? this._gradientLanes : [];
  const resolved = [];
  const hidden = new Set();
  for (const lane of list) {
    const sourceId = String(lane?.sourceId || "");
    if (!sourceId) continue;
    const sourceHash = this.fnv1aHash32(sourceId);
    if (lane.hidden) {
      const rc = native.soemdsp_graph_add_node(handle, sourceHash, P.GRADIENT_TYPE_ID) | 0;
      if (rc !== 0 && rc !== -3) continue; // -3: already there
      hidden.add(sourceId);
      this.pushNativeGraphParam(native, sourceHash, P.NATIVE_GRAPH_PARAM_ATT_OFFSET, Number(lane.playhead) || 0);
    } else if (!this.nodes?.get?.(sourceId)) {
      continue;
    }
    for (const t of Array.isArray(lane.targets) ? lane.targets : []) {
      const node = this.nodes?.get?.(String(t?.nodeId || ""));
      if (!node || !t.lut || t.lut.length !== P.GRADIENT_LUT_SIZE) continue;
      const paramId = this.lookupNativeParamId(String(node.type || ""), String(t.key || ""));
      if (!Number.isFinite(paramId)) {
        // No native Control: that param keeps the UI-rate offset in its pushed value. Said once, loudly.
        const k = `${node.id}:${t.key}`;
        if (!this._gradientLaneMissing) this._gradientLaneMissing = new Set();
        if (!this._gradientLaneMissing.has(k)) {
          this._gradientLaneMissing.add(k);
          try { this.port?.postMessage?.({ type: "nativeGraphError", message: `Gradient lane: ${node.id} / ${t.key} has no native Control (UI-rate only)` }); } catch (_e) { /* no port */ }
        }
        continue;
      }
      resolved.push({ sourceHash, nodeId: String(node.id), key: String(t.key), hash: this.fnv1aHash32(String(node.id)), paramId: paramId | 0, lut: t.lut, base: Number(t.base) });
    }
  }
  const sig = resolved.map((r) => `${r.sourceHash}>${r.hash}:${r.paramId}`).join(",");
  if (sig !== this._gradientLaneSig || !Array.isArray(this._gradientLaneIndex)) {
    try { native.soemdsp_graph_clear_lut_edges(handle); } catch (_e) { return; }
    this._gradientLaneIndex = [];
    for (const r of resolved) {
      let index = -1;
      try { index = native.soemdsp_graph_add_param_lut_edge(handle, r.sourceHash, P.NATIVE_GRAPH_PORT_PHASE01, r.hash, r.paramId) | 0; } catch (_e) { index = -1; }
      if (index < 0) {
        try { this.port?.postMessage?.({ type: "nativeGraphError", message: `Gradient lane: ${r.nodeId} / ${r.key} not added (${index})` }); } catch (_e) { /* no port */ }
      }
      this._gradientLaneIndex.push(index);
    }
    // Hidden sources no gradient uses any more go.
    for (const id of this._gradientHiddenIds || []) {
      if (!hidden.has(id)) {
        try { native.soemdsp_graph_remove_node(handle, this.fnv1aHash32(id)); } catch (_e) { /* gone */ }
      }
    }
    try { native.soemdsp_graph_compile(handle); } catch (_e) { /* keep running */ }
    this._gradientLaneSig = sig;
  }
  this._gradientHiddenIds = hidden;
  // Snap (the gradient's own setting): every lane source (its Gradient module, or the hidden node) gets the gradient's stop positions and
  // Snap on its mode slot; the engine snaps the playhead to the nearest stop when it is On. A source no lane plays from any more gets none.
  const setStop = native.soemdsp_graph_set_gradient_stop;
  const setStopCount = native.soemdsp_graph_set_gradient_stop_count;
  if (typeof setStop === "function" && typeof setStopCount === "function") {
    const snapSources = new Set();
    for (const lane of list) {
      const sourceId = String(lane?.sourceId || "");
      if (!sourceId || snapSources.has(sourceId) || (!lane.hidden && !this.nodes?.get?.(sourceId))) continue;
      snapSources.add(sourceId);
      const hash = this.fnv1aHash32(sourceId);
      const stops = (Array.isArray(lane.stops) ? lane.stops : []).map(Number).filter(Number.isFinite);
      try {
        stops.forEach((pos, i) => setStop(handle, hash, i, pos));
        setStopCount(handle, hash, stops.length);
        this.pushNativeGraphParam(native, hash, P.NATIVE_GRAPH_PARAM_MODE, lane.snap === true ? 1 : 0);
      } catch (_e) { /* keep the previous stops */ }
    }
    for (const id of this._gradientSnapSources || []) {
      if (!snapSources.has(id)) {
        try {
          setStopCount(handle, this.fnv1aHash32(id), 0);
          this.pushNativeGraphParam(native, this.fnv1aHash32(id), P.NATIVE_GRAPH_PARAM_MODE, 0);
        } catch (_e) { /* gone */ }
      }
    }
    this._gradientSnapSources = snapSources;
  }
  const base = new Map();
  resolved.forEach((r, i) => {
    const index = this._gradientLaneIndex[i];
    if (!(index >= 0)) return;
    let ptr = 0;
    try { ptr = native.soemdsp_graph_param_lut_ptr(handle, index) | 0; } catch (_e) { ptr = 0; }
    if (ptr > 0) {
      try { new Float32Array(native.memory.buffer, ptr, P.GRADIENT_LUT_SIZE).set(r.lut); } catch (_e) { /* keep the previous LUT */ }
    }
    if (Number.isFinite(r.base)) {
      base.set(`${r.nodeId}\0${r.key}`, r.base);
      this.pushNativeGraphParam(native, r.hash, r.paramId, r.base);
      const cache = this._nativeGraphParamCache?.get?.(r.nodeId);
      if (cache) cache[r.key] = r.base;
    }
  });
  this._gradientLaneBase = base;
};

/** The page's playhead (or a page drag on a bound module): one knob write, smoothed by the engine. No param resync. */
NodeLiveAudioProcessor.prototype.setNativeGradientPlayhead = function setNativeGradientPlayhead(message) {
  const native = this.nativeGraph;
  const sourceId = String(message?.sourceId || "");
  const value = Number(message?.value);
  if (!sourceId || !Number.isFinite(value) || !native || !this.nativeGraphHandle) return;
  for (const lane of this._gradientLanes || []) if (String(lane?.sourceId) === sourceId) lane.playhead = value;
  this.pushNativeGraphParam(native, this.fnv1aHash32(sourceId), NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET, value);
};

/** Each lane source's playhead (last sample of its Phase01), relayed on the data bus as Playhead: the page follows a module. */
NodeLiveAudioProcessor.prototype.syncNativeGradientPlayheadPublish = function syncNativeGradientPlayheadPublish() {
  const native = this.nativeGraph;
  const ptrOf = native?.soemdsp_graph_node_port_ptr;
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle || typeof ptrOf !== "function") return;
  if (!this.gradientPlayheadPublish) this.gradientPlayheadPublish = new Map();
  this.gradientPlayheadPublish.clear();
  for (const lane of this._gradientLanes || []) {
    const id = String(lane?.sourceId || "");
    if (!id || this.gradientPlayheadPublish.has(id)) continue;
    let ptr = 0;
    try { ptr = ptrOf(this.nativeGraphHandle, this.fnv1aHash32(id), NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_PHASE01) | 0; } catch (_e) { ptr = 0; }
    if (!(ptr > 0)) continue;
    const frames = Math.max(1, (this.lastNativeBlockFrames | 0) || 128);
    const v = new Float64Array(native.memory.buffer, ptr, frames)[frames - 1];
    if (Number.isFinite(v)) this.gradientPlayheadPublish.set(id, { gradientId: String(lane.gradientId || ""), value: v });
  }
};

// Pitch Mutator knob lane: hand each Mutator's lane table and target to the native graph. The engine evaluates it every block from the
// Mutator's smoothed playhead and adds it to the target Control AFTER the target's own smoother (graph_engine.cpp Control.laneUnit), so the
// target moves with the playhead's final value and never chases the offset. Host only: no lane math here.
NodeLiveAudioProcessor.prototype.syncNativeMutatorLanes = function syncNativeMutatorLanes() {
  const native = this.nativeGraph;
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) return;
  if (!native?.soemdsp_graph_set_mutator_lane || !native?.soemdsp_graph_mutator_lane_lut_ptr
    || !native?.soemdsp_graph_mutator_lane_add_target || !native.memory?.buffer) {
    return;
  }
  const nodes = this.nodes;
  if (!nodes || typeof nodes.values !== "function") return;
  const handle = this.nativeGraphHandle;
  const voiceLanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  for (const node of nodes.values()) {
    if (!node || node.type !== "pitchMutator") continue;
    const mutHash = this.fnv1aHash32(node.id);
    try {
      native.soemdsp_graph_set_mutator_gate?.(handle, mutHash, this.mutatorKeyboardGates?.get?.(String(node.id)) || 0);
    } catch (_e) { /* retry on plan sync */ }
    const lane = node._mutatorLane;
    const target = lane && lane.valid && lane.table && lane.table.length >= 128 ? lane.target : null;
    const targetNode = target ? this.nodes.get(String(target.nodeId)) : null;
    const paramId = targetNode ? this.lookupNativeParamId(String(targetNode.type || ""), String(target.paramKey || "")) : null;
    if (target && !Number.isFinite(paramId)) {
      // A bound knob the native graph has no Control for is a bug to show, not to hide.
      if (this._mutatorLaneErrorFor !== `${node.id}:${target.nodeId}:${target.paramKey}`) {
        this._mutatorLaneErrorFor = `${node.id}:${target.nodeId}:${target.paramKey}`;
        try { console.error(`Pitch Mutator lane: ${target.nodeId} / ${target.paramKey} has no native Control`); } catch (_e) { /* worklet console */ }
        try { this.port?.postMessage?.({ type: "error", message: `Pitch Mutator lane: ${target.nodeId} / ${target.paramKey} has no native Control` }); } catch (_e) { /* no port */ }
      }
    }
    const valid = !!(target && Number.isFinite(paramId));
    let ok = 0;
    try {
      ok = native.soemdsp_graph_set_mutator_lane(handle, mutHash, valid ? paramId : 0, valid ? 1 : 0,
        valid ? this.fnv1aHash32(String(target.nodeId)) : 0) | 0;
    } catch (_e) { ok = 0; }
    if (!ok || !valid) continue;
    // Voice clones of the target follow the same lane.
    for (const vl of voiceLanes) {
      if (String(vl?.baseId || "") !== String(target.nodeId)) continue;
      const ids = vl.voiceIds || [];
      for (let v = 1; v < ids.length; v += 1) {
        try { native.soemdsp_graph_mutator_lane_add_target(handle, mutHash, this.fnv1aHash32(String(ids[v]))); } catch (_e) { /* pool full */ }
      }
    }
    let ptr = 0;
    try { ptr = native.soemdsp_graph_mutator_lane_lut_ptr(handle, mutHash) | 0; } catch (_e) { ptr = 0; }
    if (!(ptr > 0)) continue;
    try {
      new Float32Array(native.memory.buffer, ptr, 128).set(lane.table.length === 128 ? lane.table : lane.table.subarray(0, 128));
    } catch (_e) { /* keep the previous table */ }
  }
};

// Pitch Mutator: the smoothed playhead Hz the native engine evaluated the lane from, relayed on the data bus as PlayheadHz (the page's knob and
// chip paint use it). Read only; no audio math here.
NodeLiveAudioProcessor.prototype.syncNativeMutatorPlayheadPublish = function syncNativeMutatorPlayheadPublish() {
  const read = this.nativeGraph?.soemdsp_graph_mutator_playhead_hz;
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle || typeof read !== "function") return;
  if (!this.mutatorPlayheadPublish) this.mutatorPlayheadPublish = new Map();
  const live = new Set();
  for (const [id, node] of this.nodes || []) {
    if (!node || node.type !== "pitchMutator") continue;
    live.add(id);
    let hz = -1;
    try { hz = Number(read(this.nativeGraphHandle, this.fnv1aHash32(id))); } catch (_e) { hz = -1; }
    this.mutatorPlayheadPublish.set(id, Number.isFinite(hz) ? hz : -1);
  }
  for (const id of [...this.mutatorPlayheadPublish.keys()]) if (!live.has(id)) this.mutatorPlayheadPublish.delete(id);
};

NodeLiveAudioProcessor.prototype.createVibratoGeneratorState = function createVibratoGeneratorState() {
  return { nativeHandle: 0, lastReset: 0 };
};

NodeLiveAudioProcessor.prototype.destroyVibratoGeneratorNativeState =
  function destroyVibratoGeneratorNativeState(state) {
    if (state?.nativeHandle && this.nativeVibratoGenerator?.soemdsp_vibrato_generator_destroy) {
      this.nativeVibratoGenerator.soemdsp_vibrato_generator_destroy(state.nativeHandle);
      state.nativeHandle = 0;
    }
  };

NodeLiveAudioProcessor.prototype.createWowAndFlutterState = function createWowAndFlutterState() {
  return { nativeHandle: 0, lastReset: 0 };
};

NodeLiveAudioProcessor.prototype.destroyWowAndFlutterNativeState =
  function destroyWowAndFlutterNativeState(state) {
    if (state?.nativeHandle && this.nativeWowAndFlutter?.soemdsp_wow_and_flutter_destroy) {
      this.nativeWowAndFlutter.soemdsp_wow_and_flutter_destroy(state.nativeHandle);
      state.nativeHandle = 0;
    }
  };

/**
 * Pull RobinSupersaw detune-face lines (X=±0.5oct map, pan RGB) into
 * robinSupersawStates for the scope → data-bus Phases relay (reuses hypersawBurn).
 */
NodeLiveAudioProcessor.prototype.syncNativeEnsemblePublish =
  function syncNativeEnsemblePublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    if (!handleFn) {
      return;
    }
    if (!this.ensemblePublish) {
      this.ensemblePublish = new Map();
    }
    const live = new Set();
    for (const [id, node] of this.nodes || []) {
      const kind = String(node?.type || "");
      const ens = kind === "ensemble";
      const cho = kind === "chorus";
      const sab = kind === "reverbEffect" || kind === "sabrinaReverbOriginal";
      // Early Reflections: per-tap x in [0,1] + side (-1 L / +1 R / 0 both), native-computed.
      const er = kind === "earlyReflections";
      // Ping Pong Delay: two taps (L red / R blue), live delay incl. LFO wobble.
      const pp = kind === "pingPongDelay";
      if (!ens && !cho && !sab && !er && !pp) {
        continue;
      }
      if (pp) {
        const ppCount = native.soemdsp_ping_pong_delay_voice_count;
        const ppDelay = native.soemdsp_ping_pong_delay_voice_delay;
        const ppPan = native.soemdsp_ping_pong_delay_voice_pan;
        if (!ppCount || !ppDelay || !ppPan) continue;
        live.add(id);
        let h = 0;
        try { h = handleFn(this.nativeGraphHandle, this.fnv1aHash32(id)) | 0; } catch (_e) { h = 0; }
        if (!(h > 0)) continue;
        let c = 0;
        try { c = ppCount(h) | 0; } catch (_e) { c = 0; }
        if (c > 3) c = 3;
        const phases = new Array(Math.max(0, c));
        const pans = new Array(Math.max(0, c));
        const amplitudes = new Array(Math.max(0, c));
        for (let i = 0; i < c; i += 1) {
          // delay is already a 0..1 fraction of the 2 s drawer axis.
          phases[i] = Number(ppDelay(h, i));
          pans[i] = Number(ppPan(h, i)) > 0.5 ? 1 : -1;
          amplitudes[i] = 1;
        }
        this.ensemblePublish.set(id, { phases, pans, amplitudes });
        continue;
      }
      if (er) {
        const erCount = native.soemdsp_exponential_delay_voice_count;
        const erDelay = native.soemdsp_exponential_delay_voice_delay;
        const erPan = native.soemdsp_exponential_delay_voice_pan;
        if (!erCount || !erDelay || !erPan) continue;
        live.add(id);
        let h = 0;
        try { h = handleFn(this.nativeGraphHandle, this.fnv1aHash32(id)) | 0; } catch (_e) { h = 0; }
        if (!(h > 0)) continue;
        let c = 0;
        try { c = erCount(h) | 0; } catch (_e) { c = 0; }
        if (c > 32) c = 32;
        const phases = new Array(Math.max(0, c));
        const pans = new Array(Math.max(0, c));
        const amplitudes = new Array(Math.max(0, c));
        for (let i = 0; i < c; i += 1) {
          phases[i] = Number(erDelay(h, i));
          pans[i] = Number(erPan(h, i));
          amplitudes[i] = 1;
        }
        this.ensemblePublish.set(id, { phases, pans, amplitudes });
        continue;
      }
      const countFn = sab
        ? native.soemdsp_sabrina_reverb_voice_count
        : (ens ? native.soemdsp_ensemble_voice_count : native.soemdsp_chorus_voice_count);
      const delayFn = sab
        ? native.soemdsp_sabrina_reverb_voice_delay
        : (ens ? native.soemdsp_ensemble_voice_delay : native.soemdsp_chorus_voice_delay);
      const panFn = sab
        ? native.soemdsp_sabrina_reverb_voice_pan
        : (ens ? native.soemdsp_ensemble_voice_pan : native.soemdsp_chorus_voice_pan);
      if (!countFn || !delayFn || !panFn) {
        continue;
      }
      live.add(id);
      const hash = this.fnv1aHash32(id);
      let handle = 0;
      try {
        handle = handleFn(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        handle = 0;
      }
      if (!(handle > 0)) {
        continue;
      }
      let n = 0;
      try {
        n = countFn(handle) | 0;
      } catch (_e) {
        n = 0;
      }
      if (n < 1) {
        this.ensemblePublish.set(id, sab
          ? { phases: [], pans: [], amplitudes: [] }
          : { delays: [], pans: [] });
        continue;
      }
      if (n > 16) n = 16;
      if (sab && n > 14) n = 14;
      const delays = new Array(n);
      const pans = new Array(n);
      const amplitudes = sab ? new Array(n) : null;
      for (let i = 0; i < n; i += 1) {
        try {
          delays[i] = Number(delayFn(handle, i));
        } catch (_e) {
          delays[i] = 0.5;
        }
        try {
          const pan01 = Number(panFn(handle, i));
          pans[i] = sab ? ((pan01 > 0.5) ? 1 : -1) : pan01;
        } catch (_e) {
          pans[i] = sab ? 0 : 0.5;
        }
        if (amplitudes) amplitudes[i] = 1;
      }
      this.ensemblePublish.set(id, sab
        ? { phases: delays, pans, amplitudes }
        : { delays, pans });
    }
    for (const id of [...this.ensemblePublish.keys()]) {
      if (!live.has(id)) {
        this.ensemblePublish.delete(id);
      }
    }
  };

/**
 * Filter faces: effective cutoff / center Hz the native DSP used on the last
 * processed sample while ƒ is wired (-1 when not wired, face follows the knob).
 * Relayed on the data bus as EffectiveHz. No audio math here.
 */
NodeLiveAudioProcessor.NATIVE_GRAPH_EFFECTIVE_HZ_TYPES = new Set([
  "ladderFilter", "tb303Filter", "modeResonator", "cookbookFilter", "butterworth", "linkwitzRiley", "bessel", "chebyshev", "elliptic", "papoulisFilter", "bandpass", "allpass", "lowpass", "highpass", "eqFilter", "combResonator", "combPluck", "passiveFilter", "activeFilter", "flowerChildFilterRev3", "formantFilter",
]);
// Multi-cutoff types also publish HPF as EffectiveLoHz (EffectiveHz = LPF).
NodeLiveAudioProcessor.NATIVE_GRAPH_EFFECTIVE_LO_HZ_TYPES = new Set(["passiveFilter", "activeFilter"]);
NodeLiveAudioProcessor.prototype.syncNativeEffectiveHzPublish =
  function syncNativeEffectiveHzPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const read = this.nativeGraph?.soemdsp_graph_node_effective_hz;
    if (typeof read !== "function") {
      return;
    }
    if (!this.effectiveHzPublish) {
      this.effectiveHzPublish = new Map();
    }
    if (!this.effectiveLoHzPublish) {
      this.effectiveLoHzPublish = new Map();
    }
    const readLo = this.nativeGraph?.soemdsp_graph_node_effective_lo_hz;
    const loTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_EFFECTIVE_LO_HZ_TYPES;
    const types = NodeLiveAudioProcessor.NATIVE_GRAPH_EFFECTIVE_HZ_TYPES;
    const live = new Set();
    for (const [id, node] of this.nodes || []) {
      if (!types.has(String(node?.type || ""))) {
        continue;
      }
      live.add(id);
      let hz = -1;
      try { hz = Number(read(this.nativeGraphHandle, this.fnv1aHash32(id))); } catch (_e) { hz = -1; }
      this.effectiveHzPublish.set(id, Number.isFinite(hz) ? hz : -1);
      if (readLo && loTypes.has(String(node?.type || ""))) {
        let lo = -1;
        try { lo = Number(readLo(this.nativeGraphHandle, this.fnv1aHash32(id))); } catch (_e) { lo = -1; }
        this.effectiveLoHzPublish.set(id, Number.isFinite(lo) ? lo : -1);
      }
    }
    for (const id of [...this.effectiveHzPublish.keys()]) {
      if (!live.has(id)) this.effectiveHzPublish.delete(id);
    }
    for (const id of [...this.effectiveLoHzPublish.keys()]) {
      if (!live.has(id)) this.effectiveLoHzPublish.delete(id);
    }
  };

/**
 * Softpop face: read + clear the native per-sample |fInst| histogram (log
 * 20 Hz..20 kHz) and the model / centre / Q into softpopPublish for the
 * data-bus relay (SoftpopBins, SoftpopInfo). No audio math here.
 */
NodeLiveAudioProcessor.prototype.syncNativeSoftpopPublish =
  function syncNativeSoftpopPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    if (!handleFn) {
      return;
    }
    // Softpop Oscillator and Softpop Filter export the same display API.
    const apis = new Map();
    for (const [type, prefix] of [["softpopOscillator", "soemdsp_softpop_oscillator"], ["softpopFilter", "soemdsp_softpop_filter"], ["softpop2", "soemdsp_softpop2"]]) {
      const api = {
        count: native?.[`${prefix}_display_bin_count`],
        bin: native?.[`${prefix}_display_bin`],
        take: native?.[`${prefix}_display_take`],
        info: native?.[`${prefix}_display_info`],
      };
      if (api.count && api.bin && api.take && api.info) apis.set(type, api);
    }
    if (!apis.size) {
      return;
    }
    if (!this.softpopPublish) {
      this.softpopPublish = new Map();
    }
    const live = new Set();
    for (const [id, node] of this.nodes || []) {
      const api = apis.get(String(node?.type || ""));
      if (!api) {
        continue;
      }
      const nBins = api.count() | 0;
      let handle = 0;
      try {
        handle = handleFn(this.nativeGraphHandle, this.fnv1aHash32(id)) | 0;
      } catch (_e) {
        handle = 0;
      }
      if (!(handle > 0) || !(nBins > 0)) {
        continue;
      }
      live.add(id);
      const bins = new Float32Array(nBins);
      for (let i = 0; i < nBins; i += 1) {
        bins[i] = api.bin(handle, i);
      }
      const count = api.take(handle);
      const info = [];
      for (let k = 0; k < 7; k += 1) {
        info.push(Number(api.info(handle, k)));
      }
      info.push(Number(count));
      this.softpopPublish.set(id, { bins, info });
    }
    for (const id of [...this.softpopPublish.keys()]) {
      if (!live.has(id)) {
        this.softpopPublish.delete(id);
      }
    }
  };

NodeLiveAudioProcessor.prototype.syncNativeRobinSupersawPublish =
  function syncNativeRobinSupersawPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const countFn = native?.soemdsp_robin_supersaw_voice_count
      || this.nativeRobinSupersaw?.soemdsp_robin_supersaw_voice_count;
    const xFn = native?.soemdsp_robin_supersaw_voice_x
      || this.nativeRobinSupersaw?.soemdsp_robin_supersaw_voice_x;
    const panFn = native?.soemdsp_robin_supersaw_voice_pan
      || this.nativeRobinSupersaw?.soemdsp_robin_supersaw_voice_pan;
    const ampFn = native?.soemdsp_robin_supersaw_voice_amp
      || this.nativeRobinSupersaw?.soemdsp_robin_supersaw_voice_amp;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    if (!countFn || !xFn || !handleFn) return;
    if (!this.robinSupersawStates) this.robinSupersawStates = new Map();

    for (const [id, node] of this.nodes || []) {
      if (String(node?.type || "") !== "robinSupersaw") continue;
      const state = this.robinSupersawStates.get(id) || { nativeHandle: 0 };
      this.robinSupersawStates.set(id, state);
      const hash = this.fnv1aHash32(id);
      let handle = 0;
      try {
        handle = handleFn(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        handle = 0;
      }
      if (!(handle > 0)) continue;
      let n = 0;
      try {
        n = countFn(handle) | 0;
      } catch (_e) {
        n = 0;
      }
      if (n < 1) {
        state.lastVoicePhases = [];
        state.lastVoiceAmplitudes = [];
        state.lastVoicePans = [];
        continue;
      }
      if (n > 256) n = 256;
      const voicePhases = new Array(n);
      const voiceAmplitudes = new Array(n);
      const voicePans = new Array(n);
      for (let i = 0; i < n; i++) {
        try {
          const x = Number(xFn(handle, i));
          // 0 is a valid face X (wrap edge). Do not coalesce with || 0.5.
          voicePhases[i] = Number.isFinite(x) ? x : 0.5;
        } catch (_e) {
          voicePhases[i] = 0.5;
        }
        try {
          const pan = panFn ? Number(panFn(handle, i)) : 0;
          voicePans[i] = Number.isFinite(pan) ? pan : 0;
        } catch (_e) {
          voicePans[i] = 0;
        }
        try {
          const amp = ampFn ? Number(ampFn(handle, i)) : 1;
          voiceAmplitudes[i] = Number.isFinite(amp) ? amp : 1;
        } catch (_e) {
          voiceAmplitudes[i] = 1;
        }
      }
      state.lastVoicePhases = voicePhases;
      state.lastVoiceAmplitudes = voiceAmplitudes;
      state.lastVoicePans = voicePans;
    }
  };

NodeLiveAudioProcessor.prototype.syncNativeHyperpluckPublish =
  function syncNativeHyperpluckPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const countFn = native?.soemdsp_hyperpluck_voice_count;
    const xFn = native?.soemdsp_hyperpluck_voice_x;
    const panFn = native?.soemdsp_hyperpluck_voice_pan;
    const ampFn = native?.soemdsp_hyperpluck_voice_amp;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    if (!countFn || !xFn || !handleFn) return;
    if (!this.hyperpluckStates) this.hyperpluckStates = new Map();

    for (const [id, node] of this.nodes || []) {
      if (String(node?.type || "") !== "hyperpluck") continue;
      const state = this.hyperpluckStates.get(id) || { nativeHandle: 0 };
      this.hyperpluckStates.set(id, state);
      const hash = this.fnv1aHash32(id);
      let handle = 0;
      try {
        handle = handleFn(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        handle = 0;
      }
      if (!(handle > 0)) continue;
      let n = 0;
      try {
        n = countFn(handle) | 0;
      } catch (_e) {
        n = 0;
      }
      if (n < 1) {
        state.lastVoicePhases = [];
        state.lastVoiceAmplitudes = [];
        state.lastVoicePans = [];
        continue;
      }
      if (n > 256) n = 256;
      const voicePhases = new Array(n);
      const voiceAmplitudes = new Array(n);
      const voicePans = new Array(n);
      for (let i = 0; i < n; i++) {
        try {
          const x = Number(xFn(handle, i));
          voicePhases[i] = Number.isFinite(x) ? x : 0.5;
        } catch (_e) {
          voicePhases[i] = 0.5;
        }
        try {
          const pan = panFn ? Number(panFn(handle, i)) : 0;
          voicePans[i] = Number.isFinite(pan) ? pan : 0;
        } catch (_e) {
          voicePans[i] = 0;
        }
        try {
          const amp = ampFn ? Number(ampFn(handle, i)) : 1;
          voiceAmplitudes[i] = Number.isFinite(amp) ? amp : 1;
        } catch (_e) {
          voiceAmplitudes[i] = 1;
        }
      }
      state.lastVoicePhases = voicePhases;
      state.lastVoiceAmplitudes = voiceAmplitudes;
      state.lastVoicePans = voicePans;
    }
  };

/**
 * Meta Voices face preview: oldest Sustaining, else newest Releasing.
 * −1 = freeze last (no live voice).
 */
NodeLiveAudioProcessor.prototype.nativePreviewVoiceSlot = function nativePreviewVoiceSlot() {
  if (!this._nativeMetaVoiceLanes?.length) return -1;
  const native = this.nativeGraph;
  const h = this.ensureVoiceManager?.() | 0;
  if (!(h > 0) || !native) return -1;
  try {
    const sc = native.soemdsp_voice_manager_sustaining_count?.(h) | 0;
    if (sc > 0 && native.soemdsp_voice_manager_sustaining_at) {
      const slot = native.soemdsp_voice_manager_sustaining_at(h, 0) | 0;
      if (slot >= 0) return slot;
    }
    const rc = native.soemdsp_voice_manager_releasing_count?.(h) | 0;
    if (rc > 0 && native.soemdsp_voice_manager_releasing_at) {
      const slot = native.soemdsp_voice_manager_releasing_at(h, rc - 1) | 0;
      if (slot >= 0) return slot;
    }
  } catch (_e) { /* freeze */ }
  return -1;
};

/**
 * Authoring id → native clone id for the current preview slot.
 * null = this id is a voice-lane module and there is no live voice (freeze).
 */
NodeLiveAudioProcessor.prototype.nativeVoicePreviewSourceId = function nativeVoicePreviewSourceId(baseId) {
  const id = String(baseId || "");
  if (!id) return id;
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  let lane = null;
  for (let i = 0; i < lanes.length; i += 1) {
    if (String(lanes[i]?.baseId || "") === id) {
      lane = lanes[i];
      break;
    }
  }
  if (!lane) return id;
  const slot = this._previewVoiceSlot;
  if (!(slot >= 0)) return null;
  const ids = lane.voiceIds || [];
  if (slot < ids.length) return String(ids[slot] || id);
  return String(ids[0] || id);
};

/**
 * Pull Hypersaw / Hypersaw2 phase stems for the face (data-bus Phases relay).
 * Meta Voices: oldest Sustaining, else newest Releasing. None → freeze last.
 */
NodeLiveAudioProcessor.prototype.syncNativeHypersawPublish =
  function syncNativeHypersawPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    if (!handleFn) return;

    const publishFamily = (typeName, statesMap, createState, phaseFn, countFn, fracFn) => {
      if (!phaseFn || !statesMap) return;
      for (const [id, node] of this.nodes || []) {
        if (String(node?.type || "") !== typeName) continue;
        const state = statesMap.get(id) || createState?.() || { nativeHandle: 0 };
        statesMap.set(id, state);

        const ownedMeta = String(node?.ownerMetamoduleId || "");
        const sourceId = ownedMeta
          ? this.nativeVoicePreviewSourceId(id)
          : String(id);
        if (sourceId == null) continue; // no live voice — freeze last stems
        const hash = this.fnv1aHash32(sourceId);
        let handle = 0;
        try {
          handle = handleFn(this.nativeGraphHandle, hash) | 0;
        } catch (_e) {
          handle = 0;
        }
        // Clone missing → try authoring base.
        if (!(handle > 0) && sourceId !== id) {
          try {
            handle = handleFn(this.nativeGraphHandle, this.fnv1aHash32(id)) | 0;
          } catch (_e) {
            handle = 0;
          }
        }
        if (!(handle > 0)) continue;

        let n = 0;
        try {
          n = countFn ? (countFn(handle) | 0) : 0;
        } catch (_e) {
          n = 0;
        }
        if (n < 1) {
          const raw = Number(node?.params?.voices);
          n = Number.isFinite(raw) && raw > 0 ? Math.min(64, Math.ceil(raw - 1e-9)) : 7;
        }
        if (n < 1) continue;
        if (n > 64) n = 64;
        let lastFrac = 0;
        try {
          lastFrac = fracFn ? nodeGraphFiniteNumber(fracFn(handle)) : 0;
        } catch (_e) {
          lastFrac = 0;
        }
        let centerSide = 1;
        try {
          const rawCs = Number(node?.params?.centerSide);
          if (Number.isFinite(rawCs)) centerSide = rawCs;
          if (typeof this.readEffectiveParameter === "function") {
            const liveCs = Number(this.readEffectiveParameter(node, "centerSide", centerSide));
            if (Number.isFinite(liveCs)) centerSide = liveCs;
          }
        } catch (_e) {
          centerSide = 1;
        }
        const ampCenter = Math.min(2 - centerSide * 2, 1);
        const ampSide = Math.min(centerSide * 2, 1);
        const solo = n < 2;
        const voicePhases = new Array(n);
        const voiceAmplitudes = new Array(n);
        const voicePans = new Array(n);
        for (let i = 0; i < n; i++) {
          try {
            voicePhases[i] = nodeGraphFiniteNumber(phaseFn(handle, i));
          } catch (_e) {
            voicePhases[i] = 0;
          }
          const isCenter = i === 0;
          const base = (lastFrac > 0 && i === n - 1) ? lastFrac : 1;
          let amp = base * (isCenter ? (solo ? 1 : ampCenter) : (solo ? 1 : ampSide));
          // Keep stems visible for face preview (Center/Side can mute sides).
          if (!(amp > 0.05)) amp = 0.35;
          voiceAmplitudes[i] = amp;
          voicePans[i] = isCenter ? 0 : (((i - 1) % 2 === 0) ? -1 : 1);
        }
        state.lastVoicePhases = voicePhases;
        state.lastVoiceAmplitudes = voiceAmplitudes;
        state.lastVoicePans = voicePans;
      }
    };

    if (!this.hypersaw2States) this.hypersaw2States = new Map();
    publishFamily(
      "hypersaw2",
      this.hypersaw2States,
      this.createHypersaw2State?.bind(this) || (() => ({ nativeHandle: 0 })),
      native?.soemdsp_hypersaw2_voice_phase || this.nativeHypersaw2?.soemdsp_hypersaw2_voice_phase,
      native?.soemdsp_hypersaw2_voice_count || this.nativeHypersaw2?.soemdsp_hypersaw2_voice_count,
      native?.soemdsp_hypersaw2_voice_last_frac || this.nativeHypersaw2?.soemdsp_hypersaw2_voice_last_frac,
    );
  };

/**
 * Dark Velvet Reverb face telemetry: copy per-tap peak-hold levels (L/R)
 * from the graph-hosted native instance and reset the peaks. Runs at the
 * existing display-telemetry rate (postModuleScopeSnapshot / Simulation FPS).
 * Peak-hold is armed only while the node is in scopeCaptureNodeIds (visible face)
 * and NODE_LIVE_VELVET_TAP_LIVE_FLASH is true. Keep that flag in sync with
 * NODE_GRAPH_VELVET_TAP_LIVE_FLASH in node-graph-velvet-taps-display.js.
 */
const NODE_LIVE_VELVET_TAP_LIVE_FLASH = false;
NodeLiveAudioProcessor.prototype.syncNativeVelvetTapsPublish =
  function syncNativeVelvetTapsPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    const handleFn = native?.soemdsp_graph_node_native_handle;
    const setDisplay = native?.soemdsp_velvet_reverb_set_display;
    const takeFn = native?.soemdsp_velvet_reverb_take_levels;
    const ptrL = native?.soemdsp_velvet_reverb_levels_l;
    const ptrR = native?.soemdsp_velvet_reverb_levels_r;
    const countRFn = native?.soemdsp_velvet_reverb_levels_count_r;
    if (!handleFn || !setDisplay || !takeFn || !ptrL || !ptrR || !native?.memory?.buffer) return;
    if (!this.velvetTapsPublish) this.velvetTapsPublish = new Map();
    const capture = Array.isArray(this.scopeCaptureNodeIds) && this.scopeCaptureNodeIds.length
      ? new Set(this.scopeCaptureNodeIds.map((id) => String(id)))
      : null;
    for (const [id, node] of this.nodes || []) {
      if (String(node?.type || "") !== "velvetReverb") continue;
      const nodeId = String(id);
      const ownedMeta = String(node?.ownerMetamoduleId || "");
      const sourceId = ownedMeta
        ? this.nativeVoicePreviewSourceId(id)
        : nodeId;
      if (sourceId == null) continue;
      let handle = 0;
      try {
        handle = handleFn(this.nativeGraphHandle, this.fnv1aHash32(sourceId)) | 0;
      } catch (_e) {
        handle = 0;
      }
      if (!(handle > 0) && sourceId !== nodeId) {
        try {
          handle = handleFn(this.nativeGraphHandle, this.fnv1aHash32(nodeId)) | 0;
        } catch (_e) {
          handle = 0;
        }
      }
      if (!(handle > 0)) continue;
      const visible = NODE_LIVE_VELVET_TAP_LIVE_FLASH && Boolean(capture && capture.has(nodeId));
      try {
        setDisplay(handle, visible ? 1 : 0);
      } catch (_e) { /* leave prior arming */ }
      if (!visible) {
        this.velvetTapsPublish.delete(nodeId);
        continue;
      }
      let nL = 0;
      let nR = 0;
      try {
        nL = takeFn(handle) | 0;
      } catch (_e) {
        nL = 0;
      }
      try {
        nR = countRFn ? (countRFn() | 0) : 0;
      } catch (_e) {
        nR = 0;
      }
      if (nL < 0) nL = 0;
      if (nR < 0) nR = 0;
      if (nL > 4096) nL = 4096;
      if (nR > 4096) nR = 4096;
      const levelsL = new Float32Array(nL);
      const levelsR = new Float32Array(nR);
      try {
        const buf = native.memory.buffer;
        const pL = ptrL() >>> 0;
        const pR = ptrR() >>> 0;
        if (nL) levelsL.set(new Float64Array(buf, pL, nL));
        if (nR) levelsR.set(new Float64Array(buf, pR, nR));
      } catch (_e) { /* leave zeros */ }
      this.velvetTapsPublish.set(nodeId, { levelsL, levelsR });
    }
  };

/**
 * Copy native Yellow GraphPayload arrays into additiveGraphPublish for the
 * scope → main-thread data-bus face relay (harmonicLines, waveform, etc.).
 */
NodeLiveAudioProcessor.prototype.syncNativeYellowGraphPublish =
  function syncNativeYellowGraphPublish() {
    if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
      return;
    }
    const native = this.nativeGraph;
    if (
      !native?.soemdsp_graph_yellow_harmonics
      || !native?.soemdsp_graph_yellow_ratio_ptr
      || !native?.memory?.buffer
    ) {
      return;
    }
    const publish = this.additiveGraphPublish || (this.additiveGraphPublish = new Map());
    const yellow = new Set([
      "additiveGenerator",
      "additiveBubble",
      "additiveOut",
      "additiveLinearFilter",
      "additiveAnalogFilter",
      "additiveLadderFilter",
      "additiveFrequencySkew",
      "additiveSync",
      "additiveQuantizeFreq",
      "additiveQuantizePhase",
      "additivePan",
      "additivePhaseEntry",
      "additiveBlaster",
      "additiveDiffusor",
      "additiveNoisyFreq",
      "additiveNoisyPhase",
      "additiveNoisyPan",
      "additiveNoisyAmp",
    ]);
    const live = new Set();
    for (const [id, node] of this.nodes) {
      const type = String(node?.type || "");
      if (!yellow.has(type)) continue;
      const hash = this.fnv1aHash32(id);
      let H = 0;
      try {
        H = native.soemdsp_graph_yellow_harmonics(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        H = 0;
      }
      if (H < 1) {
        publish.delete(id);
        continue;
      }
      let rPtr = 0;
      let pPtr = 0;
      let aPtr = 0;
      let panPtr = 0;
      try {
        rPtr = native.soemdsp_graph_yellow_ratio_ptr(this.nativeGraphHandle, hash) | 0;
        pPtr = native.soemdsp_graph_yellow_phase_ptr?.(this.nativeGraphHandle, hash) | 0;
        aPtr = native.soemdsp_graph_yellow_amplitude_ptr?.(this.nativeGraphHandle, hash) | 0;
        panPtr = native.soemdsp_graph_yellow_pan_ptr?.(this.nativeGraphHandle, hash) | 0;
      } catch (_e) {
        publish.delete(id);
        continue;
      }
      if (!(rPtr > 0)) {
        publish.delete(id);
        continue;
      }
      // memory.grow can detach — always re-bind from current buffer.
      const buf = native.memory.buffer;
      const ratio = Array.from(new Float32Array(buf, rPtr, H));
      const phase = pPtr > 0 ? Array.from(new Float32Array(buf, pPtr, H)) : new Array(H).fill(0);
      const amplitude = aPtr > 0 ? Array.from(new Float32Array(buf, aPtr, H)) : new Array(H).fill(0);
      const pan = panPtr > 0 ? Array.from(new Float32Array(buf, panPtr, H)) : new Array(H).fill(0);
      const payload = {
        harmonics: H,
        ratio,
        phase,
        amplitude,
        pan,
      };
      if (type === "additiveOut") {
        const freq = Number(node?.params?.frequency);
        const amp = Number(node?.params?.amplitude);
        payload.frequencyHz = Number.isFinite(freq) ? freq : 100;
        payload.masterAmp = Number.isFinite(amp) ? amp : 0.35;
        payload.masterPhase = 0;
      }
      publish.set(String(id), payload);
      live.add(String(id));
    }
    for (const key of [...publish.keys()]) {
      if (!live.has(String(key))) publish.delete(key);
    }
  };

/**
 * True when every Yellow DSP node has a native opcode (A1+A2).
 * additiveImage stays passthrough-native via Graph copy (optional); if present
 * without a native id, keep sidecar. Currently Image is allowlisted as UC —
 * treat as sidecar-required until it has an id.
 */
NodeLiveAudioProcessor.prototype.nativeYellowGraphFullyNative =
  function nativeYellowGraphFullyNative() {
    if (!this.efficientProduct || !this.nativeGraphCompiled) return false;
    const nativeYellow = new Set([
      "additiveGenerator",
      "additiveBubble",
      "additiveOut",
      "additiveLinearFilter",
      "additiveAnalogFilter",
      "additiveLadderFilter",
      "additiveFrequencySkew",
      "additiveSync",
      "additiveQuantizeFreq",
      "additiveQuantizePhase",
      "additivePan",
      "additivePhaseEntry",
      "additiveBlaster",
      "additiveDiffusor",
      "additiveNoisyFreq",
      "additiveNoisyPhase",
      "additiveNoisyPan",
      "additiveNoisyAmp",
    ]);
    let sawYellow = false;
    for (const [, node] of this.nodes) {
      const type = String(node?.type || "");
      if (!type.startsWith("additive")
        || type === "curveEnvelopeMod"
        || type === "additiveOsc") {
        continue;
      }
      // additiveImage and any unknown additive* still need JS.
      if (!nativeYellow.has(type)) return false;
      sawYellow = true;
    }
    return sawYellow;
  };

/** @deprecated use nativeYellowGraphFullyNative */
NodeLiveAudioProcessor.prototype.nativeYellowGraphA1Only =
  function nativeYellowGraphA1Only() {
    return this.nativeYellowGraphFullyNative();
  };

/**
 * Music Player ◀◀ ▶▶ (5 s linear) and Scratch (0.156 s Papoulis) are Internal.
 * Force native smooth mode/type/time from the module definition so a missing
 * or global-defaulted paramMeta cannot silently drop the glide.
 */
NodeLiveAudioProcessor.prototype.ensureNativeAudioPlayerInternalSmoothing =
  function ensureNativeAudioPlayerInternalSmoothing(native, hash, cache, forceAll) {
    if (!native || !this.nativeGraphHandle || !hash) return;
    const P = NodeLiveAudioProcessor;
    const rate = Math.max(1, nodeGraphFiniteNumber(this.engineSampleRate || sampleRate, 44100));
    const specs = [
      {
        key: "phase",
        paramId: P.NATIVE_GRAPH_PARAM_SHAPE,
        mode: 0,
        type: 4, // papoulis
        timeSamples: Math.max(1, Math.round(0.156 * rate)),
      },
      {
        key: "playlistScrub",
        paramId: P.NATIVE_GRAPH_PARAM_SEED,
        mode: 0,
        type: 1, // linear (playlist writes); short so scrub stays responsive
        timeSamples: Math.max(1, Math.round(0.02 * rate)),
      },
    ];
    for (let i = 0; i < specs.length; i += 1) {
      const spec = specs[i];
      const modeKey = `${spec.key}__smoothMode`;
      const typeKey = `${spec.key}__smoothType`;
      const timeKey = `${spec.key}__smoothTime`;
      if (forceAll || cache[modeKey] !== spec.mode) {
        cache[modeKey] = spec.mode;
        this.pushNativeGraphSmoothMode(native, hash, spec.paramId, spec.mode);
      }
      if (forceAll || cache[typeKey] !== spec.type) {
        cache[typeKey] = spec.type;
        this.pushNativeGraphSmoothType(native, hash, spec.paramId, spec.type);
      }
      if (forceAll || cache[timeKey] !== spec.timeSamples) {
        cache[timeKey] = spec.timeSamples;
        this.pushNativeGraphSmoothTime(native, hash, spec.paramId, spec.timeSamples);
      }
    }
  };

/**
 * Upload Smooth/Step Graph face points into native curve kernels (≤32).
 * Mirrors phosphillator path / audioPlayer PCM: write SoA floats, set_points,
 * re-read memory.buffer after any grow. Face editing stays JS.
 */
NodeLiveAudioProcessor.prototype.syncNativeGraphCurvePoints = function syncNativeGraphCurvePoints() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_node_native_handle || !native.memory?.buffer) return;

  const cache = this._nativeGraphCurveCache || (this._nativeGraphCurveCache = new Map());
  const shapeIndex = (value) => {
    if (typeof nodeGraphSegmentShapeIndex === "function") {
      return nodeGraphSegmentShapeIndex(value);
    }
    const ids = (typeof NODE_GRAPH_SEGMENT_SHAPE_ENUM !== "undefined")
      ? NODE_GRAPH_SEGMENT_SHAPE_ENUM.slice()
      : ["linear", "rational", "exponential", "log", "smoothstep", "smootherstep", "hold"];
    if (Number.isFinite(Number(value)) && String(value).trim() !== "") {
      const index = Math.round(Number(value));
      if (index <= 0) return 1;
      return Math.max(1, Math.min(6, index));
    }
    let s = String(value || "").trim().toLowerCase();
    if (s === "linear") s = "rational";
    if (s === "logarithmic") s = "log";
    if (s === "smooth") s = "smoothstep";
    const idx = ids.indexOf(s);
    return idx > 0 ? idx : 1;
  };
  const normalizeNode = (value, index) => {
    const source = value && typeof value === "object" ? value : {};
    const fallback = index <= 0
      ? { c: 0, shape: "rational", x: 0, y: 0 }
      : { c: 0, shape: "rational", x: 1, y: 1 };
    const num = (v, fb, lo = -Infinity, hi = Infinity) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fb;
      return Math.max(lo, Math.min(hi, n));
    };
    return {
      c: num(source.c, fallback.c, -1, 1),
      shape: shapeIndex(source.shape ?? fallback.shape),
      x: num(source.x, fallback.x, 0, 1),
      y: num(source.y, fallback.y, -1, 1),
    };
  };
  const nodesForUpload = (node) => {
    const raw = Array.isArray(node?.graph?.nodes) && node.graph.nodes.length >= 2
      ? node.graph.nodes
      : [{ c: 0, shape: "rational", x: 0, y: 0 }, { c: 0, shape: "rational", x: 1, y: 1 }];
    let pts = raw.slice(0, 32).map((p, i) => normalizeNode(p, i));
    pts.sort((a, b) => a.x - b.x);
    if (Number(node?.params?.lockEndpointY) >= 0.5 && pts.length >= 2) {
      const anchorY = pts[0].y;
      pts[0] = { ...pts[0], y: anchorY };
      pts[pts.length - 1] = { ...pts[pts.length - 1], y: anchorY };
    }
    return pts;
  };
  const fingerprint = (pts) => pts.map((p) => `${p.x},${p.y},${p.c},${p.shape}`).join(";");

  for (const [nodeId, node] of this.nodes) {
    const type = String(node?.type || "");
    const isSmooth = type === "smoothGraph";
    const isStep = type === "stepGraph";
    if (!isSmooth && !isStep) continue;

    const hash = this.fnv1aHash32(nodeId);
    let handle = 0;
    try {
      handle = native.soemdsp_graph_node_native_handle(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      handle = 0;
    }
    if (!(handle > 0)) continue;

    const pts = nodesForUpload(node);
    const fp = fingerprint(pts);
    const prev = cache.get(nodeId);
    if (prev && prev.fp === fp && prev.type === type) continue;

    const setPoints = isSmooth
      ? native.soemdsp_smooth_graph_set_points
      : native.soemdsp_step_graph_set_points;
    const xPtrFn = isSmooth
      ? native.soemdsp_smooth_graph_points_x_ptr
      : native.soemdsp_step_graph_points_x_ptr;
    const yPtrFn = isSmooth
      ? native.soemdsp_smooth_graph_points_y_ptr
      : native.soemdsp_step_graph_points_y_ptr;
    if (typeof setPoints !== "function" || typeof xPtrFn !== "function") continue;

    let xPtr = 0;
    let yPtr = 0;
    let cPtr = 0;
    let shapePtr = 0;
    try {
      xPtr = xPtrFn(handle) | 0;
      yPtr = yPtrFn(handle) | 0;
      if (isStep) {
        cPtr = native.soemdsp_step_graph_points_c_ptr?.(handle) | 0;
        shapePtr = native.soemdsp_step_graph_points_shape_ptr?.(handle) | 0;
      }
    } catch (_e) {
      xPtr = 0;
    }
    if (!(xPtr > 0) || !(yPtr > 0)) continue;

    const n = pts.length;
    // memory.grow detaches old buffers — always re-read memory.buffer.
    const xs = new Float32Array(native.memory.buffer, xPtr, n);
    const ys = new Float32Array(native.memory.buffer, yPtr, n);
    for (let i = 0; i < n; i += 1) {
      xs[i] = pts[i].x;
      ys[i] = pts[i].y;
    }
    if (isStep && cPtr > 0 && shapePtr > 0) {
      const cs = new Float32Array(native.memory.buffer, cPtr, n);
      const ss = new Float32Array(native.memory.buffer, shapePtr, n);
      for (let i = 0; i < n; i += 1) {
        cs[i] = pts[i].c;
        ss[i] = pts[i].shape;
      }
    }
    let ok = 0;
    try {
      ok = setPoints(handle, n) | 0;
    } catch (_e) {
      ok = 0;
    }
    if (ok) cache.set(nodeId, { fp, type });
  }
};

/**
 * Fill audioPlayerMeter* from native graph outs so main-thread HUD / phosphor
 * scroll get phase+speed (JS worklet evaluator no longer runs in efficient).
 * Covers Music Player and Sample Player.
 */
NodeLiveAudioProcessor.prototype.updateNativeAudioPlayerMeters = function updateNativeAudioPlayerMeters() {
  const ids = Array.isArray(this.audioPlayerNodeIds) && this.audioPlayerNodeIds.length
    ? this.audioPlayerNodeIds
    : [...(this.nodes?.keys?.() || [])].filter((id) => {
      const t = this.nodes.get(id)?.type;
      return t === "audioPlayer" || t === "samplePlayer";
    });
  if (!ids.length) return;

  if (!this.audioPlayerMeterSpeeds) {
    this.audioPlayerMeterSpeeds = Object.create(null);
  }
  if (!this.audioPlayerMeterPhases) {
    this.audioPlayerMeterPhases = Object.create(null);
  }

  const readNum = (node, key, fallback) => {
    const bag = node?.params || node?.parameters || {};
    const n = Number(bag[key]);
    return Number.isFinite(n) ? n : fallback;
  };

  // Prefer a player that still has PCM (matches old evaluator primary).
  let primaryId = "";
  for (let i = 0; i < ids.length; i += 1) {
    const id = String(ids[i] || "");
    if (!id) continue;
    const node = this.nodes?.get?.(id);
    const nodeType = String(node?.type || "");
    if (!node || (nodeType !== "audioPlayer" && nodeType !== "samplePlayer")) {
      continue;
    }

    const out = this.nodeOutputs?.get?.(id);
    const phase = Number(out?.Phase);
    const trigger = Number(out?.Trigger);
    this.audioPlayerMeterPhases[id] = Number.isFinite(phase) ? phase : 0;

    // Speed jack is live Pitch CV — not in nodeOutputs. Param covers the HUD
    // for the common case; CV still affects DSP via process_audio_player.
    let speed = readNum(node, "speed", 1);
    const speedKey = typeof this.inputKey === "function"
      ? this.inputKey(id, "Speed")
      : `${id}.Speed`;
    const speedConns = this.inputConnections?.get?.(speedKey);
    if (Array.isArray(speedConns) && speedConns.length) {
      let cv = 0;
      for (let c = 0; c < speedConns.length; c += 1) {
        const src = speedConns[c];
        if (!src) continue;
        const srcOut = this.nodeOutputs?.get?.(String(src.sourceNode || ""));
        if (!srcOut) continue;
        const sp = String(src.sourcePort || "");
        const v = Number(
          srcOut[sp]
          ?? srcOut.Out
          ?? srcOut.Bias
          ?? srcOut.Mono
          ?? srcOut.value,
        );
        if (Number.isFinite(v)) cv += v;
      }
      speed += cv;
    }
    if (nodeType === "audioPlayer") speed += readNum(node, "direction", 0);
    this.audioPlayerMeterSpeeds[id] = speed;

    const sampleId = String(node?.sample?.id || "");
    const hasPcm = Boolean(sampleId) && Boolean(this.samples?.get?.(sampleId));
    let reason = "engine off reset";
    if (!hasPcm) {
      reason = sampleId ? "engine waiting for sample" : "engine no sample id";
    } else if (nodeType === "samplePlayer") {
      const mode = Math.round(readNum(node, "mode", 0));
      reason = mode === 2 ? "engine looping" : (mode === 1 ? "engine hold" : "engine one-shot");
    } else {
      const transport = Math.round(readNum(node, "transport", 4));
      if (transport <= 0) {
        reason = "engine off reset";
      } else if (transport === 1) {
        reason = "engine stopped";
      } else if (transport === 2) {
        reason = "engine paused";
      } else if (trigger > 0.5) {
        reason = "engine complete";
      } else if (transport === 3) {
        reason = "engine looping";
      } else if (transport >= 4) {
        reason = "engine playing";
      }
    }

    if (!primaryId || hasPcm) {
      primaryId = id;
      this.audioPlayerMeterNodeId = id;
      this.audioPlayerMeterPhase = Number.isFinite(phase) ? phase : 0;
      this.audioPlayerMeterSpeed = speed;
      this.audioPlayerMeterReason = reason;
      this.audioPlayerMeterSampleId = sampleId;
    }
  }
};

NodeLiveAudioProcessor.prototype.invalidateNativeAudioPlayerPcmCache = function invalidateNativeAudioPlayerPcmCache(nodeIds = []) {
  const cache = this._nativeAudioPlayerPcmCache;
  if (!cache || typeof cache.delete !== "function") return;
  for (const id of nodeIds || []) cache.delete(String(id || ""));
};

/**
 * Copy Music Player / Sample Player planar PCM from this.samples
 * into native buffers (set_pcm + l_ptr/r_ptr). Re-binds after memory.grow.
 */
NodeLiveAudioProcessor.prototype.syncNativeAudioPlayerPcm = function syncNativeAudioPlayerPcm() {
  if (!this.efficientProduct || !this.nativeGraphCompiled || !this.nativeGraphHandle) {
    return;
  }
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_node_native_handle || !native.memory?.buffer) {
    return;
  }

  const cache = this._nativeAudioPlayerPcmCache || (this._nativeAudioPlayerPcmCache = new Map());
  const ids = Array.isArray(this.audioPlayerNodeIds) && this.audioPlayerNodeIds.length
    ? this.audioPlayerNodeIds
    : [...this.nodes.keys()].filter((id) => {
      const t = this.nodes.get(id)?.type;
      return t === "audioPlayer" || t === "samplePlayer";
    });

  for (let i = 0; i < ids.length; i += 1) {
    const nodeId = String(ids[i] || "");
    if (!nodeId) continue;
    const node = this.nodes.get(nodeId);
    const nodeType = String(node?.type || "");
    if (!node || (nodeType !== "audioPlayer" && nodeType !== "samplePlayer")) {
      continue;
    }

    const isSample = nodeType === "samplePlayer";
    const setPcm = isSample ? native.soemdsp_sample_player_set_pcm : native.soemdsp_audio_player_set_pcm;
    const lPtrFn = isSample ? native.soemdsp_sample_player_l_ptr : native.soemdsp_audio_player_l_ptr;
    const rPtrFn = isSample ? native.soemdsp_sample_player_r_ptr : native.soemdsp_audio_player_r_ptr;
    const clearPcm = isSample ? native.soemdsp_sample_player_clear_pcm : native.soemdsp_audio_player_clear_pcm;
    if (!setPcm || !lPtrFn) continue;

    const hash = this.fnv1aHash32(nodeId);
    let handle = 0;
    try {
      handle = native.soemdsp_graph_node_native_handle(this.nativeGraphHandle, hash) | 0;
    } catch (_e) {
      handle = 0;
    }
    if (!(handle > 0)) continue;

    const sampleId = String(node?.sample?.id || "");
    const sample = sampleId ? this.samples?.get?.(sampleId) : null;
    // Planar PCM only. A metadata-only sample can carry a huge `frames` count
    // with no channelData; using that allocated empty native buffers and left
    // the engine waiting / refused set_pcm.
    const frames = Math.max(
      0,
      sample?.channelData?.[0]?.length || 0,
      sample?.samples?.length || 0,
    ) | 0;
    const prev = cache.get(nodeId);

    if (!sample || frames < 2) {
      if (prev?.sampleId) {
        try { clearPcm?.(handle); } catch (_e) { /* ignore */ }
        cache.set(nodeId, { sampleId: "", frames: 0 });
      }
      continue;
    }

    if (prev && prev.sampleId === sampleId && prev.frames === frames) {
      continue;
    }

    const channelCount = Math.max(
      1,
      Number(sample.channels) || (Array.isArray(sample.channelData) ? sample.channelData.length : 1) || 1,
    ) | 0;
    const channels = channelCount >= 2 ? 2 : 1;
    const rate = Math.max(
      1,
      nodeGraphFiniteNumber(
        sample.sampleRate,
        nodeGraphFiniteNumber(this.engineSampleRate, nodeGraphFiniteNumber(sampleRate, 44100)),
      ),
    );

    let ok = 0;
    try {
      ok = setPcm(handle, frames, rate, channels) | 0;
    } catch (_e) {
      ok = 0;
    }
    if (!ok) {
      if (!prev || prev.error !== "set_pcm refused" || prev.refusedSample !== sampleId) {
        console.warn(`[soemdsp] ${nodeType} ${nodeId}: native set_pcm refused ${frames} frames x ${channels} ch (WASM memory full or over the frame cap); this track will be silent`);
      }
      cache.set(nodeId, { sampleId: "", frames: 0, error: "set_pcm refused", refusedSample: sampleId });
      continue;
    }

    let lPtr = 0;
    let rPtr = 0;
    try {
      lPtr = lPtrFn(handle) | 0;
      rPtr = rPtrFn?.(handle) | 0;
    } catch (_e) {
      lPtr = 0;
    }
    if (!(lPtr > 0)) {
      cache.set(nodeId, { sampleId: "", frames: 0, error: "l_ptr missing" });
      continue;
    }

    const leftSrc = sample.channelData?.[0] || sample.samples;
    if (!leftSrc || leftSrc.length < 2) {
      cache.set(nodeId, { sampleId: "", frames: 0, error: "no left pcm" });
      continue;
    }
    // memory.grow detaches old buffers — always re-read memory.buffer.
    new Float32Array(native.memory.buffer, lPtr, frames).set(
      leftSrc.length === frames ? leftSrc : leftSrc.subarray(0, frames),
    );
    if (channels >= 2 && rPtr > 0) {
      const rightSrc = sample.channelData?.[1] || leftSrc;
      new Float32Array(native.memory.buffer, rPtr, frames).set(
        rightSrc.length === frames ? rightSrc : rightSrc.subarray(0, frames),
      );
    }
    cache.set(nodeId, { sampleId, frames });
  }
};

/**
 * Rebuild the native graph from the current plan (DSP allowlist types only).
 * Returns true when compile succeeded.
 */
/** JS declares Portal →/← + title; C++ groups matching bus keys at compile. */
/** Bias stand-in for a keyboard/knob port, shared by signal cables and param mods. */

/** Knob/slider/buttons/wheels chase their Bias settings. Everyone else stays snapped. */
NodeLiveAudioProcessor.prototype.snapNativeHostCvFeederSmoothing = function snapNativeHostCvFeederSmoothing(
  native = this.nativeGraph,
  feeders = this._nativeHostCvFeeders,
) {
  if (!native || !this.nativeGraphHandle || !Array.isArray(feeders) || !feeders.length) return;
  const attOffsetParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
  for (let i = 0; i < feeders.length; i += 1) {
    const feed = feeders[i];
    const feedHash = feed?.hash || feed?.feedHash;
    if (!feedHash) continue;
    const spec = typeof this.hostCvFeederSmoothSpec === "function"
      ? this.hostCvFeederSmoothSpec(feed)
      : { mode: 3, type: 3, samples: 0 };
    this.pushNativeGraphSmoothType(native, feedHash, attOffsetParam, spec.type);
    this.pushNativeGraphSmoothMode(native, feedHash, attOffsetParam, spec.mode);
    this.pushNativeGraphSmoothTime(native, feedHash, attOffsetParam, spec.samples);
    feed._hostCvSmoothToken = `${spec.mode}\0${spec.type}\0${spec.samples}`;
  }
};

NodeLiveAudioProcessor.prototype.nativeHostCvFeederHash = function nativeHostCvFeederHash(srcId, srcPort) {
  const build = this._nativeHostFeederBuild;
  if (!build?.biasTypeId || !build.native || !this.nativeGraphHandle) return 0;
  const feedKey = `${srcId}\0${String(srcPort || "")}`;
  const existing = build.hostFeederHashByKey.get(feedKey);
  if (existing) {
    // A feeder kept from the previous wiring (surgical rewire seeds the map
    // from it) must be listed as in use, or the prune after compile removes
    // it: a port that only drives ParamModEdges (Keyboard Gate -> PolyBLEP
    // Amplitude) went dead on any rewire that reached this path. The cable
    // path does the same (see "Keep host Bias / Scale feeders").
    if (!build.hostFeeders.some((f) => (f?.hash | 0) === (existing | 0))) {
      build.hostFeeders.push({
        hash: existing,
        sourceNode: String(srcId),
        sourcePort: String(srcPort || ""),
        sampleBlock: this.nativeHostCvFeederKind(srcId, srcPort, build.biasTypeId).sampleBlock,
      });
    }
    return existing;
  }
  const feedId = `__hostCv:${srcId}:${String(srcPort || "")}`;
  const feedHash = this.fnv1aHash32(feedId);
  const feedKind = this.nativeHostCvFeederKind(srcId, srcPort, build.biasTypeId);
  const arc = build.native.soemdsp_graph_add_node(this.nativeGraphHandle, feedHash, feedKind.typeId) | 0;
  if (arc !== 0 && arc !== -3) return 0;
  build.hostFeederHashByKey.set(feedKey, feedHash);
  build.hostFeeders.push({
    hash: feedHash,
    sourceNode: String(srcId),
    sourcePort: String(srcPort || ""),
    sampleBlock: feedKind.sampleBlock,
  });
  // ParamModEdge-only cables (Momentary Bias -> PolyBLEP amplitude) create the
  // host Bias here — not via connectOne. Default Control is Internal with the
  // shared default time, so quantum set_param still chased even when every
  // Parameter Settings SOURCE and global time were Off. Match connectOne snap.
  const attOffsetParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
  this.pushNativeGraphSmoothType(build.native, feedHash, attOffsetParam, 3);
  this.pushNativeGraphSmoothMode(build.native, feedHash, attOffsetParam, 3);
  this.pushNativeGraphSmoothTime(build.native, feedHash, attOffsetParam, 0);
  return feedHash;
};

NodeLiveAudioProcessor.prototype.postPortalDebug = function postPortalDebug(where, extra) {
  const portals = [];
  if (this.nodes && typeof this.nodes.forEach === "function") {
    this.nodes.forEach((node, id) => {
      const type = String(node?.type || "");
      if (type !== "namedPortalIn" && type !== "namedPortalOut") return;
      portals.push({
        id: String(id),
        type,
        alias: (node?.alias || node?.portalTitle)
          ? String(node.alias || node.portalTitle)
          : null,
      });
    });
  }
  const wires = (Array.isArray(this._planConnections) ? this._planConnections : []).map((c) =>
    `${c?.sourceNode}.${c?.sourcePort} -> ${c?.destinationNode}.${c?.destinationPort}`);
  const mods = [];
  if (this.modulationConnections && typeof this.modulationConnections.forEach === "function") {
    this.modulationConnections.forEach((list, key) => {
      if (!Array.isArray(list)) return;
      for (let i = 0; i < list.length; i += 1) {
        const m = list[i];
        mods.push(`${m?.sourceNode}.${m?.sourcePort} -> ${key}`);
      }
    });
  }
  const feeders = (Array.isArray(this._nativeHostCvFeeders) ? this._nativeHostCvFeeders : []).map((f) =>
    `${f?.sourceNode}.${f?.sourcePort}`);
  const report = {
    where: String(where || ""),
    spliceFn: typeof nodeGraphSpliceNamedPortalCables === "function",
    setNamedPortal: typeof this.nativeGraph?.soemdsp_graph_set_named_portal === "function",
    compiled: Boolean(this.nativeGraphCompiled),
    efficient: this.efficientProduct !== false,
    status: String(this.nativeGraphStatus || ""),
    statusMessage: String(this.nativeGraphStatusMessage || ""),
    portals,
    wires,
    mods,
    feeders,
    ...(extra && typeof extra === "object" ? extra : {}),
  };
  try {
    this.port.postMessage({ type: "portalDebug", report });
  } catch (_e) { /* ignore */ }
};

/** Rewrite portal cables into the wires they stand for. Portals are not DSP nodes. */
NodeLiveAudioProcessor.prototype.applyNamedPortalSplice = function applyNamedPortalSplice() {
  if (typeof nodeGraphSpliceNamedPortalCables !== "function") return;
  const mods = [];
  if (this.modulationConnections && typeof this.modulationConnections.forEach === "function") {
    this.modulationConnections.forEach((list, key) => {
      const keyStr = String(key || "");
      const dot = keyStr.lastIndexOf(".");
      if (dot < 0 || !Array.isArray(list)) return;
      const dstId = keyStr.slice(0, dot);
      const param = keyStr.slice(dot + 1);
      for (let i = 0; i < list.length; i += 1) {
        const m = list[i];
        if (!m) continue;
        mods.push({
          sourceNode: m.sourceNode,
          sourcePort: m.sourcePort,
          destinationNode: dstId,
          destinationParam: param,
        });
      }
    });
  }
  const spliced = nodeGraphSpliceNamedPortalCables(
    this.nodes,
    this._planConnections,
    mods,
  );
  this._planConnections = spliced.connections;
  const map = new Map();
  for (let i = 0; i < spliced.modulations.length; i += 1) {
    const m = spliced.modulations[i];
    const k = `${m.destinationNode}.${m.destinationParam}`;
    const arr = map.get(k) || [];
    arr.push({ sourceNode: m.sourceNode, sourcePort: m.sourcePort });
    map.set(k, arr);
  }
  this.modulationConnections = map;
  this._planConnectionsByDst = null;
  this.postPortalDebug?.("after-splice");
};

NodeLiveAudioProcessor.prototype.bindNativeNamedPortalNode = function bindNativeNamedPortalNode(id, node, slot) {
  const native = this.nativeGraph;
  const set = native?.soemdsp_graph_set_named_portal;
  if (!this.nativeGraphHandle || typeof set !== "function") return false;
  const type = String(node?.type || "");
  const kind = type === "namedPortalIn" ? 1 : (type === "namedPortalOut" ? 2 : 0);
  if (!kind) return false;
  const title = String(node?.alias || "").trim().toLowerCase();
  const uni = String(node?.ownerMetamoduleId || "");
  const key = title ? (this.fnv1aHash32(`${uni}\0${title}\0${slot | 0}`) >>> 0) : 0;
  set(this.nativeGraphHandle, this.fnv1aHash32(String(id)), key, kind);
  return key !== 0;
};

NodeLiveAudioProcessor.prototype.bindNativeNamedPortals = function bindNativeNamedPortals() {
  let stamped = 0;
  if (this.nodes && typeof this.nodes.forEach === "function") {
    this.nodes.forEach((node, id) => {
      if (this.bindNativeNamedPortalNode(id, node, 0)) stamped += 1;
    });
  }
  const lanes = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  for (let li = 0; li < lanes.length; li += 1) {
    const lane = lanes[li];
    const t = String(lane?.type || "");
    if (t !== "namedPortalIn" && t !== "namedPortalOut") continue;
    const base = this.nodes?.get?.(lane.baseId);
    if (!base) continue;
    const ids = lane.voiceIds || [];
    for (let v = 1; v < ids.length; v += 1) {
      if (this.bindNativeNamedPortalNode(ids[v], base, v)) stamped += 1;
    }
  }
  this._nativeNamedPortalStampCount = stamped;
};

/**
 * Native out ports that only scopes / observers read (a 1D Plot on PolyBLEP Saw).
 * Observer cables and MOD ghosts need tap-masked shapes (PolyBLEP / BLIT)
 * even when the destination isn't on the native audio route.
 */
NodeLiveAudioProcessor.prototype.pushNativeGraphScopeTaps = function pushNativeGraphScopeTaps(
  native,
  connections,
  idSet,
  typeById,
  hashById,
) {
  if (!native?.soemdsp_graph_set_node_scope_taps || !this.nativeGraphHandle) return;
  const masks = new Map();
  const watch = (sourceNode, sourcePort) => {
    const src = String(sourceNode || "");
    if (!src || !idSet.has(src)) return;
    const type = typeById.get(src);
    if (type !== "polyBlep" && type !== "blit") return;
    const port = this.mapNativeGraphSrcPortId(sourcePort, type, src);
    if (!Number.isFinite(port) || port < 0 || port > 31) return;
    masks.set(src, ((masks.get(src) || 0) | (1 << port)) >>> 0);
  };
  const list = Array.isArray(connections) ? connections : [];
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    const src = String(c?.sourceNode || "");
    const dst = String(c?.destinationNode || "");
    if (!src || !idSet.has(src) || idSet.has(dst)) continue;
    watch(src, c.sourcePort);
  }
  this.modulationConnections?.forEach((mods) => {
    if (!Array.isArray(mods)) return;
    for (const modulation of mods) watch(modulation?.sourceNode, modulation?.sourcePort);
  });
  for (const observer of this.scopeCapturePorts || []) watch(observer?.sourceNode, observer?.sourcePort);
  for (const [id, type] of typeById) {
    if (type !== "polyBlep" && type !== "blit") continue;
    const hash = hashById.get(id);
    if (!hash) continue;
    native.soemdsp_graph_set_node_scope_taps(this.nativeGraphHandle, hash >>> 0, (masks.get(id) || 0) >>> 0);
  }
};

/**
 * Modules on any cable or MOD wire. Only these get audio-rate face rings
 * (scopes, and the MOD ghosts that read them). Full compile, the surgical
 * rewire and the in-place wire change all refresh it: when only the full
 * compile did, a module wired by an in-place edit (e.g. a new Slew Limiter
 * driving PolyBLEP Amplitude) published no samples and its ghost sat at 0.
 */
NodeLiveAudioProcessor.prototype.refreshNativeWiredNodeIds = function refreshNativeWiredNodeIds(connections) {
  const wiredIds = new Set();
  const list = Array.isArray(connections) ? connections : [];
  for (let ci = 0; ci < list.length; ci += 1) {
    const c = list[ci];
    const s = String(c?.sourceNode || "");
    const d = String(c?.destinationNode || "");
    if (s) wiredIds.add(s);
    if (d) wiredIds.add(d);
  }
  if (this.modulationConnections && typeof this.modulationConnections.forEach === "function") {
    this.modulationConnections.forEach((mods) => {
      if (!Array.isArray(mods)) return;
      for (let i = 0; i < mods.length; i += 1) {
        const m = mods[i];
        const s = String(m?.sourceNode || "");
        const d = String(m?.destinationNode || "");
        if (s) wiredIds.add(s);
        if (d) wiredIds.add(d);
      }
    });
  }
  this._nativeWiredNodeIds = wiredIds;
};

NodeLiveAudioProcessor.prototype.compileNativeGraphFromPlan = function compileNativeGraphFromPlan() {
  this.nativeGraphCompiled = false;
  this._nativeGraphTopologyKey = "";
  this.nativeGraphBlockViews = null;
  this.nativeGraphPortViewCache = null;
  this._nativeGraphParamCache = null;
  this._patchHasMetamodule = null;
  // Compile rebuilds native Controls at C++ defaults — next param sync is cold.
  this._nativeGraphParamCacheCold = true;

  if (!this.efficientProduct) {
    return false;
  }
  if (!this.nativeGraphExportsReady()) {
    this.postNativeGraphStatus("missing", "graph_engine exports not loaded");
    return false;
  }

  const native = this.nativeGraph;
  if (!this.nativeGraphHandle) {
    try {
      this.nativeGraphHandle = native.soemdsp_graph_create() | 0;
    } catch (_e) {
      this.nativeGraphHandle = 0;
    }
  }
  if (!this.nativeGraphHandle) {
    this.postNativeGraphStatus("error", "soemdsp_graph_create failed");
    return false;
  }

  try {
    // Graph owns the only native DSP instances in efficient mode.
    this.releaseEfficientLegacyNativeHandles();

    this._nativeMetaVoiceSlotsBound = false;
    native.soemdsp_graph_clear(this.nativeGraphHandle);
    native.soemdsp_graph_set_sample_rate(
      this.nativeGraphHandle,
      nodeGraphFiniteNumber(this.engineSampleRate, nodeGraphFiniteNumber(nodeGraphFiniteNumber(this.hostSampleRate, sampleRate), 44100)),
    );
    if (typeof this.applyNativeGraphPitchReference === "function") {
      this.applyNativeGraphPitchReference();
      this.applyNativeGraphDelayCompensation();
      this.applyNativeGraphTriggerLaw();
    }
    if (typeof this.applyNativeGraphSpeedLimit === "function") {
      this.applyNativeGraphSpeedLimit();
    }
    if (typeof this.applyNativeGraphHostTransport === "function") {
      this.applyNativeGraphHostTransport();
    }

    this.applyNamedPortalSplice?.();
    const audioTypes = NodeLiveAudioProcessor.NATIVE_GRAPH_TYPE_IDS;
    const nodes = [];
    const skipped = [];
    const addNativeNode = (id, type, params) => {
      const typeId = this.mapNativeGraphTypeId(type);
      if (!typeId || !Object.prototype.hasOwnProperty.call(audioTypes, type)) {
        return false;
      }
      const hash = this.fnv1aHash32(id);
      const rc = native.soemdsp_graph_add_node(this.nativeGraphHandle, hash, typeId) | 0;
      if (rc !== 0) {
        const poolMsg = rc === -5
          ? `native instance pool exhausted for ${id} (${type}) — skipped`
          : `add_node failed (${rc}) for ${id} (${type}) — skipped`;
        skipped.push(`${type}:${rc}`);
        this._nativeLastCapacityFailure = type;
        this.postNativeGraphStatus("warning", poolMsg);
        return false;
      }
      nodes.push({ id, hash, type, params: params || {} });
      const live = this.nodes?.get?.(id);
      if (live) this.bindNativeNamedPortalNode(id, live, 0);
      return true;
    };
    for (const [id, node] of this.nodes) {
      const type = String(node?.type || "");
      if (type === "namedPortalIn" || type === "namedPortalOut") continue;
      // Leftovers stay on the canvas (this.nodes) but must not run on the audio thread.
      if (!this.nativeGraphNodeIsReachable(id)) continue;
      if (!Object.prototype.hasOwnProperty.call(audioTypes, type)) {
        if (type) skipped.push(type);
        continue;
      }
      addNativeNode(id, type, node.params || {});
      if (type === "script" && native.soemdsp_graph_set_emo_counts) {
        const ins = Array.isArray(node.emoInputs) ? node.emoInputs.length : 0;
        const outs = Array.isArray(node.emoOutputs) ? node.emoOutputs.length : 0;
        const paramCount = Array.isArray(node.emoParamOrder) ? node.emoParamOrder.length : 0;
        native.soemdsp_graph_set_emo_counts(
          this.nativeGraphHandle,
          this.fnv1aHash32(id),
          ins,
          outs,
          paramCount,
        );
      }
    }
    // A Meta voice is one circuit: every owned module at the same slot
    // (Hypersaw + Ping + Filter + …). Cables inside the Meta stay inside
    // that circuit. Circuits only mix at Meta Out.
    const metaVoiceLanes = [];
    const META_VOICE_PORTAL_TYPES = new Set([
      "metamodule",
      "metamoduleIn",
      "metamoduleOut",
      "voiceFrequency",
      "voiceGate",
      "voiceTrigger",
      "voiceIdle",
    ]);
    const isOscPitchPort = (port) => {
      const p = String(port || "");
      return p === "f" || p === "ƒ" || p === "Frequency" || p === "Freq"
        || p === "0.1V/Oct" || p === "0.1v/Oct" || p === "Pitch";
    };
    for (const [metaId, metaNode] of this.nodes) {
      if (String(metaNode?.type || "") !== "metamodule") continue;
      const playmode = typeof nodeGraphMetamodulePlaymode === "function"
        ? nodeGraphMetamodulePlaymode(metaNode)
        : Math.round(Number(metaNode?.metamodule?.playmode) || 4);
      // Mono/Legato = 1 slot on authoring graph. Voices = Voice Count (incl. 1).
      const voiceCountRaw = typeof nodeGraphMetamoduleVoiceCount === "function"
        ? nodeGraphMetamoduleVoiceCount(metaNode)
        : Math.max(1, Math.min(32, Math.round(Number(metaNode?.metamodule?.voices) || 10)));
      const voiceCount = playmode === 4 ? voiceCountRaw : 1;
      if (!(voiceCount >= 1)) continue;
      const ownedVoiceIds = new Set();
      for (const [childId, child] of this.nodes) {
        if (String(child?.ownerMetamoduleId || "") !== String(metaId)) continue;
        const t = String(child?.type || "");
        if (!t || META_VOICE_PORTAL_TYPES.has(t)) continue;
        // Only clone types that exist in the native audio graph.
        if (!Object.prototype.hasOwnProperty.call(audioTypes, t)) continue;
        ownedVoiceIds.add(String(childId));
      }
      const wiredOwned = new Set();
      const markWired = (nid) => {
        const id = String(nid || "");
        if (ownedVoiceIds.has(id)) wiredOwned.add(id);
      };
      const planConns = Array.isArray(this._planConnections) ? this._planConnections : [];
      for (let pi = 0; pi < planConns.length; pi += 1) {
        markWired(planConns[pi]?.sourceNode);
        markWired(planConns[pi]?.destinationNode);
      }
      if (this.modulationConnections && typeof this.modulationConnections.forEach === "function") {
        this.modulationConnections.forEach((list, key) => {
          const keyStr = String(key || "");
          const dot = keyStr.lastIndexOf(".");
          if (dot >= 0) markWired(keyStr.slice(0, dot));
          if (!Array.isArray(list)) return;
          for (let mi = 0; mi < list.length; mi += 1) markWired(list[mi]?.sourceNode);
        });
      }
      for (const childId of ownedVoiceIds) {
        if (!wiredOwned.has(childId)) continue;
        const child = this.nodes.get(childId);
        if (!child) continue;
        const t = String(child?.type || "");
        const voiceIds = [childId];
        for (let v = 1; v < voiceCount; v += 1) {
          const vid = `${childId}__v${v}`;
          if (addNativeNode(vid, t, child.params || {})) {
            voiceIds.push(vid);
            this.bindNativeNamedPortalNode(vid, child, v);
          }
        }
        metaVoiceLanes.push({
          metaId: String(metaId),
          baseId: childId,
          voiceIds,
          type: t,
        });
      }
    }
    this._nativeMetaVoiceLanes = metaVoiceLanes;
    const voiceLaneByBase = new Map(metaVoiceLanes.map((l) => [l.baseId, l]));
    /** Expand authoring id → [id, id__v1, …] for any cloned owned module. */
    const expandVoiceIds = (id) => {
      const lane = voiceLaneByBase.get(String(id || ""));
      return lane ? lane.voiceIds : [String(id || "")];
    };
    // Back-compat alias used below / surgical sync.
    const expandOscIds = expandVoiceIds;
    /**
     * Inside a Meta, a cable is copied into every voice circuit (slot v ↔ slot v).
     * Never fan one circuit into another. Sum only when leaving to Meta Out.
     */
    const connectExpanded = (srcId, srcPort, dstId, dstPort) => {
      const srcLane = voiceLaneByBase.get(String(srcId || ""));
      const dstLane = voiceLaneByBase.get(String(dstId || ""));
      if (srcLane && dstLane && srcLane.metaId === dstLane.metaId) {
        const n = Math.min(srcLane.voiceIds.length, dstLane.voiceIds.length);
        for (let v = 0; v < n; v += 1) {
          if (!connectOne(srcLane.voiceIds[v], srcPort, dstLane.voiceIds[v], dstPort)) {
            return false;
          }
        }
        return true;
      }
      if (srcLane && !dstLane) {
        for (let v = 0; v < srcLane.voiceIds.length; v += 1) {
          if (!connectOne(srcLane.voiceIds[v], srcPort, dstId, dstPort)) return false;
        }
        return true;
      }
      if (!srcLane && dstLane) {
        const srcType = String(this.nodes?.get?.(srcId)?.type || "");
        if (srcType === "metamoduleIn") {
          for (let v = 0; v < dstLane.voiceIds.length; v += 1) {
            if (!connectOne(srcId, srcPort, dstLane.voiceIds[v], dstPort)) return false;
          }
          return true;
        }
        return connectOne(srcId, srcPort, dstLane.voiceIds[0], dstPort);
      }
      return connectOne(srcId, srcPort, dstId, dstPort);
    };

    // Never mark compiled with an empty DSP graph — that raced ahead of setPlan
    // (wasm apply while this.nodes was still empty) and left Live silent.
    if (!nodes.length) {
      this.nativeGraphCompiled = false;
      this._nativeGraphTopologyKey = "";
      const skipMsg = skipped.length ? ` skipped=${skipped.join(",")}` : "";
      this.postNativeGraphStatus(
        "idle",
        `nodes=0 (workletNodes=${this.nodes.size}${skipMsg})`,
      );
      return false;
    }

    const idSet = new Set(nodes.map((n) => n.id));
    const hashById = new Map(nodes.map((n) => [n.id, n.hash]));
    const typeById = new Map(nodes.map((n) => [n.id, n.type]));
    const planConnections = Array.isArray(this._planConnections) ? this._planConnections : [];
    // Keyboard/GridKeyboard Gate|Trigger mixer → expand Src→KB.Gate + KB.Gate→Dst
    // into Src→Dst native edges (key presses stay on host CV feeder).
    const connections = typeof this.expandControllerDigitalThruConnections === "function"
      ? this.expandControllerDigitalThruConnections(planConnections)
      : planConnections;
    this._planConnectionsByDst = null;
    this.ensurePlanConnectionsByDst();
    // Non-native sources (MIDI Keyboard, macros, …) cannot sit in the native
    // graph. Bridge each host→native cable with a Bias feeder whose offset is
    // written from nodeOutputs every quantum (see syncNativeHostCvFeeders).
    // Observer thru (Vector RGB X/Y/R/G/B, Spectrogram Thru, …): resolve past
    // the monitor to the real upstream so outs are dry passthrough, not silence.
    const hostFeeders = [];
    const hostFeederHashByKey = new Map();
    const biasTypeId = audioTypes.bias;
    this._nativeHostFeederBuild = { native, biasTypeId, hostFeeders, hostFeederHashByKey };
    const attOffsetParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET;
    const monoPort = NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO;
    const connectOne = (srcId, srcPort, dstId, dstPort) => {
      const srcType = String(this.nodes.get(String(srcId))?.type || "");
      const dstType = String(this.nodes.get(String(dstId))?.type || "");
      if (
        srcType === "namedPortalIn" || srcType === "namedPortalOut"
        || dstType === "namedPortalIn" || dstType === "namedPortalOut"
      ) {
        return true;
      }
      // Scan Grid H Sync / V Sync are read on the host (scope rings). The
      // kernel has no such port: unmapped, the cable would land on MONO (= R).
      if (dstType === "rasterRgb" && (dstPort === "H Sync" || dstPort === "V Sync")) {
        return true;
      }

      // Scale dest: 12-bit feeder (Pitch Quantizer / Turing / Degree).
      // Scale SOURCE into Keys / Arp Keys is a real cable — do not drop it.
      if (String(dstPort || "") === "Scale") {
        const scaleKey = `__scaleMask:${dstId}`;
        let scaleHash = hostFeederHashByKey.get(scaleKey);
        if (scaleHash) return true;
        if (!biasTypeId) return true;
        scaleHash = this.fnv1aHash32(scaleKey);
        const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, scaleHash, biasTypeId) | 0;
        if (arc !== 0) {
          this.postNativeGraphStatus("error", `scale feeder add_node failed (${arc}) ${scaleKey}`);
          return false;
        }
        hostFeederHashByKey.set(scaleKey, scaleHash);
        hostFeeders.push({
          hash: scaleHash,
          sourceNode: srcId,
          sourcePort: "Scale",
          destinationNode: dstId,
          scaleMaskFeeder: true,
        });
        this.pushNativeGraphSmoothType(native, scaleHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothMode(native, scaleHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothTime(native, scaleHash, attOffsetParam, 0);
        const crcScale = native.soemdsp_graph_connect(
          this.nativeGraphHandle,
          scaleHash,
          monoPort,
          hashById.get(dstId),
          this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
        ) | 0;
        if (crcScale !== 0) {
          this.postNativeGraphStatus(
            "error",
            `scale feeder connect failed (${crcScale}) Scale->${dstId}`,
          );
          return false;
        }
        return true;
      }

      if (idSet.has(srcId)) {
        const rc = native.soemdsp_graph_connect(
          this.nativeGraphHandle,
          hashById.get(srcId),
          this.mapNativeGraphSrcPortId(srcPort, typeById.get(srcId), srcId),
          hashById.get(dstId),
          this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
        ) | 0;
        if (rc !== 0) {
          this.postNativeGraphStatus("error", `connect failed (${rc}) ${srcId}->${dstId}`);
          return false;
        }
        return true;
      }
      if (!srcId || !biasTypeId) return true;
      const feedKey = `${srcId}\0${String(srcPort || "")}`;
      let feedHash = hostFeederHashByKey.get(feedKey);
      if (!feedHash) {
        const feedId = `__hostCv:${srcId}:${String(srcPort || "")}`;
        feedHash = this.fnv1aHash32(feedId);
        const feedKind = this.nativeHostCvFeederKind(srcId, srcPort, biasTypeId);
        const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, feedHash, feedKind.typeId) | 0;
        if (arc !== 0) {
          this.postNativeGraphStatus("error", `host feeder add_node failed (${arc}) ${feedId}`);
          return false;
        }
        hostFeederHashByKey.set(feedKey, feedHash);
        hostFeeders.push({
          hash: feedHash,
          sourceNode: srcId,
          sourcePort: String(srcPort || ""),
          sampleBlock: feedKind.sampleBlock,
        });
        // Snap — Frequency / CV must not chase Bias smoother.
        this.pushNativeGraphSmoothType(native, feedHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothMode(native, feedHash, attOffsetParam, 3);
        this.pushNativeGraphSmoothTime(native, feedHash, attOffsetParam, 0);
      }
      const crcHost = native.soemdsp_graph_connect(
        this.nativeGraphHandle,
        feedHash,
        monoPort,
        hashById.get(dstId),
        this.mapNativeGraphDstPortId(dstPort, typeById.get(dstId), dstId),
      ) | 0;
      if (crcHost !== 0) {
        this.postNativeGraphStatus(
          "error",
          `host feeder connect failed (${crcHost}) ${srcId}.${srcPort}->${dstId}`,
        );
        return false;
      }
      return true;
    };
    // Metamodule Amplitude inlet → VCA on Meta Out → outside edges only.
    const attTypeId = audioTypes.attenuverter;
    const attAmpParam = NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_AMPLITUDE;
    const metaAmpVcas = [];
    const metaAmpVcaByPortal = new Map();
    const ensureMetaAmpVca = (portalId, ownerMetaId) => {
      const pid = String(portalId || "");
      if (!pid || !attTypeId) return 0;
      let vcaHash = metaAmpVcaByPortal.get(pid);
      if (vcaHash) return vcaHash;
      const vcaId = `__metaAmp:${pid}`;
      vcaHash = this.fnv1aHash32(vcaId);
      const arc = native.soemdsp_graph_add_node(this.nativeGraphHandle, vcaHash, attTypeId) | 0;
      if (arc !== 0) {
        this.postNativeGraphStatus("error", `meta Amp VCA add_node failed (${arc}) ${vcaId}`);
        return 0;
      }
      // Offset 0; Amplitude driven every quantum from shell Amplitude inlet.
      this.pushNativeGraphParam(native, vcaHash, NodeLiveAudioProcessor.NATIVE_GRAPH_PARAM_ATT_OFFSET, 0);
      this.pushNativeGraphSmoothType(native, vcaHash, attAmpParam, 3);
      this.pushNativeGraphSmoothMode(native, vcaHash, attAmpParam, 3);
      this.pushNativeGraphSmoothTime(native, vcaHash, attAmpParam, 0);
      // Default unity until first feeder sync.
      this.pushNativeGraphParam(native, vcaHash, attAmpParam, 1);
      metaAmpVcaByPortal.set(pid, vcaHash);
      metaAmpVcas.push({
        hash: vcaHash,
        portalId: pid,
        metaId: String(ownerMetaId || ""),
        paramId: attAmpParam,
      });
      // Register as native for connectOne.
      idSet.add(vcaId);
      hashById.set(vcaId, vcaHash);
      typeById.set(vcaId, "attenuverter");
      return vcaHash;
    };

    for (const c of connections) {
      const src = String(c?.sourceNode || "");
      const dst = String(c?.destinationNode || "");
      if (!dst || !idSet.has(dst)) continue;
      const srcPort = String(c?.sourcePort || "");
      const dstPort = String(c?.destinationPort || "");
      const srcType = String(this.nodes.get(src)?.type || "");
      const dstType = String(this.nodes.get(dst)?.type || "");
      const pictureType = srcType === "imageBurn" || srcType === "rgbFractal" || srcType === "fbmField"
        || dstType === "imageBurn" || dstType === "rgbFractal" || dstType === "fbmField";
      const tvPort = srcPort === "rgba" || srcPort === "📺" || dstPort === "rgba" || dstPort === "📺";
      // Picture cables (rgba / TV) never carry audio. Raster RGB keeps its legacy
      // rgba->Saw alias, so it is the one exception outside the picture types.
      if (tvPort && (pictureType || (srcType !== "rasterRgb" && dstType !== "rasterRgb"))) continue;
      const resolved = this.resolveNativeGraphThruSources(src, srcPort, idSet, 0);
      if (!resolved.length) {
        // Thru with nothing upstream — leave destination unwired (silence).
        continue;
      }

      // Voice bus portals → dedicated per-lane Bias feeders (not a shared host CV).
      const srcPlanForBus = this.nodes.get(src);
      const srcBusType = String(srcPlanForBus?.type || "");
      if (
        srcBusType === "voiceFrequency"
        || srcBusType === "voiceGate"
        || srcBusType === "voiceTrigger"
      ) {
        continue;
      }
      // Internals already compiled as sealed voice circuits.
      const srcLaneSkip = voiceLaneByBase.get(src);
      const dstLaneSkip = voiceLaneByBase.get(dst);
      if (srcLaneSkip && dstLaneSkip && srcLaneSkip.metaId === dstLaneSkip.metaId) {
        continue;
      }

      // Group Amplitude inlet → VCA on Meta Out → outside. Metamodule has no Amp inlet.
      const srcPlanNode = this.nodes.get(src);
      let routeViaMetaAmp = false;
      let metaAmpPortalId = "";
      let metaAmpOwnerId = "";
      if (srcPlanNode?.type === "metamoduleOut") {
        metaAmpOwnerId = String(srcPlanNode.ownerMetamoduleId || "");
        const ownerNode = this.nodes.get(metaAmpOwnerId);
        const dstPlanNode = this.nodes.get(dst);
        const dstOwner = String(dstPlanNode?.ownerMetamoduleId || "");
        if (
          ownerNode?.type === "group"
          && metaAmpOwnerId
          && dstOwner !== metaAmpOwnerId
        ) {
          routeViaMetaAmp = true;
          metaAmpPortalId = src;
        }
      }

      if (routeViaMetaAmp && attTypeId) {
        const vcaHash = ensureMetaAmpVca(metaAmpPortalId, metaAmpOwnerId);
        if (!vcaHash) return false;
        const vcaId = `__metaAmp:${metaAmpPortalId}`;
        for (let r = 0; r < resolved.length; r += 1) {
          const item = resolved[r];
          // Poly Voices: every lane sums into Meta Out VCA (cloned → single).
          if (!connectExpanded(item.sourceNode, item.sourcePort, vcaId, "In")) {
            return false;
          }
        }
        if (!connectOne(vcaId, "Out", dst, dstPort)) {
          return false;
        }
        continue;
      }

      // Voices mode: per-lane pitch comes from Voice Frequency Bias feeders, not mono f.
      if (voiceLaneByBase.has(dst) && isOscPitchPort(dstPort)) {
        continue;
      }

      for (let r = 0; r < resolved.length; r += 1) {
        const item = resolved[r];
        // Both cloned → pair lanes; cloned→single sum; single→cloned fan.
        if (!connectExpanded(item.sourceNode, item.sourcePort, dst, dstPort)) {
          return false;
        }
      }
    }

    this.installNativeMetaVoiceBusFeeders({
      native,
      connections,
      idSet,
      hashById,
      typeById,
      removeOld: false,
    });
    this._nativeMetaAmpVcas = metaAmpVcas;
    this._nativeVoiceCircuitMods = 0;

    // Audio→param MOD = ParamModEdge (topo-orders S&H→…→atten→param before stamp).
    // Knob / keyboard stay on quantum set_param_mod when src is not in the native graph.
    if (typeof this.syncNativeGraphParams === "function") {
      this.syncNativeGraphParams(128, true);
    }
    if (typeof native.soemdsp_graph_clear_param_mod_edges === "function") {
      try {
        native.soemdsp_graph_clear_param_mod_edges(this.nativeGraphHandle);
          this._gradientLaneSig = null; // lanes went with the MOD edges
      } catch (_e) { /* older wasm */ }
    }
    const liveParamModKeys = new Set();
    const Pmod = NodeLiveAudioProcessor;
    const keyIds = Pmod.NATIVE_GRAPH_PARAM_KEY_IDS || {};
    const discrete = Pmod.NATIVE_GRAPH_DISCRETE_PARAMS || {};
    const zohOnlyTypes = new Set([
      "additiveOsc",
      "additiveGenerator",
      "additiveOut",
      "additiveBlaster",
      "additiveDiffusor",
      "additiveBubble",
      "additiveFrequencySkew",
      "additiveSync",
      "additiveNoisyFreq",
      "additiveNoisyPhase",
      "additiveNoisyPan",
      "additiveNoisyAmp",
      "additivePan",
      "additivePhaseEntry",
      "additiveQuantizeFreq",
      "additiveQuantizePhase",
      "additiveLinearFilter",
      "additiveAnalogFilter",
      "additiveLadderFilter",
    ]);
    const modsMap = this.modulationConnections;
    if (
      modsMap
      && typeof modsMap.forEach === "function"
      && typeof native.soemdsp_graph_add_param_mod_edge === "function"
    ) {
      modsMap.forEach((mods, modKey) => {
        const keyStr = String(modKey || "");
        const dot = keyStr.lastIndexOf(".");
        if (dot < 0) return;
        const dstId = keyStr.slice(0, dot);
        const paramKey = keyStr.slice(dot + 1);
        if (!idSet.has(dstId)) return;
        const dstType = String(typeById.get(dstId) || "");
        const continuousPitchManagerOverride = dstType === "pitchManager"
          && (paramKey === "octave" || paramKey === "semitones");
        const continuousFreqManagerOverride = dstType === "fm"
          && (paramKey === "octave" || paramKey === "semitones");
        if (discrete[paramKey] && !continuousPitchManagerOverride && !continuousFreqManagerOverride) return;
        if (zohOnlyTypes.has(dstType)) return;
        const paramId = this.requireNativeParamIdForMod(dstType, paramKey);
        if (!Number.isFinite(paramId)) return;
        if (!Array.isArray(mods)) return;
        for (let i = 0; i < mods.length; i += 1) {
          const m = mods[i];
          if (!m) continue;
          const rawSrcId = String(m.sourceNode || "");
          const rawSrcPort = String(m.sourcePort || "");
          if (!rawSrcId) continue;
          const resolved = this.resolveNativeGraphThruSources(rawSrcId, rawSrcPort, idSet, 0);
          const rawIsParamOut = this.parameterOutputExists(this.nodes.get(rawSrcId), rawSrcPort);
          const hops = resolved.length || rawIsParamOut
            ? resolved
            : [{ sourceNode: rawSrcId, sourcePort: rawSrcPort }];
          for (let hi = 0; hi < hops.length; hi += 1) {
            const srcId = String(hops[hi]?.sourceNode || "");
            const srcPort = String(hops[hi]?.sourcePort || rawSrcPort);
            if (!srcId) continue;
            const hostSrc = !idSet.has(srcId);
            const srcPortId = hostSrc
              ? NodeLiveAudioProcessor.NATIVE_GRAPH_PORT_MONO
              : this.mapNativeGraphSrcPortId(srcPort, typeById.get(srcId), srcId);
            if (hostSrc) this.nativeHostCvFeederHash(srcId, srcPort);
            if (!Number.isFinite(srcPortId) || srcPortId < 0) continue;
            const srcLane = voiceLaneByBase.get(srcId);
            const dstLane = voiceLaneByBase.get(dstId);
            if (srcLane && dstLane && srcLane.metaId === dstLane.metaId) continue;
            const srcHash = idSet.has(srcId)
              ? (hashById.get(srcId) || this.fnv1aHash32(srcId))
              : this.nativeHostCvFeederHash(srcId, srcPort);
            if (!srcHash) continue;
            try {
              const rc = native.soemdsp_graph_add_param_mod_edge(
                this.nativeGraphHandle,
                srcHash,
                srcPortId | 0,
                this.fnv1aHash32(dstId),
                paramId | 0,
              ) | 0;
              if (rc !== 0) {
                this.reportNativeWireFailure(`modulation ${srcId}.${srcPort} -> ${dstId}.${paramKey}`, rc);
                continue;
              }
            } catch (_e) {
              this.reportNativeWireFailure(`modulation ${srcId}.${srcPort} -> ${dstId}.${paramKey}`, "exception");
              continue;
            }
            liveParamModKeys.add(`${dstId}\0${paramKey}\0${srcId}\0${srcPort}`);
          }
        }
      });
    }
    this.compileNativeMetaVoiceCircuits({
      native,
      connectOne,
      hashById,
      typeById,
      idSet,
      connections,
      liveParamModKeys,
    });
    this._nativeLiveParamModKeys = liveParamModKeys;
    this._nativePhaseModLiveKeys = liveParamModKeys;
    this._nativeHostCvFeeders = hostFeeders.filter((f) => !f?.scaleMaskFeeder);
    this._nativeScaleFeeders = hostFeeders.filter((f) => f?.scaleMaskFeeder);
    if (typeof this.snapNativeHostCvFeederSmoothing === "function") {
      this.snapNativeHostCvFeederSmoothing(native, hostFeeders);
    }
    this.refreshNativeWiredNodeIds(connections);
    this.pushNativeGraphScopeTaps(native, connections, idSet, typeById, hashById);

    this.bindNativeNamedPortals?.();
    const crc = native.soemdsp_graph_compile(this.nativeGraphHandle) | 0;
    if (crc !== 0) {
      this.postNativeGraphStatus("error", this.nativeCompileFailureText(native, crc, "compile"));
      this.postPortalDebug?.("compile-error", { crc });
      return false;
    }

    this.nativeGraphCompiled = true;
    this._nativeGraphTopologyKey = this.nativeGraphTopologyKey();
    this._nativeGraphMetaKey = this.nativeGraphMetaKey();
    this._nativeGraphWireKey = this.nativeGraphWireKey();
    this._nativeGraphNodeIds = new Set(nodes.map((n) => n.id));
    this.rememberNativeGraphKeyParts();
    // New native handles — force PCM / curve re-upload.
    this._nativeAudioPlayerPcmCache = new Map();
    this._nativeGraphCurveCache = new Map();
    this._metaVoiceBusFeederCache = new Map();
    this._nativeMetaVoiceSlotsBound = false;
    this._nativeMetaVoiceSlotsVm = 0;
    this.syncNativeGraphParams();
    // Graph recreate starts Controls at C++ defaults; after targets are
    // written, snap so engine-start does not ramp from defaults → patch.
    this.snapNativeGraphControls();
    this.syncNativeGraphBypass();
    // VoiceManager pools: tag lane clones so only Sustaining+Releasing step.
    this.bindNativeMetaVoiceProcessSlots?.(true);
    if (native?.soemdsp_graph_set_preview_voice_slot) {
      try {
        native.soemdsp_graph_set_preview_voice_slot(this.nativeGraphHandle, -1);
      } catch (_e) { /* ignore */ }
    }
    this.syncNativeAudioPlayerPcm?.();
    this.syncNativeGraphCurvePoints?.();
    this.postNativeGraphStatus(
      "compiled",
      `nodes=${nodes.length} portals=${this._nativeNamedPortalStampCount || 0}`,
    );
    this.postPortalDebug?.("compile-ok", {
      nativeNodes: nodes.length,
      portalStamps: this._nativeNamedPortalStampCount || 0,
    });
    return true;
  } catch (error) {
    this.nativeGraphCompiled = false;
    this._nativeGraphTopologyKey = "";
    this._nativeGraphNodeIds = new Set();
    this.postNativeGraphStatus("error", String(error?.message || error || "compile threw"));
    this.postPortalDebug?.("compile-threw", { error: String(error?.message || error || "") });
    return false;
  }
};

NodeLiveAudioProcessor.prototype.fillNativeHostAudioInput = function fillNativeHostAudioInput(chunk, offset) {
  const native = this.nativeGraph;
  if (!native?.soemdsp_graph_node_port_ptr || !this.nativeGraphHandle || !(chunk > 0)) return;
  const P = NodeLiveAudioProcessor;
  const nCh = P.NATIVE_GRAPH_HOST_CHANNEL_COUNT || 8;
  const src = this.externalInput?.channels;
  const left = this.externalInput?.left;
  const right = this.externalInput?.right || left;
  // Oversampling: chunk / offset count engine frames, the host buffer holds
  // host frames. Hold each host sample for N engine frames (zero-order hold)
  // so the input keeps its pitch and length instead of playing N x fast and
  // then going silent for the rest of the quantum.
  const rawOs = Math.round(Number(this.oversamplingRatio || this.oversamplingFactor || 1));
  const osRatio = (rawOs === 2 || rawOs === 4) ? rawOs : 1;
  const hashes = [];
  const portalHashes = [];
  if (this.nodes && typeof this.nodes.forEach === "function") {
    this.nodes.forEach((node, id) => {
      if (String(node?.type || "") === "audioInput") hashes.push(this.fnv1aHash32(id));
      if (String(node?.type || "").startsWith("portalInlet")) {
        portalHashes.push(this.fnv1aHash32(id));
      }
    });
  }
  if (!hashes.length && !portalHashes.length) return;
  for (let hi = 0; hi < hashes.length; hi += 1) {
    const hash = hashes[hi];
    for (let c = 0; c < nCh; c += 1) {
      const portId = typeof P.nativeGraphHostChannelPortId === "function"
        ? P.nativeGraphHostChannelPortId(c)
        : (c === 0 ? 1 : (c === 1 ? 2 : c + 1));
      const view = this.bindNativeGraphNodePortView(hash, portId, chunk);
      if (!view || !view.length) continue;
      const ch = (src && src[c]) || (c === 0 ? left : (c === 1 ? right : null));
      for (let i = 0; i < chunk; i += 1) {
        const at = osRatio > 1 ? Math.floor((offset + i) / osRatio) : offset + i;
        const v = ch && at < ch.length ? Number(ch[at]) : 0;
        view[i] = Number.isFinite(v) ? v : 0;
      }
    }
    const mono = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_MONO, chunk);
    const lView = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_LEFT, chunk);
    const rView = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_RIGHT, chunk);
    if (mono && lView && rView) {
      for (let i = 0; i < chunk; i += 1) {
        mono[i] = 0.5 * (Number(lView[i]) + Number(rView[i]));
      }
    }
  }
  for (const hash of portalHashes) {
    const mono = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_MONO, chunk);
    const lView = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_LEFT, chunk);
    const rView = this.bindNativeGraphNodePortView(hash, P.NATIVE_GRAPH_PORT_RIGHT, chunk);
    const hostLeft = (src && src[0]) || left;
    const hostRight = (src && src[1]) || right;
    for (let i = 0; i < chunk; i += 1) {
      const at = osRatio > 1 ? Math.floor((offset + i) / osRatio) : offset + i;
      const l = Number(hostLeft?.[at]) || 0;
      const r = Number(hostRight?.[at]) || 0;
      if (mono) mono[i] = (l + r) * 0.5;
      if (lView) lView[i] = l;
      if (rView) rView[i] = r;
    }
  }
};

NodeLiveAudioProcessor.prototype.bindNativeGraphBlockViews = function bindNativeGraphBlockViews(frames) {
  const native = this.nativeGraph;
  const memory = native?.memory;
  if (!memory?.buffer || !this.nativeGraphHandle || frames < 1) {
    return false;
  }
  const cache = this.nativeGraphBlockViews || (this.nativeGraphBlockViews = {});
  if (cache.left && cache.memory === memory.buffer && cache.frames === frames) {
    return true;
  }
  const leftPtr = native.soemdsp_graph_block_output_left_ptr(this.nativeGraphHandle);
  const rightPtr = native.soemdsp_graph_block_output_right_ptr(this.nativeGraphHandle);
  if (!leftPtr || !rightPtr) {
    return false;
  }
  cache.left = new Float64Array(memory.buffer, leftPtr, frames);
  cache.right = new Float64Array(memory.buffer, rightPtr, frames);
  cache.memory = memory.buffer;
  cache.frames = frames;
  return true;
};

/** Map native audio port id → face port name(s) for nodeOutputs / scopes. */
NodeLiveAudioProcessor.prototype.nativeGraphPortNames = function nativeGraphPortNames(type, portId) {
  const P = NodeLiveAudioProcessor;
  if (type === "dividerSequencer") {
    return [["A"], ["B"], ["C"], ["D"], ["Combined"], ["__GateA"], ["__GateB"],
      ["__GateC"], ["__GateD"], ["__Tick"], ["__ClockPhase"], ["__CombinedGate"]][portId] || [];
  }
  if (type === "euclideanSequencer") {
    const names = { [P.NATIVE_GRAPH_PORT_MONO]: "Kick", [P.NATIVE_GRAPH_PORT_LEFT]: "Snare",
      [P.NATIVE_GRAPH_PORT_RIGHT]: "Hat", [P.NATIVE_GRAPH_PORT_SAW]: "Melody",
      [P.NATIVE_GRAPH_PORT_RAMP]: "pitch", [P.NATIVE_GRAPH_PORT_SQUARE]: "f" };
    return names[portId] ? [names[portId]] : [];
  }
  // Comb Pluck / Mode Resonator hit view (pluck-hit-display.js): seconds since the
  // last Trigger edge (-1 before any), output peak follower, last velocity, hit count.
  if (type === "combPluck" || type === "modeResonator") {
    if (portId === P.NATIVE_GRAPH_PORT_PHASE01) return ["__Elapsed"];
    if (portId === P.NATIVE_GRAPH_PORT_SAW) return ["__Peak"];
    if (portId === P.NATIVE_GRAPH_PORT_RAMP) return ["__Vel"];
    if (portId === P.NATIVE_GRAPH_PORT_SQUARE) return ["__Hits"];
  }
  if (type === "midiCc" || type === "midiLag") {
    if (portId === P.NATIVE_GRAPH_PORT_MONO) return ["Out", "Mono"];
    if (portId === P.NATIVE_GRAPH_PORT_LEFT) return ["White"];
    if (portId === P.NATIVE_GRAPH_PORT_RIGHT) return ["Smooth"];
    if (portId === P.NATIVE_GRAPH_PORT_SAW) return ["Raw"];
    if (portId === P.NATIVE_GRAPH_PORT_RAMP) return ["Changed"];
  }
  if (type === "output" || type === "audioInput") {
    if (portId === P.NATIVE_GRAPH_PORT_MONO) return ["Mono", "Out"];
    if (portId === P.NATIVE_GRAPH_PORT_LEFT) return ["Left"];
    if (portId === P.NATIVE_GRAPH_PORT_RIGHT) return ["Right"];
    if (portId >= 3 && portId <= 8) return [String(portId)];
  }
  // Pulse Train face: params in effect (latched while running with Recalculate On, else live).
  if (type === "pulseTrain") {
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_SAW) return ["__Count"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_SQUARE) return ["__Curve"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_TRI) return ["__AmpStart"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_SINE) return ["__AmpEnd"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_TRISAW) return ["__AmpCurve"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_CENTER_SQUARE) return ["__Amp"];
    if (type === "pulseTrain" && portId === P.NATIVE_GRAPH_PORT_IS_IDLE) return ["__Delay"];
  }
  if (type === "stepRegister") {
    if (portId === P.NATIVE_GRAPH_PORT_MONO) return ["Out"];
    if (portId === P.NATIVE_GRAPH_PORT_SAW) return ["Error"];
    if (portId === P.NATIVE_GRAPH_PORT_RAMP) return ["Step"];
    if (portId === P.NATIVE_GRAPH_PORT_SQUARE) return ["__Register"];
    if (portId === P.NATIVE_GRAPH_PORT_TRI) return ["__Ideal"];
    if (portId === P.NATIVE_GRAPH_PORT_SINE) return ["__TargetHz"];
    if (portId === P.NATIVE_GRAPH_PORT_TRISAW) return ["__PlayedHz"];
    if (portId === P.NATIVE_GRAPH_PORT_PHASE01) return ["__Tick"];
    return [];
  }
  if (portId === P.NATIVE_GRAPH_PORT_IS_IDLE) {
    return ["isIdle", "Idle"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_MONO) {
    if (type === "fretQuantizer") return ["Pitch", "Fretted Pitch", "Out", "Mono"];
    if (type === "pulseTrain") return ["Shape", "Out", "Mono"];
    if (type === "resonantCompressor") return ["Out L"];
    if (type === "rmsMeter") return ["RMS"];
    if (type === "acidSequencer") return ["Gate"];
    if (type === "clockDivider") return ["Gate", "Out", "Mono"];
    if (type === "mixStereo4" || type === "mixStereo2" || type === "mixStereo" || type === "crossfade2" || type === "crossfade3" || type === "crossfade4") {
      return []; // stereo-only — no Mono I/O
    }
    if (type === "chorus" || type === "ensemble") {
      return []; // Left/Right only — no summed Mono out
    }
    if (type === "rasterRgb") return ["R"];
    if (type === "polyBlep" || type === "blit") return ["Wave", "Out", "Wave Out", "Noise"];
    if (type === "surgeOscillator") return ["Wave", "Out"];
    if (type === "phoneTone") return ["Tone", "Out", "Mono"];
    if (type === "sineWavetable") return ["A", "Out", "sin", "Sin"];
    if (type === "sinCos") return ["sin", "Sin", "Out", "Mono"];
    if (type === "archimedes") return ["Sine", "Out"];
    if (type === "comparator") return ["Thru"];
    if (type === "logic") return ["Thru"];
    if (type === "sampleDelay") return ["Delayed", "Out", "Mono"];
    if (type === "earlyReflections") return ["Mono"];
    // Face jack is Ext Out (Out/Mono are aliases). MOD/scope must publish that name.
    if (type === "sampleHold") return ["Ext Out", "Out", "Mono"];
    if (/^([2-9]|1[01])t$/.test(type)) return ["Out", "Mono"];
    if (type === "spectralOsc" || type === "sineWarp") return ["Out", "Mono"];
    if (type === "filterMorphOscillator") return [];
    if (type === "softpopOscillator" || type === "softpopFilter" || type === "softpop2") return ["Mono"];
    if (type === "minMax") return ["Max"];
    if (type === "mix4" || type === "mix" || type === "gainBiasMix") return ["Out1"];
    if (type === "mix2") return ["Mix"];
    if (type === "midSideEncode") return ["Mid"];
    if (type === "quadrature") return ["I", "Out", "Mono"];
    if (type === "hilbert") return ["Out", "Mono"];
    if (type === "binaryClock") return ["Out", "Mono"];
    if (
      type === "arp" || type === "degreeTuring" || type === "degreePhrase"
      || type === "gravityWalker"
    ) {
      return ["pitch", "♯/♭", "0.1V/Oct", "0.1v/Oct", "Out", "Mono"];
    }
    if (type === "pitchQuantizer") {
      return ["pitch", "♯/♭", "0.1V/Oct", "0.1v/Oct", "Out", "Mono"];
    }
    if (type === "vectorscopeTransform" || type === "rotate3dTo2d") return ["X"];
    // Lorenz/Chua/…: native X lives on MONO (see mapNativeGraphSrcPortId).
    // Face source is DisplayX/DisplayY — publish both logical + Display aliases.
    if (
      type === "lorenzAttractor"
      || type === "strangeAttractor"
      || type === "henonMap"
      || type === "rayBouncer"
    ) {
      return ["X", "DisplayX", "Out", "Mono"];
    }
    if (type === "ellipsoid") return ["Bi X", "Out", "Mono"];

    if (type === "snowflake") return ["Out", "Mono"];
    if (type === "clock") return ["Digital Out", "Out", "Digital"];
    if (type === "blitTrigger") return ["Out"];
    if (type === "randomClock") return ["Trigger"];
    if (type === "bradley2a") return ["Out L"];
    if (type === "triggerCounter") return ["Pulse"];
    if (type === "metallicRatio") return ["Ratio"];
    if (type === "harmonicSeries") return ["f", "Out", "Mono", "ƒ"];
    if (type === "fm") return ["f", "Out", "Mono", "ƒ"];
    if (type === "pitchHz") return ["Out", "Mono", "In"];
    if (type === "pitchManager") return ["f", "ƒ", "Out", "Mono"];
    if (type === "pitchMutator") return ["f", "ƒ", "Out", "Mono"];
    if (type === "helmholtzPitch" || type === "edgeDetector") return ["Frequency", "f", "ƒ", "Out", "Mono"];
    if (type === "ampDb") return ["Out", "Mono", "In"];
    if (type === "lutCell") return ["Out"];

    if (type === "hostBpm") return ["Out", "BPM", "Mono"];
    if (type === "transport") return ["Gate 0-1", "Gate Uni", "0..1", "0…1"];
    if (type === "ampCurve") return ["Curve", "Out", "Mono"];
    if (type === "fractalBrownianNoise") {
      return ["Out X", "X", "Out", "Mono"];
    }
    if (type === "fbmField") return ["X", "Out", "Mono"];
    if (type === "chordPad" || type === "chordSequencer") {
      return ["Arp Keys", "Scale", "Out", "Mono"];
    }
    if (type === "xyPad") return ["X", "Out", "Mono"];
    if (type === "theremin") return ["Wave", "Out", "Mono"];
    if (type === "vibratoGenerator") return ["Wave", "Out", "Mono"];
    if (type === "robinSinepulse") return ["Kick"];
    if (type === "electroSnare" || type === "modalSnare") return ["Env"];
    if (type === "electroHat" || type === "electroTom" || type === "electroKick" || type === "electroClap") return ["Env"];
    return ["Out", "Mono", "In"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_LEFT) {
    if (type === "fretQuantizer") return ["Fret 0-1", "Left"];
    if (type === "pulseTrain") return ["End"];
    if (type === "acidSequencer") return ["Trigger"];
    if (type === "robinSinepulse") return ["f", "ƒ"];
    if (type === "electroSnare" || type === "modalSnare") return ["Snare L"];
    if (type === "electroHat") return ["Hat L"];
    if (type === "electroTom") return ["Tom L"];
    if (type === "electroKick") return ["Kick L"];
    if (type === "electroClap") return ["Clap L"];
    if (type === "sampleHold") return ["Left"];
    if (type === "filterMorphOscillator") return ["Wave L", "Wave", "Out", "Mono", "Left"];
    if (type === "rasterRgb") return ["G"];
    if (type === "fractalBrownianNoise") {
      return ["Out Y", "Y", "Left"];
    }
    if (type === "fbmField") return ["Y", "Left"];
    if (type === "phoneTone") return ["ToneL", "X"];
    if (type === "harmonicSeries") return ["f0", "ƒ0"];
    if (type === "sineWavetable") return ["B", "cos", "Cos"];
    if (type === "sinCos") return ["cos", "Cos", "Left"];
    if (type === "archimedes") return ["Cosine"];
    if (type === "minMax") return ["Min"];
    if (type === "logic") return ["AND"];
    if (type === "mix4" || type === "mix" || type === "gainBiasMix") return ["Out2"];
    if (type === "mix2") return ["Out1"];
    if (type === "midSideEncode") return ["Side"];
    if (type === "quadrature") return ["Q", "Left"];
    if (type === "binaryClock") return ["Bit0", "Left"];
    if (
      type === "arp" || type === "degreeTuring" || type === "degreePhrase"
      || type === "gravityWalker"
    ) {
      return ["Gate", "Left"];
    }
    if (type === "vectorscopeTransform" || type === "rotate3dTo2d") return ["Y"];
    if (
      type === "lorenzAttractor"
      || type === "strangeAttractor"
      || type === "henonMap"
      || type === "rayBouncer"
    ) {
      return ["Y", "DisplayY", "Left"];
    }
    if (type === "chaosfly") return ["X"];
    if (type === "ellipsoid") return ["Bi X", "X"];
    if (type === "ellipsoidOsc") return ["Left"];
    if (type === "snowflake") return ["X"];
    if (type === "fm") return ["f", "ƒ", "Left"];
    if (type === "pitchManager") return ["f", "ƒ"];
    if (type === "helmholtzPitch" || type === "edgeDetector") return ["Frequency", "f", "ƒ", "freq"];
    if (type === "clock") return ["Analog Out", "Analog"];
    if (type === "randomClock") return ["Gate"];
    if (type === "triggerCounter") return ["Count"];
    if (type === "lutCell") return ["Q"];

    // transport Gate 0-1 is on Mono (legacy Left name retired)
    if (type === "reverbEffect" || type === "sabrinaReverbOriginal" || type === "soemReverb" || type === "delayEffect") {
      return ["Left", "Mix Left", "Mix L", "Wet L", "Wet Left"];
    }
    if (type === "pingPongDelay") {
      return ["Left", "Mix L", "Mix Left"];
    }
    if (type === "noiseGenerator" || type === "cheapWalk" || type === "randomWalk") {
      return ["Left", "Left Out"];
    }
    if (type === "pitchQuantizer") {
      return ["Scale", "Arp Keys", "Left"];
    }
    if (type === "turingMachine") {
      return ["Scale", "Left"];
    }
    if (type === "chordPad" || type === "chordSequencer") {
      return ["Root", "Left"];
    }
    if (type === "xyPad") return ["Y", "Left"];
    return ["Left"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_RIGHT) {
    if (type === "fretQuantizer") return ["Fret -1+1", "Right"];
    if (type === "hostBpm") return ["Beat"];
    if (type === "pulseTrain") return ["Trigger"];
    if (type === "resonantCompressor") return ["Out R"];
    if (type === "clockDivider") return ["Trigger"];
    if (type === "robinSinepulse") return ["env", "0-1", "0\u20131", "0..1"];
    if (type === "acidSequencer") return ["pitch", "\u266f/\u266d"];
    if (type === "helmholtzPitch") return ["Fidelity", "fid"];
    if (type === "edgeDetector") return ["Confidence", "conf"];
    if (type === "sampleHold") return ["Right"];
    if (type === "filterMorphOscillator") return ["Wave R"];
    if (type === "electroSnare" || type === "modalSnare") return ["Snare R"];
    if (type === "electroHat") return ["Hat R"];
    if (type === "electroTom") return ["Tom R"];
    if (type === "electroKick") return ["Kick R"];
    if (type === "electroClap") return ["Clap R"];
    if (type === "rasterRgb") return ["B"];
    if (type === "fractalBrownianNoise") {
      return ["Out Z", "Z", "Right"];
    }
    if (type === "bradley2a") return ["Out R"];
    if (type === "fbmField") return ["Z", "Right"];
    if (type === "phoneTone") return ["ToneR", "Z"];
    if (type === "sineWavetable") return ["C"];
    if (type === "archimedes") return ["Pi"];
    if (type === "mix4" || type === "mix" || type === "gainBiasMix") return ["Out3"];
    if (type === "mix2") return ["Out2"];
    if (type === "quadrature") return ["MidI", "Right"];
    if (type === "binaryClock") return ["Bit1", "Right"];
    if (
      type === "arp" || type === "degreeTuring" || type === "degreePhrase"
      || type === "gravityWalker"
    ) {
      return ["Trigger", "Right"];
    }
    if (
      type === "lorenzAttractor"
      || type === "strangeAttractor"
      || type === "henonMap"
      || type === "rayBouncer"
    ) {
      return ["Z", "Right"];
    }
    if (type === "chaosfly") return ["Y"];
    if (type === "ellipsoid") return ["Bi Y", "Y"];
    if (type === "ellipsoidOsc") return ["Right"];
    if (type === "pitchManager") return ["pitch"];
    if (type === "snowflake") return ["Y"];
    if (type === "clock") return ["T", "Pulse", "Trigger"];
    if (type === "blitTrigger") return ["T"];
    if (type === "transport") {
      return ["Trigger", "Trigger Sample", "Trig Sample"];
    }
    if (type === "reverbEffect" || type === "sabrinaReverbOriginal" || type === "soemReverb" || type === "delayEffect") {
      return ["Right", "Mix Right", "Mix R", "Wet R", "Wet Right"];
    }
    if (type === "pingPongDelay") {
      return ["Right", "Mix R", "Mix Right"];
    }
    if (type === "noiseGenerator" || type === "cheapWalk" || type === "randomWalk") {
      return ["Right", "Right Out"];
    }
    if (type === "xyPad") return ["Gate", "G", "Right"];
    if (type === "logic") return ["OR"];
    return ["Right"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_SAW) {
    if (type === "blitTrigger") return ["Velocity"];
    if (type === "hostBpm") return ["f", "ƒ"];
    // Pitch Manager face tap: the pitch input as received.
    if (type === "pitchManager") return ["__InPitch"];
    if (type === "electroSnare" || type === "modalSnare" || type === "electroHat" || type === "electroTom" || type === "electroKick" || type === "electroClap") return ["f", "\u0192"];
    if (type === "resonantEnvelope" || type === "resonantFollower") return ["SC"];
    if (type === "resonantCompressor") return ["Gain"];
    if (type === "rmsMeter") return ["dB"];
    if (type === "acidSequencer") return ["f", "\u0192"];
    if (type === "pitchQuantizer") return ["f", "\u0192"];
    if (type === "fretQuantizer") return ["f", "\u0192", "Frequency"];
    if (type === "helmholtzPitch") return ["Gate", "g"];
    if (type === "edgeDetector") return ["Gate", "g"];
    if (type === "xyPad") return ["Spike", "T", "Saw"];
    // t-series demux/mux: Saw bus holds combined Digital/Analog openness for Value Line.
    if (type === "t" || /^t([2-9]|1[01])$/.test(type) || /^([2-9]|1[01])t$/.test(type)) {
      return ["Open"];
    }
    if (type === "rasterRgb") return ["rgba", "📺"];
    if (type === "robinSinusoid") return ["Out Raw"];
    if (type === "vibratoGenerator") return ["Wave Raw"];
    // Pre-level Left hold for face rings (distinct from audio Left).
    if (type === "sampleHold") return ["Left Raw"];
    if (type === "fractalBrownianNoise") return ["Out X Raw"];
    if (type === "fbmField") return ["X Raw"];
    if (type === "phoneTone") return ["ƒ1", "f1", "Df1"];
    if (type === "sineWavetable") return ["D"];
    if (type === "archimedes") return ["Noise Below"];
    if (type === "ellipsoid") return ["Uni X"];
    if (type === "comparator") return ["Up"];
    if (type === "logic") return ["XOR"];
    if (type === "sampleDelay") return ["Thru"];
    if (type === "mix4" || type === "mix" || type === "gainBiasMix") return ["Out4"];
    if (type === "mixStereo4" || type === "mixStereo2" || type === "mixStereo" || type === "crossfade2" || type === "crossfade3" || type === "crossfade4") return ["L2"];
    if (type === "lookaheadLimiter" || type === "limiter" || type === "noiseGate" || type === "pumpCurve") return ["Gain"];
    // Sidechain Envelope out (duck amount) rides the Saw tap.
    if (type === "sidechain") return ["Envelope", "Env"];
    if (type === "transport") return ["f"];
    if (type === "audioPlayer" || type === "samplePlayer") {
      return ["Phase"];
    }
    if (type === "chaosfly") return [];
    if (type === "quadrature") return ["SideQ", "Saw"];
    if (type === "arp") return ["Step", "Saw"];
    if (type === "binaryClock") return ["Bit2", "Saw"];
    if (type === "degreeTuring" || type === "gravityWalker") return ["Degree", "Saw"];
    if (type === "degreePhrase") return ["Phase", "Saw"];
    if (type === "reverbEffect" || type === "sabrinaReverbOriginal" || type === "soemReverb") {
      return ["Dry L", "Dry Left"];
    }
    if (type === "pingPongDelay") return ["LFO L", "Mod L", "Mod Left", "Saw"];
    if (type === "vactrol") return ["Tone"];
    return ["Saw"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_RAMP) {
    if (type === "fretQuantizer") return ["__EffectivePitch"];
    if (type === "blitTrigger") return ["Step"];
    if (type === "vactrol") return ["Mem"];
    if (type === "hostBpm") return ["pitch", "♯/♭"];
    if (type === "rmsMeter") return ["Env Inverted"];
    if (type === "helmholtzPitch") return ["Detune"];
    if (type === "edgeDetector") return ["Edge"];
    // Pre-level Right hold for face rings (distinct from audio Right).
    if (type === "sampleHold") return ["Right Raw"];
    if (type === "pulseTrain") return ["__End"];
    if (type === "fractalBrownianNoise") return ["Out Y Raw"];
    if (type === "fbmField") return ["Y Raw"];
    if (type === "phoneTone") return ["ƒ2", "f2", "Df2"];
    if (type === "limiter" || type === "noiseGate" || type === "pumpCurve") return ["Env"];
    if (type === "sidechain") return ["Dry Gain"];
    if (type === "chaosfly") return [];
    if (type === "archimedes") return ["Noise Above"];
    if (type === "ellipsoid") return ["Uni Y"];
    if (type === "comparator") return ["Down"];
    if (type === "logic") return ["NAND"];
    if (type === "mixStereo4" || type === "mixStereo2" || type === "mixStereo" || type === "crossfade2" || type === "crossfade3" || type === "crossfade4") return ["R2"];
    if (type === "transport") return ["f adj", "fadj", "f-adj", "beat f", "beatf", "beat ƒ"];
    if (type === "audioPlayer") return ["Trigger"];
    if (type === "binaryClock") return ["Bit3", "Ramp"];
    if (type === "arp") return ["f", "ƒ", "Ramp"];
    if (type === "gravityWalker") return ["f", "Frequency", "Freq", "Ramp"];
    if (type === "reverbEffect" || type === "sabrinaReverbOriginal" || type === "soemReverb") {
      return ["Dry R", "Dry Right"];
    }
    if (type === "pingPongDelay") return ["LFO R", "Mod R", "Mod Right", "Ramp"];
    return ["Ramp"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_SQUARE) {
    if (type === "sturmianGrid") return ["f", "ƒ"];
    if (type === "vactrol") return ["Light"];
    if (type === "hostBpm") return ["Phase"];
    if (type === "resonantCompressor") return ["Env"];
    if (type === "rmsMeter") return ["Gate"];
    if (type === "acidSequencer") return ["CV"];
    if (type === "arp") return ["f", "ƒ", "Frequency", "Freq", "Square"];
    if (type === "transport") return ["Click", "Click L", "Click Left"];
    if (type === "fractalBrownianNoise") return ["Out Z Raw"];
    if (type === "fbmField") return ["Z Raw"];
    if (type === "phoneTone") return ["Analog Thru"];
    if (type === "comparator") return ["Change"];
    if (type === "logic") return ["NOR"];
    if (type === "mixStereo4" || type === "mixStereo" || type === "crossfade3" || type === "crossfade4") return ["L3"];
    if (type === "binaryClock") return ["Gate", "Square"];
    if (type === "chaosfly") return [];
    return ["Square"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_TRI) {
    if (type === "sturmianGrid") return ["__Bar"];
    if (type === "transport") return ["Click R", "Click Right"];
    if (type === "hostBpm") return ["T", "Trigger", "Pulse"];
    if (type === "phoneTone") return ["Digital Thru"];
    if (type === "comparator") return ["Steady"];
    if (type === "logic") return ["XNOR"];
    if (type === "sidechain") return ["Wet Gain"];
    if (type === "mixStereo4" || type === "mixStereo" || type === "crossfade3" || type === "crossfade4") return ["R3"];
    return ["Tri"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_SINE) {
    if (type === "comparator") return ["Sign"];
    if (type === "logic") return ["NOT"];
    if (type === "mixStereo4" || type === "mixStereo" || type === "crossfade4") return ["L4"];
    return ["Sine"];
  }
  if (portId === P.NATIVE_GRAPH_PORT_TRISAW) {
    if (type === "basicShape") return ["Trisaw"];
    if (type === "logic") return ["__B"];
    return [];
  }
  if (portId === P.NATIVE_GRAPH_PORT_CENTER_SQUARE) {
    if (type === "basicShape") return ["Center Square"];
    return [];
  }
  if (portId === P.NATIVE_GRAPH_PORT_PHASE01) {
    if (type === "acidSequencer") return ["__AcidStep"];
    if (type === "blitTrigger") return ["__LoopShift"];
    // Face playhead — not a patchable jack.
    if (type === "basicShape" || type === "sineWavetable" || type === "sinCos" || type === "clock"
      || type === "ellipsoid" || type === "ellipsoidOsc" || type === "stepRegister" || type === "dsfOscillator" || type === "dsfMorphingOsc"
      || type === "sturmianGrid") {
      return ["__Phase"];
    }
    // Pitch Manager face tap: the 0-1 input value.
    if (type === "pitchManager") return ["__Unit"];
    // Smooth/Step Graph purple ghost (syncNodeGraphGraphLivePlayheads).
    if (type === "smoothGraph" || type === "stepGraph") {
      return ["__GraphPhase"];
    }
    if (type === "fbmField") {
      return ["__DomainTime"];
    }
    // Modal Snare face: strike velocity on each struck sample (the display's hit stream).
    if (type === "modalSnare") return ["__Strike"];
    // Clock Divider face: edges counted toward the next fire.
    if (type === "clockDivider") {
      return ["__Count"];
    }
    // Pulse Explosion face playhead: seconds since trigger, -1 idle.
    if (type === "pulseExplosion" || type === "pulseTrain" || type === "robinSinepulse") {
      return ["__Elapsed"];
    }
    // Hyperbolic Decay face phase dot: 0..1 across the attack, 1..2 across the decay, -1 idle.
    if (type === "hyperbolicDecay" || type === "ellipsoidDecay") return ["__EnvPos"];
    return [];
  }
  return [];
};

NodeLiveAudioProcessor.prototype.bindNativeGraphNodePortView = function bindNativeGraphNodePortView(
  hash,
  portId,
  frames,
) {
  const native = this.nativeGraph;
  const memory = native?.memory;
  if (!memory?.buffer || !this.nativeGraphHandle || !native.soemdsp_graph_node_port_ptr) {
    return null;
  }
  const cache = this.nativeGraphPortViewCache || (this.nativeGraphPortViewCache = new Map());
  const key = `${hash >>> 0}:${portId | 0}:${frames | 0}`;
  const hit = cache.get(key);
  if (hit && hit.memory === memory.buffer && hit.view && hit.view.length === frames) {
    return hit.view;
  }
  let ptr = 0;
  try {
    ptr = native.soemdsp_graph_node_port_ptr(this.nativeGraphHandle, hash, portId) | 0;
  } catch (_e) {
    return null;
  }
  if (!ptr) return null;
  const view = new Float64Array(memory.buffer, ptr, frames);
  cache.set(key, { memory: memory.buffer, view });
  return view;
};

// Output port names that carry a number in its own unit (a frequency in Hz, a pitch, a tempo, a
// level in dB), not a signal level. Drums put their f (Hz) on the Saw slot, Robin Sinepulse on Left:
// metering those pinned the stroke at full brightness while the module was silent.
const NODE_LEVEL_NOT_A_LEVEL_PORTS = new Set(["f", "\u0192", "frequency", "hz", "bpm", "pitch", "\u266f/\u266d", "0.1v/oct", "db"]);
function nodeLevelPortIsNotALevel(name) {
  const p = String(name || "").trim().toLowerCase();
  return p.startsWith("__") || NODE_LEVEL_NOT_A_LEVEL_PORTS.has(p);
}

// The engine ports a module's stroke follows: the ports its outgoing cables read (what actually
// leaves the module), minus ports that are not a signal level. Without the cable list, every audio
// tap (0-7) whose names are not all such ports. Cached per cable list.
NodeLiveAudioProcessor.prototype.nativeGraphNodeLevelPorts = function nativeGraphNodeLevelPorts(id, type) {
  const conns = Array.isArray(this._planConnections) ? this._planConnections : null;
  if (this._nodeLevelPortsFor !== conns || this._nodeLevelPortsLen !== (conns ? conns.length : -1)) {
    this._nodeLevelPortsFor = conns;
    this._nodeLevelPortsLen = conns ? conns.length : -1;
    this._nodeLevelPorts = new Map();
  }
  const cache = this._nodeLevelPorts;
  const key = `${id}\0${type}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const ports = [];
  if (conns) {
    for (let i = 0; i < conns.length; i += 1) {
      const c = conns[i];
      if (String(c?.sourceNode || "") !== id) continue;
      const name = String(c?.sourcePort || "");
      if (nodeLevelPortIsNotALevel(name)) continue;
      const port = this.mapNativeGraphSrcPortId(name, type, id);
      if (Number.isInteger(port) && port >= 0 && port < 16 && !ports.includes(port)) ports.push(port);
    }
  } else {
    for (let pi = 0; pi < 8; pi += 1) {
      const names = typeof this.nativeGraphPortNames === "function" ? this.nativeGraphPortNames(type, pi) : [];
      if (Array.isArray(names) && names.length && names.every(nodeLevelPortIsNotALevel)) continue;
      ports.push(pi);
    }
  }
  cache.set(key, ports);
  return ports;
};

// Peak |sample| of what each module sends out over the last block, kept (max) until the next display
// frame posts it. One pass over the ports the engine already holds: no DSP.
NodeLiveAudioProcessor.prototype.accumulateNativeGraphNodeLevels = function accumulateNativeGraphNodeLevels(frames) {
  const P = NodeLiveAudioProcessor;
  const peaks = this.nodeLevelPeaks || (this.nodeLevelPeaks = Object.create(null));
  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    if (type === "output" || !Object.prototype.hasOwnProperty.call(P.NATIVE_GRAPH_TYPE_IDS, type)) continue;
    const ports = this.nativeGraphNodeLevelPorts(String(id), type);
    if (!ports.length) continue;
    const hash = this.fnv1aHash32(id);
    // Linear magnitude: the largest |sample| of the module's outgoing ports over the block, so the
    // stroke follows the signal itself (a triangle LFO gives a triangle of brightness). Modules that
    // hold a constant value (controllers) are pinned by the page, not metered here.
    let peak = 0;
    for (let pi = 0; pi < ports.length; pi += 1) {
      const view = this.bindNativeGraphNodePortView(hash, ports[pi], frames);
      if (!view) continue;
      for (let i = 0; i < frames; i += 1) {
        const v = view[i];
        const a = v < 0 ? -v : v;
        if (a > peak && a < 1e6) peak = a;
      }
    }
    if (peak > (peaks[id] || 0)) peaks[id] = peak;
  }
  // Post at ~display rate: ride the held frame parts (latest state wins, peaks reset after).
  this.postFramePart("levels", { peaks: { ...peaks } });
  this.nodeLevelPeaks = null;
};

/**
 * Publish last-sample port values + append block samples into scope rings.
 * Observe-only — never walks JS DSP evaluators.
 * Output node taps use ear-protected speaker buffers when provided (options.protected*).
 */
NodeLiveAudioProcessor.prototype.publishNativeGraphScopeTaps = function publishNativeGraphScopeTaps(
  frames,
  options = {},
) {
  if (!this.nativeGraphCompiled || !this.nativeGraphHandle || frames < 1) return;
  if (this.nodeLevelsEnabled) this.accumulateNativeGraphNodeLevels(frames);
  const fillRings = options.fillRings !== false;
  const needModStrips = typeof this.processAdditiveYellowGraphSidecar === "function"
    && !this.nativeYellowGraphFullyNative?.();
  const protectedLeft = options.protectedLeft || null;
  const protectedRight = options.protectedRight || protectedLeft;
  const frameOffset = Math.max(0, nodeGraphFiniteNumber(options.frameOffset));
  const outputNodeId = this.outputNode || "output";
  const P = NodeLiveAudioProcessor;
  const audioPorts = [
    P.NATIVE_GRAPH_PORT_MONO,
    P.NATIVE_GRAPH_PORT_LEFT,
    P.NATIVE_GRAPH_PORT_RIGHT,
    P.NATIVE_GRAPH_PORT_SAW,
    P.NATIVE_GRAPH_PORT_RAMP,
    P.NATIVE_GRAPH_PORT_SQUARE,
    P.NATIVE_GRAPH_PORT_TRI,
    P.NATIVE_GRAPH_PORT_SINE,
    P.NATIVE_GRAPH_PORT_IS_IDLE,
  ];

  this._previewVoiceSlot = this.nativePreviewVoiceSlot?.() ?? -1;
  if (this.nativeGraph?.soemdsp_graph_set_preview_voice_slot) {
    try {
      this.nativeGraph.soemdsp_graph_set_preview_voice_slot(
        this.nativeGraphHandle,
        this._previewVoiceSlot,
      );
    } catch (_e) { /* ignore */ }
  }

  const publishOneNativeOut = (id, type) => {
    if (!Object.prototype.hasOwnProperty.call(P.NATIVE_GRAPH_TYPE_IDS, type)) return;
    if (type === "output") return;
    const hash = this.fnv1aHash32(id);
    const out = Object.create(null);
    let any = false;
    const ports = type === "basicShape"
      ? audioPorts.concat(
        P.NATIVE_GRAPH_PORT_TRISAW,
        P.NATIVE_GRAPH_PORT_CENTER_SQUARE,
        P.NATIVE_GRAPH_PORT_PHASE01,
      )
      : type === "pulseTrain"
        ? audioPorts.concat(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_SQUARE, P.NATIVE_GRAPH_PORT_TRI, P.NATIVE_GRAPH_PORT_SINE, P.NATIVE_GRAPH_PORT_TRISAW, P.NATIVE_GRAPH_PORT_CENTER_SQUARE, P.NATIVE_GRAPH_PORT_IS_IDLE)
      : (type === "sineWavetable" || type === "sinCos" || type === "smoothGraph" || type === "stepGraph"
        || type === "acidSequencer" || type === "fbmField" || type === "clock" || type === "pulseExplosion"
        || type === "robinSinepulse" || type === "hyperbolicDecay" || type === "ellipsoidDecay"
        || type === "ellipsoid" || type === "ellipsoidOsc" || type === "dsfOscillator" || type === "dsfMorphingOsc"
        || type === "clockDivider"
        ? audioPorts.concat(P.NATIVE_GRAPH_PORT_PHASE01)
        : audioPorts);
    if (type === "sturmianGrid") ports.push(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_TRI);
    if (type === "stepRegister") ports.push(P.NATIVE_GRAPH_PORT_TRISAW, P.NATIVE_GRAPH_PORT_PHASE01);
    if (type === "pitchManager") ports.push(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_SAW);
    if (type === "blitTrigger") ports.push(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_PHASE01);
    for (let pi = 0; pi < ports.length; pi += 1) {
      const portId = ports[pi];
      const view = this.bindNativeGraphNodePortView(hash, portId, frames);
      if (!view || !view.length) continue;
      const last = Number(view[frames - 1]);
      const sample = Number.isFinite(last) ? last : 0;
      const names = this.nativeGraphPortNames(type, portId);
      for (let ni = 0; ni < names.length; ni += 1) {
        out[names[ni]] = sample;
        any = true;
      }
    }
    // Scale jack is noteMask128. Range from source Octaves + Octave Offset (C3 at 0).
    if (any && Object.prototype.hasOwnProperty.call(out, "Scale")
      && (typeof noteMaskScaleOutFromNode === "function"
        || typeof noteMaskFromPitchClassBits === "function")) {
      const bits = typeof noteMaskResolveScaleBits === "function"
        ? noteMaskResolveScaleBits(out.Scale)
        : (Math.round(Number(out.Scale)) & 0xFFF);
      const srcNode = this.nodes?.get?.(id);
      out.scaleMask = typeof noteMaskScaleOutFromNode === "function"
        ? noteMaskScaleOutFromNode(srcNode, bits)
        : noteMaskFromPitchClassBits(bits);
      if (type === "chordPad" || type === "pitchQuantizer") {
        out.arpMask = out.scaleMask;
      }
    }
    if (any) {
      this.nodeOutputs.set(id, out);
    }
  };

  for (const [id, node] of this.nodes) {
    const type = String(node?.type || "");
    const tapId = this.nativeVoicePreviewSourceId?.(id);
    if (tapId == null) continue;
    publishOneNativeOut(tapId, type);
    if (tapId !== id) {
      const out = this.nodeOutputs.get(tapId);
      if (out) this.nodeOutputs.set(id, out);
    }
    // Publish full-quantum Mono as an Additive mod strip (native DSP only).
    if (needModStrips
      && (
        type === "curveEnvelopeMod"
        || type === "expAdsr"
        || type === "linearEnvelope"
        || type === "wavetableAdsr"
        || type === "pingEnvelope"
        || type === "powerDecay"
        || type === "exponentialSkew"
        || type === "hyperbolicDecay"
        || type === "robinLeakyEnvelope"
        || type === "exponentialMix"
        || type === "ellipsoidDecay"
        || type === "curveAttackRelease"
        || type === "linearAttackRelease"
      )) {
      const envHash = this.fnv1aHash32(tapId);
      const monoView = this.bindNativeGraphNodePortView(
        envHash,
        P.NATIVE_GRAPH_PORT_MONO,
        frames,
      );
      if (monoView && monoView.length) {
        if (!this.additiveModStrips) this.additiveModStrips = new Map();
        const strip = new Float32Array(frames);
        strip.set(monoView.subarray(0, frames));
        this.additiveModStrips.set(id, strip);
        const last = strip[frames - 1] || 0;
        const prev = this.nodeOutputs.get(id) || Object.create(null);
        this.nodeOutputs.set(id, {
          ...prev,
          Out: last,
          Bias: last,
          value: last,
          modStrip: strip,
        });
      }
    }
  }

  // Meta Voices clones (__v1…) are not in this.nodes — publish isIdle/Out for clean().
  const voiceLanesPub = Array.isArray(this._nativeMetaVoiceLanes) ? this._nativeMetaVoiceLanes : [];
  for (let li = 0; li < voiceLanesPub.length; li += 1) {
    const lane = voiceLanesPub[li];
    const t = String(lane.type || "");
    const ids = lane.voiceIds || [];
    for (let v = 1; v < ids.length; v += 1) {
      publishOneNativeOut(ids[v], t);
    }
  }

  if (protectedLeft && frames > 0) {
    const lastL = nodeGraphFiniteNumber(protectedLeft[frameOffset + frames - 1]);
    const lastR = nodeGraphFiniteNumber(protectedRight?.[frameOffset + frames - 1] ?? lastL);
    this.nodeOutputs.set(outputNodeId, {
      Left: lastL,
      Right: lastR,
      Mono: (lastL + lastR) * 0.5,
      Out: (lastL + lastR) * 0.5,
    });
  }

  if (!fillRings || typeof this.appendScopeBufferSample !== "function") {
    return;
  }
  if (!Array.isArray(this.compiledVisualSinks) || !Array.isArray(this.compiledScopeNodes)) {
    this.compileScopeCapture?.();
  }

  // Module face rings: full-quantum samples at (near) engine rate.
  // c1091b4 / pre-native path stamped every evaluated sample. Publishing only
  // the quantum's last sample (~375 Hz @ 128-frame blocks) made high-speed
  // Lorenz/attractors look like sparse downsampled polylines.
  // Default: MONO/LEFT/RIGHT (X/Y/Z + Wave/Out). fBm also publishes
  // SAW/RAMP/SQUARE as Out X/Y/Z Raw (pre-level phosphor probes).
  const engineRateForFaces = Math.max(1, nodeGraphFiniteNumber(this.engineSampleRate, nodeGraphFiniteNumber(sampleRate, 44100)));
  const facePorts = [
    P.NATIVE_GRAPH_PORT_MONO,
    P.NATIVE_GRAPH_PORT_LEFT,
    P.NATIVE_GRAPH_PORT_RIGHT,
  ];
  if (Array.isArray(this.compiledScopeNodes)) {
    for (let i = 0; i < this.compiledScopeNodes.length; i += 1) {
      const entry = this.compiledScopeNodes[i];
      const nodeId = entry?.nodeId;
      if (!nodeId) continue;
      const type = String(this.nodes.get(nodeId)?.type || "");
      if (!Object.prototype.hasOwnProperty.call(P.NATIVE_GRAPH_TYPE_IDS, type)) continue;
      if (type === "output") continue;
      // Unwired leftover modules (e.g. Hypersaw sitting on the canvas) skip
      // audio-rate face rings — native DSP is also skipped for those.
      if (this._nativeWiredNodeIds instanceof Set && !this._nativeWiredNodeIds.has(String(nodeId))) {
        continue;
      }
      const tapId = this.nativeVoicePreviewSourceId?.(nodeId);
      if (tapId == null) continue;
      const hash = this.fnv1aHash32(tapId);
      const writeHz = Number(entry.writeHz);
      if (type === "dividerSequencer") {
        const observe = this.nativeGraph?.soemdsp_graph_divider_observe;
        if (typeof observe !== "function") throw new Error("Divider Sequencer native telemetry missing; rebuild WASM");
        this.appendScopeBufferSample(`${nodeId}:__Logic`, observe(this.nativeGraphHandle, hash, 0, 2));
        for (let lane = 0; lane < 4; lane += 1) {
          for (let field = 0; field < 2; field += 1) {
            this.appendScopeBufferSample(`${nodeId}:__Divider${lane}_${field}`,
              observe(this.nativeGraphHandle, hash, lane, field));
          }
        }
      }
      if (type === "euclideanSequencer") {
        const observe = this.nativeGraph?.soemdsp_graph_euclidean_observe;
        if (typeof observe !== "function") throw new Error("Euclidean Sequencer native telemetry export missing; rebuild WASM");
        for (let lane = 0; lane < 4; lane += 1) {
          for (let field = 0; field < 7; field += 1) {
            this.appendScopeBufferSample(`${nodeId}:__Ring${lane}_${field}`,
              observe(this.nativeGraphHandle, hash, lane, field));
          }
        }
      }
      // writeHz 0 / unset = every engine sample (waveform / phosphor faces).
      let hop = 1;
      if (Number.isFinite(writeHz) && writeHz > 0 && writeHz < engineRateForFaces) {
        hop = Math.max(1, Math.floor(engineRateForFaces / writeHz));
      }
      // MOD source (compileScopeCapture): each written value is the mean of its hop, not the hop's first sample.
      const meanHop = hop > 1 && entry.mean === true;
      // Limiter faces need Gain (Saw) / Env (Ramp) — Mono alone looks like
      // biased program audio, not the detector envelope.
      // Chaosfly X/Y live on Saw/Ramp (always stereo image, not mono-collapsed).
      // PolyBLEP/BLIT: publish shape taps so a Sine-only (etc.) cable can feed
      // the face. Unused taps stay silent in DSP via polyblep_tap_mask.
      // sampleHold: publish audio Mono/Left/Right (polarity+amp) for jacks/ghosts,
      // plus bipolar pre-level Saw/Ramp as Left Raw / Right Raw for full-swing waterfall.
      let ports;
      if (type === "fretQuantizer") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP);
      } else if (type === "midiCc" || type === "midiLag") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RIGHT, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_LEFT);
      } else if (type === "combPluck" || type === "modeResonator") {
        // Hit view taps: __Elapsed / __Peak / __Vel / __Hits.
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_SQUARE);
      } else if (type === "blitTrigger") {
        // + __LoopShift (Phase01): the Loop Shift so far, for the face.
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_PHASE01);
      } else if (type === "pitchManager") {
        // Face taps: __Unit (0-1 in) and __InPitch.
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_SAW);
      } else if (type === "vibratoGenerator") {
        // Saw = y * depthEnv for the face. Mono/Wave stays y * amp * depthEnv.
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW);
      } else if (type === "sampleHold") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP);
      } else if (type === "pulseTrain") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_PHASE01, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_SQUARE, P.NATIVE_GRAPH_PORT_TRI, P.NATIVE_GRAPH_PORT_SINE, P.NATIVE_GRAPH_PORT_TRISAW, P.NATIVE_GRAPH_PORT_CENTER_SQUARE, P.NATIVE_GRAPH_PORT_IS_IDLE);
      } else if (type === "stepRegister") {
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SQUARE,
          P.NATIVE_GRAPH_PORT_TRI,
          P.NATIVE_GRAPH_PORT_SINE,
          P.NATIVE_GRAPH_PORT_TRISAW,
          P.NATIVE_GRAPH_PORT_PHASE01,
        );
      } else if (type === "dividerSequencer") {
        ports = Array.from({ length: 12 }, (_, port) => port);
      } else if (type === "euclideanSequencer") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP, P.NATIVE_GRAPH_PORT_SQUARE);
      } else if (type === "sturmianGrid") {
        // Melody / Pitch / f plus hidden __Phase and __Bar face taps.
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SAW,
          P.NATIVE_GRAPH_PORT_RAMP,
          P.NATIVE_GRAPH_PORT_SQUARE,
          P.NATIVE_GRAPH_PORT_TRI,
          P.NATIVE_GRAPH_PORT_PHASE01,
        );
      } else if (
        type === "basicShape" || type === "sineWavetable" || type === "sinCos"
        || type === "smoothGraph" || type === "stepGraph"
        || type === "acidSequencer" || type === "clock" || type === "pulseExplosion" || type === "pulseTrain"
        || type === "robinSinepulse" || type === "hyperbolicDecay" || type === "ellipsoidDecay"
        || type === "ellipsoid" || type === "ellipsoidOsc" || type === "stepRegister" || type === "dsfOscillator" || type === "dsfMorphingOsc"
        || type === "clockDivider" || type === "modalSnare"
      ) {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_PHASE01);
      } else if (type === "polyBlep" || type === "blit") {
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SAW,
          P.NATIVE_GRAPH_PORT_RAMP,
          P.NATIVE_GRAPH_PORT_SQUARE,
          P.NATIVE_GRAPH_PORT_TRI,
          P.NATIVE_GRAPH_PORT_SINE,
        );
      } else if (type === "robinSinusoid") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW);
      } else if (type === "fractalBrownianNoise" || type === "fbmField" || type === "arp") {
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SAW,
          P.NATIVE_GRAPH_PORT_RAMP,
          P.NATIVE_GRAPH_PORT_SQUARE,
          ...(type === "fbmField" ? [P.NATIVE_GRAPH_PORT_PHASE01] : []),
        );
      } else if (type === "chaosfly") {
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_LEFT,
          P.NATIVE_GRAPH_PORT_RIGHT,
        );
      } else if (type === "limiter" || type === "noiseGate" || type === "pumpCurve") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW, P.NATIVE_GRAPH_PORT_RAMP);
      } else if (type === "lookaheadLimiter") {
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW);
      } else if (type === "rmsMeter") {
        // Gate ring for the waterfall's gate strip (Square carries Gate).
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SQUARE);
      } else if (type === "sidechain") {
        // Saw = Envelope, Ramp = Dry Gain, Tri = Wet Gain (face taps).
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SAW,
          P.NATIVE_GRAPH_PORT_RAMP,
          P.NATIVE_GRAPH_PORT_TRI,
        );
      } else if (type === "t" || /^t([2-9]|1[01])$/.test(type)) {
        // t-series: Saw bus = Open (gate openness for Value Line).
        ports = facePorts.concat(P.NATIVE_GRAPH_PORT_SAW);
      } else if (type === "vactrol") {
        // Tone (Flt Env) on Saw, Mem display tap on Ramp, Light (clamped
        // input) on Square. Mono still carries Amp Env (Out).
        ports = facePorts.concat(
          P.NATIVE_GRAPH_PORT_SAW,
          P.NATIVE_GRAPH_PORT_RAMP,
          P.NATIVE_GRAPH_PORT_SQUARE,
        );
      } else {
        ports = facePorts;
      }
      const bindings = [];
      for (let pi = 0; pi < ports.length; pi += 1) {
        const portId = ports[pi];
        const view = this.bindNativeGraphNodePortView(hash, portId, frames);
        if (!view || !view.length) continue;
        const names = this.nativeGraphPortNames(type, portId);
        if (!names.length) continue;
        bindings.push({ names, view });
      }
      if (!bindings.length) continue;
      const visualNodeIds = this._visualPortNodeIds;
      const visualKeys = this.visualInputBuffers;
      const hasVisualPorts = visualNodeIds instanceof Set
        ? visualNodeIds.has(String(nodeId))
        : false;
      for (let bi = 0; bi < bindings.length; bi += 1) {
        const binding = bindings[bi];
        const portIds = new Array(binding.names.length);
        for (let ni = 0; ni < binding.names.length; ni += 1) {
          portIds[ni] = `${nodeId}:${binding.names[ni]}`;
        }
        binding.portIds = portIds;
      }
      for (let frame = 0; frame < frames; frame += hop) {
        let aggregate = 0;
        let gotAgg = false;
        for (let bi = 0; bi < bindings.length; bi += 1) {
          const binding = bindings[bi];
          let sample;
          if (meanHop) {
            const end = Math.min(frame + hop, frames, binding.view.length);
            let sum = 0;
            let n = 0;
            for (let k = frame; k < end; k += 1) {
              const v = binding.view[k];
              if (v - v === 0) {
                sum += v;
                n += 1;
              }
            }
            sample = n ? sum / n : 0;
          } else {
            const raw = Number(binding.view[Math.min(frame, binding.view.length - 1)]);
            sample = Number.isFinite(raw) ? raw : 0;
          }
          if (!gotAgg) {
            aggregate = sample;
            gotAgg = true;
          }
          for (let ni = 0; ni < binding.names.length; ni += 1) {
            const portId = binding.portIds[ni];
            if (visualKeys?.has?.(portId)) continue;
            this.appendScopeBufferSample?.(portId, sample);
          }
        }
        if (!hasVisualPorts && gotAgg) {
          this.appendScopeBufferSample?.(nodeId, aggregate);
        }
      }
    }
  }

  const readLeafSample = (sourceNode, sourcePort, frame) => {
    const srcType = String(this.nodes.get(sourceNode)?.type || "");
    if (srcType === "output" && protectedLeft) {
      const portId = this.mapNativeGraphSrcPortId(sourcePort, srcType, sourceNode);
      const idx = frameOffset + frame;
      if (portId === P.NATIVE_GRAPH_PORT_RIGHT) {
        return nodeGraphFiniteNumber(protectedRight?.[idx] ?? protectedLeft[idx]);
      }
      if (portId === P.NATIVE_GRAPH_PORT_LEFT) {
        return nodeGraphFiniteNumber(protectedLeft[idx]);
      }
      const l = nodeGraphFiniteNumber(protectedLeft[idx]);
      const r = nodeGraphFiniteNumber(protectedRight?.[idx] ?? l);
      return (l + r) * 0.5;
    }
    const portId = this.mapNativeGraphSrcPortId(sourcePort, srcType, sourceNode);
    const tapSrc = this.nativeVoicePreviewSourceId?.(sourceNode) || sourceNode;
    const hash = this.fnv1aHash32(tapSrc);
    const view = this.bindNativeGraphNodePortView(hash, portId, frames);
    if (view && frame < view.length) {
      const v = Number(view[frame]);
      return Number.isFinite(v) ? v : 0;
    }
    return nodeGraphFiniteNumber(this.readRuntimePortOutput?.(
      this.nodeOutputs,
      sourceNode,
      sourcePort,
      frame,
      frames,
    ));
  };
  // Vector RGB / other observers: outs are dry thru — walk past them to DSP.
  const readSrcSample = (sourceNode, sourcePort, frame) => {
    // Parameter out = THRU of its MOD input (never the node's Mono bus).
    if (this.parameterOutputExists(this.nodes.get(sourceNode), sourcePort)) {
      const thru = this.resolveNativeGraphThruSources(sourceNode, sourcePort, null, 0);
      let thruSum = 0;
      for (let i = 0; i < thru.length; i += 1) {
        thruSum += readSrcSample(thru[i].sourceNode, thru[i].sourcePort, frame);
      }
      return thruSum;
    }
    const srcType = String(this.nodes.get(sourceNode)?.type || "");
    const isObserver = typeof nodeGraphModuleIsEfficientProductObserverType === "function"
      && nodeGraphModuleIsEfficientProductObserverType(srcType);
    if (!isObserver || Object.prototype.hasOwnProperty.call(P.NATIVE_GRAPH_TYPE_IDS, srcType)) {
      return readLeafSample(sourceNode, sourcePort, frame);
    }
    const resolved = this.resolveNativeGraphThruSources(sourceNode, sourcePort, null, 0);
    if (!resolved.length) {
      return 0;
    }
    let sum = 0;
    for (let i = 0; i < resolved.length; i += 1) {
      const item = resolved[i];
      if (item.sourceNode === sourceNode && String(item.sourcePort || "") === String(sourcePort || "")) {
        sum += readLeafSample(item.sourceNode, item.sourcePort, frame);
      } else {
        sum += readSrcSample(item.sourceNode, item.sourcePort, frame);
      }
    }
    return sum;
  };

  // Visual sinks (scope/monitor): append every engine sample, same as oscillator
  // faces. A stress hop of 8 made 1D Phosphor/Trace triangles while module
  // faces stayed full-rate — the hop did not drop the expensive face rings.
  const sinks = this.compiledVisualSinks;
  if (!Array.isArray(sinks) || !sinks.length) return;
  const engineRate = Math.max(1, nodeGraphFiniteNumber(this.engineSampleRate, nodeGraphFiniteNumber(sampleRate, 44100)));
  for (let s = 0; s < sinks.length; s += 1) {
    const sink = sinks[s];
    const inputs = sink?.inputs;
    if (!Array.isArray(inputs) || !inputs.length) continue;
    const sinkType = String(sink.type || this.nodes.get(sink.nodeId)?.type || "");
    const sinkStride = 1;
    const rateMeta = {
      sampleStride: sinkStride,
      sourceSampleRate: engineRate,
      writeSampleRate: engineRate / sinkStride,
    };
    // Output face: native process_output buffers (post-Volume, post-pan).
    if (sinkType === "output") {
      const P = NodeLiveAudioProcessor;
      const outId = this.outputNode || sink.nodeId;
      const hash = this.fnv1aHash32(outId);
      const leftView = this.bindNativeGraphNodePortView?.(hash, P.NATIVE_GRAPH_PORT_LEFT, frames);
      const rightView = this.bindNativeGraphNodePortView?.(hash, P.NATIVE_GRAPH_PORT_RIGHT, frames);
      const monoView = this.bindNativeGraphNodePortView?.(hash, P.NATIVE_GRAPH_PORT_MONO, frames);
      if (leftView || rightView || monoView) {
        for (let frame = 0; frame < frames; frame += sinkStride) {
          const left = leftView && frame < leftView.length ? Number(leftView[frame]) : 0;
          const right = rightView && frame < rightView.length ? Number(rightView[frame]) : left;
          const mono = monoView && frame < monoView.length
            ? Number(monoView[frame])
            : (left + right) * 0.5;
          this.writeOutputVisualSinkSample?.(sink, mono, left, right, rateMeta);
        }
        continue;
      }
      for (let frame = 0; frame < frames; frame += sinkStride) {
        const mixed = this.mixOutputDisplayArrival?.(sink, (connection) => readSrcSample(
          connection.sourceNode,
          connection.sourcePort,
          frame,
        ));
        this.writeOutputVisualSinkSample?.(
          sink,
          mixed?.mono,
          mixed?.left,
          mixed?.right,
          rateMeta,
        );
      }
      continue;
    }
    let sinkFrozen = false;
    for (let i = 0; i < inputs.length && !sinkFrozen; i += 1) {
      const connections = inputs[i]?.connections;
      if (!Array.isArray(connections)) continue;
      for (let c = 0; c < connections.length; c += 1) {
        if (this.nativeVoicePreviewSourceId?.(connections[c].sourceNode) == null) {
          sinkFrozen = true;
          break;
        }
      }
    }
    if (sinkFrozen) continue;
    for (let frame = 0; frame < frames; frame += sinkStride) {
      let aggregate = 0;
      for (let i = 0; i < inputs.length; i += 1) {
        const input = inputs[i];
        const connections = input?.connections;
        let inputValue = 0;
        if (Array.isArray(connections)) {
          for (let c = 0; c < connections.length; c += 1) {
            const connection = connections[c];
            inputValue += readSrcSample(connection.sourceNode, connection.sourcePort, frame);
          }
        }
        aggregate += inputValue;
        if (input.buffered && input.port) {
          this.writeVisualInputBufferSample?.(
            sink.nodeId,
            input.port,
            inputValue,
            sink.bufferSampleLimit,
            rateMeta,
          );
        }
        if (input.portId && !input.buffered) {
          this.appendScopeBufferSample(input.portId, inputValue);
        }
      }
      if (!sink.skipAggregate) {
        this.appendScopeBufferSample(sink.nodeId, aggregate);
      }
    }
  }
};

/**
 * Efficient-mode quantum: native process_block (chunked at max_block_frames),
 * copy to speakers + ear protect. Timing/meter posts stay in process().
 * Returns true when this path handled audio (caller must not evaluateFrame).
 *
 * Contract: graph + orchestrated natives hard-cap at 128 frames. Host chunks
 * larger quanta so the efficient path never trailing-silences mid-quantum.
 */
// Latency readout (STFT plan Phase 1, docs/STFT_CHAIN_AND_PDC_PLAN.md section 3; report only, nothing here touches audio).
// The engine bumps soemdsp_graph_latency_serial only when a reported number changed: a cable / module / compile edit, a finished
// FFT Size crossfade, a bypass, or the delay compensation setting. One integer read per quantum; the numbers are read and posted to the main thread only on a change.
NodeLiveAudioProcessor.prototype.postNativeGraphLatencyIfChanged = function postNativeGraphLatencyIfChanged(native) {
  if (typeof native?.soemdsp_graph_latency_serial !== "function") return;
  const handle = this.nativeGraphHandle;
  const serial = native.soemdsp_graph_latency_serial(handle) | 0;
  if (serial === this._nativeLatencySerial && handle === this._nativeLatencyHandle) return;
  this._nativeLatencySerial = serial;
  this._nativeLatencyHandle = handle;
  const nodes = [];
  for (const id of this._nativeGraphNodeIds || []) {
    const hash = this.fnv1aHash32(id);
    const latency = native.soemdsp_graph_node_latency(handle, hash) | 0;
    const skew = native.soemdsp_graph_node_skew(handle, hash) | 0;
    if (latency > 0 || skew > 0) {
      nodes.push({ id, latency, arrival: native.soemdsp_graph_node_arrival(handle, hash) | 0, skew });
    }
  }
  this.port.postMessage({
    type: "nativeGraphLatency",
    serial,
    sampleRate,
    totalSamples: native.soemdsp_graph_latency_samples(handle) | 0,
    // The fixed sync lookahead (kLookaheadSamples): a Half-law oscillator Reset runs this late (Command Center readout).
    lookaheadSamples: native.soemdsp_graph_lookahead_samples ? native.soemdsp_graph_lookahead_samples() | 0 : 0,
    loopCables: native.soemdsp_graph_latency_loop_cables(handle) | 0,
    compensation: typeof native.soemdsp_graph_delay_compensation === "function"
      ? native.soemdsp_graph_delay_compensation(handle) === 1
      : false,
    compensationFailed: typeof native.soemdsp_graph_latency_comp_failed === "function"
      ? native.soemdsp_graph_latency_comp_failed(handle) | 0
      : 0,
    nodes,
    sessionId: this.sessionId,
  });
};

NodeLiveAudioProcessor.prototype.processNativeGraphQuantum = function processNativeGraphQuantum(
  output,
  frames,
) {
  if (!this.efficientProduct) {
    return false;
  }

  const fillSilence = () => {
    for (const channel of output) {
      if (channel) channel.fill(0);
    }
  };

  if (!this.nativeGraphCompiled) {
    // setPlan often races ahead of combined-wasm instantiate. Retry compile
    // once exports land so we do not stay silent forever after a cold start.
    // An overflow does not fix itself: wait for a new plan (setPlan / setConnections clear the flag).
    if (this.nativeGraphExportsReady() && !this._nativeGraphOverflowBlocked) {
      const now = nodeGraphFiniteNumber(currentFrame);
      if (!Number.isFinite(this._nativeGraphCompileRetryFrame)
        || now - this._nativeGraphCompileRetryFrame >= 128) {
        this._nativeGraphCompileRetryFrame = now;
        try {
          this.syncNativeGraphFromPlan?.() || this.compileNativeGraphFromPlan?.();
        } catch (_e) { /* status posted by compile */ }
      }
    }
    if (!this.nativeGraphCompiled) {
      fillSilence();
      if (this.nativeGraphExportsReady()) {
        this.postNativeGraphStatus("idle", "graph not compiled");
      } else {
        this.postNativeGraphStatus("missing", "graph_engine exports not loaded");
      }
      return true;
    }
  }

  // Controllers + MIDI Keyboard are not native — publish Bias/Out / Frequency.
  // Keyboard Gate/Trigger events due this quantum -> sample offsets.
  {
    const rawOs = Math.round(Number(this.oversamplingRatio || this.oversamplingFactor || 1));
    const osRatio = (rawOs === 2 || rawOs === 4) ? rawOs : 1;
    const hostFrames = Math.max(1, Math.round(frames / osRatio));
    const start = typeof currentFrame === "number"
      ? currentFrame
      : (Number(this._keyboardEventFallbackFrame) || 0);
    this._keyboardEventFallbackFrame = start + hostFrames;
    try {
      this.prepareKeyboardEventBlock?.(start, hostFrames, osRatio);
    } catch (_e) { /* keep audio */ }
    const maxBlockFrames = Math.max(1, nodeGraphFiniteNumber(this.nativeGraph?.soemdsp_graph_max_block_frames?.(), 128));
    this._keyboardChunkStart = 0;
    this._keyboardChunkFrames = Math.min(frames, maxBlockFrames);
  }
  if (typeof this.processControllerEfficientSidecar === "function") {
    try {
      this.processControllerEfficientSidecar(frames);
    } catch (_e) { /* keep audio */ }
  }
  // MIDI Frequency → Slew In (host→native Bias feeders) before process_block.
  try {
    this.syncNativeHostCvFeeders?.();
  } catch (_e) { /* keep audio */ }
  try {
    this.syncNativeArpNoteMasks?.();
    this.syncNativeGravityWalkerNoteMasks?.();
  } catch (_e) { /* keep audio */ }
  try {
    this.syncNativeScaleMasks?.();
  } catch (_e) { /* keep audio */ }

  // Knob targets + MOD cells — native smoother chases knobs; MOD applied after out.
  this.syncNativeGraphParams?.(frames);
  // Meta Polyphony → voice gates (after param sync so Amplitude override sticks).
  try {
    this.syncNativeMetaPolyphonyVoiceGates?.();
  } catch (_e) { /* keep audio */ }
  const useYellowSidecar = typeof this.processAdditiveYellowGraphSidecar === "function"
    && !this.nativeYellowGraphFullyNative?.();
  if (useYellowSidecar) {
    this.syncNativeYellowCutoffStrips?.(frames);
  }
  // Upload / refresh Music Player PCM when sample id or length changes.
  this.syncNativeAudioPlayerPcm?.();
  // Upload Smooth/Step Graph curve points when face nodes change.
  this.syncNativeGraphCurvePoints?.();

  // Yellow Graph: skip JS sidecar when all additive* DSP nodes are native A1+A2.
  if (useYellowSidecar) {
    try {
      this.processAdditiveYellowGraphSidecar(output, frames);
    } catch (_e) {
      // Keep native audio if Yellow Graph sidecar throws.
    }
  } else {
    // Native Out writes Mono/L/R into the graph — clear leftover scratch.
    this._additiveScratchL?.fill?.(0);
    this._additiveScratchR?.fill?.(0);
  }

  const native = this.nativeGraph;
  const maxBlock = Math.max(1, nodeGraphFiniteNumber(native.soemdsp_graph_max_block_frames(), 128));
  let written = 0;
  const addL = this._additiveScratchL;
  const addR = this._additiveScratchR;

  while (written < frames) {
    const chunk = Math.min(maxBlock, frames - written);
    let processed = 0;
    if (written > 0) {
      // Oversampled quanta run several chunks: Keyboard Gate/Trigger for this window.
      this._keyboardChunkStart = written;
      this._keyboardChunkFrames = chunk;
      this.writeNativeHostCvSampleBlocksChunk?.();
    }
    try {
      this.fillNativeHostAudioInput?.(chunk, written);
      processed = native.soemdsp_graph_process_block(this.nativeGraphHandle, chunk) | 0;
    } catch (_e) {
      processed = -1;
    }
    // -1 means the circuit was left uncompiled. Recompile the existing nodes.
    // Do not clear nativeGraphCompiled: that flag sends the next edit through
    // compileNativeGraphFromPlan → soemdsp_graph_clear, which destroys every voice.
    if (processed < 1 && typeof native.soemdsp_graph_compile === "function") {
      try {
        const crc = native.soemdsp_graph_compile(this.nativeGraphHandle) | 0;
        if (crc === 0) {
          processed = native.soemdsp_graph_process_block(this.nativeGraphHandle, chunk) | 0;
        }
      } catch (_e) {
        processed = -1;
      }
    }
    // Invalidate view cache size when chunk length changes across iterations.
    if (this.nativeGraphBlockViews) this.nativeGraphBlockViews.frames = -1;
    // Trigger sample-block feeders carry their pulse in this chunk only.
    this.clearNativeHostCvSampleBlocks?.();
    if (processed < 1 || !this.bindNativeGraphBlockViews(chunk)) {
      for (let frame = written; frame < frames; frame += 1) {
        for (let channelIndex = 0; channelIndex < output.length; channelIndex += 1) {
          output[channelIndex][frame] = 0;
        }
      }
      this.postNativeGraphStatus("error", "process_block failed");
      return true;
    }

    const leftView = this.nativeGraphBlockViews.left;
    const rightView = this.nativeGraphBlockViews.right;
    const outCount = Math.min(chunk, leftView.length, rightView.length);
    const destL = output[0];
    const destR = output[1] || output[0];
    for (let i = 0; i < outCount; i += 1) {
      const frame = written + i;
      let left = leftView[i];
      let right = rightView[i];
      if (addL && frame < addL.length) left += addL[frame];
      if (addR && frame < addR.length) right += addR[frame];
      destL[frame] = left;
      if (destR !== destL) destR[frame] = right;
      const absL = left < 0 ? -left : left;
      const absR = right < 0 ? -right : right;
      if (absL > this.meterPeak) this.meterPeak = absL;
      if (absR > this.meterPeak) this.meterPeak = absR;
      this.meterSquareSum += (left * left + right * right) * 0.5;
      this.meterSamples += 1;
    }
    if (typeof native.soemdsp_graph_block_output_channel_ptr === "function" && native.memory?.buffer) {
      const hostCh = NodeLiveAudioProcessor.NATIVE_GRAPH_HOST_CHANNEL_COUNT || 8;
      for (let c = 2; c < output.length && c < hostCh; c += 1) {
        const dest = output[c];
        if (!dest) continue;
        const ptr = native.soemdsp_graph_block_output_channel_ptr(this.nativeGraphHandle, c) | 0;
        if (!ptr) continue;
        const view = new Float64Array(native.memory.buffer, ptr, chunk);
        for (let i = 0; i < outCount; i += 1) dest[written + i] = view[i];
      }
    }
    const busGain = typeof native.soemdsp_graph_ear_protect_gain === "function"
      ? native.soemdsp_graph_ear_protect_gain(this.nativeGraphHandle)
      : 1;
    this.protectionGain = busGain;
    this.protectionEngaged = busGain < 0.999;
    if (this.protectionEngaged) {
      this.meterProtectionMuteCount += outCount;
      this.speakerProtectionNodeId = "output";
    }
    for (let i = outCount; i < chunk; i += 1) {
      const frame = written + i;
      for (let channelIndex = 0; channelIndex < output.length; channelIndex += 1) {
        output[channelIndex][frame] = 0;
      }
    }

    // Scope taps: DSP from native bufs. Output face is pre-Volume arrival; speakers stay post-Volume.
    this.publishNativeGraphScopeTaps(chunk, {
      fillRings: true,
      protectedLeft: output[0],
      protectedRight: output[1] || output[0],
      frameOffset: written,
    });
    // Keyboard Gate/Trigger out = key + Σ ins (after Clock etc. publish).
    try {
      this.refreshControllerDigitalThruOuts?.();
    } catch (_e) { /* keep audio */ }
    try {
      this.syncNativeVoiceIdleCleanup?.(chunk);
    } catch (_e) { /* keep audio */ }

    written += chunk;
  }

  try {
    this.postNativeGraphLatencyIfChanged(native);
  } catch (_e) { /* report only: keep audio */ }

  // Music Player HUD / waveform scroll read sampleRuntimeStatus from these
  // meters. JS evaluators no longer run on the efficient path, so fill them
  // from native Phase outs + speed param each quantum.
  this.updateNativeAudioPlayerMeters?.();
  try {
    this.syncNativeArpFacesAndMonophony?.();
  } catch (_e) { /* keep audio */ }

  return true;
};
