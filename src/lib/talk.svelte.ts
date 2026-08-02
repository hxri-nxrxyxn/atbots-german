import { findStudent, session, refreshStudent } from './app.svelte';

export const COST_PER_EXCHANGE = 10;

export interface Message {
	role: 'user' | 'ai';
	text: string;
}

export const talk = $state({
	listening: false,
	thinking: false,
	speaking: false,
	exhausted: false,
	autoListen: true,
	error: '',
	messages: [] as Message[]
});

// Prevent Chrome Garbage Collection of SpeechSynthesisUtterance events
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const utteranceKeepAlive = new Set<SpeechSynthesisUtterance>();

// --- Speech recognition (browser native STT) ---

function createRecognizer() {
	const W = window as unknown as {
		SpeechRecognition?: new () => SpeechRecognitionLike;
		webkitSpeechRecognition?: new () => SpeechRecognitionLike;
	};
	const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
	if (!Ctor) return null;

	const rec = new Ctor();
	rec.lang = 'de-DE';
	rec.continuous = false;
	rec.interimResults = true;

	let lastCapturedText = '';
	let processed = false;

	rec.onresult = (e) => {
		let finalChunk = '';
		let interimChunk = '';
		for (let i = e.resultIndex; i < e.results.length; i++) {
			const r = e.results[i];
			if (r.isFinal) {
				finalChunk += r[0].transcript;
			} else {
				interimChunk += r[0].transcript;
			}
		}

		if (finalChunk.trim()) {
			lastCapturedText = finalChunk.trim();
			processed = true;
			try {
				rec.stop();
			} catch {
				// ignore
			}
			handleUserUtterance(lastCapturedText);
		} else if (interimChunk.trim()) {
			lastCapturedText = interimChunk.trim();
		}
	};

	rec.onerror = (e) => {
		talk.listening = false;
		const type = (e as { error?: string }).error;
		if (type === 'not-allowed' || type === 'service-not-allowed') {
			talk.autoListen = false;
			talk.error = 'Microphone access is blocked. Allow it in your browser and try again.';
		} else if (type === 'no-speech') {
			talk.error = '';
		} else {
			talk.error = "We didn't catch that. Please try again.";
		}
	};

	rec.onend = () => {
		if (talk.listening) talk.listening = false;
		if (activeRecognizer === rec) activeRecognizer = null;

		// Fallback: If no isFinal result arrived before speech ended, use latest interim text
		if (!processed && lastCapturedText.trim()) {
			processed = true;
			handleUserUtterance(lastCapturedText.trim());
		}
	};

	return rec;
}

// --- Speech synthesis (browser native TTS), incremental / lively ---

let ttsQueue = '';
let ttsUtterance: SpeechSynthesisUtterance | null = null;
let ttsFlushTimer: ReturnType<typeof setTimeout> | null = null;
let ttsSafetyTimeout: ReturnType<typeof setTimeout> | null = null;
let isStreamFinished = false;

function getSpeech() {
	if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') return null;
	return window.speechSynthesis;
}

function feedTTS(delta: string) {
	const synth = getSpeech();
	if (!synth) return;

	// Chrome bug fix: resume speech if paused
	if (synth.paused) {
		try {
			synth.resume();
		} catch {
			// ignore
		}
	}

	ttsQueue += delta;
	if (!ttsUtterance) pumpTTS(synth, false);

	if (ttsFlushTimer) clearTimeout(ttsFlushTimer);
	ttsFlushTimer = setTimeout(() => {
		ttsFlushTimer = null;
		const s = getSpeech();
		if (s && ttsQueue.trim() && !ttsUtterance) pumpTTS(s, true);
	}, 400);
}

function finishReply() {
	talk.thinking = false;
	isStreamFinished = true;
	if (ttsFlushTimer) {
		clearTimeout(ttsFlushTimer);
		ttsFlushTimer = null;
	}
	const synth = getSpeech();
	if (synth) pumpTTS(synth, true);
}

