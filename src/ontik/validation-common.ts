import { z } from "zod";

const credentialParameter = /^(?:access[_-]?token|auth(?:orization)?|api[_-]?key|password|secret|signature|sig|token|x-amz-(?:credential|security-token|signature))$/i;
export const safeLink = z.url({ protocol: /^https?$/, normalize: true }).max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const link = new URL(value);
    return !link.username && !link.password && ![...link.searchParams.keys()].some((key) => credentialParameter.test(key));
  }, "Use a link without embedded credentials.");

const secretText = /\b(pass(?:word|wd)?|pwd|pw|secret|api[_ -]?key|token)\b\s*[:=]\s*(?:\[removed\]|\S+)/gi;
export const scrub = (value: string) => value.replace(secretText, (_match, key: string) => `${key}: [removed]`);
