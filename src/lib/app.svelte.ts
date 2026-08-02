export const TOKEN_LIMIT = 1000;

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_LABELS: Record<Level, string> = {
	A1: 'Beginner',
	A2: 'Elementary',
	B1: 'Intermediate',
	B2: 'Upper intermediate',
	C1: 'Advanced',
	C2: 'Proficiency'
};

export interface Student {
	id: number;
	name: string;
	code: string;
	tokens: number;
	level: Level;
}

export const master = $state({
	loggedIn: false,
	username: ''
});

export const students = $state<Student[]>([]);

export const session = $state({
	studentId: null as number | null,
	initialized: false
});

let initPromise: Promise<void> | null = null;

export async function initSession(): Promise<void> {
	if (typeof window === 'undefined') return;
	if (session.initialized) return;
	if (initPromise) return initPromise;

	initPromise = (async () => {
		// Restore master login if present
		const savedMasterUser = localStorage.getItem('atbots_master_username');
		if (savedMasterUser) {
			master.loggedIn = true;
			master.username = savedMasterUser;
		}

		// Fetch roster from SQLite DB
		await fetchStudents();

		// Validate saved student ID against fetched roster
		const savedStudentIdStr = localStorage.getItem('atbots_student_id');
		if (savedStudentIdStr) {
			const savedId = parseInt(savedStudentIdStr, 10);
			if (findStudent(savedId)) {
				session.studentId = savedId;
			} else {
				// Saved ID is no longer valid in DB
				localStorage.removeItem('atbots_student_id');
				session.studentId = null;
			}
		}

		session.initialized = true;
	})();

	return initPromise;
}

export function findStudent(id: number | null): Student | null {
	if (!id) return null;
	return students.find((s) => s.id === id) ?? null;
}

export function findStudentByCode(code: string): Student | null {
	const normalized = code.trim();
	return students.find((s) => s.code === normalized) ?? null;
}

export async function fetchStudents(): Promise<Student[]> {
	try {
		const res = await fetch('/api/students');
		if (!res.ok) return students;
		const data = await res.json();
		students.length = 0;
		for (const s of data) {
			students.push({
				id: s.id,
				name: s.name,
				code: s.code,
				tokens: s.tokens,
				level: s.level as Level
			});
		}
	} catch (e) {
		console.error('Failed to fetch students from API:', e);
	}
	return students;
}

export async function refreshStudent(id: number | null): Promise<Student | null> {
	if (!id) return null;
	await fetchStudents();
	return findStudent(id);
}

export async function enrollStudent(
	name: string,
	level: Level,
	tokens = TOKEN_LIMIT
): Promise<{ id: number; code: string } | null> {
	try {
		const res = await fetch('/api/students/enroll', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name, level, tokens })
		});
		if (!res.ok) return null;
		const created: Student = await res.json();
		students.push(created);
		return { id: created.id, code: created.code };
	} catch (e) {
		console.error('Failed to enroll student:', e);
		return null;
	}
}

export async function topUp(id: number, amount = 500): Promise<Student | null> {
	try {
		const res = await fetch(`/api/students/${id}/topup`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ amount })
		});
		if (!res.ok) return null;
		const updated: Student = await res.json();
		const idx = students.findIndex((s) => s.id === id);
		if (idx !== -1) {
			students[idx].tokens = updated.tokens;
		}
		return updated;
	} catch (e) {
		console.error('Failed to top up tokens:', e);
		return null;
	}
}

export async function removeStudent(id: number): Promise<boolean> {
	try {
		const res = await fetch(`/api/students/${id}`, {
			method: 'DELETE'
		});
		if (!res.ok) return false;
		const idx = students.findIndex((s) => s.id === id);
		if (idx !== -1) {
			students.splice(idx, 1);
		}
		if (session.studentId === id) {
			logoutStudent();
		}
		return true;
	} catch (e) {
		console.error('Failed to remove student:', e);
		return false;
	}
}

export async function loginMaster(username: string): Promise<boolean> {
	try {
		const res = await fetch('/api/auth/teacher', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username, password: 'password' })
		});
		if (!res.ok) return false;
		master.loggedIn = true;
		master.username = username;
		if (typeof window !== 'undefined') {
			localStorage.setItem('atbots_master_username', username);
		}
		return true;
	} catch (e) {
		console.error('Failed teacher login:', e);
		return false;
	}
}

export function logoutMaster() {
	master.loggedIn = false;
	master.username = '';
	if (typeof window !== 'undefined') {
		localStorage.removeItem('atbots_master_username');
	}
}

export function loginStudent(id: number) {
	session.studentId = id;
	if (typeof window !== 'undefined') {
		localStorage.setItem('atbots_student_id', String(id));
	}
}

export async function loginStudentByCode(code: string): Promise<Student | null> {
	try {
		const res = await fetch('/api/students/verify-code', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ code })
		});
		if (!res.ok) return null;
		const verified: Student = await res.json();
		loginStudent(verified.id);

		// Sync in local list
		const idx = students.findIndex((s) => s.id === verified.id);
		if (idx !== -1) {
			students[idx] = verified;
		} else {
			students.push(verified);
		}
		return verified;
	} catch (e) {
		console.error('Failed to verify student code:', e);
		return null;
	}
}

export function logoutStudent() {
	session.studentId = null;
	if (typeof window !== 'undefined') {
		localStorage.removeItem('atbots_student_id');
	}
}
