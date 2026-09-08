export const parseNumericLabValue = (value) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;

  const text = String(value).trim();
  if (!text) return undefined;

  const normalized = text.replace(/,/g, '');
  const match = normalized.match(/-?\d+(\.\d+)?/);
  if (!match) return undefined;

  const num = Number(match[0]);
  return Number.isFinite(num) ? num : undefined;
};

export const getGlucoseAlertThresholds = (age) => {
  const numericAge = typeof age === 'number' && Number.isFinite(age) ? age : undefined;
  const isChild = numericAge !== undefined && numericAge < 18;
  const isSenior = numericAge !== undefined && numericAge >= 65;

  // Age-aware hyperglycemia thresholds:
  // pediatric: tighter threshold, adult: existing baseline, senior: moderately tighter
  let warningHigh = 200;
  let criticalHigh = 300;
  if (isChild) {
    warningHigh = 180;
    criticalHigh = 250;
  } else if (isSenior) {
    warningHigh = 190;
    criticalHigh = 270;
  }

  // Hypoglycemia thresholds (common across ages)
  const warningLow = 70;
  const criticalLow = 54;

  return { warningHigh, criticalHigh, warningLow, criticalLow };
};

export const getGlucoseAlertLevel = (glucoseMgDl, age) => {
  const value = parseNumericLabValue(glucoseMgDl);
  if (value === undefined) return 'unknown';

  const { warningHigh, criticalHigh, warningLow, criticalLow } = getGlucoseAlertThresholds(age);

  if (value >= criticalHigh || value <= criticalLow) return 'critical';
  if (value >= warningHigh || value <= warningLow) return 'warning';
  return 'normal';
};

const ALERT_RANK = {
  unknown: 0,
  normal: 1,
  warning: 2,
  critical: 3
};

export const getHighestGlucoseAlertLevel = (values, age) => {
  if (!Array.isArray(values) || values.length === 0) return 'unknown';

  let highest = 'unknown';
  values.forEach((value) => {
    const level = getGlucoseAlertLevel(value, age);
    if ((ALERT_RANK[level] || 0) > (ALERT_RANK[highest] || 0)) {
      highest = level;
    }
  });

  return highest;
};

export const mapGlucoseAlertToDoctorPriority = (level) => {
  if (level === 'critical') return 'high';
  if (level === 'warning') return 'medium';
  return 'normal';
};

export const isGlucoseRelatedTestName = (testName) => {
  const name = String(testName || '').toLowerCase();
  if (!name) return false;

  return (
    name.includes('glucose') ||
    name.includes('sugar') ||
    name.includes('fbs') ||
    name.includes('ppbs') ||
    name.includes('rbs') ||
    name.includes('fasting plasma')
  );
};
