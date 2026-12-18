import type {
  IeltsExaminerLines,
  IeltsPart1Topic,
  IeltsPart23Entry,
  IeltsTestMode,
  IeltsTestScript
} from './schemas';

export interface BuildIeltsScriptParams {
  mode: IeltsTestMode;
  examiner: IeltsExaminerLines;
  part1Bank: IeltsPart1Topic[];
  part23Bank: IeltsPart23Entry[];
  recentCueCardIds?: string[];
  recentPart1Ids?: string[];
  random?: () => number;
}

function pickRandom<T>(items: T[], random: () => number): T {
  const idx = Math.floor(random() * items.length);
  return items[Math.min(idx, items.length - 1)]!;
}

function sampleWithoutReplacement<T>(items: T[], count: number, random: () => number): T[] {
  const pool = [...items];
  const result: T[] = [];
  while (result.length < count && pool.length > 0) {
    const idx = Math.floor(random() * pool.length);
    const [picked] = pool.splice(idx, 1);
    if (picked !== undefined) result.push(picked);
  }
  return result;
}

/**
 * Pure generator for an IELTS Speaking test script.
 * Guarantees cue cards used in the recent 10 tests are skipped whenever unused cards remain.
 */
export function buildIeltsTestScript(params: BuildIeltsScriptParams): IeltsTestScript {
  const rng = params.random ?? Math.random;
  const recentCueSet = new Set(params.recentCueCardIds ?? []);
  const recentP1Set = new Set(params.recentPart1Ids ?? []);

  // Pick 1 core Part 1 topic (work/study or hometown/home) + 2 non-core everyday topics
  const coreTopics = params.part1Bank.filter((t) => t.core);
  const nonCoreTopics = params.part1Bank.filter((t) => !t.core);

  const chosenCore = coreTopics.length > 0 ? pickRandom(coreTopics, rng) : params.part1Bank[0]!;

  const freshNonCore = nonCoreTopics.filter((t) => !recentP1Set.has(t.id));
  const nonCorePool = freshNonCore.length >= 2 ? freshNonCore : nonCoreTopics;
  const extraTopics = sampleWithoutReplacement(nonCorePool, 2, rng);

  const part1Topics = [chosenCore, ...extraTopics].map((t) => ({
    ...t,
    questions: t.questions.slice(0, 4)
  }));

  // Pick a Part 2/3 cue card avoiding the last 10 sessions
  const freshCueCards = params.part23Bank.filter((c) => !recentCueSet.has(c.id));
  const cuePool = freshCueCards.length > 0 ? freshCueCards : params.part23Bank;
  const part23 = pickRandom(cuePool, rng);

  return {
    mode: params.mode,
    examiner: params.examiner,
    part1Topics,
    part23
  };
}