function getGermanVoice(): SpeechSynthesisVoice | null {
	const synth = getSpeech();
	if (!synth) return null;
	const voices = synth.getVoices();
	if (!voices || !voices.length) return null;

	let voice = voices.find((v) => v.lang === 'de-DE' || v.lang === 'de_DE');
	if (!voice) {
		voice = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
	}
	if (!voice) {
		voice = voices.find((v) => /german|deutsch/i.test(v.name));
	}
	return voice ?? null;
}

function pumpTTS(synth: SpeechSynthesis, force: boolean) {
	if (ttsUtterance) return;

	const forceChunk = force || isStreamFinished;
	const taken = takeChunk(forceChunk);

	if (!taken) {
		if (isStreamFinished && !ttsQueue.trim()) {
			isStreamFinished = false;
			talk.speaking = false;
			scheduleAutoListen();
		} else {
			talk.speaking = false;
		}
		return;
	}

	ttsQueue = taken.rest;

	const u = new SpeechSynthesisUtterance(taken.chunk);
	u.lang = 'de-DE';
	u.rate = 1.0;

	const germanVoice = getGermanVoice();
	if (germanVoice) {
		u.voice = germanVoice;
	}

	// Prevent GC in Chrome
	utteranceKeepAlive.add(u);

	const cleanup = () => {
		utteranceKeepAlive.delete(u);
		if (ttsSafetyTimeout) {
			clearTimeout(ttsSafetyTimeout);
			ttsSafetyTimeout = null;
		}
		if (ttsUtterance === u) {
			ttsUtterance = null;
		}
	};

	u.onend = () => {
		cleanup();
		const s = getSpeech();
		if (s) {
			pumpTTS(s, isStreamFinished);
		} else {
			talk.speaking = false;
			scheduleAutoListen();
		}
	};

	u.onerror = () => {
		cleanup();
		talk.speaking = false;
		if (isStreamFinished) {
			isStreamFinished = false;
			scheduleAutoListen();
		}
	};

	// Safety timeout: if Chrome onend fails to fire within duration
	const timeoutDuration = Math.max(3000, (taken.chunk.length / 10) * 1000 + 3000);
	ttsSafetyTimeout = setTimeout(() => {
		cleanup();
		const s = getSpeech();
		if (s) {
			pumpTTS(s, isStreamFinished);
		}
	}, timeoutDuration);

	ttsUtterance = u;
	talk.speaking = true;

	try {
		if (synth.paused) synth.resume();
		synth.speak(u);
	} catch (e) {
		console.error('synth.speak error:', e);
		cleanup();
		talk.speaking = false;
	}
}

function takeChunk(force: boolean): { chunk: string; rest: string } | null {
	const buf = ttsQueue;
	if (!buf.trim()) return null;

	if (force) {
		return { chunk: buf.trim(), rest: '' };
	}

	const sentence = buf.match(/^[\s\S]*?[.!?…](?=\s|$)/);
	if (sentence && sentence[0].trim()) {
		return { chunk: sentence[0].trim(), rest: buf.slice(sentence[0].length).replace(/^\s+/, '') };
	}

	const comma = buf.match(/^[\s\S]*?,(?=\s|$)/);
	if (comma && comma[0].trim()) {
		return { chunk: comma[0].trim(), rest: buf.slice(comma[0].length).replace(/^\s+/, '') };
	}

	const trimmed = buf.trim();
	const windowStr = trimmed.slice(0, 42);
	const space = windowStr.lastIndexOf(' ');
	if (space >= 5) {
		return { chunk: windowStr.slice(0, space), rest: trimmed.slice(space).replace(/^\s+/, '') };
	}
	if (trimmed.length >= 5) {
		return { chunk: trimmed, rest: '' };
	}
	return null;
}

let activeRecognizer: SpeechRecognitionLike | null = null;
let autoListenTimer: ReturnType<typeof setTimeout> | null = null;

function stopSTT() {
	if (activeRecognizer) {
		try {
			activeRecognizer.onend = null;
			activeRecognizer.stop();
		} catch {
			// already stopped
		}
		activeRecognizer = null;
	}
	talk.listening = false;
}

