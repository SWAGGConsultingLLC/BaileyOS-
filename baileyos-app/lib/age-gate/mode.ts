/** Age Gate reads continuity from the Drone page model. The mode UI lives on /drone. */
export {
  OPERATING_MODES,
  continuityRules as modeRules,
  detectOperatingMode,
  isOperatingMode,
  readConnectionHint,
  resolveDisplayedMode,
  type ConnectionHint,
  type ContinuityRules as ModeRules,
  type ModePreview,
  type OperatingMode,
} from '../drone/continuity';
