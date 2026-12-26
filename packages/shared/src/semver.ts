import type { SemVerBump } from "./types.js";

const SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
}

export function isValidSemVer(version: string): boolean {
  return SEMVER_REGEX.test(version.trim());
}

export function parseSemVer(version: string): ParsedSemVer {
  const match = SEMVER_REGEX.exec(version.trim());
  if (!match) {
    throw new Error(`Versão SemVer inválida: "${version}". Use o formato MAJOR.MINOR.PATCH (ex.: 1.0.0).`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

export function compareSemVer(a: string, b: string): number {
  const pa = parseSemVer(a);
  const pb = parseSemVer(b);
  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  return pa.patch - pb.patch;
}

export function bumpSemVer(current: string, bump: SemVerBump = "patch"): string {
  const parsed = parseSemVer(current);
  if (bump === "major") return `${parsed.major + 1}.0.0`;
  if (bump === "minor") return `${parsed.major}.${parsed.minor + 1}.0`;
  return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
}

export function suggestNextVersions(current: string | null): {
  patch: string;
  minor: string;
  major: string;
} {
  if (!current || !isValidSemVer(current)) {
    return { patch: "1.0.0", minor: "1.0.0", major: "1.0.0" };
  }
  return {
    patch: bumpSemVer(current, "patch"),
    minor: bumpSemVer(current, "minor"),
    major: bumpSemVer(current, "major"),
  };
}
