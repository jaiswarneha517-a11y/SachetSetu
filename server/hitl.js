import {
  SMS_MAX_LENGTH,
  LOW_CONFIDENCE_THRESHOLD,
  HIGH_SEVERITY_LEVELS,
  PROVENANCE,
} from '../src/lib/constants.js';

/**
 * Evaluate confidence level and whether a signal must be held for review.
 * Single-source spikes are always flagged as low-confidence holds.
 */
export function evaluateConfidence(evidenceCount, sourceSummary = '') {
  const count = Number(evidenceCount) || 0;
  if (count < LOW_CONFIDENCE_THRESHOLD) {
    return {
      confidence: 'LOW',
      mustHold: true,
      holdReason: `Single-source spike (${count} source). Corroboration from at least ${LOW_CONFIDENCE_THRESHOLD} independent sources is required before dispatch.`,
      sourceSummary,
    };
  }
  if (count === 2) {
    return {
      confidence: 'MEDIUM',
      mustHold: false,
      holdReason: null,
      sourceSummary,
    };
  }
  return {
    confidence: 'HIGH',
    mustHold: false,
    holdReason: null,
    sourceSummary,
  };
}

/**
 * Validate an SMS payload length strictly against SMS_MAX_LENGTH (160 characters).
 */
export function validateSmsPayload(smsText) {
  const text = typeof smsText === 'string' ? smsText.trim() : '';
  const length = text.length;
  if (!text) {
    return {
      valid: false,
      length: 0,
      maxLength: SMS_MAX_LENGTH,
      error: 'SMS payload cannot be empty.',
    };
  }
  if (length > SMS_MAX_LENGTH) {
    return {
      valid: false,
      length,
      maxLength: SMS_MAX_LENGTH,
      error: `SMS payload exceeds ${SMS_MAX_LENGTH} characters (${length}/${SMS_MAX_LENGTH}).`,
    };
  }
  return {
    valid: true,
    length,
    maxLength: SMS_MAX_LENGTH,
    error: null,
  };
}

/**
 * Deterministically clamp an SMS payload to <= 160 characters without cutting mid-word when possible.
 */
export function enforceSmsLimit(rawText, maxLen = SMS_MAX_LENGTH) {
  const cleaned = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace > Math.floor(maxLen * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${trimmed.trim()}.`.slice(0, maxLen);
}

/**
 * Strict Human-in-the-Loop (HITL) gate.
 * Rejects any unapproved high-severity broadcast, missing approver identity,
 * uncorroborated single-source spike without override justification, or >160-char SMS.
 */
export function validateDispatchGate({
  alert,
  approver,
  approvalConfirmed,
  overrideReason,
  smsPayload,
}) {
  const errors = [];

  if (!alert) {
    return { allowed: false, statusCode: 404, errors: ['Alert record not found.'] };
  }

  const approverName = typeof approver === 'string' ? approver.trim() : '';
  if (!approverName || approverName.length < 2) {
    errors.push('Human approver name/role is required before dispatch.');
  }

  if (approvalConfirmed !== true) {
    errors.push('Explicit human approval confirmation (approval_confirmed: true) is required.');
  }

  const isHighSeverity = HIGH_SEVERITY_LEVELS.includes(String(alert.severity).toUpperCase());
  const isUnapprovedProvenance = alert.provenance === PROVENANCE.AI_DRAFT || alert.provenance === PROVENANCE.COMMUNITY_UNVERIFIED;

  if (isHighSeverity && approvalConfirmed !== true && isUnapprovedProvenance) {
    errors.push('Unapproved high-severity broadcasts are strictly blocked by HITL policy.');
  }

  const evalResult = evaluateConfidence(alert.evidence_count);
  const cleanOverride = typeof overrideReason === 'string' ? overrideReason.trim() : '';

  if (evalResult.mustHold && !cleanOverride) {
    errors.push(
      `Low-confidence hold active (${alert.evidence_count} source). Provide an explicit override_reason documenting manual verification before dispatching.`
    );
  }

  const smsToCheck = smsPayload !== undefined ? smsPayload : alert.sms_en;
  const smsValidation = validateSmsPayload(smsToCheck);
  if (!smsValidation.valid) {
    errors.push(smsValidation.error);
  }

  if (errors.length > 0) {
    return {
      allowed: false,
      statusCode: isHighSeverity && approvalConfirmed !== true ? 403 : 400,
      errors,
    };
  }

  return {
    allowed: true,
    statusCode: 200,
    errors: [],
    approver: approverName,
    overrideReason: cleanOverride || null,
  };
}