function stopTTS() {
	isStreamFinished = false;
	if (ttsFlushTimer) {
		clearTimeout(ttsFlushTimer);
		ttsFlushTimer = null;
	}
	if (ttsSafetyTimeout) {
		clearTimeout(ttsSafetyTimeout);
		ttsSafetyTimeout = null;
	}
	const synth = getSpeech();
	if (synth) {
		try {
			synth.cancel();
		} catch {
			// ignore
		}
	}
	utteranceKeepAlive.clear();
	ttsQueue = '';
	ttsUtterance = null;
	talk.speaking = false;
}

function clearAutoListen() {
	if (autoListenTimer) {
		clearTimeout(autoListenTimer);
		autoListenTimer = null;
	}
}

// --- The mic action ---

function startListening() {
	if (talk.listening || talk.thinking || talk.speaking) return;

	const student = findStudent(session.studentId);
	if (!student) return;
	if (student.tokens < COST_PER_EXCHANGE) {
		talk.exhausted = true;
		return;
	}

	const rec = createRecognizer();
	if (!rec) {
		talk.error = "Speech recognition isn't supported in this browser.";
		return;
	}

	talk.error = '';
	talk.listening = true;
	activeRecognizer = rec;
	try {
		rec.start();
	} catch {
		talk.listening = false;
		activeRecognizer = null;
		talk.error = "We couldn't start the microphone. Please try again.";
	}
}

function scheduleAutoListen() {
	if (!talk.autoListen || talk.exhausted || talk.error) return;
	const student = findStudent(session.studentId);
	if (!student || student.tokens < COST_PER_EXCHANGE) return;

	clearAutoListen();
	autoListenTimer = setTimeout(() => {
		autoListenTimer = null;
		if (!talk.listening && !talk.thinking && !talk.speaking && !talk.error) {
			startListening();
		}
	}, 650);
}

export function tapToTalk() {
	clearAutoListen();

	if (talk.speaking) {
		stopTTS();
		startListening();
		return;
	}

	if (talk.listening) {
		stopSTT();
		return;
	}
	if (talk.thinking) return;

	startListening();
}

async function handleUserUtterance(text: string) {
	talk.listening = false;
	talk.messages.push({ role: 'user', text });

	const student = findStudent(session.studentId);
	if (!student) return;
	if (student.tokens < COST_PER_EXCHANGE) {
		talk.exhausted = true;
		return;
	}

	talk.messages.push({ role: 'ai', text: '' });
	const aiIdx = talk.messages.length - 1;
	talk.thinking = true;
	talk.error = '';

	let aiText = '';
	try {
		await streamChat(student.level, (delta) => {
			aiText += delta;
			talk.messages[aiIdx].text = aiText;
			feedTTS(delta);
		});
	} catch {
		if (talk.messages[aiIdx] && talk.messages[aiIdx].text === '') talk.messages.pop();
		talk.thinking = false;
		talk.error = "We couldn't reach the service. Please try again in a moment.";
		return;
	}

	const latest = await refreshStudent(session.studentId);
	if (latest && latest.tokens <= 0) {
		talk.exhausted = true;
	}
	finishReply();
}

async function streamChat(level: string, onDelta: (text: string) => void): Promise<void> {
	const history = talk.messages.map((m) => ({ role: m.role, text: m.text }));

	const res = await fetch('/api/chat', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ studentId: session.studentId, level, messages: history })
	});
	if (!res.ok || !res.body) {
		throw new Error(`server responded ${res.status}`);
	}

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });

		const events = buffer.split('\n\n');
		buffer = events.pop() ?? '';
		for (const evt of events) {
			for (const line of evt.split('\n')) {
				if (!line.startsWith('data:')) continue;
				const data = line.slice(5).trim();
				if (!data || data === '[DONE]') continue;
				onDelta(data);
			}
		}
	}
}

export function practiceAgain() {
	stopTTS();
	stopSTT();
	clearAutoListen();
	talk.thinking = false;
	talk.speaking = false;
	talk.exhausted = false;
	talk.error = '';
	talk.messages = [];
}

interface SpeechRecognitionLike {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	start(): void;
	stop(): void;
	onresult:
		| ((e: {
				resultIndex: number;
				results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
		  }) => void)
		| null;
	onerror: ((e: unknown) => void) | null;
	onend: (() => void) | null;
}
