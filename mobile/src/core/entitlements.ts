import type { PlanTier } from "../types/vault";

export const FREE_PLAN_LIMITS = {
  maxVaults: 3,
  maxPhotosTotal: 100,
  maxVideosTotal: 10,
  encryptedBackupIncluded: true,
} as const;

export const PRO_PRICING_PLANS = [
  { id: "weekly", label: "Weekly", trialDays: 0 },
  { id: "annual", label: "Annual", trialDays: 7 },
  { id: "lifetime", label: "Lifetime", trialDays: 0 },
] as const;

export interface UsageSnapshot {
  vaultCount: number;
  photoCount: number;
  videoCount: number;
}

export interface FeatureGate {
  allowed: boolean;
  reason?: string;
}

export function canCreateVault(tier: PlanTier, usage: UsageSnapshot): FeatureGate {
  if (tier === "pro") return { allowed: true };
  if (usage.vaultCount >= FREE_PLAN_LIMITS.maxVaults) {
    return {
      allowed: false,
      reason: `Free plan supports up to ${FREE_PLAN_LIMITS.maxVaults} vaults. Upgrade to Pro for more.`,
    };
  }
  return { allowed: true };
}

export function canAddPhoto(tier: PlanTier, usage: UsageSnapshot): FeatureGate {
  if (tier === "pro") return { allowed: true };
  if (usage.photoCount >= FREE_PLAN_LIMITS.maxPhotosTotal) {
    return {
      allowed: false,
      reason: `Free plan supports up to ${FREE_PLAN_LIMITS.maxPhotosTotal} photos. Upgrade to Pro for unlimited storage.`,
    };
  }
  return { allowed: true };
}

export function canAddVideo(tier: PlanTier, usage: UsageSnapshot): FeatureGate {
  if (tier === "pro") return { allowed: true };
  if (usage.videoCount >= FREE_PLAN_LIMITS.maxVideosTotal) {
    return {
      allowed: false,
      reason: `Free plan supports up to ${FREE_PLAN_LIMITS.maxVideosTotal} videos. Upgrade to Pro for unlimited videos.`,
    };
  }
  return { allowed: true };
}

export function canUseDuressVault(tier: PlanTier): FeatureGate {
  return tier === "pro"
    ? { allowed: true }
    : { allowed: false, reason: "Duress vault requires Pro." };
}

export function canCreateSharedVault(tier: PlanTier): FeatureGate {
  return tier === "pro"
    ? { allowed: true }
    : { allowed: false, reason: "Creating shared vaults requires Pro. Opening a shared vault is free." };
}

export function canUseMultiDeviceSync(tier: PlanTier): FeatureGate {
  return tier === "pro"
    ? { allowed: true }
    : { allowed: false, reason: "Multi-device sync requires Pro. Single-device encrypted backup is included free." };
}

export function canUseAlternateAppIcon(tier: PlanTier): FeatureGate {
  return tier === "pro"
    ? { allowed: true }
    : { allowed: false, reason: "Alternate app icons require Pro." };
}
