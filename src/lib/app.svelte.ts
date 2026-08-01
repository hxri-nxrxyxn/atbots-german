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

export const students = $state<Student[]>([
	{ id: 1, name: 'Anna Keller', code: '2847', tokens: TOKEN_LIMIT, level: 'A1' },
	{ id: 2, name: 'Lukas Meyer', code: '6190', tokens: TOKEN_LIMIT, level: 'A2' },
	{ id: 3, name: 'Emil Schneider', code: '1034', tokens: TOKEN_LIMIT, level: 'B1' },
	{ id: 4, name: 'Mia Hoffmann', code: '7752', tokens: TOKEN_LIMIT, level: 'B2' }
]);

export const session = $state({
	studentId: null as number | null
});

export function findStudent(id: number | null) {
	return students.find((s) => s.id === id) ?? null;
}

export function findStudentByCode(code: string) {
	const normalized = code.trim();
	return students.find((s) => s.code === normalized) ?? null;
}

function generateCode() {
	let code = '';
	do {
		code = String(Math.floor(1000 + Math.random() * 9000));
	} while (students.some((s) => s.code === code));
	return code;
}

export function enrollStudent(name: string, level: Level, tokens = TOKEN_LIMIT) {
	const id = students.length ? Math.max(...students.map((s) => s.id)) + 1 : 1;
	const code = generateCode();
	students.push({ id, name, level, code, tokens });
	return { id, code };
}

export function topUp(id: number, amount = 500) {
	const student = findStudent(id);
	if (student) student.tokens += amount;
}

export function removeStudent(id: number) {
	const index = students.findIndex((s) => s.id === id);
	if (index !== -1) students.splice(index, 1);
	if (session.studentId === id) session.studentId = null;
}

export function loginMaster(username: string) {
	master.loggedIn = true;
	master.username = username;
}

export function logoutMaster() {
	master.loggedIn = false;
	master.username = '';
	session.studentId = null;
}

export function loginStudent(id: number) {
	session.studentId = id;
}

export function loginStudentByCode(code: string) {
	const student = findStudentByCode(code);
	if (!student) return null;
	session.studentId = student.id;
	return student;
}

export function logoutStudent() {
	session.studentId = null;
}
