import type { MediaTransformOptions } from "@/types/media";

export function buildResponsiveTransform(options: MediaTransformOptions = {}) {
  const transformations = [
    "f_auto",
    "q_auto",
    "dpr_auto",
    options.width ? `w_${options.width}` : null,
    options.height ? `h_${options.height}` : null,
    options.crop ? `c_${options.crop}` : null,
  ].filter((value): value is string => value !== null);

  return transformations.join(",");
}
