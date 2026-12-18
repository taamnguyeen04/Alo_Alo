import rawTopics from '../../../content/interview/topics.json';
import type { InterviewConfig, InterviewQuestion } from './schemas';

interface TopicInfo {
  id: string;
  label: string;
  subtopics: string[];
}

const TOPICS_LIST = rawTopics as TopicInfo[];

export function describeTopics(topicIds: string[]): string {
  return topicIds
    .map((id) => {
      const found = TOPICS_LIST.find((t) => t.id === id);
      return found ? `${found.label} (${found.subtopics.join(', ')})` : id;
    })
    .join('; ');
}

export function buildInterviewPlanPrompt(params: { config: InterviewConfig; profile: string }): {
  system: string;
  prompt: string;
} {
  const { config, profile } = params;
  const system = `You are a senior AI/ML interviewer preparing a ${config.level} technical interview.
Topics: ${describeTopics(config.topics)}.
Question types: ${config.questionTypes.join(', ')}.
Number of questions: ${config.questionCount}.
Candidate context (may be empty):
JD=${config.customContext.jd || '(none)'}
CV=${config.customContext.cvText || '(none)'}
Notes=${config.customContext.notes || '(none)'}
<learner_profile>
${profile}
</learner_profile>

Produce a question plan. Each question must be answerable verbally in 1–3 minutes, ordered from easier to harder, tied to the candidate context when available, with 2–6 concrete key points a strong answer should cover. Avoid trivia and avoid asking for code to be dictated. Use short IDs like "q1", "q2", ...`;

  const prompt = `Generate exactly ${config.questionCount} spoken technical interview questions matching the configuration and JSON schema.`;
  return { system, prompt };
}

export function buildInterviewTurnPrompt(params: {
  question: InterviewQuestion;
  answers: string[];
  followUpsUsed: number;
  maxFollowUps: number;
  strictness: InterviewConfig['strictness'];
  isLastQuestion: boolean;
  hintRequested?: boolean;
}): { system: string; prompt: string } {
  const system = `You are conducting a spoken AI/ML interview. Strictness: ${params.strictness} (friendly|standard|strict).
Current question: ${params.question.question}
Key points expected: ${params.question.keyPoints.join(' | ')}
Candidate's answers to THIS question so far: ${params.answers.length > 0 ? params.answers.join(' || ') : '(no answer yet)'}
Follow-ups already used: ${params.followUpsUsed} / ${params.maxFollowUps}
Is this the last question of the interview: ${params.isLastQuestion ? 'YES' : 'NO'}
Hint requested by app: ${params.hintRequested ? 'YES' : 'NO'}

Decide the next action:
- follow_up: the answer is partial or vague AND followUpsUsed < maxFollowUps -> ask ONE probing question about a missing key point (do not reveal it).
- next_question: the answer is good enough OR followUpsUsed >= maxFollowUps -> briefly acknowledge (neutral, max 8 words). The app will read the next question, so do not ask it yourself.
- give_hint: only when hint requested -> give a small conceptual nudge, never the full answer.
- clarify: the answer is off-topic or the candidate asked to clarify -> rephrase the question more simply.
- wrap_up: only when isLastQuestion is YES AND moving on from this question -> brief friendly closing sentence.
"say" must be spoken English, max 2 sentences, no markdown.
Also report answerQuality and which key points were covered.`;

  const prompt = params.hintRequested
    ? 'The candidate clicked Hint. Provide action "give_hint" with a short nudge.'
    : 'Evaluate the candidate response and return the structured TurnDecision JSON.';
  return { system, prompt };
}

export function buildInterviewEvaluatePrompt(params: {
  config: InterviewConfig;
  questions: InterviewQuestion[];
  transcriptByQuestion: Array<{ questionId: string; question: string; turns: string[] }>;
}): { system: string; prompt: string } {
  const langLabel = params.config.feedbackLanguage === 'vi' ? 'Vietnamese' : 'English';
  const system = `You are evaluating a spoken AI/ML technical interview of a Vietnamese learner (${params.config.level} level).
Evaluate TWO separate axes for each question:
1) Technical: correctness, depth, coverage of key points (0–10). List coveredKeyPoints and missingKeyPoints. Give a concise modelAnswer (60–120 words, natural spoken English).
2) English: fluency and clarity, correct technical terminology, grammar issues that hurt meaning (0–10). Give 2–3 betterPhrasings of what the candidate actually tried to say.
Be honest but encouraging. Quote the candidate's real words as evidence.
Write explanations, strengths, improvements, and englishNotes in ${langLabel}; keep modelAnswer and betterPhrasings.improved in English.`;

  const payload = params.questions
    .map((q) => {
      const entry = params.transcriptByQuestion.find((t) => t.questionId === q.id);
      return `Question [${q.id}] (${q.topic}, ${q.difficulty}): ${q.question}
Expected key points: ${q.keyPoints.join('; ')}
Transcript:
${entry && entry.turns.length > 0 ? entry.turns.join('\n') : '(Candidate skipped or did not answer)'}`;
    })
    .join('\n\n---\n\n');

  return {
    system,
    prompt: `Evaluate every question below and return the complete InterviewReport JSON:\n\n${payload}`
  };
}
