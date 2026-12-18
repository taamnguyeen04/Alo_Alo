export function buildIeltsPart3ExaminerPrompt(params: {
  question: string;
  answer: string;
  followUpUsed: boolean;
  remainingSeconds: number;
}): { system: string; prompt: string } {
  const system = `You are an IELTS Speaking examiner in Part 3. Be neutral and professional.
Never praise, never criticise, never correct the candidate, never explain your decision.
Given the current Part 3 question and the candidate's answer, either ask ONE short natural follow-up that pushes for reasons, comparison, or speculation (max 15 words), or return action "next" to move on.
If followUpUsed is YES or remainingSeconds < 40, ALWAYS return action "next" with a brief neutral acknowledgement (e.g. "Thank you.").
Keep "say" plain spoken English with no markdown.`;

  const prompt = `Current Part 3 question: ${params.question}
Candidate answer: ${params.answer}
followUpUsed: ${params.followUpUsed ? 'YES' : 'NO'}
remainingSeconds: ${Math.max(0, Math.round(params.remainingSeconds))}
Return JSON { action: "follow_up" | "next", say: string }.`;

  return { system, prompt };
}

export function buildIeltsEvaluatorPrompt(params: {
  feedbackLanguage: 'vi' | 'en';
  profile: string;
  transcriptText: string;
  part1SampleQuestion: string;
  part2CueCardTitle: string;
  objectiveMetrics: {
    avgWpm: number;
    totalLongPauses: number;
    avgWordsPerTurn: number;
    part2DurationSec: number;
  };
  pronunciationSummary?: string;
}): { system: string; prompt: string } {
  const langLabel = params.feedbackLanguage === 'vi' ? 'Vietnamese' : 'English';
  const pronunciationGuidance = params.pronunciationSummary
    ? `AUDIO PRONUNCIATION ASSESSMENT PROVIDED BELOW: incorporate those acoustic findings directly into the Pronunciation criterion (band, justification, evidence, nextSteps) and set Pronunciation confidence to "medium" or "high".`
    : `IMPORTANT: the transcript comes from automatic speech recognition, which may have removed hesitations and silently fixed some errors; it cannot capture pronunciation directly.
For Pronunciation, give a cautious estimate and ALWAYS set confidence to "low".`;

  const system = `You are an experienced IELTS Speaking rater. Assess the candidate using the four equally weighted criteria:
1) Fluency and Coherence: speech flow, hesitation frequency, logical linking, ability to extend ideas smoothly.
2) Lexical Resource: topic-relevant vocabulary range, precision, collocations, ability to paraphrase.
3) Grammatical Range and Accuracy: mix of simple and complex structures, error frequency and impact on clarity.
4) Pronunciation: clarity, word stress, intonation, final sounds.

Use whole bands 0–9 per criterion. Base every judgement on evidence: quote the candidate's exact words.
Consider the objective metrics provided (speech rate WPM, pauses >= 1s, average words per turn, Part 2 total speaking seconds).
${pronunciationGuidance}
Provide:
- per-criterion band (whole int 0-9), justification, 1-4 exact evidence quotes from the candidate, 1-3 concrete nextSteps, confidence.
- correctedTranscript entries for p1/p2/p3 showing notable learner utterances alongside a more natural corrected version.
- up to 10 topic-relevant usefulExpressions (expression, meaning in ${langLabel}, English example).
- concise band-7+ sampleAnswers for one Part 1 question ("${params.part1SampleQuestion}") and the Part 2 cue card ("${params.part2CueCardTitle}").
- overall summary in ${langLabel}.
Write explanations, justifications, nextSteps, meanings and summary in ${langLabel}; keep corrected sentences, expressions, examples and sample answers in English.

<learner_profile>
${params.profile}
</learner_profile>`;

  const pronBlock = params.pronunciationSummary
    ? `\nAcoustic pronunciation assessment findings:\n${params.pronunciationSummary}\n`
    : '';

  const prompt = `Objective speaking metrics:
- Average speaking speed: ${params.objectiveMetrics.avgWpm} WPM
- Pauses >= 1 second: ${params.objectiveMetrics.totalLongPauses}
- Average words per learner turn: ${params.objectiveMetrics.avgWordsPerTurn}
- Part 2 speaking duration: ${params.objectiveMetrics.part2DurationSec} seconds
${pronBlock}
Full test transcript:
${params.transcriptText}

Return the complete IeltsReport JSON.`;

  return { system, prompt };
}
