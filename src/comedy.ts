export type ComedyContext = {
  elapsed: number;
  calmSeconds: number;
  danger: number;
  damage: number;
  combo: number;
  progress: number;
};

export type ComedyEvent = 'cat' | 'pot' | 'neighbor' | 'perfect' | 'quiet' | 'insurance' | 'pigeons';

type Rule = {
  event: ComedyEvent;
  cooldown: number;
  weight: number;
  allowed: (context: ComedyContext) => boolean;
};

const RULES: Rule[] = [
  { event: 'cat', cooldown: 14, weight: 5, allowed: c => c.calmSeconds > 7 && c.progress > 0.18 },
  { event: 'pot', cooldown: 11, weight: 4, allowed: c => c.progress > 0.28 && c.danger < 0.5 },
  { event: 'neighbor', cooldown: 26, weight: 2, allowed: c => c.progress > 0.48 && c.damage < 25000 },
  { event: 'perfect', cooldown: 20, weight: 3, allowed: c => c.calmSeconds > 10 && c.danger < 0.12 },
  { event: 'quiet', cooldown: 18, weight: 2, allowed: c => c.damage > 35000 && c.danger > 0.45 },
  { event: 'insurance', cooldown: 30, weight: 1, allowed: c => c.damage > 50000 },
  { event: 'pigeons', cooldown: 24, weight: 2, allowed: c => c.progress > 0.68 },
];

export class ComedyDirector {
  private cooldowns = new Map<ComedyEvent, number>();
  private nextDecision = 4;
  private random = 0x12345678;

  reset(seed = Date.now()): void {
    this.cooldowns.clear();
    this.nextDecision = 4;
    this.random = seed | 0;
  }

  private rng(): number {
    this.random ^= this.random << 13;
    this.random ^= this.random >>> 17;
    this.random ^= this.random << 5;
    return (this.random >>> 0) / 4294967296;
  }

  update(dt: number, context: ComedyContext): ComedyEvent | null {
    for (const [key, value] of this.cooldowns) this.cooldowns.set(key, Math.max(0, value - dt));
    this.nextDecision -= dt;
    if (this.nextDecision > 0 || context.elapsed < 5) return null;
    this.nextDecision = 3.5 + this.rng() * 3;

    const candidates = RULES.filter(rule =>
      (this.cooldowns.get(rule.event) ?? 0) <= 0 && rule.allowed(context));
    const total = candidates.reduce((sum, rule) => sum + rule.weight, 0);
    if (!total) return null;
    let pick = this.rng() * total;
    for (const rule of candidates) {
      pick -= rule.weight;
      if (pick <= 0) {
        this.cooldowns.set(rule.event, rule.cooldown);
        return rule.event;
      }
    }
    return null;
  }
}
