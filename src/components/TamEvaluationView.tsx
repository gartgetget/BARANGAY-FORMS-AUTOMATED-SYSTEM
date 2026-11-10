import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Loader2, Send } from 'lucide-react';
import { fetchMyTamEvaluation, fetchTamEvaluationSummary, submitTamEvaluation } from '../api.ts';
import { Language, TamEvaluationSubmission, TamEvaluationSummary, User } from '../types.ts';

interface TamEvaluationViewProps {
  user: User;
  language: Language;
}

const QUESTIONS = [
  {
    construct: 'perceived_usefulness',
    prompt: {
      en: 'This system helps me request barangay documents more efficiently.',
      fil: 'Mas napapadali ng sistemang ito ang pag-request ko ng dokumento sa barangay.',
    },
  },
  {
    construct: 'perceived_usefulness',
    prompt: {
      en: 'The online requirements and tracking information are useful to me.',
      fil: 'Kapaki-pakinabang sa akin ang online requirements at pagsubaybay ng status.',
    },
  },
  {
    construct: 'perceived_ease_of_use',
    prompt: {
      en: 'The steps for submitting a request are easy to understand.',
      fil: 'Madaling unawain ang mga hakbang sa pagsusumite ng kahilingan.',
    },
  },
  {
    construct: 'perceived_ease_of_use',
    prompt: {
      en: 'It is easy for me to learn how to use this system.',
      fil: 'Madali kong natutuhan kung paano gamitin ang sistemang ito.',
    },
  },
  {
    construct: 'behavioral_intention',
    prompt: {
      en: 'I intend to use this system for future document requests.',
      fil: 'Balak kong gamitin ang sistemang ito sa mga susunod na kahilingan.',
    },
  },
  {
    construct: 'behavioral_intention',
    prompt: {
      en: 'I would recommend this system to other residents.',
      fil: 'Irerekomenda ko ang sistemang ito sa ibang residente.',
    },
  },
] as const;

const CONSTRUCTS = [
  { key: 'perceived_usefulness', en: 'Perceived Usefulness (PU)', fil: 'Perceived Usefulness (PU)' },
  { key: 'perceived_ease_of_use', en: 'Perceived Ease of Use (PEOU)', fil: 'Perceived Ease of Use (PEOU)' },
  { key: 'behavioral_intention', en: 'Behavioral Intention (BI)', fil: 'Behavioral Intention (BI)' },
] as const;

const SCALE = [
  { value: 1, en: 'Strongly disagree', fil: 'Lubos na hindi sumasang-ayon' },
  { value: 2, en: 'Disagree', fil: 'Hindi sumasang-ayon' },
  { value: 3, en: 'Neutral', fil: 'Hindi tiyak' },
  { value: 4, en: 'Agree', fil: 'Sumasang-ayon' },
  { value: 5, en: 'Strongly agree', fil: 'Lubos na sumasang-ayon' },
] as const;

