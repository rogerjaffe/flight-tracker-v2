import { AllUnits } from "@shared/types";

const factors: Partial<Record<AllUnits, number>> = {
  km: 1.609344,
  nm: 0.86897624,
  kph: 1.609344,
  kts: 0.86897624,
  m: 0.3048,
  "m/s": 0.3048,
  "ft/s": 1,
  mi: 1,
  mph: 1,
  ft: 1,
};

export const conversions = (inVal: string, toUnits: AllUnits): string => {
  try {
    const [val, units] = inVal.split(" ");
    const iVal = parseInt(val.replaceAll(",", ""));
    const factor = factors[toUnits];
    if (factor === undefined) return inVal;
    const newVal = iVal * factor;
    return `${newVal.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })} ${toUnits}`;
  } catch (error) {
    return inVal;
  }
};
