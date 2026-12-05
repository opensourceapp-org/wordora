export type LengthUnit = 'px' | 'pt' | 'in' | 'cm' | 'mm' | 'twip'

export interface Length {
  value: number
  unit: LengthUnit
}

const PX_PER_INCH = 96

export function px(value: number): Length {
  return { value, unit: 'px' }
}

export function pt(value: number): Length {
  return { value, unit: 'pt' }
}

export function inches(value: number): Length {
  return { value, unit: 'in' }
}

export function mm(value: number): Length {
  return { value, unit: 'mm' }
}

export function cm(value: number): Length {
  return { value, unit: 'cm' }
}

export function twip(value: number): Length {
  return { value, unit: 'twip' }
}

export function lengthToPx(length: Length): number {
  switch (length.unit) {
    case 'px':
      return length.value
    case 'in':
      return length.value * PX_PER_INCH
    case 'pt':
      return (length.value / 72) * PX_PER_INCH
    case 'cm':
      return (length.value / 2.54) * PX_PER_INCH
    case 'mm':
      return (length.value / 25.4) * PX_PER_INCH
    case 'twip':
      return (length.value / 1440) * PX_PER_INCH
    default: {
      const exhaustive: never = length.unit
      return exhaustive
    }
  }
}

export function lengthToTwip(length: Length): number {
  return Math.round(lengthToPx(length) * (1440 / PX_PER_INCH))
}

export function lengthToPt(length: Length): number {
  return (lengthToPx(length) * 72) / PX_PER_INCH
}
