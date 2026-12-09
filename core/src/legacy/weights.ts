/**
 * ⑧ 年龄自适应 w_未来 查表(spec §4.1 ⑧,分段线性插值):
 * 25→45%, 33→34%, 35→32%, 45→15%, 55→3%
 * 由收入流久期推导(r=5%, g=3%, σ_level=0.30, σg=0.0175),端点外 clamp。
 */
export const WEIGHT_TABLE: Array<[age: number, w: number]> = [
  [25, 0.45],
  [33, 0.34],
  [35, 0.32],
  [45, 0.15],
  [55, 0.03],
]

export function futureWeight(age: number): number {
  if (age <= WEIGHT_TABLE[0][0]) return WEIGHT_TABLE[0][1]
  const last = WEIGHT_TABLE[WEIGHT_TABLE.length - 1]
  if (age >= last[0]) return last[1]
  for (let i = 0; i < WEIGHT_TABLE.length - 1; i++) {
    const [a0, w0] = WEIGHT_TABLE[i]
    const [a1, w1] = WEIGHT_TABLE[i + 1]
    if (age >= a0 && age <= a1) {
      return w0 + ((age - a0) / (a1 - a0)) * (w1 - w0)
    }
  }
  /* unreachable: age bounded by table ends above */
  return last[1]
}
