import { findStudent, session } from './app.svelte';
import type { Level } from './app.svelte';

export const COST_PER_EXCHANGE = 10;

export interface Message {
	role: 'user' | 'ai';
	text: string;
}

export const talk = $state({
	active: false,
	thinking: false,
	finished: false,
	exhausted: false,
	exchange: 0,
	messages: [] as Message[]
});

interface Pair {
	user: string;
	ai: string;
}

const scripts: Record<Level, Pair[]> = {
	A1: [
		{
			user: 'Hallo! Ich heiße Anna. Wie geht es dir?',
			ai: 'Hallo Anna! Mir geht es gut, danke. Wie geht es dir?'
		},
		{
			user: 'Mir geht es auch gut. Ich komme aus Deutschland.',
			ai: 'Aus Deutschland? Welche Stadt magst du am liebsten?'
		},
		{
			user: 'Ich mag Berlin. Was isst du gern?',
			ai: 'Ich esse gern Pizza und Salat. Und du?'
		}
	],
	A2: [
		{
			user: 'Guten Tag! Ich möchte über meine Familie sprechen.',
			ai: 'Gern! Wie viele Personen sind in deiner Familie?'
		},
		{
			user: 'Wir sind vier Personen: meine Eltern, mein Bruder und ich.',
			ai: 'Wie alt ist dein Bruder?'
		},
		{
			user: 'Er ist zwölf Jahre alt. Wir spielen oft Fußball.',
			ai: 'Das klingt schön. Treibt ihr auch andere Sportarten?'
		}
	],
	B1: [
		{
			user: 'Ich lese gerade ein Buch über die deutsche Geschichte.',
			ai: 'Interessant! Worum geht es in dem Buch?'
		},
		{
			user: 'Es geht um die Zeit nach dem Zweiten Weltkrieg und den Wiederaufbau.',
			ai: 'Wie bewertest du den Wiederaufbau in Deutschland?'
		},
		{
			user: 'Ich finde ihn beeindruckend, aber auch schwierig für viele Familien.',
			ai: 'Das ist eine gute Beobachtung. Worüber möchtest du weiter sprechen?'
		}
	],
	B2: [
		{
			user: 'Ich überlege, beruflich nach Deutschland zu ziehen.',
			ai: 'Welche Branche interessiert dich denn am meisten?'
		},
		{
			user: 'Ich arbeite im Bereich erneuerbare Energien und Technik.',
			ai: 'Dort gibt es gerade viele offene Stellen. Hast du dich schon beworben?'
		},
		{
			user: 'Noch nicht, ich möchte zuerst mein Deutsch verbessern.',
			ai: 'Das ist ein guter Plan. Möchtest du über deinen Lebenslauf sprechen?'
		}
	],
	C1: [
		{
			user: 'In meiner Firma diskutieren wir gerade über flexible Arbeitszeiten.',
			ai: 'Welche Position vertrittst du in dieser Diskussion?'
		},
		{
			user: 'Ich bin dafür, aber die Teamleitung hat Bedenken wegen der Erreichbarkeit.',
			ai: 'Verstehe ich das richtig, dass es vor allem um Vertrauen und Selbstorganisation geht?'
		},
		{
			user: 'Genau, ich denke, klare Regeln würden viele Sorgen beseitigen.',
			ai: 'Das klingt nach einem ausgewogenen Kompromiss. Wie sieht der nächste Schritt aus?'
		}
	],
	C2: [
		{
			user: 'Mir liegt ein Angebot vor, das die kulturelle Identität unseres Instituts verändern könnte.',
			ai: 'Könntest du konkretisieren, welche Auswirkungen du befürchtest?'
		},
		{
			user: 'Die Zusammenführung mit einem internationalen Partner würde unsere Lehrphilosophie verwässern.',
			ai: 'Wenn ich dich richtig verstehe, geht es dir um Autonomie gegenüber wirtschaftlicher Skalierung.'
		},
		{
			user: 'Ganz genau. Ich suche nach einem Mittelweg zwischen Wachstum und Qualität.',
			ai: 'Dann schlage ich vor, wir skizzieren die nicht verhandelbaren Werte gemeinsam.'
		}
	]
};

export function tapToTalk() {
	const student = findStudent(session.studentId);
	if (!student || talk.active || talk.thinking || talk.finished || talk.exhausted) return;

	if (student.tokens < COST_PER_EXCHANGE) {
		talk.exhausted = true;
		return;
	}

	const pairs = scripts[student.level] ?? scripts.A1;

	talk.active = true;

	setTimeout(() => {
		const current = findStudent(session.studentId);
		if (!current) return;

		const pair = pairs[talk.exchange % pairs.length];

		talk.messages.push({ role: 'user', text: pair.user });
		talk.active = false;
		talk.thinking = true;

		setTimeout(() => {
			const latest = findStudent(session.studentId);
			if (!latest) return;

			talk.messages.push({ role: 'ai', text: pair.ai });
			talk.thinking = false;
			talk.exchange += 1;
			latest.tokens = Math.max(0, latest.tokens - COST_PER_EXCHANGE);
			if (latest.tokens <= 0) talk.exhausted = true;
			if (talk.exchange >= pairs.length) {
				setTimeout(() => {
					talk.finished = true;
				}, 900);
			}
		}, 1400);
	}, 2000);
}

export function practiceAgain() {
	talk.messages = [];
	talk.exchange = 0;
	talk.active = false;
	talk.thinking = false;
	talk.finished = false;
}

interface Feedback {
	accuracy: number;
	words: string;
	tip: string;
}

const feedbackByLevel: Record<Level, Feedback> = {
	A1: {
		accuracy: 86,
		words: '42',
		tip: 'After "weil" the verb moves to the end of the clause.'
	},
	A2: {
		accuracy: 84,
		words: '58',
		tip: 'Separable verbs split in the sentence: "ich rufe dich an".'
	},
	B1: {
		accuracy: 82,
		words: '73',
		tip: 'Use "obwohl" for contrast — it pushes the verb to the end.'
	},
	B2: {
		accuracy: 80,
		words: '91',
		tip: '"Könnte" sounds more polite in requests than "kann".'
	},
	C1: {
		accuracy: 78,
		words: '112',
		tip: 'Vary your sentence starts to sound more natural.'
	},
	C2: {
		accuracy: 76,
		words: '134',
		tip: 'Consider nominalization to tighten long clauses.'
	}
};

export function feedbackForLevel(level: Level) {
	return feedbackByLevel[level] ?? feedbackByLevel.A1;
}
