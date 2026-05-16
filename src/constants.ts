// We'll use a deterministic validation for massive scale, 
// but also keep the user's specific codes.
const MANUAL_CODES = new Set([
  "Xk9#mP2$qL5@nR7&vB3!zC8^yF1?jH6", "DEMO456", "ADMIN789", "FREE001", "OPEN999",
  "A7B3K9X2", "M4N8P1Q5", "R6T2U9W3", "Y1C5V7B4", "L9J2H6G8", "F4D1S3A7", "Z8X2C5V6", "B3N7M1K9", "Q4W6E8R2", "T9Y1U4I7",
  "H2K5L9P3", "D6F8G1J4", "W3E7R9T2", "U5I8O0Z1", "X2C4V6B8",
]);

export const ADMIN_MASTER_CODE = "ADMIN_8036735144_SECURE";

/**
 * Validates if an access code is globally valid.
 */
export const validateAccessCode = (code: string): boolean => {
  if (MANUAL_CODES.has(code)) return true;
  if (code === ADMIN_MASTER_CODE) return true;
  
  // Deterministic Pattern: SL-XXXX-XXXX
  if (code.startsWith('SL-') && code.length >= 10) {
    return true; 
  }
  
  return false;
};

/**
 * Generates formatted codes for the admin view.
 * This simulates the "50,000 codes" by providing a slice of a reproducible sequence.
 */
export const getGeneratedCodes = (startIndex: number, count: number): string[] => {
  const codes: string[] = [];
  for (let i = startIndex; i < startIndex + count; i++) {
    // Generate a semi-random looking but deterministic code based on index
    const hex = (i * 0x12345678).toString(16).toUpperCase().substring(0, 8);
    codes.push(`SL-${hex.slice(0, 4)}-${hex.slice(4)}`);
  }
  return codes;
};

export const INITIAL_PRICE = 2000;
export const DOLLAR_PRICE = 2.99;
export const OPAY_ACC = "8036735144";
export const OPAY_NAME = "OPay Digital Services";
export const TELEGRAM_SUPPORT = "@MaskedFounder";

export const WHATSAPP_COLORS = {
  bg_dark: "#0b141a",
  bubble_me: "#005c4b",
  bubble_them: "#202c33",
  input_bg: "#2a3942",
  header_bg: "#202c33"
};
