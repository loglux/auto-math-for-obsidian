import type { SmartOperator, AutoMathSettings } from "./types";

/**
 * Smart limit operators
 * These operators switch between inline and display variants.
 * inline -> compact form
 * display -> operator with \limits for top/bottom indices
 */
export const SMART_LIMIT_OPERATORS: Record<string, SmartOperator> = {
    "\\int": {
        inline: "\\int_{}^{}",
        display: "\\int\\limits_{}^{}",
    },
    // Note: \sum works correctly without explicit \limits in both modes
    // Uncomment if needed:
    // "\\sum": {
    //     inline: "\\sum_{}^{}",
    //     display: "\\sum\\limits_{}^{}",
    // },
};

/**
 * Default plugin settings
 */
export const DEFAULT_SETTINGS: AutoMathSettings = {
    enabled: true,
    rulesPath: "rules.json",
    debug: false,
    smartLimits: false, // disabled by default - enable in settings if needed
    expandOnSpace: false, // off by default - expand as soon as the trigger is typed
    autoCloseDollar: false, // off after an update; a fresh install turns it on (FRESH_INSTALL_SETTINGS)
    tabThroughGaps: false, // off after an update; a fresh install turns it on
    slashFraction: false, // off after an update; a fresh install turns it on
    maxScanLines: 50, // maximum lines to scan for multiline $$...$$ blocks
    enableMaximaConverter: false, // experimental - off by default
    enablePolyLongDivision: false, // experimental - off by default
    userRulesJson: "[]",
};

/**
 * The typing aids are on for a new install (no saved settings yet), so that they can be found, and stay off for
 * anyone who updates, so that nothing changes under their hands.
 */
export const FRESH_INSTALL_SETTINGS: Partial<AutoMathSettings> = {
    autoCloseDollar: true,
    tabThroughGaps: true,
    slashFraction: true,
};
