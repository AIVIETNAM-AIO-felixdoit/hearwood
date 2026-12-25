const BASE = 'https://huggingface.co/tphakala/Perch-v2-Models/resolve/5097dffb20f9d4157ee165f4c0b54c4e74d6daba/regional'
/** Region slices of Google's Perch v2, pinned to one commit so that results stay repeatable. */
export const regions = {
  amazonia: { name: 'Amazon basin', mb: 133 },
} as const
export type RegionId = keyof typeof regions
export const modelUrl = (r: RegionId) => `${BASE}/${r}/perch-v2-${r}-no-dft-fp32-b2.onnx`
export const labelsUrl = (r: RegionId) => `${BASE}/${r}/perch-v2-${r}-labels-b2.txt`