export const TamEvaluationView: React.FC<TamEvaluationViewProps> = ({ user, language }) => {
  const isFil = language === 'fil';
  const isResident = user.role === 'resident';
  const [ratings, setRatings] = useState<number[]>(Array(QUESTIONS.length).fill(0));
  const [submitted, setSubmitted] = useState(false);
  const [summary, setSummary] = useState<TamEvaluationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const tasks: Array<Promise<void>> = [];
      if (isResident) {
        tasks.push(
          fetchMyTamEvaluation().then((result) => setSubmitted(result.submitted))
        );
      } else {
        tasks.push(
          fetchTamEvaluationSummary().then((result) => setSummary(result))
        );
      }
      await Promise.all(tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load evaluation data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user.id, isResident]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (ratings.some((rating) => rating < 1 || rating > 5)) {
      setError(isFil ? 'Sagutin ang lahat ng anim na pahayag.' : 'Please answer all six statements.');
      return;
    }

    const answers: TamEvaluationSubmission = {
      perceived_usefulness: [ratings[0], ratings[1]],
      perceived_ease_of_use: [ratings[2], ratings[3]],
      behavioral_intention: [ratings[4], ratings[5]],
    };
    setSaving(true);
    try {
      const result = await submitTamEvaluation(answers);
      setSubmitted(true);
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your survey.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="bg-emerald-950 text-white rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-800 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">Technology Acceptance Model</span>
            <h2 className="text-xl sm:text-2xl font-bold mt-0.5">
              {isFil ? 'Pagsusuri ng Pagtanggap ng Sistema' : 'Technology Acceptance Survey'}
            </h2>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-emerald-100 mt-4 max-w-3xl leading-relaxed">
          {isFil
            ? 'Sinusukat ng anim na pahayag ang pagiging kapaki-pakinabang (PU), kadalian (PEOU), at intensiyong gumamit (BI). Lihim at isang beses lamang ang sagot ng bawat residente.'
            : 'Six statements measure Perceived Usefulness (PU), Perceived Ease of Use (PEOU), and Behavioral Intention (BI). Resident responses are private and limited to one submission per account.'}
        </p>
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
      {success && <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{success}</div>}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          <Loader2 className="w-6 h-6 mx-auto animate-spin text-emerald-700 mb-2" />
          {isFil ? 'Ikinakarga...' : 'Loading survey...'}
        </div>
      ) : isResident ? (
        submitted ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-emerald-200 shadow-sm text-center">
            <CheckCircle2 className="w-9 h-9 mx-auto text-emerald-700 mb-3" />
            <h3 className="text-lg font-bold text-slate-900">
              {isFil ? 'Naisumite na ang iyong sagot' : 'Your survey response is recorded'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {isFil ? 'Salamat sa pagtulong sa pagsusuri ng sistema.' : 'Thank you for helping evaluate the system.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            {QUESTIONS.map((question, index) => (
              <fieldset key={question.construct + index} className="border-b border-slate-100 pb-4 last:border-0">
                <legend className="text-xs sm:text-sm font-semibold text-slate-900 mb-3">
                  <span className="text-emerald-700 mr-2">{index + 1}.</span>
                  {question.prompt[language]}
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {SCALE.map((option) => (
                    <label
                      key={option.value}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-[11px] cursor-pointer ${
                        ratings[index] === option.value
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`tam-${index}`}
                        value={option.value}
                        checked={ratings[index] === option.value}
                        onChange={() => setRatings((previous) => previous.map((value, i) => i === index ? option.value : value))}
                        className="text-emerald-700 focus:ring-emerald-500"
                      />
                      <span>{option.value} · {option[language]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white px-5 py-3 text-xs font-bold"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {isFil ? 'Isumite ang Pagsusuri' : 'Submit TAM Survey'}
              </button>
            </div>
          </form>
        )
      ) : summary ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {isFil ? 'Kabuuang Mean Score' : 'Overall Mean Score'}
              </p>
              <div className="text-3xl font-extrabold text-emerald-900 mt-2">
                {summary.overall_mean ?? '—'} <span className="text-sm font-semibold text-slate-400">/ 5</span>
              </div>
              <p className="text-xs font-semibold text-emerald-800 mt-1">
                {summary.overall_interpretation || (isFil ? 'Wala pang sagot' : 'No responses yet')}
              </p>
              <p className="text-[11px] text-slate-500 mt-2">
                {summary.total_responses} {isFil ? 'kalahok' : 'respondent(s)'}
              </p>
              <p className="text-[10px] text-slate-400 mt-3 leading-relaxed">
                {isFil
                  ? 'Interpretasyon: 1.00–1.80 Lubos na Hindi Sumasang-ayon · 1.81–2.60 Hindi Sumasang-ayon · 2.61–3.40 Hindi Tiyak · 3.41–4.20 Sumasang-ayon · 4.21–5.00 Lubos na Sumasang-ayon'
                  : 'Interpretation: 1.00–1.80 Strongly Disagree · 1.81–2.60 Disagree · 2.61–3.40 Neutral · 3.41–4.20 Agree · 4.21–5.00 Strongly Agree'}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                {isFil ? 'Mean kada Sukatan' : 'Mean by TAM Construct'}
              </h3>
              <div className="space-y-3">
                {CONSTRUCTS.map((construct) => {
                  const score = summary.constructs[construct.key];
                  return (
                    <div key={construct.key} className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-700">{construct[language]}</span>
                      <span className="font-bold text-slate-900 text-right">
                        {score.mean ?? '—'} · {score.interpretation || (isFil ? 'Wala pa' : 'No data')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
};
