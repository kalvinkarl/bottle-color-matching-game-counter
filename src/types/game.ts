export type RoundStatus =
  | "SETUP"
  | "READY"
  | "PLAYING"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED";

export interface BottleConfig {
  slotNumber: number;
  targetColor: string;
  referenceColor: string;
  roi: { x: number; y: number; width: number; height: number };
  detectedColor?: string;
}
