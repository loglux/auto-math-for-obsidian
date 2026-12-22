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
    autoCloseDollar: false, // off by default - the user types both dollars
    tabThroughGaps: false, // off by default - Tab keeps indenting
    slashFraction: false, // off by default - // stays as typed
    maxScanLines: 50, // maximum lines to scan for multiline $$...$$ blocks
    enableMaximaConverter: false, // experimental - off by default
    enablePolyLongDivision: false, // experimental - off by default
    userRulesJson: "[]",
};
